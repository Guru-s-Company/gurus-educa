import { z } from "zod/v4";
import { paginationSchema, idParamSchema } from "./common";

/**
 * Esquemas de validação para Projetos (Fase 3)
 * Seguem o mesmo padrão da Fase 1 e 2 (ex: organization.ts, class.ts)
 */

// ============================================================
// PERMISSÕES DE PROJETO
// ============================================================

export const projectPermissionSchema = z.enum([
  "MANAGE_PROJECT",
  "MANAGE_MEMBERS",
  "INVITE_COLLABORATORS",
  "EDIT_DESCRIPTION",
  "UPLOAD_FILES",
  "DELETE_FILES",
  "MANAGE_VERSIONS",
  "MANAGE_TASKS",
  "REVIEW_CONTRIBUTIONS",
  "PUBLISH_PROJECT",
  "VIEW_HISTORY",
]);

// ============================================================
// PROJECT CRUD
// ============================================================

export const createProjectSchema = z.object({
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(5000).optional().nullable(),
  visibility: z.enum(["PRIVATE", "ORGANIZATION", "PUBLIC"]).optional().default("PRIVATE"),
  allowDownload: z.boolean().optional().default(false),
  allowContributionRequests: z.boolean().optional().default(false),
  organizationId: z.coerce.number().int().positive().optional().nullable(),
}).strict().refine(
  (data) => data.visibility !== "ORGANIZATION" || data.organizationId !== undefined && data.organizationId !== null,
  { message: "Projetos com visibilidade ORGANIZATION devem pertencer a uma organização", path: ["organizationId"] }
);

export const updateProjectSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  description: z.string().trim().max(5000).optional().nullable(),
  visibility: z.enum(["PRIVATE", "ORGANIZATION", "PUBLIC"]).optional(),
  allowDownload: z.boolean().optional(),
  allowContributionRequests: z.boolean().optional(),
}).strict();

export const listProjectsQuerySchema = paginationSchema.extend({
  mine: z.enum(["true", "false"]).optional().transform((value) => value === undefined ? undefined : value === "true"),
  search: z.string().trim().max(100).optional(),
  visibility: z.enum(["PRIVATE", "ORGANIZATION", "PUBLIC"]).optional(),
  organizationId: z.coerce.number().int().positive().optional(),
});

export const projectIdParamSchema = z.object({
  id: z.string().regex(/^\d+$/, "ID do projeto deve ser numérico").transform(Number),
});

export const transferProjectSchema = z.object({
  ownerUserId: z.coerce.number().int().positive(),
}).strict();

// ============================================================
// MEMBERS
// ============================================================

export const listProjectMembersQuerySchema = paginationSchema.extend({
  search: z.string().trim().max(100).optional(),
});

export const projectMemberParamSchema = z.object({
  id: z.string().regex(/^\d+$/, "ID do projeto deve ser numérico").transform(Number),
  memberId: z.string().regex(/^\d+$/, "ID do membro deve ser numérico").transform(Number),
});

export const projectMemberRoleSchema = z.object({
  roleId: z.coerce.number().int().positive(),
  permissionOverrides: z.array(z.object({
    permission: projectPermissionSchema,
    allowed: z.boolean(),
  })).optional(),
}).strict();

export const addProjectMemberSchema = z.object({
  userId: z.coerce.number().int().positive(),
  roleId: z.coerce.number().int().positive().optional(),
}).strict();

// ============================================================
// ROLES
// ============================================================

export const createProjectRoleSchema = z.object({
  name: z.string().trim().min(2).max(50),
  description: z.string().trim().max(500).optional().nullable(),
  isDefault: z.boolean().optional().default(false),
  permissions: z.array(projectPermissionSchema).optional().default([]),
}).strict();

export const updateProjectRoleSchema = z.object({
  name: z.string().trim().min(2).max(50).optional(),
  description: z.string().trim().max(500).optional().nullable(),
  isDefault: z.boolean().optional(),
  permissions: z.array(projectPermissionSchema).optional(),
}).strict();

export const projectRoleParamSchema = z.object({
  id: z.string().regex(/^\d+$/, "ID do projeto deve ser numérico").transform(Number),
  roleId: z.string().regex(/^\d+$/, "ID do cargo deve ser numérico").transform(Number),
});

// ============================================================
// VERSIONS
// ============================================================

export const createProjectVersionSchema = z.object({
  description: z.string().trim().max(2000).optional().nullable(),
}).strict();

export const projectVersionParamSchema = z.object({
  id: z.string().regex(/^\d+$/, "ID do projeto deve ser numérico").transform(Number),
  versionId: z.string().regex(/^\d+$/, "ID da versão deve ser numérico").transform(Number),
});

// ============================================================
// FILES
// ============================================================

