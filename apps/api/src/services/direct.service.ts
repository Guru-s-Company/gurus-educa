import { prisma } from "../lib/prisma";
import { ForbiddenError, NotFoundError, ValidationError } from "../lib/errors";
import { buildPaginatedResponse } from "../lib/validators/common";
import {
  generateStorageKey,
  generateUploadPresignedUrl,
  generateDownloadPresignedUrl,
  isAllowedMimeType,
  isValidFileSize,
  STORAGE_PREFIXES,
} from "../lib/storage";
import type {
  CreateConversationInput,
  CreateDirectMessageInput,
  UpdateDirectMessageInput,
  ListDirectMessagesQuery,
} from "../lib/validators/direct";

export class DirectService {
  /**
   * Normaliza a ordem dos usuários (userAId < userBId) para garantir
   * que exista apenas uma conversa por par de usuários.
   */
  private normalizeUserPair(userId1: number, userId2: number): { userAId: number; userBId: number } {
    if (userId1 === userId2) {
      throw new ValidationError("Não é possível criar conversa consigo mesmo");
    }
    return userId1 < userId2
      ? { userAId: userId1, userBId: userId2 }
      : { userAId: userId2, userBId: userId1 };
  }

  /**
   * Busca ou cria uma conversa entre dois usuários.
   * Retorna a conversa existente ou cria uma nova.
   */
  async getOrCreateConversation(userId: number, targetUserId: number) {
    const { userAId, userBId } = this.normalizeUserPair(userId, targetUserId);

    // Verifica se o usuário alvo existe e está ativo
    const targetUser = await prisma.user.findUnique({
      where: { id: targetUserId },
      select: { id: true, isActive: true },
    });
    if (!targetUser?.isActive) throw new NotFoundError("Usuário ativo", targetUserId);

    // Busca conversa existente
    let conversation = await prisma.directConversation.findUnique({
      where: { userAId_userBId: { userAId, userBId } },
      include: {
        userA: { select: { id: true, name: true, email: true } },
        userB: { select: { id: true, name: true, email: true } },
        messages: {
          where: { deletedAt: null },
          orderBy: { createdAt: "desc" },
          take: 1,
          include: { author: { select: { id: true, name: true } } },
        },
      },
    });

    if (!conversation) {
      conversation = await prisma.directConversation.create({
        data: { userAId, userBId },
        include: {
          userA: { select: { id: true, name: true, email: true } },
          userB: { select: { id: true, name: true, email: true } },
          messages: {
            where: { deletedAt: null },
            orderBy: { createdAt: "desc" },
            take: 1,
            include: { author: { select: { id: true, name: true } } },
          },
        },
      });
    }

    // Adiciona info do "outro" usuário para facilitar frontend
    const otherUser = conversation.userAId === userId ? conversation.userB : conversation.userA;
    return {
      ...conversation,
      otherUser,
    };
  }

