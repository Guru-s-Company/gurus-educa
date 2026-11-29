import { Router } from "express";
import { requireAuth } from "../middlewares/auth";
import { attachPermissionHelpers } from "../middlewares/permissions";
import { validateBody, validateParams, validateQuery } from "../middlewares/validate";
import { projectController } from "../controllers/project.controller";
import {
  addProjectMemberSchema,
  contributionAttachmentParamSchema,
  contributionAttachmentSchema,
  contributionListQuerySchema,
  contributionParamSchema,
  createContributionSchema,
  createContributionAttachmentSchema,
  createProjectRoleSchema,
  createProjectSchema,
  createProjectTaskSchema,
  createProjectVersionSchema,
  listProjectFilesQuerySchema,
  listProjectMembersQuerySchema,
  listProjectsQuerySchema,
  projectFileParamSchema,
  projectFileUploadSchema,
  projectHistoryQuerySchema,
  projectIdParamSchema,
  projectMemberParamSchema,
  projectMemberRoleSchema,
  projectRoleParamSchema,
  projectTaskParamSchema,
  projectVersionParamSchema,
  resolveContributionSchema,
  transferProjectSchema,
  updateProjectRoleSchema,
  updateProjectSchema,
  updateProjectTaskSchema,
} from "../lib/validators/project";
import {
  requireProjectMembership,
  requireProjectPermission,
} from "../middlewares/permissions";

const router = Router();

/**
 * Todas as rotas exigem autenticação
 * attachPermissionHelpers anexa helpers (canManageProject, isProjectMember, etc.) ao req
 */
router.use(requireAuth);
router.use(attachPermissionHelpers);

// ============================================================
// FAVORITES (flat, cross-project) - MUST BE BEFORE /:id
// ============================================================

/**
 * GET /projects/favorites
 * Projetos favoritos do usuário - dashboard
 * Middleware: requireAuth (já no router)
 * Query: ProjectHistoryQuery { page?, limit? }
 * Response: 200 { data: Project[], pagination }
 */
router.get("/favorites", validateQuery(projectHistoryQuerySchema), projectController.listFavorites);

// ============================================================
// PROJECT CRUD
// ============================================================

/**
 * POST /projects
 * Criar projeto - qualquer usuário autenticado
 * Body: CreateProjectInput
 * Response: 201 Project
 */
router.post("/", validateBody(createProjectSchema), projectController.createProject);

/**
 * GET /projects
 * Listar projetos - filtra por mine, search, visibility, organizationId
 * Query: ListProjectsQuery (page, limit, sortBy, sortOrder, mine, search, visibility, organizationId)
 * Response: 200 { data: Project[], pagination }
 */
router.get("/", validateQuery(listProjectsQuerySchema), projectController.listProjects);

/**
 * GET /projects/:id
 * Detalhes do projeto - membro ativo, owner, org pública ou projeto público
 * Middleware: requireProjectMembership (para projetos privados)
 * Params: projectId
 * Response: 200 ProjectDetail
 */
router.get("/:id", validateParams(projectIdParamSchema), requireProjectMembership, projectController.getProject);

/**
 * PATCH /projects/:id
 * Atualizar projeto - requer MANAGE_PROJECT
 * Middleware: requireProjectPermission("MANAGE_PROJECT")
 * Body: UpdateProjectInput
 * Response: 200 Project
 */
router.patch(
  "/:id",
  validateParams(projectIdParamSchema),
  validateBody(updateProjectSchema),
  requireProjectPermission("MANAGE_PROJECT"),
  projectController.updateProject
);

/**
 * DELETE /projects/:id
 * Excluir projeto (soft delete) - requer MANAGE_PROJECT
 * Middleware: requireProjectPermission("MANAGE_PROJECT")
 * Response: 204
 */
router.delete(
  "/:id",
  validateParams(projectIdParamSchema),
  requireProjectPermission("MANAGE_PROJECT"),
  projectController.deleteProject
);

