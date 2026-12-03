import { Router } from "express";
import { requireAuth, requireRole } from "../middlewares/auth";
import { validateBody, validateParams, validateQuery } from "../middlewares/validate";
import { adminController } from "../controllers/admin.controller";
import {
  adminUserIdParamSchema,
  listAdminUsersQuerySchema,
  updateAdminUserSchema,
  updateUserRolesSchema,
  toggleUserActiveSchema,
  adminOrganizationIdParamSchema,
  listAdminOrganizationsQuerySchema,
  updateAdminOrganizationSchema,
  adminProjectIdParamSchema,
  listAdminProjectsQuerySchema,
  updateAdminProjectSchema,
  adminStatsQuerySchema,
  listAdminCommunityMessagesQuerySchema,
  listAdminCommunityCallsQuerySchema,
} from "../lib/validators/admin";

const router = Router();

/**
 * Todas as rotas de admin exigem autenticação + role ADMIN ou SUPER_ADMIN.
 * A Conta Mestra (SUPER_ADMIN) é a única que pode conceder acesso
 * administrativo a terceiros — a checagem fina fica no service.
 */
router.use(requireAuth);
router.use(requireRole("ADMIN", "SUPER_ADMIN"));

// ============================================================
// USERS
// ============================================================

/**
 * GET /admin/users
 * Listar todos os usuários (apenas ADMIN)
 * Query: ListAdminUsersQuery (page, limit, sortBy, sortOrder, search, role, isActive)
 * Response: 200 { data: AdminUserListItem[], pagination }
 */
router.get(
  "/users",
  validateQuery(listAdminUsersQuerySchema),
  adminController.listUsers
);

/**
 * GET /admin/users/:id
 * Detalhes completos de um usuário (apenas ADMIN)
 * Params: adminUserIdParamSchema
 * Response: 200 AdminUserDetail
 */
router.get(
  "/users/:id",
  validateParams(adminUserIdParamSchema),
  adminController.getUserDetail
);

/**
 * PATCH /admin/users/:id
 * Atualizar dados básicos do usuário (apenas ADMIN)
 * Params: adminUserIdParamSchema
 * Body: UpdateAdminUserInput
 * Response: 200 AdminUserListItem
 */
router.patch(
  "/users/:id",
  validateParams(adminUserIdParamSchema),
  validateBody(updateAdminUserSchema),
  adminController.updateUser
);

/**
 * PATCH /admin/users/:id/roles
 * Atualizar roles globais do usuário (apenas ADMIN)
 * Params: adminUserIdParamSchema
 * Body: UpdateUserRolesInput { roles: string[] }
 * Response: 200 AdminUserListItem
 */
router.patch(
  "/users/:id/roles",
  validateParams(adminUserIdParamSchema),
  validateBody(updateUserRolesSchema),
  adminController.updateUserRoles
);

/**
 * PATCH /admin/users/:id/active
 * Desativar/reativar usuário (soft delete via isActive) (apenas ADMIN)
 * Params: adminUserIdParamSchema
 * Body: ToggleUserActiveInput { isActive: boolean }
 * Response: 200 AdminUserListItem
 */
router.patch(
  "/users/:id/active",
  validateParams(adminUserIdParamSchema),
  validateBody(toggleUserActiveSchema),
  adminController.toggleUserActive
);

/**
 * DELETE /admin/users/:id
 * Exclusão controlada da conta (anonimização + revogação de sessões).
 * O histórico da conta é preservado.
 */
router.delete(
  "/users/:id",
  validateParams(adminUserIdParamSchema),
  adminController.deleteUser
);

/**
 * GET /admin/users/:id/community-messages
 * Histórico de mensagens públicas do usuário nas Comunidades.
 * Nunca consulta mensagens diretas.
 */
router.get(
  "/users/:id/community-messages",
  validateParams(adminUserIdParamSchema),
  validateQuery(listAdminCommunityMessagesQuerySchema),
  adminController.listCommunityMessages
);

/**
 * GET /admin/users/:id/community-calls
 * Histórico de chamadas públicas do usuário nas Comunidades.
 */
router.get(
  "/users/:id/community-calls",
  validateParams(adminUserIdParamSchema),
  validateQuery(listAdminCommunityCallsQuerySchema),
  adminController.listCommunityCalls
);

// ============================================================
// ORGANIZATIONS
// ============================================================

/**
 * GET /admin/organizations
 * Listar todas as organizações (apenas ADMIN)
 * Query: ListAdminOrganizationsQuery (page, limit, sortBy, sortOrder, search, visibility)
 * Response: 200 { data: AdminOrganizationListItem[], pagination }
 */
router.get(
  "/organizations",
  validateQuery(listAdminOrganizationsQuerySchema),
  adminController.listOrganizations
);

/**
 * PATCH /admin/organizations/:id
 * Atualizar organização (apenas ADMIN - bypass permissões da org)
 * Params: adminOrganizationIdParamSchema
 * Body: UpdateAdminOrganizationInput
 * Response: 200 AdminOrganizationListItem
 */
router.patch(
  "/organizations/:id",
  validateParams(adminOrganizationIdParamSchema),
  validateBody(updateAdminOrganizationSchema),
  adminController.updateOrganization
);

/**
 * DELETE /admin/organizations/:id
 * Exclusão controlada da Comunidade: desativa e anonimiza o nome, preservando
 * canais, mensagens e projetos.
 */
router.delete(
  "/organizations/:id",
  validateParams(adminOrganizationIdParamSchema),
  adminController.deleteOrganization
);

// ============================================================
// PROJECTS
// ============================================================

/**
 * GET /admin/projects
 * Listar todos os projetos (apenas ADMIN)
 * Query: ListAdminProjectsQuery (page, limit, sortBy, sortOrder, search, visibility)
 * Response: 200 { data: AdminProjectListItem[], pagination }
 */
router.get(
  "/projects",
  validateQuery(listAdminProjectsQuerySchema),
  adminController.listProjects
);

/**
 * PATCH /admin/projects/:id
 * Atualizar projeto (apenas ADMIN - bypass permissões do projeto)
 * Params: adminProjectIdParamSchema
 * Body: UpdateAdminProjectInput
 * Response: 200 AdminProjectListItem
 */
router.patch(
  "/projects/:id",
  validateParams(adminProjectIdParamSchema),
  validateBody(updateAdminProjectSchema),
  adminController.updateProject
);

// ============================================================
// STATS / ANALYTICS
// ============================================================

/**
 * GET /admin/stats
 * Estatísticas gerais para dashboard admin (apenas ADMIN)
 * Query: AdminStatsQuery (period: 7d|30d|90d|all)
 * Response: 200 AdminStats
 */
router.get(
  "/stats",
  validateQuery(adminStatsQuerySchema),
  adminController.getStats
);

export default router;