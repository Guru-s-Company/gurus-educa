import { Router, type Request, type Response, type NextFunction } from "express";
import { requireAuth } from "../middlewares/auth";
import { attachPermissionHelpers } from "../middlewares/permissions";
import { validateBody, validateParams, validateQuery } from "../middlewares/validate";
import { directController } from "../controllers/direct.controller";
import {
  attachmentIdParamSchema,
  attachmentPresignSchema,
  conversationIdParamSchema,
  conversationIdOnlyParamSchema,
  createConversationSchema,
  createDirectMessageSchema,
  listDirectMessagesQuerySchema,
  messageIdParamSchema,
  searchDirectUsersQuerySchema,
  updateDirectMessageSchema,
} from "../lib/validators/direct";
import { ForbiddenError, NotFoundError } from "../lib/errors";
import { prisma } from "../lib/prisma";

const router = Router();

/**
 * Middleware: exige que usuário participe da conversa
 * Verifica se o usuário é userA ou userB da conversa
 */
export async function requireConversationParticipation(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const conversationId = Number(req.params.conversationId ?? req.params.id);
    if (!conversationId || isNaN(conversationId)) {
      throw new ForbiddenError("ID da conversa inválido");
    }

    const userId = Number(req.user!.sub);

    const conversation = await prisma.directConversation.findUnique({
      where: { id: conversationId },
      select: { userAId: true, userBId: true },
    });

    if (!conversation) {
      throw new NotFoundError("Conversa", conversationId);
    }

    if (conversation.userAId !== userId && conversation.userBId !== userId) {
      throw new ForbiddenError("Você não participa desta conversa");
    }

    next();
  } catch (err) {
    next(err);
  }
}

/**
 * Middleware: exige que usuário seja autor da mensagem
 * Verifica se o usuário é o authorId da mensagem
 */
export async function requireMessageAuthorship(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const messageId = Number(req.params.messageId);
    if (!messageId || isNaN(messageId)) {
      throw new ForbiddenError("ID da mensagem inválido");
    }

    const userId = Number(req.user!.sub);

    const message = await prisma.directMessage.findUnique({
      where: { id: messageId },
      select: { authorId: true, conversationId: true },
    });

    if (!message) {
      throw new NotFoundError("Mensagem", messageId);
    }

    if (message.authorId !== userId) {
      throw new ForbiddenError("Você só pode modificar suas próprias mensagens");
    }

    next();
  } catch (err) {
    next(err);
  }
}

/**
 * Middleware: exige que usuário seja autor da mensagem (para anexos)
 * Verifica se o usuário é o authorId da mensagem à qual o anexo pertence
 */
export async function requireMessageAuthorshipForAttachment(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const attachmentId = Number(req.params.attachmentId);
    if (!attachmentId || isNaN(attachmentId)) {
      throw new ForbiddenError("ID do anexo inválido");
    }

    const userId = Number(req.user!.sub);

    const attachment = await prisma.directMessageAttachment.findUnique({
      where: { id: attachmentId },
      include: { message: { select: { authorId: true } } },
    });

    if (!attachment) {
      throw new NotFoundError("Anexo", attachmentId);
    }

    if (attachment.message.authorId !== userId) {
      throw new ForbiddenError("Você só pode remover anexos de suas próprias mensagens");
    }

    next();
  } catch (err) {
    next(err);
  }
}

/**
 * Todas as rotas exigem autenticação
 * attachPermissionHelpers anexa helpers (canManageClass, isOrgMember, etc.) ao req
 * Não precisamos de canManageConversation ou isConversationParticipant pois a lógica é simples (1:1)
 */
router.use(requireAuth);
router.use(attachPermissionHelpers);

// ============================================================
// CONVERSATIONS (flat - não aninhadas)
// ============================================================

/**
 * POST /conversations
 * Iniciar ou buscar conversa existente com outro usuário
 * Body: CreateConversationInput { targetUserId }
 * Response: 201 ConversationWithOtherUser
 */
router.post("/", validateBody(createConversationSchema), directController.createConversation);