export const projectFileParamSchema = z.object({
  id: z.string().regex(/^\d+$/, "ID do projeto deve ser numérico").transform(Number),
  fileId: z.string().regex(/^\d+$/, "ID do arquivo deve ser numérico").transform(Number),
});

export const projectFileUploadSchema = z.object({
  versionId: z.coerce.number().int().positive(),
  originalName: z.string().trim().min(1).max(255),
  mimeType: z.string().trim().min(1).max(255),
  sizeBytes: z.coerce.number().int().positive().max(50 * 1024 * 1024),
  logicalPath: z.string().trim().min(1).max(500),
}).strict();

export const listProjectFilesQuerySchema = paginationSchema.extend({
  current: z.enum(["true", "false"]).optional().transform((value) => value === undefined ? true : value === "true"),
  versionId: z.coerce.number().int().positive().optional(),
});

// ============================================================
// TASKS
// ============================================================

export const projectTaskParamSchema = z.object({
  id: z.string().regex(/^\d+$/, "ID do projeto deve ser numérico").transform(Number),
  taskId: z.string().regex(/^\d+$/, "ID da tarefa deve ser numérico").transform(Number),
});

export const createProjectTaskSchema = z.object({
  title: z.string().trim().min(2).max(200),
  description: z.string().trim().max(5000).optional().nullable(),
  dueAt: z.coerce.date().optional().nullable(),
  assigneeMemberIds: z.array(z.coerce.number().int().positive()).max(50).optional().default([]),
}).strict();

export const updateProjectTaskSchema = z.object({
  title: z.string().trim().min(2).max(200).optional(),
  description: z.string().trim().max(5000).optional().nullable(),
  status: z.enum(["TODO", "IN_PROGRESS", "DONE", "CANCELLED"]).optional(),
  dueAt: z.coerce.date().optional().nullable(),
  assigneeMemberIds: z.array(z.coerce.number().int().positive()).max(50).optional(),
}).strict();

// ============================================================
// CONTRIBUTIONS
// ============================================================

export const createContributionSchema = z.object({
  message: z.string().trim().min(1).max(5000),
}).strict();

export const resolveContributionSchema = z.object({
  status: z.enum(["ACCEPTED", "REJECTED"]),
}).strict();

export const contributionParamSchema = z.object({
  id: z.string().regex(/^\d+$/, "ID do projeto deve ser numérico").transform(Number),
  requestId: z.string().regex(/^\d+$/, "ID da solicitação deve ser numérico").transform(Number),
});

export const contributionAttachmentParamSchema = z.object({
  id: z.string().regex(/^\d+$/, "ID do projeto deve ser numérico").transform(Number),
  requestId: z.string().regex(/^\d+$/, "ID da solicitação deve ser numérico").transform(Number),
  attachmentId: z.string().regex(/^\d+$/, "ID do anexo deve ser numérico").transform(Number),
});

export const contributionListQuerySchema = paginationSchema.extend({
  status: z.enum(["PENDING", "ACCEPTED", "REJECTED", "WITHDRAWN"]).optional(),
});

export const contributionAttachmentSchema = z.object({
  originalName: z.string().trim().min(1).max(255),
  mimeType: z.string().trim().min(1).max(255),
  sizeBytes: z.coerce.number().int().positive().max(50 * 1024 * 1024),
}).strict();

export const createContributionAttachmentSchema = z.object({
  originalName: z.string().trim().min(1).max(255),
  mimeType: z.string().trim().min(1).max(255),
  sizeBytes: z.coerce.number().int().positive().max(50 * 1024 * 1024),
}).strict();

// ============================================================
// HISTORY / EVENTS
// ============================================================

export const projectHistoryQuerySchema = paginationSchema;

// ============================================================
// TYPES (inferidos dos schemas)
// ============================================================

export type CreateProjectInput = z.infer<typeof createProjectSchema>;
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;
export type ListProjectsQuery = z.infer<typeof listProjectsQuerySchema>;
export type CreateProjectRoleInput = z.infer<typeof createProjectRoleSchema>;
export type UpdateProjectRoleInput = z.infer<typeof updateProjectRoleSchema>;
export type CreateProjectTaskInput = z.infer<typeof createProjectTaskSchema>;
export type UpdateProjectTaskInput = z.infer<typeof updateProjectTaskSchema>;
export type CreateContributionInput = z.infer<typeof createContributionSchema>;
export type ResolveContributionInput = z.infer<typeof resolveContributionSchema>;
export type ContributionListQuery = z.infer<typeof contributionListQuerySchema>;
export type CreateContributionAttachmentInput = z.infer<typeof createContributionAttachmentSchema>;
export type CreateProjectVersionInput = z.infer<typeof createProjectVersionSchema>;
export type ProjectFileUploadInput = z.infer<typeof projectFileUploadSchema>;
