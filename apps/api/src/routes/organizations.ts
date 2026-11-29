import { Router } from "express";
import { z } from "zod/v4";
import { requireAuth } from "../middlewares/auth";
import { attachPermissionHelpers, requireOrgMembership, requireOrgPermission } from "../middlewares/permissions";
import { validateBody, validateParams, validateQuery } from "../middlewares/validate";
import { organizationController } from "../controllers/organization.controller";
import { channelController } from "../controllers/channel.controller";
import { messageController } from "../controllers/message.controller";
import {
  createOrganizationSchema,
  updateOrganizationSchema,
  listOrganizationsQuerySchema,
  organizationIdParamSchema,
  memberIdParamSchema,
  memberRoleSchema,
  listMembersQuerySchema,
  roleIdParamSchema,
  createRoleSchema,
  updateRoleSchema,
  createInviteSchema,
  acceptInviteSchema,
  validateInviteParamSchema,
  joinOrganizationSchema,
  joinRequestIdParamSchema,
  resolveJoinRequestSchema,
  createChannelSchema,
  updateChannelSchema,
  channelIdParamSchema,
  messageIdParamSchema,
  createMessageSchema,
  updateMessageSchema,
  messageListQuerySchema,
  attachmentPresignSchema,
  attachmentIdParamSchema,
  recentMessagesQuerySchema,
  organizationTaskIdParamSchema,
  createOrganizationTaskSchema,
  updateOrganizationTaskSchema,
  listOrganizationTasksQuerySchema,
  listOrganizationEventsQuerySchema,
} from "../lib/validators/organization";

const router = Router();

/**
 * Todas as rotas exigem autenticação
 * attachPermissionHelpers anexa helpers (canManageOrganization, isOrgMember, etc.) ao req
 */
router.use(requireAuth);
router.use(attachPermissionHelpers);

// ============================================================
// ORGANIZATION CRUD
// ============================================================

/**
 * POST /organizations
 * Criar organização - qualquer usuário autenticado
 * Body: CreateOrganizationInput
 * Response: 201 Organization
 */
router.post("/", validateBody(createOrganizationSchema), organizationController.createOrganization);

/**
 * GET /organizations
 * Listar organizações - filtra por mine, search, visibility
 * Query: ListOrganizationsQuery (page, limit, sortBy, sortOrder, mine, search, visibility)
 * Response: 200 { data: Organization[], pagination }
 */
router.get("/", validateQuery(listOrganizationsQuerySchema), organizationController.listOrganizations);

// ============================================================
// RECENT MESSAGES (flat, cross-organization) - MUST BE BEFORE /:id
// ============================================================

/**
 * GET /organizations/recent
 * Mensagens recentes das orgs do usuário - dashboard
 * Middleware: requireAuth (já no router)
 * Query: RecentMessagesQuery { limit? }
 * Response: 200 { messages: MessageSummary[] }
 */
router.get("/recent", validateQuery(recentMessagesQuerySchema), messageController.recentMessages);

/**
 * GET /organizations/:id
 * Detalhes da organização - membro ativo ou owner ou org pública
 * Middleware: requireOrgMembership (para orgs privadas)
 * Params: organizationId
 * Response: 200 OrganizationDetail
 */
router.get("/:id", validateParams(organizationIdParamSchema), requireOrgMembership, organizationController.getOrganization);

/**
 * PATCH /organizations/:id
 * Atualizar organização - requer MANAGE_ORGANIZATION
 * Middleware: requireOrgPermission("MANAGE_ORGANIZATION")
 * Body: UpdateOrganizationInput
 * Response: 200 Organization
 */
router.patch(
  "/:id",
  validateParams(organizationIdParamSchema),
  validateBody(updateOrganizationSchema),
  requireOrgPermission("MANAGE_ORGANIZATION"),
  organizationController.updateOrganization
);

