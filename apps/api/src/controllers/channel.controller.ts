import type { Request, Response, NextFunction } from "express";
import { channelService } from "../services/channel.service";
import { NotFoundError } from "../lib/errors";

export class ChannelController {
  /**
   * GET /organizations/:id/channels
   * Listar canais da organização
   */
  async listChannels(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const orgId = Number(req.params.id);
      const result = await channelService.listChannels(Number(req.user.sub), orgId);
      res.json({ data: result });
    } catch (err) {
      next(err);
    }
  }

  /**
   * GET /organizations/:id/channels/:channelId
   * Detalhes do canal
   */
  async getChannel(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const channelId = Number(req.params.channelId);
      const result = await channelService.getChannel(Number(req.user.sub), channelId);
      if (!result) {
        res.status(404).json({ error: "NOT_FOUND", message: "Canal não encontrado" });
        return;
      }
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
   * POST /organizations/:id/channels
   * Criar canal (requer CREATE_CHANNELS)
   */
  async createChannel(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const orgId = Number(req.params.id);
      const result = await channelService.createChannel(Number(req.user.sub), orgId, req.body);
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  }

  /**
   * PATCH /organizations/:id/channels/:channelId
   * Atualizar canal (requer MANAGE_CHANNELS)
   */
  async updateChannel(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const orgId = Number(req.params.id);
      const channelId = Number(req.params.channelId);
      const result = await channelService.updateChannel(Number(req.user.sub), orgId, channelId, req.body);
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
   * DELETE /organizations/:id/channels/:channelId
   * Arquivar canal (requer MANAGE_CHANNELS)
   */
  async archiveChannel(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const orgId = Number(req.params.id);
      const channelId = Number(req.params.channelId);
      await channelService.archiveChannel(Number(req.user.sub), orgId, channelId);
      res.status(204).send();
    } catch (err) {
      if (err instanceof NotFoundError) {
        res.status(404).json({ error: "NOT_FOUND", message: err.message });
        return;
      }
      next(err);
    }
  }
}

export const channelController = new ChannelController();