import { z } from "zod/v4";
import { paginationSchema, idParamSchema } from "./common";

/**
 * Schemas de validação para Organizações (Fase 2)
 * Seguem o mesmo padrão da Fase 1 (ex: class.ts, subject.ts)
 */

// ============================================================
// ORGANIZATION
// ============================================================

export const createOrganizationSchema = z.object({
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(2000).optional().nullable(),
  tags: z.array(z.string().trim().min(1).max(30)).max(20).optional().default([]),
  visibility: z.enum(["PUBLIC", "PRIVATE"]).optional().default("PRIVATE"),
  joinPolicy: z.enum(["OPEN", "APPROVAL", "INVITE_ONLY"]).optional().default("INVITE_ONLY"),
  contextEnrollmentId: z.coerce.number().int().positive().optional().nullable(),
}).strict();

export const updateOrganizationSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  description: z.string().trim().max(2000).optional().nullable(),
  tags: z.array(z.string().trim().min(1).max(30)).max(20).optional(),
  visibility: z.enum(["PUBLIC", "PRIVATE"]).optional(),
  joinPolicy: z.enum(["OPEN", "APPROVAL", "INVITE_ONLY"]).optional(),
  ownerId: z.coerce.number().int().positive().optional(),
}).strict();

export const listOrganizationsQuerySchema = paginationSchema.extend({
  mine: z.enum(["true", "false"]).optional().transform((v) => v === undefined ? undefined : v === "true"),
  search: z.string().trim().max(100).optional(),
  visibility: z.enum(["PUBLIC", "PRIVATE"]).optional(),
});

export const organizationIdParamSchema = z.object({
  id: z.string().regex(/^\d+$/, "ID deve ser numérico").transform(Number),
});

// ============================================================
// MEMBERS
// ============================================================

export const memberIdParamSchema = z.object({
  id: z.string().regex(/^\d+$/, "ID da organização deve ser numérico").transform(Number),
  memberId: z.string().regex(/^\d+$/, "ID do membro deve ser numérico").transform(Number),
});

export const memberRoleSchema = z.object({
  roleId: z.coerce.number().int().positive(),
}).strict();

export const listMembersQuerySchema = paginationSchema.extend({
  search: z.string().trim().max(100).optional(),
});

// ============================================================
// ROLES
// ============================================================

export const roleIdParamSchema = z.object({
  id: z.string().regex(/^\d+$/, "ID da organização deve ser numérico").transform(Number),
  roleId: z.string().regex(/^\d+$/, "ID do cargo deve ser numérico").transform(Number),
});

export const createRoleSchema = z.object({
  name: z.string().trim().min(2).max(50),
  description: z.string().trim().max(500).optional().nullable(),
  isDefault: z.boolean().optional().default(false),
  permissions: z.array(z.string().min(1)).optional(),
}).strict();

export const updateRoleSchema = z.object({
  name: z.string().trim().min(2).max(50).optional(),
  description: z.string().trim().max(500).optional().nullable(),
  isDefault: z.boolean().optional(),
  permissions: z.array(z.string().min(1)).optional(),
}).strict();

// ============================================================
// INVITES
// ============================================================

export const inviteIdParamSchema = z.object({
  id: z.string().regex(/^\d+$/, "ID da organização deve ser numérico").transform(Number),
  inviteId: z.string().regex(/^\d+$/, "ID do convite deve ser numérico").transform(Number),
});

export const createInviteSchema = z.object({
  targetUserId: z.coerce.number().int().positive().optional(),
  targetEmail: z.string().email().optional(),
  maxUses: z.coerce.number().int().min(1).optional(),
  expiresAt: z.coerce.date().optional(),
}).strict();

export const acceptInviteSchema = z.object({
  token: z.string().trim().min(10).max(500),
}).strict();

export const validateInviteParamSchema = z.object({
  token: z.string().regex(/^[a-f0-9]{64}$/, "Token inválido"),
});

// ============================================================
// JOIN REQUESTS
// ============================================================

export const joinOrganizationSchema = z.object({
  message: z.string().trim().max(1000).optional(),
}).strict();

export const joinRequestIdParamSchema = z.object({
  id: z.string().regex(/^\d+$/, "ID da organização deve ser numérico").transform(Number),
  requestId: z.string().regex(/^\d+$/, "ID da solicitação deve ser numérico").transform(Number),
});

export const resolveJoinRequestSchema = z.object({
  approved: z.boolean(),
  roleId: z.coerce.number().int().positive().optional(),
}).strict();

// ============================================================
// CHANNELS
// ============================================================

export const channelIdParamSchema = z.object({
  id: z.string().regex(/^\d+$/, "ID da organização deve ser numérico").transform(Number),
  channelId: z.string().regex(/^\d+$/, "ID do canal deve ser numérico").transform(Number),
});

export const createChannelSchema = z.object({
  name: z.string().trim().min(2).max(50).regex(/^[a-z0-9-]+$/, "Use apenas letras minúsculas, números e hífen"),
  description: z.string().trim().max(500).optional().nullable(),
  isPrivate: z.boolean().optional().default(false),
  rolePermissions: z.array(z.object({
    roleId: z.coerce.number().int().positive(),
    permission: z.enum(["VIEW_CHANNEL", "SEND_MESSAGES", "ATTACH_FILES", "MANAGE_CHANNEL"]),
    allowed: z.boolean(),
  })).optional(),
}).strict();