/**
 * DELETE /organizations/:id
 * Excluir organização (soft delete) - requer MANAGE_ORGANIZATION
 * Middleware: requireOrgPermission("MANAGE_ORGANIZATION")
 * Response: 204
 */
router.delete(
  "/:id",
  validateParams(organizationIdParamSchema),
  requireOrgPermission("MANAGE_ORGANIZATION"),
  organizationController.deleteOrganization
);

/**
 * POST /organizations/:id/leave
 * Sair da organização - membro ativo (não owner)
 * Middleware: requireOrgMembership
 * Response: 204
 */
router.post("/:id/leave", validateParams(organizationIdParamSchema), requireOrgMembership, organizationController.leaveOrganization);

/**
 * POST /organizations/:id/join
 * Entrar na organização - conforme joinPolicy (OPEN/APPROVAL/INVITE_ONLY)
 * Middleware: requireOrgMembership NÃO (pode não ser membro ainda)
 * Body: JoinOrganizationInput { message? }
 * Response: 201 { joined: true } ou { joinRequestId }
 */
router.post("/:id/join", validateParams(organizationIdParamSchema), validateBody(joinOrganizationSchema), organizationController.joinOrganization);

// ============================================================
// MEMBERS
// ============================================================

/**
 * GET /organizations/:id/members
 * Listar membros - requer ser membro ativo
 * Middleware: requireOrgMembership
 * Query: ListMembersQuery (page, limit, search)
 * Response: 200 { data: Member[], pagination }
 */
router.get(
  "/:id/members",
  validateParams(organizationIdParamSchema),
  validateQuery(listMembersQuerySchema),
  requireOrgMembership,
  organizationController.listMembers
);

/**
 * PATCH /organizations/:id/members/:memberId
 * Atualizar cargo do membro - requer MANAGE_MEMBERS
 * Middleware: requireOrgPermission("MANAGE_MEMBERS")
 * Body: MemberRoleInput { roleId }
 * Response: 200 Member
 */
router.patch(
  "/:id/members/:memberId",
  validateParams(memberIdParamSchema),
  validateBody(memberRoleSchema),
  requireOrgPermission("MANAGE_MEMBERS"),
  organizationController.updateMemberRole
);

/**
 * DELETE /organizations/:id/members/:memberId
 * Remover membro - requer MANAGE_MEMBERS
 * Middleware: requireOrgPermission("MANAGE_MEMBERS")
 * Response: 204
 */
router.delete(
  "/:id/members/:memberId",
  validateParams(memberIdParamSchema),
  requireOrgPermission("MANAGE_MEMBERS"),
  organizationController.removeMember
);

// ============================================================
// ROLES
// ============================================================

/**
 * GET /organizations/:id/roles
 * Listar cargos - requer ser membro ativo
 * Middleware: requireOrgMembership
 * Response: 200 { data: Role[] }
 */
router.get("/:id/roles", validateParams(organizationIdParamSchema), requireOrgMembership, organizationController.listRoles);

/**
 * POST /organizations/:id/roles
 * Criar cargo - requer MANAGE_ROLES
 * Middleware: requireOrgPermission("MANAGE_ROLES")
 * Body: CreateRoleInput
 * Response: 201 Role
 */
router.post(
  "/:id/roles",
  validateParams(organizationIdParamSchema),
  validateBody(createRoleSchema),
  requireOrgPermission("MANAGE_ROLES"),
  organizationController.createRole
);

/**
 * PATCH /organizations/:id/roles/:roleId
 * Atualizar cargo - requer MANAGE_ROLES
 * Middleware: requireOrgPermission("MANAGE_ROLES")
 * Body: UpdateRoleInput
 * Response: 200 Role
 */
router.patch(
  "/:id/roles/:roleId",
  validateParams(roleIdParamSchema),
  validateBody(updateRoleSchema),
  requireOrgPermission("MANAGE_ROLES"),
  organizationController.updateRole
);

/**
 * DELETE /organizations/:id/roles/:roleId
 * Excluir cargo - requer MANAGE_ROLES
 * Middleware: requireOrgPermission("MANAGE_ROLES")
 * Response: 204
 */