/**
 * GET /conversations
 * Listar conversas do usuário autenticado
 * Query: page, limit
 * Response: 200 { data: ConversationWithOtherUser[], pagination }
 */
router.get("/", validateQuery(listDirectMessagesQuerySchema), directController.listConversations);

/**
 * GET /conversations/users?search=nome
 * Pesquisa usuários respeitando as preferências de privacidade.
 */
router.get(
  "/users",
  validateQuery(searchDirectUsersQuerySchema),
  directController.searchUsers,
);

/**
 * GET /conversations/:id
 * Detalhes de uma conversa - requer participação
 * Params: conversationId
 * Response: 200 ConversationWithOtherUser
 */
router.get("/:id", validateParams(conversationIdParamSchema), requireConversationParticipation, directController.getConversation);

/**
 * POST /conversations/:conversationId/calls/token
 * Emitir token LiveKit temporário para um participante da conversa.
 */
router.post(
  "/:conversationId/calls/token",
  validateParams(conversationIdOnlyParamSchema),
  requireConversationParticipation,
  directController.createCallToken,
);

// ============================================================
// MESSAGES (nested under conversation)
// ============================================================

/**
 * GET /conversations/:conversationId/messages
 * Listar mensagens da conversa - requer participação
 * Query: ListDirectMessagesQuery (page, limit, before, after, includeDeleted)
 * Response: 200 { data: Message[], pagination }
 */
router.get(
  "/:conversationId/messages",
  validateParams(conversationIdOnlyParamSchema),
  validateQuery(listDirectMessagesQuerySchema),
  requireConversationParticipation,
  directController.listMessages
);

/**
 * POST /conversations/:conversationId/messages
 * Criar mensagem na conversa - requer participação
 * Body: CreateDirectMessageInput { content? }
 * Response: 201 Message
 */
router.post(
  "/:conversationId/messages",
  validateParams(conversationIdOnlyParamSchema),
  validateBody(createDirectMessageSchema),
  requireConversationParticipation,
  directController.createMessage
);

/**
 * PATCH /conversations/:conversationId/messages/:messageId
 * Editar mensagem própria - requer ser autor
 * Body: UpdateDirectMessageInput { content }
 * Response: 200 Message
 */
router.patch(
  "/:conversationId/messages/:messageId",
  validateParams(messageIdParamSchema),
  validateBody(updateDirectMessageSchema),
  requireConversationParticipation,
  requireMessageAuthorship,
  directController.updateMessage
);

/**
 * DELETE /conversations/:conversationId/messages/:messageId
 * Deletar mensagem própria (soft delete) - requer ser autor
 * Response: 204
 */
router.delete(
  "/:conversationId/messages/:messageId",
  validateParams(messageIdParamSchema),
  requireConversationParticipation,
  requireMessageAuthorship,
  directController.deleteMessage
);

// ============================================================
// ATTACHMENTS (nested under conversation > message)
// ============================================================

/**
 * POST /conversations/:conversationId/messages/:messageId/attachments/presign
 * Gerar presigned URL para upload de anexo - requer ser autor da mensagem
 * Body: AttachmentPresignInput { originalName, mimeType, sizeBytes }
 * Response: 201 { uploadUrl, downloadUrl, key, attachment }
 */
router.post(
  "/:conversationId/messages/:messageId/attachments/presign",
  validateParams(messageIdParamSchema),
  validateBody(attachmentPresignSchema),
  requireConversationParticipation,
  requireMessageAuthorship,
  directController.createAttachmentPresignedUrl
);

/**
 * DELETE /conversations/:conversationId/messages/:messageId/attachments/:attachmentId
 * Remover anexo da mensagem - requer ser autor da mensagem
 * Response: 204
 */
router.delete(
  "/:conversationId/messages/:messageId/attachments/:attachmentId",
  validateParams(attachmentIdParamSchema),
  requireConversationParticipation,
  requireMessageAuthorshipForAttachment,
  directController.deleteAttachment
);

export default router;