/**
 * POST /projects/:id/transfer
 * Transferir propriedade do projeto - requer MANAGE_PROJECT + ser owner atual
 * Middleware: requireProjectPermission("MANAGE_PROJECT")
 * Body: TransferProjectInput { ownerUserId }
 * Response: 200 Project
 */
router.post(
  "/:id/transfer",
  validateParams(projectIdParamSchema),
  validateBody(transferProjectSchema),
  requireProjectPermission("MANAGE_PROJECT"),
  projectController.transferProject
);

// ============================================================
// MEMBERS
// ============================================================

/**
 * GET /projects/:id/members
 * Listar membros do projeto - requer ser membro ativo
 * Middleware: requireProjectMembership
 * Query: ListProjectMembersQuery (page, limit, search)
 * Response: 200 { data: Member[], pagination }
 */
router.get(
  "/:id/members",
  validateParams(projectIdParamSchema),
  validateQuery(listProjectMembersQuerySchema),
  requireProjectMembership,
  projectController.listMembers
);

/**
 * POST /projects/:id/members
 * Adicionar membro ao projeto - requer INVITE_COLLABORATORS
 * Middleware: requireProjectPermission("INVITE_COLLABORATORS")
 * Body: AddProjectMemberInput { userId, roleId? }
 * Response: 201 Member
 */
router.post(
  "/:id/members",
  validateParams(projectIdParamSchema),
  validateBody(addProjectMemberSchema),
  requireProjectPermission("INVITE_COLLABORATORS"),
  projectController.addMember
);

/**
 * POST /projects/:id/members/leave
 * Sair do projeto - membro ativo (não owner)
 * Middleware: requireProjectMembership
 * Response: 204
 */
router.post("/:id/members/leave", validateParams(projectIdParamSchema), requireProjectMembership, projectController.leaveProject);

/**
 * PATCH /projects/:id/members/:memberId
 * Atualizar cargo/permissões do membro - requer MANAGE_MEMBERS
 * Middleware: requireProjectPermission("MANAGE_MEMBERS")
 * Body: ProjectMemberRoleInput { roleId, permissionOverrides? }
 * Response: 200 Member
 */
router.patch(
  "/:id/members/:memberId",
  validateParams(projectMemberParamSchema),
  validateBody(projectMemberRoleSchema),
  requireProjectPermission("MANAGE_MEMBERS"),
  projectController.updateMember
);

/**
 * DELETE /projects/:id/members/:memberId
 * Remover membro - requer MANAGE_MEMBERS
 * Middleware: requireProjectPermission("MANAGE_MEMBERS")
 * Response: 204
 */
router.delete(
  "/:id/members/:memberId",
  validateParams(projectMemberParamSchema),
  requireProjectPermission("MANAGE_MEMBERS"),
  projectController.removeMember
);

// ============================================================
// ROLES
// ============================================================

/**
 * GET /projects/:id/roles
 * Listar cargos do projeto - requer ser membro ativo
 * Middleware: requireProjectMembership
 * Response: 200 { data: Role[] }
 */
router.get("/:id/roles", validateParams(projectIdParamSchema), requireProjectMembership, projectController.listRoles);

/**
 * POST /projects/:id/roles
 * Criar cargo - requer MANAGE_MEMBERS
 * Middleware: requireProjectPermission("MANAGE_MEMBERS")
 * Body: CreateProjectRoleInput
 * Response: 201 Role
 */
router.post(
  "/:id/roles",
  validateParams(projectIdParamSchema),
  validateBody(createProjectRoleSchema),
  requireProjectPermission("MANAGE_MEMBERS"),
  projectController.createRole
);

/**
 * PATCH /projects/:id/roles/:roleId
 * Atualizar cargo - requer MANAGE_MEMBERS
 * Middleware: requireProjectPermission("MANAGE_MEMBERS")
 * Body: UpdateProjectRoleInput
 * Response: 200 Role
 */