router.delete("/:id/roles/:roleId", validateParams(roleIdParamSchema), requireOrgPermission("MANAGE_ROLES"), organizationController.deleteRole);

// ============================================================
// INVITES
// ============================================================

/**
 * POST /organizations/:id/invites
 * Criar convite - requer INVITE_MEMBERS
 * Middleware: requireOrgPermission("INVITE_MEMBERS")
 * Body: CreateInviteInput { targetUserId?, targetEmail?, maxUses?, expiresAt? }
 * Response: 201 { token, expiresAt? }
 */
router.post(
  "/:id/invites",
  validateParams(organizationIdParamSchema),
  validateBody(createInviteSchema),
  requireOrgPermission("INVITE_MEMBERS"),
  organizationController.createInvite
);

/**
 * GET /organizations/:id/invites
 * Listar convites - requer INVITE_MEMBERS
 * Middleware: requireOrgPermission("INVITE_MEMBERS")
 * Response: 200 { data: Invite[] }
 */
router.get("/:id/invites", validateParams(organizationIdParamSchema), requireOrgPermission("INVITE_MEMBERS"), organizationController.listInvites);

/**
 * DELETE /organizations/:id/invites/:inviteId
 * Revogar convite - requer INVITE_MEMBERS
 * Middleware: requireOrgPermission("INVITE_MEMBERS")
 * Response: 204
 */
router.delete("/:id/invites/:inviteId", validateParams(organizationIdParamSchema), requireOrgPermission("INVITE_MEMBERS"), organizationController.revokeInvite);

/**
 * GET /organizations/invites/:token
 * Validar convite - PÚBLICO (não requer auth)
 * Params: token (hash sha256 hex)
 * Response: 200 InviteDetail
 */
router.get("/invites/:token", validateParams(validateInviteParamSchema), organizationController.validateInvite);

/**
 * POST /organizations/invites/accept
 * Aceitar convite - requer auth
 * Body: AcceptInviteInput { token }
 * Response: 200 Organization
 */
router.post("/invites/accept", validateBody(acceptInviteSchema), organizationController.acceptInvite);

// ============================================================
// JOIN REQUESTS
// ============================================================

/**
 * GET /organizations/:id/join-requests
 * Listar solicitações de entrada - requer MANAGE_MEMBERS
 * Middleware: requireOrgPermission("MANAGE_MEMBERS")
 * Response: 200 { data: JoinRequest[] }
 */
router.get("/:id/join-requests", validateParams(organizationIdParamSchema), requireOrgPermission("MANAGE_MEMBERS"), organizationController.listJoinRequests);

/**
 * POST /organizations/:id/join-requests/:requestId
 * Aprovar/rejeitar solicitação - requer MANAGE_MEMBERS
 * Middleware: requireOrgPermission("MANAGE_MEMBERS")
 * Body: ResolveJoinRequestInput { approved: boolean, roleId? }
 * Response: 200 { resolved: true }
 */
router.post(
  "/:id/join-requests/:requestId",
  validateParams(joinRequestIdParamSchema),
  validateBody(resolveJoinRequestSchema),
  requireOrgPermission("MANAGE_MEMBERS"),
  organizationController.resolveJoinRequest
);

// ============================================================
// CHANNELS (nested under organization)
// ============================================================

/**
 * GET /organizations/:id/channels
 * Listar canais - requer ser membro ativo
 * Middleware: requireOrgMembership
 * Response: 200 { data: Channel[] }
 */
router.get("/:id/channels", validateParams(organizationIdParamSchema), requireOrgMembership, channelController.listChannels);

/**
 * POST /organizations/:id/channels
 * Criar canal - requer CREATE_CHANNELS
 * Middleware: requireOrgPermission("CREATE_CHANNELS")
 * Body: CreateChannelInput
 * Response: 201 Channel
 */
