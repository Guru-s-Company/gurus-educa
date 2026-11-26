import type { Request, Response, NextFunction } from "express";
import { messageService } from "../services/message.service";
import { NotFoundError } from "../lib/errors";
import type { ListMembersQuery } from "../lib/validators/organization";

export class MessageController {
  /**
   * GET /organizations/:id/channels/:channelId/messages
   * Listar mensagens do canal
   */
  async listMessages(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const channelId = Number(req.params.channelId);
      const query = req.query as unknown as {
        page: number;
        limit: number;
        before?: number;
        after?: number;
        includeDeleted?: string;
      };
      const result = await messageService.listMessages(Number(req.user.sub), channelId, query);
      res.json(result);
    } catch (err) {
      next(err);
    }
  }

  /**
   * POST /organizations/:id/channels/:channelId/messages
   * Criar mensagem no canal (requer SEND_MESSAGES)
   */
  async createMessage(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const channelId = Number(req.params.channelId);
      const result = await messageService.createMessage(Number(req.user.sub), channelId, req.body);
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  }

  /**
   * PATCH /organizations/:id/channels/:channelId/messages/:messageId
   * Editar mensagem própria (ou com MANAGE_MESSAGES)
   */
  async updateMessage(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const channelId = Number(req.params.channelId);
      const messageId = Number(req.params.messageId);
      const result = await messageService.updateMessage(Number(req.user.sub), channelId, messageId, req.body.content);
      res.json(result);
    } catch (err) {
      if (err instanceof NotFoundError) {
        res.status(404).json({ error: "NOT_FOUND", message: err.message });
        return;
      }
      next(err);
    }
  }

  /**
   * DELETE /organizations/:id/channels/:channelId/messages/:messageId
   * Deletar mensagem própria (ou com MANAGE_MESSAGES)
   */
  async deleteMessage(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const channelId = Number(req.params.channelId);
      const messageId = Number(req.params.messageId);
      await messageService.deleteMessage(Number(req.user.sub), channelId, messageId);
      res.status(204).send();
    } catch (err) {
      if (err instanceof NotFoundError) {
        res.status(404).json({ error: "NOT_FOUND", message: err.message });
        return;
      }
      next(err);
    }
  }

  /**
   * POST /organizations/:id/channels/:channelId/messages/:messageId/attachments/presign
   * Gerar presigned URL para upload de anexo (requer SEND_MESSAGES + ATTACH_FILES)
   */
  async createAttachment(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const channelId = Number(req.params.channelId);
      const messageId = Number(req.params.messageId);
      const result = await messageService.createAttachmentPresignedUrl(Number(req.user.sub), channelId, messageId, req.body);
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  }

  /**
   * DELETE /organizations/:id/channels/:channelId/messages/:messageId/attachments/:attachmentId
   * Remover anexo (autor da mensagem ou owner)
   */
  async deleteAttachment(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const channelId = Number(req.params.channelId);
      const messageId = Number(req.params.messageId);
      const attachmentId = Number(req.params.attachmentId);
      await messageService.deleteAttachment(Number(req.user.sub), channelId, messageId, attachmentId);
      res.status(204).send();
    } catch (err) {
      if (err instanceof NotFoundError) {
        res.status(404).json({ error: "NOT_FOUND", message: err.message });
        return;
      }
      next(err);
    }
  }

  /**
   * GET /messages/recent
   * Mensagens recentes das organizações do usuário (dashboard)
   * Respeita privacidade de canais
   */
  async recentMessages(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const limit = Number(req.query.limit ?? 10);
      const result = await messageService.recentMessages(Number(req.user.sub), limit);
      res.json({ messages: result });
    } catch (err) {
      next(err);
    }
  }
}

export const messageController = new MessageController();