export const updateChannelSchema = z.object({
  name: z.string().trim().min(2).max(50).regex(/^[a-z0-9-]+$/).optional(),
  description: z.string().trim().max(500).optional().nullable(),
  isPrivate: z.boolean().optional(),
  archived: z.boolean().optional(),
}).strict();

// ============================================================
// MESSAGES
// ============================================================

export const messageIdParamSchema = z.object({
  id: z.string().regex(/^\d+$/, "ID da organização deve ser numérico").transform(Number),
  channelId: z.string().regex(/^\d+$/, "ID do canal deve ser numérico").transform(Number),
  messageId: z.string().regex(/^\d+$/, "ID da mensagem deve ser numérico").transform(Number),
});

export const createMessageSchema = z.object({
  content: z.string().trim().max(10000).optional().nullable(),
  mentionUserIds: z.array(z.coerce.number().int().positive()).max(100).optional(),
}).refine((value) => Boolean(value.content?.trim()) || (value.mentionUserIds?.length ?? 0) > 0, {
  message: "Informe o conteúdo ou mencione usuários",
}).strict();

export const updateMessageSchema = z.object({
  content: z.string().trim().min(1).max(10000),
}).strict();

export const messageListQuerySchema = paginationSchema.extend({
  before: z.coerce.number().int().positive().optional(),
  after: z.coerce.number().int().positive().optional(),
  includeDeleted: z.enum(["true", "false"]).optional(),
});

export const recentMessagesQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).optional().default(10),
});

// ============================================================
// ATTACHMENTS
// ============================================================

export const attachmentIdParamSchema = z.object({
  id: z.string().regex(/^\d+$/, "ID da organização deve ser numérico").transform(Number),
  channelId: z.string().regex(/^\d+$/, "ID do canal deve ser numérico").transform(Number),
  messageId: z.string().regex(/^\d+$/, "ID da mensagem deve ser numérico").transform(Number),
  attachmentId: z.string().regex(/^\d+$/, "ID do anexo deve ser numérico").transform(Number),
});

export const attachmentPresignSchema = z.object({
  originalName: z.string().trim().min(1).max(255),
  mimeType: z.string().trim().min(1).max(255),
  sizeBytes: z.coerce.number().int().positive().max(50 * 1024 * 1024),
}).strict();

// ============================================================
// ORGANIZATION TASKS
// ============================================================

export const organizationTaskIdParamSchema = z.object({
  id: z.string().regex(/^\d+$/, "ID da organização deve ser numérico").transform(Number),
  taskId: z.string().regex(/^\d+$/, "ID da tarefa deve ser numérico").transform(Number),
});

export const createOrganizationTaskSchema = z.object({
  title: z.string().trim().min(2).max(200),
  description: z.string().trim().max(5000).optional().nullable(),
  dueAt: z.coerce.date().optional().nullable(),
  assigneeMemberIds: z.array(z.coerce.number().int().positive()).max(50).optional().default([]),
}).strict();

export const updateOrganizationTaskSchema = z.object({
  title: z.string().trim().min(2).max(200).optional(),
  description: z.string().trim().max(5000).optional().nullable(),
  status: z.enum(["TODO", "IN_PROGRESS", "DONE", "CANCELLED"]).optional(),
  dueAt: z.coerce.date().optional().nullable(),
  assigneeMemberIds: z.array(z.coerce.number().int().positive()).max(50).optional(),
}).strict();

export const listOrganizationTasksQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
  sortBy: z.enum(["createdAt", "updatedAt", "dueAt", "title"]).optional().default("createdAt"),
  sortOrder: z.enum(["asc", "desc"]).optional().default("desc"),
  status: z.enum(["TODO", "IN_PROGRESS", "DONE", "CANCELLED", "all"]).optional().default("all"),
  assigneeMemberId: z.coerce.number().int().positive().optional(),
}).strict();

// ============================================================
// ORGANIZATION EVENTS (History/Logs)
// ============================================================

export const listOrganizationEventsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
  sortBy: z.enum(["createdAt"]).optional().default("createdAt"),
  sortOrder: z.enum(["asc", "desc"]).optional().default("desc"),
  eventType: z.string().trim().max(100).optional(),
  actorMemberId: z.coerce.number().int().positive().optional(),
}).strict();

// ============================================================
// TYPES (inferidos dos schemas)
// ============================================================

export type CreateOrganizationInput = z.infer<typeof createOrganizationSchema>;
export type UpdateOrganizationInput = z.infer<typeof updateOrganizationSchema>;
export type ListOrganizationsQuery = z.infer<typeof listOrganizationsQuerySchema>;
export type CreateRoleInput = z.infer<typeof createRoleSchema>;
export type UpdateRoleInput = z.infer<typeof updateRoleSchema>;
export type CreateInviteInput = z.infer<typeof createInviteSchema>;
export type ListMembersQuery = z.infer<typeof listMembersQuerySchema>;
export type CreateOrganizationTaskInput = z.infer<typeof createOrganizationTaskSchema>;
export type UpdateOrganizationTaskInput = z.infer<typeof updateOrganizationTaskSchema>;
export type ListOrganizationTasksQuery = z.infer<typeof listOrganizationTasksQuerySchema>;
export type ListOrganizationEventsQuery = z.infer<typeof listOrganizationEventsQuerySchema>;