router.patch(
  "/:id/roles/:roleId",
  validateParams(projectRoleParamSchema),
  validateBody(updateProjectRoleSchema),
  requireProjectPermission("MANAGE_MEMBERS"),
  projectController.updateRole
);

/**
 * DELETE /projects/:id/roles/:roleId
 * Excluir cargo - requer MANAGE_MEMBERS
 * Middleware: requireProjectPermission("MANAGE_MEMBERS")
 * Response: 204
 */
router.delete("/:id/roles/:roleId", validateParams(projectRoleParamSchema), requireProjectPermission("MANAGE_MEMBERS"), projectController.deleteRole);

// ============================================================
// VERSIONS
// ============================================================

/**
 * GET /projects/:id/versions
 * Listar versões do projeto - requer ser membro ativo
 * Middleware: requireProjectMembership
 * Query: ProjectHistoryQuery (page, limit)
 * Response: 200 { data: Version[], pagination }
 */
router.get("/:id/versions", validateParams(projectIdParamSchema), validateQuery(projectHistoryQuerySchema), requireProjectMembership, projectController.listVersions);

/**
 * POST /projects/:id/versions
 * Criar versão - requer MANAGE_VERSIONS
 * Middleware: requireProjectPermission("MANAGE_VERSIONS")
 * Body: CreateProjectVersionInput { description? }
 * Response: 201 Version
 */
router.post(
  "/:id/versions",
  validateParams(projectIdParamSchema),
  validateBody(createProjectVersionSchema),
  requireProjectPermission("MANAGE_VERSIONS"),
  projectController.createVersion
);

/**
 * GET /projects/:id/versions/:versionId
 * Detalhes da versão - requer ser membro ativo
 * Middleware: requireProjectMembership
 * Response: 200 VersionDetail
 */
router.get("/:id/versions/:versionId", validateParams(projectVersionParamSchema), requireProjectMembership, projectController.getVersion);

// ============================================================
// FILES
// ============================================================

/**
 * GET /projects/:id/files
 * Listar arquivos do projeto - requer ser membro ativo
 * Middleware: requireProjectMembership
 * Query: ListProjectFilesQuery (page, limit, current, versionId)
 * Response: 200 { data: File[], pagination }
 */
router.get("/:id/files", validateParams(projectIdParamSchema), validateQuery(listProjectFilesQuerySchema), requireProjectMembership, projectController.listFiles);

/**
 * POST /projects/:id/files/presign
 * Gerar presigned URL para upload de arquivo - requer UPLOAD_FILES
 * Middleware: requireProjectPermission("UPLOAD_FILES")
 * Body: ProjectFileUploadInput { versionId, originalName, mimeType, sizeBytes, logicalPath }
 * Response: 201 { uploadUrl, downloadUrl, key, file }
 */
router.post(
  "/:id/files/presign",
  validateParams(projectIdParamSchema),
  validateBody(projectFileUploadSchema),
  requireProjectPermission("UPLOAD_FILES"),
  projectController.createFileUpload
);

/**
 * GET /projects/:id/files/:fileId/download
 * Gerar URL de download - requer permissão de download ou ser membro
 * Middleware: requireProjectMembership (base), verificação fina no service
 * Response: 200 { downloadUrl }
 */
router.get("/:id/files/:fileId/download", validateParams(projectFileParamSchema), requireProjectMembership, projectController.getFileDownloadUrl);

/**
 * DELETE /projects/:id/files/:fileId
 * Remover arquivo da versão atual - requer DELETE_FILES
 * Middleware: requireProjectPermission("DELETE_FILES")
 * Response: 204
 */
router.delete("/:id/files/:fileId", validateParams(projectFileParamSchema), requireProjectPermission("DELETE_FILES"), projectController.deleteFile);

// ============================================================
// TASKS
// ============================================================

/**
 * GET /projects/:id/tasks
 * Listar tarefas do projeto - requer ser membro ativo
 * Middleware: requireProjectMembership
 * Query: ProjectHistoryQuery (page, limit)
 * Response: 200 { data: Task[], pagination }
 */
