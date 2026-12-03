import { prisma } from "../lib/prisma";
import { ForbiddenError, NotFoundError, ValidationError } from "../lib/errors";
import { buildPaginatedResponse } from "../lib/validators/common";
import {
  STORAGE_PREFIXES,
  generateStorageKey,
  generateUploadPresignedUrl,
  generateDownloadPresignedUrl,
  deleteObject,
  isAllowedMimeType,
  isValidFileSize,
} from "../lib/storage";

export class MessageService {
  private async getChannelContext(channelId: number) {
    const channel = await prisma.organizationChannel.findUnique({
      where: { id: channelId },
      include: { organization: true },
    });
    if (!channel || channel.archivedAt) throw new NotFoundError("Canal", channelId);
    return channel;
  }

  private async getMembership(channel: { organizationId: number }, userId: number) {
    return prisma.organizationMember.findFirst({
      where: { organizationId: channel.organizationId, userId, status: "ACTIVE" },
      include: { role: { include: { permissions: true } }, permissionOverrides: true },
    });
  }

  private hasPermission(membership: any, orgOwnerId: number, userId: number, permission: string): boolean {
    if (orgOwnerId === userId) return true;
    const override = membership.permissionOverrides.find((item: any) => item.permission === permission);
    if (override) return override.allowed;
    return membership.role.permissions.some((item: any) => item.permission === permission && item.allowed);
  }

  /**
   * Verifica se usuário pode ver o canal (membro ativo + VIEW_CHANNEL ou owner)
   * Retorna { channel, membership } onde membership pode ser null (org pública, canal público)
   */
  private async requireView(channelId: number, userId: number) {
    const channel = await this.getChannelContext(channelId);
    if (channel.organization.deletedAt) throw new NotFoundError("Organização", channel.organizationId);
    const membership = await this.getMembership(channel, userId);

    if (!membership) {
      // Não é membro: só vê se canal público E org pública
      if (!channel.isPrivate && channel.organization.visibility === "PUBLIC") {
        return { channel, membership: null as any };
      }
      throw new ForbiddenError("Você não tem acesso a este canal");
    }

    // Owner vê tudo
    if (channel.organization.ownerId === userId) return { channel, membership };

    // Canal público: qualquer membro vê
    if (!channel.isPrivate) return { channel, membership };

    // Canal privado: precisa de permissão VIEW_CHANNEL
    const permission = await prisma.organizationChannelRolePermission.findUnique({
      where: { channelId_roleId_permission: { channelId, roleId: membership.roleId, permission: "VIEW_CHANNEL" } },
    });
    if (!permission?.allowed) throw new ForbiddenError("Este canal é privado");
    return { channel, membership };
  }

  /**
   * Verifica se usuário pode enviar mensagem no canal
   * Precisa ser membro + SEND_MESSAGES (role ou override) + permissão no canal se privado
   */
  private async requireSend(channelId: number, userId: number) {
    const { channel, membership } = await this.requireView(channelId, userId);
    if (!membership) throw new ForbiddenError("Você precisa ser membro da organização para enviar mensagens");

    if (!this.hasPermission(membership, channel.organization.ownerId, userId, "SEND_MESSAGES")) {
      throw new ForbiddenError("Você não tem permissão para enviar mensagens");
    }

    // Se canal privado, verifica permissão específica no canal
    const channelPermission = await prisma.organizationChannelRolePermission.findUnique({
      where: { channelId_roleId_permission: { channelId, roleId: membership.roleId, permission: "SEND_MESSAGES" } },
    });
    if (channel.isPrivate && !channelPermission?.allowed && channel.organization.ownerId !== userId) {
      throw new ForbiddenError("Você não pode enviar mensagens neste canal");
    }
    // Se canal público mas role tem SEND_MESSAGES explicitamente negado
    if (!channel.isPrivate && channelPermission && !channelPermission.allowed) {
      throw new ForbiddenError("Você não pode enviar mensagens neste canal");
    }
    return { channel, membership };
  }

