import { Router } from "express";
import { z } from "zod/v4";
import { requireAuth } from "../middlewares/auth";
import { validateBody, validateParams } from "../middlewares/validate";
import { profileController } from "../controllers/profile.controller";
import {
  updateProfileSchema,
  changePasswordSchema,
  userIdParamSchema,
  avatarPresignSchema,
  bannerPresignSchema,
  notificationPreferencesSchema,
  privacySettingsSchema,
  deleteAccountSchema,
} from "../lib/validators/profile";

const router = Router();

router.use(requireAuth);

// ============================================================
// PROFILE BÁSICO (existente)
// ============================================================

router.get("/me", profileController.getMyProfile);

router.get("/users/:id", validateParams(userIdParamSchema), profileController.getPublicProfile);

router.patch("/me", validateBody(updateProfileSchema), profileController.updateProfile);

router.patch("/me/password", validateBody(changePasswordSchema), profileController.changePassword);

// Soft delete (desativa conta)
router.delete("/me/account/deactivate", profileController.deactivateAccount);

// Hard delete (exclusão definitiva - Fase 5)
router.delete("/me/account", validateBody(deleteAccountSchema), profileController.deleteAccount);

// ============================================================
// FASE 5: AVATAR
// ============================================================

/**
 * POST /profile/me/avatar/presign
 * Gera presigned URL para upload de avatar
 */
router.post("/me/avatar/presign", validateBody(avatarPresignSchema), profileController.createAvatarPresignedUrl);

/**
 * POST /profile/me/avatar
 * Confirma upload do avatar (após upload direto para S3)
 * Body: { storageKey }
 */
router.post("/me/avatar", validateBody(z.object({ storageKey: z.string().min(1) })), profileController.confirmAvatarUpload);

/**
 * DELETE /profile/me/avatar
 * Remove avatar do usuário
 */
router.delete("/me/avatar", profileController.deleteAvatar);

router.post("/me/banner/presign", validateBody(bannerPresignSchema), profileController.createBannerPresignedUrl);
router.post("/me/banner", validateBody(z.object({ storageKey: z.string().min(1) })), profileController.confirmBannerUpload);
router.delete("/me/banner", profileController.deleteBanner);

// ============================================================
// FASE 5: NOTIFICATIONS PREFERENCES
// ============================================================

/**
 * GET /profile/me/notifications
 * Obtém preferências de notificação
 */
router.get("/me/notifications", profileController.getNotificationPreferences);

/**
 * PATCH /profile/me/notifications
 * Atualiza preferências de notificação
 */
router.patch("/me/notifications", validateBody(notificationPreferencesSchema), profileController.updateNotificationPreferences);

// ============================================================
// FASE 5: PRIVACY SETTINGS
// ============================================================

/**
 * GET /profile/me/privacy
 * Obtém configurações de privacidade
 */
router.get("/me/privacy", profileController.getPrivacySettings);

/**
 * PATCH /profile/me/privacy
 * Atualiza configurações de privacidade
 */
router.patch("/me/privacy", validateBody(privacySettingsSchema), profileController.updatePrivacySettings);

export default router;
