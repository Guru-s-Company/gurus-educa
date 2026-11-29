import type { Request, Response, NextFunction } from "express";
import { organizationService } from "../services/organization.service";
import { NotFoundError } from "../lib/errors";
import type {
  CreateOrganizationInput,
  UpdateOrganizationInput,
  ListOrganizationsQuery,
  CreateRoleInput,
  UpdateRoleInput,
  CreateInviteInput,
  ListMembersQuery,
  CreateOrganizationTaskInput,
  UpdateOrganizationTaskInput,
  ListOrganizationTasksQuery,
  ListOrganizationEventsQuery,
} from "../lib/validators/organization";

export class OrganizationController {
  // ----------------------------------------------------------
  // ORGANIZATION CRUD
  // ----------------------------------------------------------

  /**
   * POST /organizations
   * Criar organização
   */
  async createOrganization(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const result = await organizationService.createOrganization(Number(req.user.sub), req.body as CreateOrganizationInput);
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  }

  /**
   * GET /organizations
   * Listar organizações (filtros: mine, search, visibility)
   */
  async listOrganizations(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const result = await organizationService.listOrganizations(Number(req.user.sub), req.query as unknown as ListOrganizationsQuery);
      res.json(result);
    } catch (err) {
      next(err);
    }
  }

  /**
   * GET /organizations/:id
   * Detalhes da organização
   */
  async getOrganization(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const orgId = Number(req.params.id);
      const result = await organizationService.getOrganization(Number(req.user.sub), orgId);
      if (!result) {
        res.status(404).json({ error: "NOT_FOUND", message: "Organização não encontrada" });
        return;
      }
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
   * PATCH /organizations/:id
   * Atualizar organização (requer MANAGE_ORGANIZATION)
   */
  async updateOrganization(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const orgId = Number(req.params.id);
      const result = await organizationService.updateOrganization(Number(req.user.sub), orgId, req.body as UpdateOrganizationInput);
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
   * DELETE /organizations/:id
   * Excluir organização (soft delete, requer MANAGE_ORGANIZATION)
   */
  async deleteOrganization(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const orgId = Number(req.params.id);
      await organizationService.deleteOrganization(Number(req.user.sub), orgId);
      res.status(204).send();
    } catch (err) {
      if (err instanceof NotFoundError) {
        res.status(404).json({ error: "NOT_FOUND", message: err.message });
        return;
      }
      next(err);
    }
  }

  /**
   * POST /organizations/:id/leave
   * Sair da organização (não pode ser owner)
   */
  async leaveOrganization(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const orgId = Number(req.params.id);
      await organizationService.leaveOrganization(Number(req.user.sub), orgId);
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  }

  /**
   * POST /organizations/:id/join
   * Entrar na organização (conforme joinPolicy)
   */
  async joinOrganization(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const orgId = Number(req.params.id);
      const result = await organizationService.joinOrganization(Number(req.user.sub), orgId, req.body.message);
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  }

  // ----------------------------------------------------------
  // MEMBERS
  // ----------------------------------------------------------

  /**
   * GET /organizations/:id/members
   * Listar membros (requer ser membro ativo)
   */
  async listMembers(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const orgId = Number(req.params.id);
      const result = await organizationService.listMembers(Number(req.user.sub), orgId, req.query as unknown as ListMembersQuery);
      res.json(result);
    } catch (err) {
      next(err);
    }
  }

  /**
   * PATCH /organizations/:id/members/:memberId
   * Atualizar cargo do membro (requer MANAGE_MEMBERS)
   */
  async updateMemberRole(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const orgId = Number(req.params.id);
      const memberId = Number(req.params.memberId);
      const result = await organizationService.updateMemberRole(Number(req.user.sub), orgId, memberId, req.body.roleId);
      res.json(result);
    } catch (err) {
      next(err);
    }
  }

  /**
   * DELETE /organizations/:id/members/:memberId
   * Remover membro (requer MANAGE_MEMBERS)
   */
  async removeMember(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const orgId = Number(req.params.id);
      const memberId = Number(req.params.memberId);
      await organizationService.removeMember(Number(req.user.sub), orgId, memberId);
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  }

  // ----------------------------------------------------------
  // ROLES
  // ----------------------------------------------------------

  /**
   * GET /organizations/:id/roles
   * Listar cargos (requer ser membro ativo)
   */
  async listRoles(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const orgId = Number(req.params.id);
      const result = await organizationService.listRoles(Number(req.user.sub), orgId);
      res.json({ data: result });
    } catch (err) {
      next(err);
    }
  }

  /**
   * POST /organizations/:id/roles
   * Criar cargo (requer MANAGE_ROLES)
   */
  async createRole(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const orgId = Number(req.params.id);
      const result = await organizationService.createRole(Number(req.user.sub), orgId, req.body as CreateRoleInput);
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  }

  /**
   * PATCH /organizations/:id/roles/:roleId
   * Atualizar cargo (requer MANAGE_ROLES)
   */
  async updateRole(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const orgId = Number(req.params.id);
      const roleId = Number(req.params.roleId);
      const result = await organizationService.updateRole(Number(req.user.sub), orgId, roleId, req.body as UpdateRoleInput);
      res.json(result);
    } catch (err) {
      next(err);
    }
  }

  /**
   * DELETE /organizations/:id/roles/:roleId
   * Excluir cargo (requer MANAGE_ROLES)
   */
  async deleteRole(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const orgId = Number(req.params.id);
      const roleId = Number(req.params.roleId);
      await organizationService.deleteRole(Number(req.user.sub), orgId, roleId);
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  }

  // ----------------------------------------------------------
  // INVITES
  // ----------------------------------------------------------

  /**
   * POST /organizations/:id/invites
   * Criar convite (requer INVITE_MEMBERS)
   */
  async createInvite(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const orgId = Number(req.params.id);
      const result = await organizationService.createInvite(Number(req.user.sub), orgId, req.body as CreateInviteInput);
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  }

  /**
   * GET /organizations/:id/invites
   * Listar convites (requer INVITE_MEMBERS)
   */
  async listInvites(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const orgId = Number(req.params.id);
      const result = await organizationService.listInvites(Number(req.user.sub), orgId);
      res.json({ data: result });
    } catch (err) {
      next(err);
    }
  }

  /**
   * DELETE /organizations/:id/invites/:inviteId
   * Revogar convite (requer INVITE_MEMBERS)
   */
  async revokeInvite(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const orgId = Number(req.params.id);
      const inviteId = Number(req.params.inviteId);
      await organizationService.revokeInvite(Number(req.user.sub), orgId, inviteId);
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  }

  /**
   * GET /organizations/invites/:token
   * Validar convite (público - não requer auth)
   */
  async validateInvite(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const token = Array.isArray(req.params.token) ? req.params.token[0] : req.params.token;
      if (!token) {
        res.status(400).json({ error: "VALIDATION_ERROR", message: "Token inválido" });
        return;
      }
      const result = await organizationService.validateInvite(token);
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
   * POST /organizations/invites/accept
   * Aceitar convite (requer auth)
   */
  async acceptInvite(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const result = await organizationService.acceptInvite(Number(req.user.sub), req.body.token);
      res.json(result);
    } catch (err) {
      next(err);
    }
  }

  // ----------------------------------------------------------
  // JOIN REQUESTS
  // ----------------------------------------------------------

  /**
   * GET /organizations/:id/join-requests
   * Listar solicitações de entrada (requer MANAGE_MEMBERS)
   */
  async listJoinRequests(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const orgId = Number(req.params.id);
      const result = await organizationService.listJoinRequests(Number(req.user.sub), orgId);
      res.json({ data: result });
    } catch (err) {
      next(err);
    }
  }

  /**
   * POST /organizations/:id/join-requests/:requestId
   * Aprovar/rejeitar solicitação (requer MANAGE_MEMBERS)
   */
  async resolveJoinRequest(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const orgId = Number(req.params.id);
      const requestId = Number(req.params.requestId);
      await organizationService.resolveJoinRequest(
        Number(req.user.sub),
        orgId,
        requestId,
        req.body.approved,
        req.body.roleId
      );
      res.json({ resolved: true });
    } catch (err) {
      next(err);
    }
  }

  // ----------------------------------------------------------
  // ORGANIZATION TASKS
  // ----------------------------------------------------------

  /**
   * GET /organizations/:id/tasks
   * Listar tarefas da organização
   */
  async listTasks(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const orgId = Number(req.params.id);
      const result = await organizationService.listTasks(Number(req.user.sub), orgId, req.query as unknown as ListOrganizationTasksQuery);
      res.json(result);
    } catch (err) {
      next(err);
    }
  }

  /**
   * POST /organizations/:id/tasks
   * Criar tarefa (requer MANAGE_TASKS)
   */
  async createTask(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const orgId = Number(req.params.id);
      const result = await organizationService.createTask(Number(req.user.sub), orgId, req.body as CreateOrganizationTaskInput);
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  }

  /**
   * GET /organizations/:id/tasks/:taskId
   * Detalhes da tarefa
   */
  async getTask(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const orgId = Number(req.params.id);
      const taskId = Number(req.params.taskId);
      const result = await organizationService.getTask(Number(req.user.sub), orgId, taskId);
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
   * PATCH /organizations/:id/tasks/:taskId
   * Atualizar tarefa (requer MANAGE_TASKS)
   */
  async updateTask(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const orgId = Number(req.params.id);
      const taskId = Number(req.params.taskId);
      const result = await organizationService.updateTask(Number(req.user.sub), orgId, taskId, req.body as UpdateOrganizationTaskInput);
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
   * DELETE /organizations/:id/tasks/:taskId
   * Excluir tarefa (requer MANAGE_TASKS)
   */
  async deleteTask(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const orgId = Number(req.params.id);
      const taskId = Number(req.params.taskId);
      await organizationService.deleteTask(Number(req.user.sub), orgId, taskId);
      res.status(204).send();
    } catch (err) {
      if (err instanceof NotFoundError) {
        res.status(404).json({ error: "NOT_FOUND", message: err.message });
        return;
      }
      next(err);
    }
  }

  // ----------------------------------------------------------
  // ORGANIZATION EVENTS (History/Logs)
  // ----------------------------------------------------------

  /**
   * GET /organizations/:id/events
   * Listar eventos/histórico da organização (requer MANAGE_ORGANIZATION)
   */
  async listEvents(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const orgId = Number(req.params.id);
      const result = await organizationService.listEvents(Number(req.user.sub), orgId, req.query as unknown as ListOrganizationEventsQuery);
      res.json(result);
    } catch (err) {
      next(err);
    }
  }
}

export const organizationController = new OrganizationController();