  // ----------------------------------------------------------
  // MESSAGES
  // ----------------------------------------------------------

  /**
   * Lista mensagens de um canal
   * Permissão: VIEW_CHANNEL (verificado em requireView)
   * Query: page, limit, before, after, includeDeleted
   */
  async listMessages(userId: number, channelId: number, query: { page?: number; limit?: number; before?: number; after?: number; includeDeleted?: string }) {
    const page = query.page && query.page > 0 ? query.page : 1;
    const limit = query.limit && query.limit > 0 ? Math.min(query.limit, 100) : 20;
    await this.requireView(channelId, userId);
    const where: any = { channelId };
    if (query.includeDeleted !== "true") where.deletedAt = null;
    if (query.before) where.id = { ...(where.id ?? {}), lt: query.before };
    if (query.after) where.id = { ...(where.id ?? {}), gt: query.after };

    const [messages, total] = await Promise.all([
      prisma.channelMessage.findMany({
        where,
        include: {
          author: { include: { user: { select: { id: true, name: true, email: true } } } },
          attachments: true,
          mentions: { include: { user: { select: { id: true, name: true } } } },
        },
        orderBy: { createdAt: "asc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.channelMessage.count({ where }),
    ]);

    return buildPaginatedResponse(
      messages.map((message) => ({
        id: message.id,
        channelId: message.channelId,
        content: message.deletedAt ? null : message.content,
        createdAt: message.createdAt,
        editedAt: message.editedAt,
        deletedAt: message.deletedAt,
        author: message.deletedAt ? null : { id: message.author.user.id, name: message.author.user.name, email: message.author.user.email },
        attachments: message.deletedAt ? [] : message.attachments,
        mentions: message.deletedAt ? [] : message.mentions,
      })),
      total,
      page,
      limit
    );
  }

  /**
   * Cria mensagem no canal
   * Permissão: SEND_MESSAGES (verificado em requireSend)
   */
  async createMessage(userId: number, channelId: number, data: { content?: string | null; mentionUserIds?: number[] }) {
    const { channel, membership } = await this.requireSend(channelId, userId);
    const mentions = data.mentionUserIds ?? [];

    if (mentions.length) {
      const validMembers = await prisma.organizationMember.findMany({
        where: { organizationId: channel.organizationId, status: "ACTIVE", userId: { in: mentions } },
        select: { userId: true },
      });
      const validIds = new Set(validMembers.map((m) => m.userId));
      if (validIds.size !== new Set(mentions).size) {
        throw new ValidationError("Uma ou mais menções não são membros da organização");
      }
    }

    return prisma.$transaction(async (tx) => {
      const messageData: any = {
        channelId,
        authorMemberId: membership.id,
        content: data.content?.trim() || null,
      };
      if (mentions.length) {
        messageData.mentions = { create: [...new Set(mentions)].map((mentionedUserId) => ({ userId: mentionedUserId })) };
      }
      const message = await tx.channelMessage.create({
        data: messageData,
        include: {
          author: { include: { user: { select: { id: true, name: true, email: true } } } },
          attachments: true,
          mentions: { include: { user: { select: { id: true, name: true } } } },
        },
      });
      await tx.organizationEvent.create({
        data: { organizationId: channel.organizationId, actorMemberId: membership.id, eventType: "CHANNEL_MESSAGE_CREATED", details: { channelId, messageId: message.id } },
      });
      return message;
    });
  }

  /**
   * Edita mensagem própria (ou com MANAGE_MESSAGES)
   * Permissão: VIEW_CHANNEL + ser autor ou ter MANAGE_MESSAGES
   */
  async updateMessage(userId: number, channelId: number, messageId: number, content: string) {
    await this.requireView(channelId, userId);
    const channel = await this.getChannelContext(channelId);
    const membership = await this.getMembership(channel, userId);

    const message = await prisma.channelMessage.findFirst({ where: { id: messageId, channelId, deletedAt: null } });
    if (!message) throw new NotFoundError("Mensagem", messageId);

    const isAuthor = membership && message.authorMemberId === membership.id;
    let canManage = channel.organization.ownerId === userId;
    if (membership) {
      const override = membership.permissionOverrides.find((item) => item.permission === "MANAGE_MESSAGES");
      canManage = canManage || (override ? override.allowed : membership.role.permissions.some((item) => item.permission === "MANAGE_MESSAGES" && item.allowed));
    }
    if (!isAuthor && !canManage) throw new ForbiddenError("Você só pode editar suas próprias mensagens");

    return prisma.channelMessage.update({ where: { id: messageId }, data: { content, editedAt: new Date() } });
  }

  /**
   * Deleta mensagem própria (ou com MANAGE_MESSAGES)
   * Permissão: VIEW_CHANNEL + ser autor ou ter MANAGE_MESSAGES
   */
  async deleteMessage(userId: number, channelId: number, messageId: number) {
    await this.requireView(channelId, userId);
    const channel = await this.getChannelContext(channelId);
    const membership = await this.getMembership(channel, userId);

    const message = await prisma.channelMessage.findFirst({ where: { id: messageId, channelId, deletedAt: null } });
    if (!message) throw new NotFoundError("Mensagem", messageId);

    const isAuthor = membership && message.authorMemberId === membership.id;
    let canManage = channel.organization.ownerId === userId;
    if (membership) {
      const override = membership.permissionOverrides.find((item) => item.permission === "MANAGE_MESSAGES");
      canManage = canManage || (override ? override.allowed : membership.role.permissions.some((item) => item.permission === "MANAGE_MESSAGES" && item.allowed));
    }
    if (!isAuthor && !canManage) throw new ForbiddenError("Você não pode excluir esta mensagem");

    await prisma.channelMessage.update({ where: { id: messageId }, data: { deletedAt: new Date() } });
  }

  // ----------------------------------------------------------
  // ATTACHMENTS
  // ----------------------------------------------------------

  private hasAttachmentPermission(channel: any, membership: any, userId: number): boolean {
    const roleOverride = membership.permissionOverrides.find((item: any) => item.permission === "ATTACH_FILES");
    const allowed = roleOverride ? roleOverride.allowed : membership.role.permissions.some((item: any) => item.permission === "ATTACH_FILES" && item.allowed);
    if (!allowed && channel.organization.ownerId !== userId) return false;
    return true;
  }

  /**
   * Gera presigned URL para upload de anexo
   * Permissão: SEND_MESSAGES + ATTACH_FILES (verificado aqui)
   * O arquivo é associado a uma mensagem existente do usuário
   */
  async createAttachmentPresignedUrl(
    userId: number,
    channelId: number,
    messageId: number,
    data: { originalName: string; mimeType: string; sizeBytes: number },
  ) {
    const { channel, membership } = await this.requireSend(channelId, userId);

    // membership é garantido não-null por requireSend
    if (!this.hasAttachmentPermission(channel, membership, userId)) {
      throw new ForbiddenError("Você não tem permissão para anexar arquivos");
    }

    if (!isAllowedMimeType(data.mimeType) || !isValidFileSize(data.sizeBytes)) {
      throw new ValidationError("Tipo ou tamanho de arquivo inválido");
    }

    // Verifica se a mensagem existe e pertence ao usuário
    const message = await prisma.channelMessage.findFirst({
      where: { id: messageId, channelId, deletedAt: null, authorMemberId: membership.id },
    });
    if (!message) throw new NotFoundError("Mensagem", messageId);

    const key = generateStorageKey(STORAGE_PREFIXES.CHANNEL_ATTACHMENT, userId, data.originalName);
    const presigned = await generateUploadPresignedUrl(key, data.mimeType);

    await prisma.channelMessageAttachment.create({
      data: { messageId, originalName: data.originalName, storageKey: key, mimeType: data.mimeType, sizeBytes: BigInt(data.sizeBytes) },
    });

    return { ...presigned, downloadUrl: await generateDownloadPresignedUrl(key) };
  }

  /**
   * Remove anexo de mensagem
   * Permissão: ser autor da mensagem ou owner da org
   */
  async deleteAttachment(userId: number, channelId: number, messageId: number, attachmentId: number) {
    const channel = await this.getChannelContext(channelId);
    const membership = await this.getMembership(channel, userId);

    const attachment = await prisma.channelMessageAttachment.findFirst({
      where: { id: attachmentId, messageId, message: { channelId } },
    });
    if (!attachment) throw new NotFoundError("Anexo", attachmentId);

    const message = await prisma.channelMessage.findUnique({ where: { id: messageId } });
    const isAuthor = membership && message?.authorMemberId === membership.id;
    const isOwner = channel.organization.ownerId === userId;

    if (!isAuthor && !isOwner) throw new ForbiddenError("Você não pode excluir este anexo");

    await deleteObject(attachment.storageKey);
    await prisma.channelMessageAttachment.delete({ where: { id: attachmentId } });
  }

  // ----------------------------------------------------------
  // RECENT MESSAGES (Dashboard)
  // ----------------------------------------------------------

  /**
   * Busca mensagens recentes das organizações do usuário
   * CORREÇÃO: Respeita privacidade de canais (VIEW_CHANNEL)
   * Antes vazava mensagens de canais privados que o usuário não tinha acesso
   */
  async recentMessages(userId: number, limit: number) {
    const memberships = await prisma.organizationMember.findMany({
      where: { userId, status: "ACTIVE" },
      select: { organizationId: true, roleId: true },
    });
    const organizationIds = memberships.map((m) => m.organizationId);

    if (organizationIds.length === 0) return [];

    // Busca canais visíveis para o usuário em cada org
    const allMessages: any[] = [];

    for (const orgId of organizationIds) {
      const org = await prisma.organization.findUnique({ where: { id: orgId }, select: { ownerId: true, visibility: true, deletedAt: true } });
      if (!org || org.deletedAt) continue;

      const userMembership = memberships.find((m) => m.organizationId === orgId);
      const isOwner = org.ownerId === userId;

      // Canais da organização
      const channels = await prisma.organizationChannel.findMany({
        where: { organizationId: orgId, archivedAt: null },
        select: { id: true, name: true, isPrivate: true, organizationId: true },
      });

      for (const channel of channels) {
        let canView = false;

        if (isOwner) {
          canView = true;
        } else if (!channel.isPrivate) {
          // Canal público: membro vê, ou org pública sem ser membro
          if (userMembership) canView = true;
          else if (org.visibility === "PUBLIC") canView = true;
        } else if (userMembership) {
          // Canal privado: precisa VIEW_CHANNEL
          const permission = await prisma.organizationChannelRolePermission.findUnique({
            where: { channelId_roleId_permission: { channelId: channel.id, roleId: userMembership.roleId, permission: "VIEW_CHANNEL" } },
          });
          if (permission?.allowed) canView = true;
        }

        if (!canView) continue;

        // Busca últimas mensagens deste canal
        const messages = await prisma.channelMessage.findMany({
          where: { deletedAt: null, channelId: channel.id },
          include: {
            channel: {
              select: {
                id: true,
                name: true,
                organizationId: true,
                organization: { select: { name: true } },
              },
            },
            author: { include: { user: { select: { id: true, name: true, email: true } } } },
          },
          orderBy: { createdAt: "desc" },
          take: limit, // pega mais que o limite final para ordenar depois
        });

        allMessages.push(...messages);
      }
    }

    // Ordena todas por data e limita
    allMessages.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

    return allMessages.slice(0, limit).map((message) => ({
      id: message.id,
      channelId: message.channelId,
      channelName: message.channel.name,
      organizationId: message.channel.organizationId,
      organizationName: message.channel.organization.name,
      content: message.content,
      createdAt: message.createdAt,
      author: { id: message.author.user.id, name: message.author.user.name, email: message.author.user.email },
      unread: false, // TODO: implementar contagem de não-lidas
    }));
  }
}

export const messageService = new MessageService();