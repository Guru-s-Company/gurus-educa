import type { Request, Response, NextFunction } from "express";
import { adminService, type AdminUserListItem, type AdminUserDetail } from "../services/admin.service";
import { NotFoundError, ValidationError, ForbiddenError } from "../lib/errors";
import type {
  ListAdminUsersQuery,
  UpdateAdminUserInput,
  UpdateUserRolesInput,
  ListAdminOrganizationsQuery,
  UpdateAdminOrganizationInput,
  ListAdminProjectsQuery,
  UpdateAdminProjectInput,
  AdminStatsQuery,
  ListAdminCommunityMessagesQuery,
  ListAdminCommunityCallsQuery,
} from "../lib/validators/admin";

export class AdminController {
  // ----------------------------------------------------------
  // USERS
  // ----------------------------------------------------------

  /**
   * GET /admin/users
   * Listar todos os usuários (apenas ADMIN)
   * Query: ListAdminUsersQuery (page, limit, sortBy, sortOrder, search, role, isActive)
   * Response: 200 { data: AdminUserListItem[], pagination }
   */
  async listUsers(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const query = req.validatedQuery as ListAdminUsersQuery;
      const result = await adminService.listUsers(query);
      res.json(result);
    } catch (err) {
      next(err);
    }
  }

  /**
   * GET /admin/users/:id
   * Detalhes completos de um usuário (apenas ADMIN)
   * Params: adminUserIdParamSchema
   * Response: 200 AdminUserDetail
   */
  async getUserDetail(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req.validatedParams as { id: number }).id;
      const result = await adminService.getUserDetail(userId);
      res.json(result);
    } catch (err) {
      if (err instanceof NotFoundError) {
        res.status(404).json({ error: "NOT_FOUND", message: err.message });
        return;
      }
      next(err);
    }
  }

  /**
   * PATCH /admin/users/:id
   * Atualizar dados básicos do usuário (apenas ADMIN)
   * Params: adminUserIdParamSchema
   * Body: UpdateAdminUserInput
   * Response: 200 AdminUserListItem
   */
  async updateUser(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const adminUserId = Number(req.user.sub);
      const userId = (req.validatedParams as { id: number }).id;
      const data = req.validatedBody as UpdateAdminUserInput;
      const result = await adminService.updateUser(adminUserId, userId, data);
      res.json(result);
    } catch (err) {
      if (err instanceof NotFoundError) {
        res.status(404).json({ error: "NOT_FOUND", message: err.message });
        return;
      }
      if (err instanceof ValidationError) {
        res.status(400).json({ error: "VALIDATION_ERROR", message: err.message });
        return;
      }
      next(err);
    }
  }

  /**
   * PATCH /admin/users/:id/roles
   * Atualizar roles globais do usuário (apenas ADMIN)
   * Params: adminUserIdParamSchema
   * Body: UpdateUserRolesInput { roles: string[] }
   * Response: 200 AdminUserListItem
   */
  async updateUserRoles(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const adminUserId = Number(req.user.sub);
      const userId = (req.validatedParams as { id: number }).id;
      const data = req.validatedBody as UpdateUserRolesInput;
      const result = await adminService.updateUserRoles(adminUserId, userId, data);
      res.json(result);
    } catch (err) {
      if (err instanceof NotFoundError) {
        res.status(404).json({ error: "NOT_FOUND", message: err.message });
        return;
      }
      if (err instanceof ValidationError) {
        res.status(400).json({ error: "VALIDATION_ERROR", message: err.message });
        return;
      }
      if (err instanceof ForbiddenError) {
        res.status(403).json({ error: "FORBIDDEN", message: err.message });
        return;
      }
      next(err);
    }
  }

  /**
   * PATCH /admin/users/:id/active
   * Desativar/reativar usuário (soft delete via isActive) (apenas ADMIN)
   * Params: adminUserIdParamSchema
   * Body: { isActive: boolean }
   * Response: 200 AdminUserListItem
   */
  async toggleUserActive(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const adminUserId = Number(req.user.sub);
      const userId = (req.validatedParams as { id: number }).id;
      const { isActive } = req.validatedBody as { isActive: boolean };
      const result = await adminService.toggleUserActive(adminUserId, userId, isActive);
      res.json(result);
    } catch (err) {
      if (err instanceof NotFoundError) {
        res.status(404).json({ error: "NOT_FOUND", message: err.message });
        return;
      }
      if (err instanceof ValidationError) {
        res.status(400).json({ error: "VALIDATION_ERROR", message: err.message });
        return;
      }
      if (err instanceof ForbiddenError) {
        res.status(403).json({ error: "FORBIDDEN", message: err.message });
        return;
      }
      next(err);
    }
  }

  /**
   * DELETE /admin/users/:id
   * Exclusão controlada da conta (anonimização + revogação de sessões).
   */
  async deleteUser(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const adminUserId = Number(req.user.sub);
      const userId = (req.validatedParams as { id: number }).id;
      const result = await adminService.deleteUser(adminUserId, userId);
      res.json(result);
    } catch (err) {
      if (err instanceof NotFoundError) {
        res.status(404).json({ error: "NOT_FOUND", message: err.message });
        return;
      }
      if (err instanceof ValidationError) {
        res.status(400).json({ error: "VALIDATION_ERROR", message: err.message });
        return;
      }
      if (err instanceof ForbiddenError) {
        res.status(403).json({ error: "FORBIDDEN", message: err.message });
        return;
      }
      next(err);
    }
  }

  /**
   * GET /admin/users/:id/community-messages
   * Histórico de mensagens públicas do usuário nas Comunidades.
   */
  async listCommunityMessages(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const adminUserId = Number(req.user.sub);
      const userId = (req.validatedParams as { id: number }).id;
      const query = req.validatedQuery as ListAdminCommunityMessagesQuery;
      const result = await adminService.listCommunityMessages(adminUserId, userId, query);
      res.json(result);
    } catch (err) {
      if (err instanceof NotFoundError) {
        res.status(404).json({ error: "NOT_FOUND", message: err.message });
        return;
      }
      next(err);
    }
  }

  /**
   * GET /admin/users/:id/community-calls
   * Histórico de chamadas públicas do usuário nas Comunidades.
   */
  async listCommunityCalls(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const adminUserId = Number(req.user.sub);
      const userId = (req.validatedParams as { id: number }).id;
      const query = req.validatedQuery as ListAdminCommunityCallsQuery;
      const result = await adminService.listCommunityCalls(adminUserId, userId, query);
      res.json(result);
    } catch (err) {
      if (err instanceof NotFoundError) {
        res.status(404).json({ error: "NOT_FOUND", message: err.message });
        return;
      }
      next(err);
    }
  }

  // ----------------------------------------------------------
  // ORGANIZATIONS
  // ----------------------------------------------------------

  /**
   * GET /admin/organizations
   * Listar todas as organizações (apenas ADMIN)
   * Query: ListAdminOrganizationsQuery (page, limit, sortBy, sortOrder, search, visibility)
   * Response: 200 { data: AdminOrganizationListItem[], pagination }
   */
  async listOrganizations(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const query = req.validatedQuery as ListAdminOrganizationsQuery;
      const result = await adminService.listOrganizations(query);
      res.json(result);
    } catch (err) {
      next(err);
    }
  }

  /**
   * PATCH /admin/organizations/:id
   * Atualizar organização (apenas ADMIN - bypass permissões da org)
   * Params: adminOrganizationIdParamSchema
   * Body: UpdateAdminOrganizationInput
   * Response: 200 AdminOrganizationListItem
   */
  async updateOrganization(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const adminUserId = Number(req.user.sub);
      const orgId = (req.validatedParams as { id: number }).id;
      const data = req.validatedBody as UpdateAdminOrganizationInput;
      const result = await adminService.updateOrganization(adminUserId, orgId, data);
      res.json(result);
    } catch (err) {
      if (err instanceof NotFoundError) {
        res.status(404).json({ error: "NOT_FOUND", message: err.message });
        return;
      }
      next(err);
    }
  }

  /**
   * DELETE /admin/organizations/:id
   * Exclusão controlada da Comunidade (preserva o histórico).
   */
  async deleteOrganization(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const adminUserId = Number(req.user.sub);
      const orgId = (req.validatedParams as { id: number }).id;
      const result = await adminService.deleteOrganization(adminUserId, orgId);
      res.json(result);
    } catch (err) {
      if (err instanceof NotFoundError) {
        res.status(404).json({ error: "NOT_FOUND", message: err.message });
        return;
      }
      next(err);
    }
  }

  // ----------------------------------------------------------
  // PROJECTS
  // ----------------------------------------------------------

  /**
   * GET /admin/projects
   * Listar todos os projetos (apenas ADMIN)
   * Query: ListAdminProjectsQuery (page, limit, sortBy, sortOrder, search, visibility)
   * Response: 200 { data: AdminProjectListItem[], pagination }
   */
  async listProjects(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const query = req.validatedQuery as ListAdminProjectsQuery;
      const result = await adminService.listProjects(query);
      res.json(result);
    } catch (err) {
      next(err);
    }
  }

  /**
   * PATCH /admin/projects/:id
   * Atualizar projeto (apenas ADMIN - bypass permissões do projeto)
   * Params: adminProjectIdParamSchema
   * Body: UpdateAdminProjectInput
   * Response: 200 AdminProjectListItem
   */
  async updateProject(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const projectId = (req.validatedParams as { id: number }).id;
      const data = req.validatedBody as UpdateAdminProjectInput;
      const result = await adminService.updateProject(projectId, data);
      res.json(result);
    } catch (err) {
      if (err instanceof NotFoundError) {
        res.status(404).json({ error: "NOT_FOUND", message: err.message });
        return;
      }
      next(err);
    }
  }

  // ----------------------------------------------------------
  // STATS / ANALYTICS
  // ----------------------------------------------------------

  /**
   * GET /admin/stats
   * Estatísticas gerais para dashboard admin (apenas ADMIN)
   * Query: AdminStatsQuery (period: 7d|30d|90d|all)
   * Response: 200 AdminStats
   */
  async getStats(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const query = req.validatedQuery as AdminStatsQuery;
      const result = await adminService.getStats(query);
      res.json(result);
    } catch (err) {
      next(err);
    }
  }
}

export const adminController = new AdminController();