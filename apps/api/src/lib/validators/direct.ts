import { z } from "zod/v4";
import { paginationSchema, idParamSchema } from "./common";

/**
 * Schemas de validação para Direct Messages (Fase 4)
 * Seguem o mesmo padrão da Fase 1, 2 e 3 (ex: organization.ts, project.ts)
 */

// ============================================================
// CONVERSATIONS
// ============================================================

export const conversationIdParamSchema = z.object({
  id: z.string().regex(/^\d+$/, "ID da conversa deve ser numérico").transform(Number),
});

// Schema para rotas que precisam apenas do conversationId (ex: POST /messages)
export const conversationIdOnlyParamSchema = z.object({
  conversationId: z.string().regex(/^\d+$/, "ID da conversa deve ser numérico").transform(Number),
});

export const createConversationSchema = z.object({
  targetUserId: z.coerce.number().int().positive(),
}).strict();

export const searchDirectUsersQuerySchema = z.object({
  search: z.string().trim().min(2).max(100),
}).strict();

// ============================================================
// MESSAGES
// ============================================================

export const messageIdParamSchema = z.object({
  conversationId: z.string().regex(/^\d+$/, "ID da conversa deve ser numérico").transform(Number),
  messageId: z.string().regex(/^\d+$/, "ID da mensagem deve ser numérico").transform(Number),
});

export const createDirectMessageSchema = z.object({
  content: z.string().trim().max(10000).optional().nullable(),
  hasAttachment: z.boolean().optional().default(false),
}).refine((value) => Boolean(value.content?.trim()) || value.hasAttachment, {
  message: "Informe um conteúdo ou anexe um arquivo",
}).strict();

export const updateDirectMessageSchema = z.object({
  content: z.string().trim().min(1).max(10000),
}).strict();

export const listDirectMessagesQuerySchema = paginationSchema.extend({
  before: z.coerce.number().int().positive().optional(),
  after: z.coerce.number().int().positive().optional(),
  includeDeleted: z.enum(["true", "false"]).optional(),
});

// ============================================================
// ATTACHMENTS
// ============================================================

export const attachmentIdParamSchema = z.object({
  conversationId: z.string().regex(/^\d+$/, "ID da conversa deve ser numérico").transform(Number),
  messageId: z.string().regex(/^\d+$/, "ID da mensagem deve ser numérico").transform(Number),
  attachmentId: z.string().regex(/^\d+$/, "ID do anexo deve ser numérico").transform(Number),
});

export const attachmentPresignSchema = z.object({
  originalName: z.string().trim().min(1).max(255),
  mimeType: z.string().trim().min(1).max(255),
  sizeBytes: z.coerce.number().int().positive().max(50 * 1024 * 1024),
}).strict();

// ============================================================
// TYPES (inferidos dos schemas)
// ============================================================

export type CreateConversationInput = z.infer<typeof createConversationSchema>;
export type SearchDirectUsersQuery = z.infer<typeof searchDirectUsersQuerySchema>;
export type CreateDirectMessageInput = z.infer<typeof createDirectMessageSchema>;
export type UpdateDirectMessageInput = z.infer<typeof updateDirectMessageSchema>;
export type ListDirectMessagesQuery = z.infer<typeof listDirectMessagesQuerySchema>;