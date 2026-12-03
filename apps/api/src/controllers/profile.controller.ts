import type { Request, Response, NextFunction } from "express";
import { profileService } from "../services/profile.service";
import { NotFoundError } from "../lib/errors";
import type {
  AvatarPresignInput,
  BannerPresignInput,
  NotificationPreferencesInput,
  PrivacySettingsInput,
  DeleteAccountInput,
} from "../lib/validators/profile";

export class ProfileController {
  async getMyProfile(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const profile = await profileService.getMyProfile(Number(req.user.sub));
      res.json({ profile });
    } catch (err) {
      next(err);
    }
  }

  async getPublicProfile(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = Number(req.params.id);
      const profile = await profileService.getPublicProfile(userId);
      res.json({ profile });
    } catch (err) {
      if (err instanceof NotFoundError) {
        res.status(404).json({ error: "NOT_FOUND", message: err.message });
        return;
      }
      next(err);
    }
  }

  async updateProfile(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const profile = await profileService.updateProfile(Number(req.user.sub), req.body);
      res.json({ profile });
    } catch (err) {
      next(err);
    }
  }

  async changePassword(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      await profileService.changePassword(Number(req.user.sub), req.body);
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  }

  async deactivateAccount(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      await profileService.deactivateAccount(Number(req.user.sub));
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  }

  // ----------------------------------------------------------
  // FASE 5: AVATAR
  // ----------------------------------------------------------

  /**
   * POST /profile/me/avatar/presign
   * Gera presigned URL para upload de avatar
   * Body: { originalName, mimeType, sizeBytes }
   * Response: 201 { uploadUrl, downloadUrl, key }
   */
  async createAvatarPresignedUrl(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const result = await profileService.createAvatarPresignedUrl(Number(req.user.sub), req.body);
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  }

  /**
   * POST /profile/me/avatar
   * Confirma upload do avatar e atualiza o usuário
   * Body: { storageKey }
   * Response: 200 { profile }
   */
  async confirmAvatarUpload(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const { storageKey } = req.body as { storageKey: string };
      if (!storageKey) {
        res.status(400).json({ error: "VALIDATION_ERROR", message: "storageKey é obrigatório" });
        return;
      }
      const profile = await profileService.confirmAvatarUpload(Number(req.user.sub), storageKey);
      res.json({ profile });
    } catch (err) {
      next(err);
    }
  }

  /**
   * DELETE /profile/me/avatar
   * Remove avatar do usuário
   * Response: 200 { profile }
   */
  async deleteAvatar(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const profile = await profileService.deleteAvatar(Number(req.user.sub));
      res.json({ profile });
    } catch (err) {
      next(err);
    }
  }

  async createBannerPresignedUrl(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) { res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" }); return; }
      const result = await profileService.createBannerPresignedUrl(Number(req.user.sub), req.body as BannerPresignInput);
      res.status(201).json(result);
    } catch (err) { next(err); }
  }

  async confirmBannerUpload(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) { res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" }); return; }
      const profile = await profileService.confirmBannerUpload(Number(req.user.sub), req.body.storageKey);
      res.json({ profile });
    } catch (err) { next(err); }
  }

  async deleteBanner(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) { res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" }); return; }
      const profile = await profileService.deleteBanner(Number(req.user.sub));
      res.json({ profile });
    } catch (err) { next(err); }
  }

  // ----------------------------------------------------------
  // FASE 5: NOTIFICATIONS PREFERENCES
  // ----------------------------------------------------------

  /**
   * GET /profile/me/notifications
   * Obtém preferências de notificação
   * Response: 200 { preferences }
   */
  async getNotificationPreferences(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const preferences = await profileService.getNotificationPreferences(Number(req.user.sub));
      res.json({ preferences });
    } catch (err) {
      next(err);
    }
  }

  /**
   * PATCH /profile/me/notifications
   * Atualiza preferências de notificação
   * Body: NotificationPreferencesInput
   * Response: 200 { preferences }
   */
  async updateNotificationPreferences(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const preferences = await profileService.updateNotificationPreferences(Number(req.user.sub), req.body);
      res.json({ preferences });
    } catch (err) {
      next(err);
    }
  }

  // ----------------------------------------------------------
  // FASE 5: PRIVACY SETTINGS
  // ----------------------------------------------------------

  /**
   * GET /profile/me/privacy
   * Obtém configurações de privacidade
   * Response: 200 { settings }
   */
  async getPrivacySettings(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const settings = await profileService.getPrivacySettings(Number(req.user.sub));
      res.json({ settings });
    } catch (err) {
      next(err);
    }
  }

  /**
   * PATCH /profile/me/privacy
   * Atualiza configurações de privacidade
   * Body: PrivacySettingsInput
   * Response: 200 { settings }
   */
  async updatePrivacySettings(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const settings = await profileService.updatePrivacySettings(Number(req.user.sub), req.body);
      res.json({ settings });
    } catch (err) {
      next(err);
    }
  }

  // ----------------------------------------------------------
  // FASE 5: DELETE ACCOUNT (hard delete)
  // ----------------------------------------------------------

  /**
   * DELETE /profile/me/account
   * Exclusão definitiva da conta (hard delete)
   * Body: { password, confirm: true }
   * Response: 204
   */
  async deleteAccount(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      await profileService.deleteAccount(Number(req.user.sub), req.body);
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  }
}

export const profileController = new ProfileController();
