import { z } from "zod/v4";
import { paginationSchema, idParamSchema } from "./common";

/**
 * Schemas de validação para Admin (Fase 6)
 * Seguem o mesmo padrão da Fase 1, 2, 3, 4, 5
 */

// ============================================================
// ADMIN USERS
// ============================================================

export const adminUserIdParamSchema = z.object({
  id: z.string().regex(/^\d+$/, "ID do usuário deve ser numérico").transform(Number),
});

export const listAdminUsersQuerySchema = paginationSchema.extend({
  search: z.string().trim().max(100).optional(),
  role: z.enum(["STUDENT", "TEACHER", "ADMIN", "SUPER_ADMIN"]).optional(),
  isActive: z.enum(["true", "false"]).optional().transform((v) => v === undefined ? undefined : v === "true"),
  sortBy: z.enum(["createdAt", "name", "email", "updatedAt"]).optional().default("createdAt"),
  sortOrder: z.enum(["asc", "desc"]).optional().default("desc"),
});

export const updateAdminUserSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  email: z.string().email().optional(),
  phone: z.string().trim().max(20).optional(),
  education: z.enum(["ENSINO_FUNDAMENTAL", "ENSINO_MEDIO", "GRADUACAO", "POS_GRADUACAO"]).optional().nullable(),
}).strict();

export const updateUserRolesSchema = z.object({
  roles: z.array(z.enum(["STUDENT", "TEACHER", "ADMIN", "SUPER_ADMIN"])).min(1, "Pelo menos uma role é obrigatória"),
}).strict();

export const toggleUserActiveSchema = z.object({
  isActive: z.boolean(),
}).strict();

// ============================================================
// ADMIN ORGANIZATIONS
// ============================================================

export const adminOrganizationIdParamSchema = z.object({
  id: z.string().regex(/^\d+$/, "ID da organização deve ser numérico").transform(Number),
});

export const listAdminOrganizationsQuerySchema = paginationSchema.extend({
  search: z.string().trim().max(100).optional(),
  visibility: z.enum(["PUBLIC", "PRIVATE"]).optional(),
  isActive: z.enum(["true", "false"]).optional().transform((v) => v === undefined ? undefined : v === "true"),
  sortBy: z.enum(["createdAt", "name", "updatedAt"]).optional().default("createdAt"),
  sortOrder: z.enum(["asc", "desc"]).optional().default("desc"),
});

export const updateAdminOrganizationSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  description: z.string().trim().max(2000).optional().nullable(),
  visibility: z.enum(["PUBLIC", "PRIVATE"]).optional(),
  joinPolicy: z.enum(["OPEN", "APPROVAL", "INVITE_ONLY"]).optional(),
  isActive: z.boolean().optional(), // soft delete via deletedAt no service
}).strict();

// ============================================================
// ADMIN PROJECTS
// ============================================================

export const adminProjectIdParamSchema = z.object({
  id: z.string().regex(/^\d+$/, "ID do projeto deve ser numérico").transform(Number),
});

export const listAdminProjectsQuerySchema = paginationSchema.extend({
  search: z.string().trim().max(100).optional(),
  visibility: z.enum(["PRIVATE", "ORGANIZATION", "PUBLIC"]).optional(),
  sortBy: z.enum(["createdAt", "name", "updatedAt"]).optional().default("createdAt"),
  sortOrder: z.enum(["asc", "desc"]).optional().default("desc"),
});

export const updateAdminProjectSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  description: z.string().trim().max(5000).optional().nullable(),
  visibility: z.enum(["PRIVATE", "ORGANIZATION", "PUBLIC"]).optional(),
  allowContributionRequests: z.boolean().optional(),
  isActive: z.boolean().optional(), // soft delete via deletedAt no service
}).strict();

// ============================================================
// ADMIN STATS / ANALYTICS
// ============================================================

export const adminStatsQuerySchema = z.object({
  period: z.enum(["7d", "30d", "90d", "all"]).optional().default("30d"),
});

// ============================================================
// ADMIN HISTÓRICOS (somente leitura)
// ============================================================

/**
 * Filtro de período compartilhado pelos históricos administrativos.
 * "all" não aplica filtro de data.
 */
export const adminPeriodQuerySchema = z.object({
  period: z.enum(["7d", "30d", "90d", "all"]).optional().default("all"),
});

export const listAdminCommunityMessagesQuerySchema = paginationSchema
  .extend({
    period: z.enum(["7d", "30d", "90d", "all"]).optional().default("all"),
  });

export const listAdminCommunityCallsQuerySchema = paginationSchema
  .extend({
    period: z.enum(["7d", "30d", "90d", "all"]).optional().default("all"),
  });

// ============================================================
// TYPES (inferidos dos schemas)
// ============================================================

export type ListAdminUsersQuery = z.infer<typeof listAdminUsersQuerySchema>;
export type UpdateAdminUserInput = z.infer<typeof updateAdminUserSchema>;
export type UpdateUserRolesInput = z.infer<typeof updateUserRolesSchema>;
export type ToggleUserActiveInput = z.infer<typeof toggleUserActiveSchema>;
export type ListAdminOrganizationsQuery = z.infer<typeof listAdminOrganizationsQuerySchema>;
export type UpdateAdminOrganizationInput = z.infer<typeof updateAdminOrganizationSchema>;
export type ListAdminProjectsQuery = z.infer<typeof listAdminProjectsQuerySchema>;
export type UpdateAdminProjectInput = z.infer<typeof updateAdminProjectSchema>;
export type AdminStatsQuery = z.infer<typeof adminStatsQuerySchema>;
export type ListAdminCommunityMessagesQuery = z.infer<typeof listAdminCommunityMessagesQuerySchema>;
export type ListAdminCommunityCallsQuery = z.infer<typeof listAdminCommunityCallsQuerySchema>;