router.post(
  "/:id/channels",
  validateParams(organizationIdParamSchema),
  validateBody(createChannelSchema),
  requireOrgPermission("CREATE_CHANNELS"),
  channelController.createChannel
);

/**
 * GET /organizations/:id/channels/:channelId
 * Detalhes do canal - requer VIEW_CHANNEL (verificado no service)
 * Middleware: requireOrgMembership (base), permissão fina no service
 * Response: 200 ChannelDetail
 */
router.get("/:id/channels/:channelId", validateParams(channelIdParamSchema), requireOrgMembership, channelController.getChannel);

/**
 * PATCH /organizations/:id/channels/:channelId
 * Atualizar canal - requer MANAGE_CHANNELS
 * Middleware: requireOrgPermission("MANAGE_CHANNELS")
 * Body: UpdateChannelInput
 * Response: 200 Channel
 */
router.patch(
  "/:id/channels/:channelId",
  validateParams(channelIdParamSchema),
  validateBody(updateChannelSchema),
  requireOrgPermission("MANAGE_CHANNELS"),
  channelController.updateChannel
);

/**
 * DELETE /organizations/:id/channels/:channelId
 * Arquivar canal - requer MANAGE_CHANNELS
 * Middleware: requireOrgPermission("MANAGE_CHANNELS")
 * Response: 204
 */
router.delete("/:id/channels/:channelId", validateParams(channelIdParamSchema), requireOrgPermission("MANAGE_CHANNELS"), channelController.archiveChannel);

// ============================================================
// MESSAGES (nested under organization > channel)
// ============================================================

/**
 * GET /organizations/:id/channels/:channelId/messages
 * Listar mensagens - requer VIEW_CHANNEL
 * Middleware: requireOrgMembership (base)
 * Query: MessageListQuery (page, limit, before, after, includeDeleted)
 * Response: 200 { data: Message[], pagination }
 */
router.get(
  "/:id/channels/:channelId/messages",
  validateParams(channelIdParamSchema),
  validateQuery(messageListQuerySchema),
  requireOrgMembership,
  messageController.listMessages
);

/**
 * POST /organizations/:id/channels/:channelId/messages
 * Criar mensagem - requer SEND_MESSAGES
 * Middleware: requireOrgPermission("SEND_MESSAGES")
 * Body: CreateMessageInput { content?, mentionUserIds? }
 * Response: 201 Message
 */
router.post(
  "/:id/channels/:channelId/messages",
  validateParams(channelIdParamSchema),
  validateBody(createMessageSchema),
  requireOrgPermission("SEND_MESSAGES"),
  messageController.createMessage
);

/**
 * PATCH /organizations/:id/channels/:channelId/messages/:messageId
 * Editar mensagem - próprio autor ou MANAGE_MESSAGES
 * Middleware: requireOrgMembership (base), permissão fina no service
 * Body: UpdateMessageInput { content }
 * Response: 200 Message
 */
router.patch(
  "/:id/channels/:channelId/messages/:messageId",
  validateParams(messageIdParamSchema),
  validateBody(updateMessageSchema),
  requireOrgMembership,
  messageController.updateMessage
);

/**
 * DELETE /organizations/:id/channels/:channelId/messages/:messageId
 * Deletar mensagem - próprio autor ou MANAGE_MESSAGES
 * Middleware: requireOrgMembership (base), permissão fina no service
 * Response: 204
 */
router.delete("/:id/channels/:channelId/messages/:messageId", validateParams(messageIdParamSchema), requireOrgMembership, messageController.deleteMessage);

// ============================================================
// ATTACHMENTS
// ============================================================

/**
 * POST /organizations/:id/channels/:channelId/messages/:messageId/attachments/presign
 * Gerar presigned URL para upload - requer SEND_MESSAGES + ATTACH_FILES
 * Middleware: requireOrgPermission("SEND_MESSAGES") (base), ATTACH_FILES verificado no service
 * Body: AttachmentPresignInput { originalName, mimeType, sizeBytes }
 * Response: 201 { uploadUrl, downloadUrl, fields, key }
 */
