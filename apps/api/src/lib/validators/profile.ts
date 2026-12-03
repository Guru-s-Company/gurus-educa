import { z } from "zod/v4";

export const updateProfileSchema = z.object({
  fullName: z
    .string("Nome completo é obrigatório")
    .min(2, "Nome deve ter pelo menos 2 caracteres")
    .max(120, "Nome deve ter no máximo 120 caracteres")
    .regex(/^[\p{L}\s'-]+$/u, "Nome contém caracteres inválidos")
    .optional(),
  phone: z
    .string("Telefone é obrigatório")
    .min(10, "Telefone deve ter pelo menos 10 dígitos")
    .max(11, "Telefone deve ter no máximo 11 dígitos")
    .regex(/^\d+$/, "Telefone deve conter apenas números")
    .optional(),
  education: z
    .enum(["ensino-fundamental", "ensino-medio", "graduacao", "pos-graduacao"], "Escolaridade inválida")
    .optional(),
  // Fase 5: Configurações de perfil
  timezone: z.string().min(1).max(50).optional(),
  language: z.string().min(2).max(10).optional(),
}).strict();

export const changePasswordSchema = z.object({
  currentPassword: z.string("Senha atual é obrigatória").min(1, "Senha atual é obrigatória"),
  newPassword: z
    .string("Nova senha é obrigatória")
    .min(8, "Senha deve ter pelo menos 8 caracteres")
    .max(128, "Senha deve ter no máximo 128 caracteres")
    .regex(/[A-Z]/, "Senha deve conter pelo menos uma letra maiúscula")
    .regex(/[a-z]/, "Senha deve conter pelo menos uma letra minúscula")
    .regex(/[0-9]/, "Senha deve conter pelo menos um número")
    .regex(/[^A-Za-z0-9]/, "Senha deve conter pelo menos um caractere especial"),
  confirmNewPassword: z.string("Confirmação de senha é obrigatória"),
}).refine((data) => data.newPassword === data.confirmNewPassword, {
  message: "Senhas não coincidem",
  path: ["confirmNewPassword"],
});

export const userIdParamSchema = z.object({
  id: z.string().regex(/^\d+$/, "ID deve ser numérico").transform(Number),
});

// ============================================================
// FASE 5: Profile Avançado
// ============================================================

// Avatar upload presign
export const avatarPresignSchema = z.object({
  originalName: z.string().trim().min(1).max(255),
  mimeType: z.string().trim().min(1).max(255),
  sizeBytes: z.coerce.number().int().positive().max(5 * 1024 * 1024), // 5MB max para avatar
}).strict();

export const bannerPresignSchema = z.object({
  originalName: z.string().trim().min(1).max(255),
  mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]),
  sizeBytes: z.coerce.number().int().positive().max(8 * 1024 * 1024),
}).strict();

// Notifications preferences
export const notificationPreferencesSchema = z.object({
  // Email notifications
  emailOnMessage: z.boolean().optional(),
  emailOnMention: z.boolean().optional(),
  emailOnActivity: z.boolean().optional(),
  emailOnSubmission: z.boolean().optional(),
  emailOnGrade: z.boolean().optional(),
  emailOnInvite: z.boolean().optional(),
  emailOnProjectUpdate: z.boolean().optional(),
  emailWeeklyDigest: z.boolean().optional(),
  // In-app notifications (browser push)
  pushOnMessage: z.boolean().optional(),
  pushOnMention: z.boolean().optional(),
  pushOnActivity: z.boolean().optional(),
  pushOnSubmission: z.boolean().optional(),
  pushOnGrade: z.boolean().optional(),
  pushOnInvite: z.boolean().optional(),
  pushOnProjectUpdate: z.boolean().optional(),
}).strict().partial();

// Privacy settings
export const privacySettingsSchema = z.object({
  profileVisibility: z.enum(["public", "organization", "private"]).optional(),
  showEmail: z.boolean().optional(),
  showPhone: z.boolean().optional(),
  showEducation: z.boolean().optional(),
  showOnlineStatus: z.boolean().optional(),
  allowDirectMessages: z.enum(["everyone", "organization", "none"]).optional(),
  showInDirectory: z.boolean().optional(),
}).strict().partial();

// Account deletion confirmation
export const deleteAccountSchema = z.object({
  password: z.string().min(1, "Senha é obrigatória para confirmar exclusão"),
  confirm: z
    .boolean()
    .refine((val) => val === true, { message: "Você deve confirmar a exclusão" }),
}).strict();

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export type UserIdParam = z.infer<typeof userIdParamSchema>;
export type AvatarPresignInput = z.infer<typeof avatarPresignSchema>;
export type BannerPresignInput = z.infer<typeof bannerPresignSchema>;
export type NotificationPreferencesInput = z.infer<typeof notificationPreferencesSchema>;
export type PrivacySettingsInput = z.infer<typeof privacySettingsSchema>;
export type DeleteAccountInput = z.infer<typeof deleteAccountSchema>;
