import type { Request, Response, NextFunction } from "express";
import { directService } from "../services/direct.service";
import { callService } from "../services/call.service";
import { UnauthorizedError } from "../lib/errors";
import type {
  CreateConversationInput,
  CreateDirectMessageInput,
  UpdateDirectMessageInput,
  ListDirectMessagesQuery,
  SearchDirectUsersQuery,
} from "../lib/validators/direct";

export class DirectController {
  // ----------------------------------------------------------
  // CONVERSATIONS
  // ----------------------------------------------------------

  /**
   * POST /conversations
   * Iniciar ou buscar conversa existente com outro usuário
   * Body: CreateConversationInput { targetUserId }
   * Response: 201 ConversationWithOtherUser
   */
  async createConversation(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const result = await directService.getOrCreateConversation(Number(req.user.sub), req.body.targetUserId);
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  }

  /**
   * GET /conversations
   * Listar conversas do usuário autenticado
   * Query: page, limit
   * Response: 200 { data: ConversationWithOtherUser[], pagination }
   */
  async listConversations(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const page = Number(req.query.page ?? 1);
      const limit = Number(req.query.limit ?? 20);
      const result = await directService.listConversations(Number(req.user.sub), page, limit);
      res.json(result);
    } catch (err) {
      next(err);
    }
  }

  /**
   * GET /conversations/users?search=nome
   * Busca usuários que permitem novas conversas com o usuário autenticado.
   */
  async searchUsers(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const query = req.query as unknown as SearchDirectUsersQuery;
      const result = await directService.searchUsers(Number(req.user.sub), query.search);
      res.json({ data: result });
    } catch (err) {
      next(err);
    }
  }

  /**
   * GET /conversations/:id
   * Detalhes de uma conversa - requer participação
   * Params: conversationId
   * Response: 200 ConversationWithOtherUser
   */
  async getConversation(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const conversationId = Number(req.params.id);
      const result = await directService.getConversation(Number(req.user.sub), conversationId);
      res.json(result);
    } catch (err) {
      next(err);
    }
  }

  /**
   * POST /conversations/:conversationId/calls/token
   * Emite credencial temporária de acesso ao LiveKit para um participante.
   */
  async createCallToken(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }

      const result = await callService.createToken(
        Number(req.user.sub),
        Number(req.params.conversationId),
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  }

  // ----------------------------------------------------------
  // MESSAGES
  // ----------------------------------------------------------

  /**
   * GET /conversations/:conversationId/messages
   * Listar mensagens da conversa - requer participação
   * Query: ListDirectMessagesQuery (page, limit, sortBy, sortOrder, before, after, includeDeleted)
   * Response: 200 { data: Message[], pagination }
   */
  async listMessages(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const conversationId = Number(req.params.conversationId);
      const query = req.query as unknown as ListDirectMessagesQuery;
      const result = await directService.listMessages(Number(req.user.sub), conversationId, query);
      res.json(result);
    } catch (err) {
      next(err);
    }
  }

  /**
   * POST /conversations/:conversationId/messages
   * Criar mensagem na conversa - requer participação
   * Body: CreateDirectMessageInput { content? }
   * Response: 201 Message
   */
  async createMessage(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const conversationId = Number(req.params.conversationId);
      const result = await directService.createMessage(Number(req.user.sub), conversationId, req.body);
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  }

  /**
   * PATCH /conversations/:conversationId/messages/:messageId
   * Editar mensagem própria - requer ser autor
   * Body: UpdateDirectMessageInput { content }
   * Response: 200 Message
   */
  async updateMessage(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const conversationId = Number(req.params.conversationId);
      const messageId = Number(req.params.messageId);
      const result = await directService.updateMessage(
        Number(req.user.sub),
        conversationId,
        messageId,
        req.body.content,
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  }

  /**
   * DELETE /conversations/:conversationId/messages/:messageId
   * Deletar mensagem própria (soft delete) - requer ser autor
   * Response: 204
   */
  async deleteMessage(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const conversationId = Number(req.params.conversationId);
      const messageId = Number(req.params.messageId);
      await directService.deleteMessage(Number(req.user.sub), conversationId, messageId);
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  }

  // ----------------------------------------------------------
  // ATTACHMENTS
  // ----------------------------------------------------------

  /**
   * POST /conversations/:conversationId/messages/:messageId/attachments/presign
   * Gerar presigned URL para upload de anexo - requer ser autor da mensagem
   * Body: AttachmentPresignInput { originalName, mimeType, sizeBytes }
   * Response: 201 { uploadUrl, downloadUrl, key, attachment }
   */
  async createAttachmentPresignedUrl(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const conversationId = Number(req.params.conversationId);
      const messageId = Number(req.params.messageId);
      const result = await directService.createAttachmentPresignedUrl(
        Number(req.user.sub),
        conversationId,
        messageId,
        req.body,
      );
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  }

  /**
   * DELETE /conversations/:conversationId/messages/:messageId/attachments/:attachmentId
   * Remover anexo da mensagem - requer ser autor da mensagem
   * Response: 204
   */
  async deleteAttachment(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const conversationId = Number(req.params.conversationId);
      const messageId = Number(req.params.messageId);
      const attachmentId = Number(req.params.attachmentId);
      await directService.deleteAttachment(Number(req.user.sub), conversationId, messageId, attachmentId);
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  }
}

export const directController = new DirectController();