  /**
   * Lista conversas do usuário (com última mensagem e outro usuário)
   */
  async listConversations(userId: number, page: number, limit: number) {
    const where = {
      OR: [{ userAId: userId }, { userBId: userId }],
    };

    const [conversations, total] = await Promise.all([
      prisma.directConversation.findMany({
        where,
        include: {
          userA: { select: { id: true, name: true, email: true } },
          userB: { select: { id: true, name: true, email: true } },
          messages: {
            where: { deletedAt: null },
            orderBy: { createdAt: "desc" },
            take: 1,
            include: { author: { select: { id: true, name: true } } },
          },
        },
        orderBy: { updatedAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.directConversation.count({ where }),
    ]);

    return buildPaginatedResponse(
      conversations.map((conv) => ({
        ...conv,
        otherUser: conv.userAId === userId ? conv.userB : conv.userA,
      })),
      total,
      page,
      limit,
    );
  }

  /**
   * Busca detalhes de uma conversa (valida que o usuário participa)
   */
  async getConversation(userId: number, conversationId: number) {
    const conversation = await prisma.directConversation.findUnique({
      where: { id: conversationId },
      include: {
        userA: { select: { id: true, name: true, email: true } },
        userB: { select: { id: true, name: true, email: true } },
      },
    });

    if (!conversation) throw new NotFoundError("Conversa", conversationId);
    if (conversation.userAId !== userId && conversation.userBId !== userId) {
      throw new ForbiddenError("Você não participa desta conversa");
    }

    const otherUser = conversation.userAId === userId ? conversation.userB : conversation.userA;
    return { ...conversation, otherUser };
  }

  // ----------------------------------------------------------
  // MESSAGES
  // ----------------------------------------------------------

  /**
   * Lista mensagens de uma conversa
   */
  async listMessages(userId: number, conversationId: number, query: ListDirectMessagesQuery) {
    const page = query.page && query.page > 0 ? query.page : 1;
    const limit = query.limit && query.limit > 0 ? Math.min(query.limit, 100) : 20;

    // Valida participação na conversa
    await this.getConversation(userId, conversationId);

    const where: any = { conversationId };
    if (query.includeDeleted !== "true") where.deletedAt = null;
    if (query.before) where.id = { ...(where.id ?? {}), lt: query.before };
    if (query.after) where.id = { ...(where.id ?? {}), gt: query.after };

    const [messages, total] = await Promise.all([
      prisma.directMessage.findMany({
        where,
        include: {
          author: { select: { id: true, name: true, email: true } },
          attachments: true,
        },
        orderBy: { createdAt: "asc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.directMessage.count({ where }),
    ]);

    return buildPaginatedResponse(
      messages.map((message) => ({
        ...message,
        content: message.deletedAt ? null : message.content,
        author: message.deletedAt ? null : message.author,
        attachments: message.deletedAt
          ? []
          : message.attachments.map((att) => ({ ...att, sizeBytes: att.sizeBytes?.toString() ?? null })),
      })),
      total,
      page,
      limit,
    );
  }

  /**
   * Cria mensagem na conversa
   */
  async createMessage(userId: number, conversationId: number, data: CreateDirectMessageInput) {
    // Valida participação na conversa
    await this.getConversation(userId, conversationId);

    return prisma.$transaction(async (tx) => {
      const message = await tx.directMessage.create({
        data: {
          conversationId,
          authorId: userId,
          content: data.content?.trim() ?? null,
        },
        include: {
          author: { select: { id: true, name: true, email: true } },
          attachments: true,
        },
      });

      // Atualiza updatedAt da conversa para ordenação
      await tx.directConversation.update({
        where: { id: conversationId },
        data: { updatedAt: new Date() },
      });

      return message;
    });
  }

  /**
   * Edita mensagem própria
   */
  async updateMessage(userId: number, conversationId: number, messageId: number, content: string) {
    await this.getConversation(userId, conversationId);

    const message = await prisma.directMessage.findFirst({
      where: { id: messageId, conversationId, deletedAt: null },
    });
    if (!message) throw new NotFoundError("Mensagem", messageId);
    if (message.authorId !== userId) throw new ForbiddenError("Você só pode editar suas próprias mensagens");

    return prisma.directMessage.update({
      where: { id: messageId },
      data: { content, editedAt: new Date() },
    });
  }

  /**
   * Deleta mensagem própria (soft delete)
   */
  async deleteMessage(userId: number, conversationId: number, messageId: number) {
    await this.getConversation(userId, conversationId);

    const message = await prisma.directMessage.findFirst({
      where: { id: messageId, conversationId, deletedAt: null },
    });
    if (!message) throw new NotFoundError("Mensagem", messageId);
    if (message.authorId !== userId) throw new ForbiddenError("Você só pode excluir suas próprias mensagens");

    await prisma.directMessage.update({ where: { id: messageId }, data: { deletedAt: new Date() } });
  }

  // ----------------------------------------------------------
  // ATTACHMENTS
  // ----------------------------------------------------------

  /**
   * Gera presigned URL para upload de anexo
   */
  async createAttachmentPresignedUrl(
    userId: number,
    conversationId: number,
    messageId: number,
    data: { originalName: string; mimeType: string; sizeBytes: number },
  ) {
    // Valida participação na conversa
    await this.getConversation(userId, conversationId);

    // Verifica se a mensagem existe e pertence ao usuário
    const message = await prisma.directMessage.findFirst({
      where: { id: messageId, conversationId, authorId: userId, deletedAt: null },
    });
    if (!message) throw new NotFoundError("Mensagem", messageId);

    if (!isAllowedMimeType(data.mimeType)) throw new ValidationError("Tipo de arquivo não permitido");
    if (!isValidFileSize(data.sizeBytes)) throw new ValidationError("Tamanho de arquivo inválido");

    const key = generateStorageKey(`${STORAGE_PREFIXES.DM_ATTACHMENT}`, userId, data.originalName);
    const presigned = await generateUploadPresignedUrl(key, data.mimeType);

    await prisma.directMessageAttachment.create({
      data: {
        messageId,
        originalName: data.originalName,
        storageKey: key,
        mimeType: data.mimeType,
        sizeBytes: BigInt(data.sizeBytes),
      },
    });

    return { ...presigned, downloadUrl: await generateDownloadPresignedUrl(key) };
  }

  /**
   * Remove anexo de mensagem (apenas autor da mensagem)
   */
  async deleteAttachment(userId: number, conversationId: number, messageId: number, attachmentId: number) {
    await this.getConversation(userId, conversationId);

    const attachment = await prisma.directMessageAttachment.findFirst({
      where: { id: attachmentId, messageId, message: { conversationId } },
    });
    if (!attachment) throw new NotFoundError("Anexo", attachmentId);

    const message = await prisma.directMessage.findUnique({ where: { id: messageId } });
    if (message?.authorId !== userId) throw new ForbiddenError("Você não pode excluir este anexo");

    // TODO: deleteObject(attachment.storageKey) - descomentar quando storage estiver configurado
    await prisma.directMessageAttachment.delete({ where: { id: attachmentId } });
  }
}

export const directService = new DirectService();