router.get("/:id/tasks", validateParams(projectIdParamSchema), validateQuery(projectHistoryQuerySchema), requireProjectMembership, projectController.listTasks);

/**
 * POST /projects/:id/tasks
 * Criar tarefa - requer MANAGE_TASKS
 * Middleware: requireProjectPermission("MANAGE_TASKS")
 * Body: CreateProjectTaskInput
 * Response: 201 Task
 */
router.post(
  "/:id/tasks",
  validateParams(projectIdParamSchema),
  validateBody(createProjectTaskSchema),
  requireProjectPermission("MANAGE_TASKS"),
  projectController.createTask
);

/**
 * PATCH /projects/:id/tasks/:taskId
 * Atualizar tarefa - requer permissão apropriada (autor, assignee, owner, MANAGE_TASKS)
 * Middleware: requireProjectMembership (base), permissão fina no service
 * Body: UpdateProjectTaskInput
 * Response: 200 Task
 */
router.patch(
  "/:id/tasks/:taskId",
  validateParams(projectTaskParamSchema),
  validateBody(updateProjectTaskSchema),
  requireProjectMembership,
  projectController.updateTask
);

/**
 * DELETE /projects/:id/tasks/:taskId
 * Excluir tarefa - requer MANAGE_TASKS
 * Middleware: requireProjectPermission("MANAGE_TASKS")
 * Response: 204
 */
router.delete("/:id/tasks/:taskId", validateParams(projectTaskParamSchema), requireProjectPermission("MANAGE_TASKS"), projectController.deleteTask);

// ============================================================
// CONTRIBUTION REQUESTS
// ============================================================

/**
 * POST /projects/:id/contributions
 * Criar solicitação de contribuição - projeto deve permitir e usuário não pode ser membro/owner
 * Middleware: requireProjectMembership NÃO (pode não ser membro ainda)
 * Body: CreateContributionInput { message }
 * Response: 201 ContributionRequest
 */
router.post("/:id/contributions", validateParams(projectIdParamSchema), validateBody(createContributionSchema), projectController.createContributionRequest);

/**
 * GET /projects/:id/contributions
 * Listar solicitações de contribuição - requer REVIEW_CONTRIBUTIONS
 * Middleware: requireProjectPermission("REVIEW_CONTRIBUTIONS")
 * Query: ContributionListQuery (page, limit, status)
 * Response: 200 { data: ContributionRequest[], pagination }
 */
router.get(
  "/:id/contributions",
  validateParams(projectIdParamSchema),
  validateQuery(contributionListQuerySchema),
  requireProjectPermission("REVIEW_CONTRIBUTIONS"),
  projectController.listContributionRequests
);

/**
 * GET /projects/:id/contributions/mine
 * Listar minhas solicitações de contribuição - requer ser membro ativo
 * Middleware: requireProjectMembership
 * Query: ContributionListQuery (page, limit, status)
 * Response: 200 { data: ContributionRequest[], pagination }
 */
router.get(
  "/:id/contributions/mine",
  validateParams(projectIdParamSchema),
  validateQuery(contributionListQuerySchema),
  requireProjectMembership,
  projectController.listMyContributionRequests
);

/**
 * GET /projects/:id/contributions/:requestId
 * Detalhes de uma solicitação
 * Middleware: requireProjectMembership (base), verificação fina no service
 * Response: 200 ContributionRequest
 */
router.get(
  "/:id/contributions/:requestId",
  validateParams(contributionParamSchema),
  requireProjectMembership,
  projectController.getContributionRequest
);

/**
 * POST /projects/:id/contributions/:requestId/review
 * Aprovar/rejeitar solicitação - requer REVIEW_CONTRIBUTIONS
 * Middleware: requireProjectPermission("REVIEW_CONTRIBUTIONS")
 * Body: ResolveContributionInput { status: ACCEPTED|REJECTED }
 * Response: 200 ContributionRequest
 */