router.post(
  "/:id/channels/:channelId/messages/:messageId/attachments/presign",
  validateParams(messageIdParamSchema),
  validateBody(attachmentPresignSchema),
  requireOrgPermission("SEND_MESSAGES"),
  messageController.createAttachment
);

/**
 * DELETE /organizations/:id/channels/:channelId/messages/:messageId/attachments/:attachmentId
 * Remover anexo - autor da mensagem ou owner
 * Middleware: requireOrgMembership (base), permissão fina no service
 * Response: 204
 */
router.delete(
  "/:id/channels/:channelId/messages/:messageId/attachments/:attachmentId",
  validateParams(attachmentIdParamSchema),
  requireOrgMembership,
  messageController.deleteAttachment
);

// ============================================================
// ORGANIZATION TASKS
// ============================================================

/**
 * GET /organizations/:id/tasks
 * Listar tarefas da organização - requer ser membro ativo
 * Middleware: requireOrgMembership
 * Query: ListOrganizationTasksQuery (page, limit, sortBy, sortOrder, status, assigneeMemberId)
 * Response: 200 { data: Task[], pagination }
 */
router.get(
  "/:id/tasks",
  validateParams(organizationIdParamSchema),
  validateQuery(listOrganizationTasksQuerySchema),
  requireOrgMembership,
  organizationController.listTasks
);

/**
 * POST /organizations/:id/tasks
 * Criar tarefa - requer MANAGE_TASKS
 * Middleware: requireOrgPermission("MANAGE_TASKS")
 * Body: CreateOrganizationTaskInput
 * Response: 201 Task
 */
router.post(
  "/:id/tasks",
  validateParams(organizationIdParamSchema),
  validateBody(createOrganizationTaskSchema),
  requireOrgPermission("MANAGE_TASKS"),
  organizationController.createTask
);

/**
 * GET /organizations/:id/tasks/:taskId
 * Detalhes da tarefa - requer ser membro ativo
 * Middleware: requireOrgMembership
 * Response: 200 Task
 */
router.get(
  "/:id/tasks/:taskId",
  validateParams(organizationTaskIdParamSchema),
  requireOrgMembership,
  organizationController.getTask
);

/**
 * PATCH /organizations/:id/tasks/:taskId
 * Atualizar tarefa - requer MANAGE_TASKS
 * Middleware: requireOrgPermission("MANAGE_TASKS")
 * Body: UpdateOrganizationTaskInput
 * Response: 200 Task
 */
router.patch(
  "/:id/tasks/:taskId",
  validateParams(organizationTaskIdParamSchema),
  validateBody(updateOrganizationTaskSchema),
  requireOrgPermission("MANAGE_TASKS"),
  organizationController.updateTask
);

/**
 * DELETE /organizations/:id/tasks/:taskId
 * Excluir tarefa - requer MANAGE_TASKS
 * Middleware: requireOrgPermission("MANAGE_TASKS")
 * Response: 204
 */
router.delete(
  "/:id/tasks/:taskId",
  validateParams(organizationTaskIdParamSchema),
  requireOrgPermission("MANAGE_TASKS"),
  organizationController.deleteTask
);

// ============================================================
// ORGANIZATION EVENTS (History/Logs)
// ============================================================

/**
 * GET /organizations/:id/events
 * Listar eventos/histórico da organização - requer MANAGE_ORGANIZATION
 * Middleware: requireOrgPermission("MANAGE_ORGANIZATION")
 * Query: ListOrganizationEventsQuery (page, limit, sortBy, sortOrder, eventType, actorMemberId)
 * Response: 200 { data: Event[], pagination }
 */
router.get(
  "/:id/events",
  validateParams(organizationIdParamSchema),
  validateQuery(listOrganizationEventsQuerySchema),
  requireOrgPermission("MANAGE_ORGANIZATION"),
  organizationController.listEvents
);

export default router;