router.post(
  "/:id/contributions/:requestId/review",
  validateParams(contributionParamSchema),
  validateBody(resolveContributionSchema),
  requireProjectPermission("REVIEW_CONTRIBUTIONS"),
  projectController.resolveContributionRequest
);

/**
 * POST /projects/:id/contributions/:requestId/withdraw
 * Retirar solicitação própria - requer ser o solicitante
 * Middleware: requireProjectMembership (base), verificação de ownership no service
 * Response: 204
 */
router.post("/:id/contributions/:requestId/withdraw", validateParams(contributionParamSchema), requireProjectMembership, projectController.withdrawContributionRequest);

/**
 * POST /projects/:id/contributions/:requestId/attachments/presign
 * Gerar presigned URL para anexo da solicitação - requer ser o solicitante
 * Middleware: requireProjectMembership (base), verificação no service
 * Body: CreateContributionAttachmentInput { originalName, mimeType, sizeBytes }
 * Response: 201 { uploadUrl, key, downloadUrl }
 */
router.post(
  "/:id/contributions/:requestId/attachments/presign",
  validateParams(contributionParamSchema),
  validateBody(createContributionAttachmentSchema),
  requireProjectMembership,
  projectController.createContributionAttachmentPresignedUrl
);

/**
 * DELETE /projects/:id/contributions/:requestId/attachments/:attachmentId
 * Remover anexo da solicitação
 * Middleware: requireProjectMembership (base), verificação fina no service
 * Response: 204
 */
router.delete(
  "/:id/contributions/:requestId/attachments/:attachmentId",
  validateParams(contributionAttachmentParamSchema),
  requireProjectMembership,
  projectController.deleteContributionAttachment
);

/**
 * GET /projects/:id/contributions/:requestId/attachments/:attachmentId/download
 * Gerar URL de download do anexo - requer ser solicitante, membro (se aceito) ou REVIEW_CONTRIBUTIONS
 * Middleware: requireProjectMembership (base), verificação fina no service
 * Response: 200 { downloadUrl }
 */
router.get(
  "/:id/contributions/:requestId/attachments/:attachmentId/download",
  validateParams(contributionAttachmentParamSchema),
  requireProjectMembership,
  projectController.getContributionAttachmentDownloadUrl
);

// ============================================================
// LIKES, FAVORITES, HISTORY
// ============================================================

/**
 * PUT /projects/:id/like
 * Curtir projeto - requer ser membro ativo
 * Middleware: requireProjectMembership
 * Response: 200 { liked: true }
 */
router.put("/:id/like", validateParams(projectIdParamSchema), requireProjectMembership, projectController.toggleLike);

/**
 * DELETE /projects/:id/like
 * Descurtir projeto - requer ser membro ativo
 * Middleware: requireProjectMembership
 * Response: 200 { liked: false }
 */
router.delete("/:id/like", validateParams(projectIdParamSchema), requireProjectMembership, projectController.toggleLike);

/**
 * PUT /projects/:id/favorite
 * Favoritar projeto - requer ser membro ativo
 * Middleware: requireProjectMembership
 * Response: 200 { favorited: true }
 */
router.put("/:id/favorite", validateParams(projectIdParamSchema), requireProjectMembership, projectController.toggleFavorite);

/**
 * DELETE /projects/:id/favorite
 * Desfavoritar projeto - requer ser membro ativo
 * Middleware: requireProjectMembership
 * Response: 200 { favorited: false }
 */
router.delete("/:id/favorite", validateParams(projectIdParamSchema), requireProjectMembership, projectController.toggleFavorite);

/**
 * GET /projects/:id/history
 * Histórico de auditoria do projeto - requer VIEW_HISTORY
 * Middleware: requireProjectPermission("VIEW_HISTORY")
 * Query: ProjectHistoryQuery (page, limit)
 * Response: 200 { data: Event[], pagination }
 */
router.get("/:id/history", validateParams(projectIdParamSchema), validateQuery(projectHistoryQuerySchema), requireProjectPermission("VIEW_HISTORY"), projectController.listEvents);

export default router;