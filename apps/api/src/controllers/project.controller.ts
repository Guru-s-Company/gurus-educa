import type { Request, Response, NextFunction } from "express";
import { projectService } from "../services/project.service";
import { UnauthorizedError } from "../lib/errors";
import type {
  CreateProjectInput,
  CreateProjectRoleInput,
  CreateProjectTaskInput,
  CreateProjectVersionInput,
  ListProjectsQuery,
  UpdateProjectInput,
  UpdateProjectRoleInput,
  UpdateProjectTaskInput,
  CreateContributionInput,
  ResolveContributionInput,
  ContributionListQuery,
  CreateContributionAttachmentInput,
  ProjectFileUploadInput,
} from "../lib/validators/project";

export class ProjectController {
  // ----------------------------------------------------------
  // PROJECT CRUD
  // ----------------------------------------------------------

  /**
   * POST /projects
   * Criar projeto - qualquer usuário autenticado
   * Body: CreateProjectInput
   * Response: 201 Project
   */
  async createProject(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const result = await projectService.createProject(Number(req.user.sub), req.validatedBody as CreateProjectInput);
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  }

  /**
   * GET /projects
   * Listar projetos (filtros: mine, search, visibility, organizationId)
   * Query: ListProjectsQuery (page, limit, sortBy, sortOrder, mine, search, visibility, organizationId)
   * Response: 200 { data: Project[], pagination }
   */
  async listProjects(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      // Use validatedQuery which has Zod defaults applied (page=1, limit=20)
      const result = await projectService.listProjects(Number(req.user.sub), req.validatedQuery as ListProjectsQuery);
      res.json(result);
    } catch (err) {
      next(err);
    }
  }

  /**
   * GET /projects/:id
   * Detalhes do projeto - membro ativo, owner, org pública ou projeto público
   * Middleware: requireProjectMembership (para projetos privados)
   * Params: projectId
   * Response: 200 ProjectDetail
   */
  async getProject(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const projectId = Number(req.params.id);
      const result = await projectService.getProject(Number(req.user.sub), projectId);
      res.json(result);
    } catch (err) {
      next(err);
    }
  }

  /**
   * PATCH /projects/:id
   * Atualizar projeto - requer MANAGE_PROJECT
   * Middleware: requireProjectPermission("MANAGE_PROJECT")
   * Body: UpdateProjectInput
   * Response: 200 Project
   */
  async updateProject(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const projectId = Number(req.params.id);
      const result = await projectService.updateProject(Number(req.user.sub), projectId, req.validatedBody as UpdateProjectInput);
      res.json(result);
    } catch (err) {
      next(err);
    }
  }

  /**
   * DELETE /projects/:id
   * Excluir projeto (soft delete) - requer MANAGE_PROJECT
   * Middleware: requireProjectPermission("MANAGE_PROJECT")
   * Response: 204
   */
  async deleteProject(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const projectId = Number(req.params.id);
      await projectService.deleteProject(Number(req.user.sub), projectId);
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  }

  /**
   * POST /projects/:id/transfer
   * Transferir propriedade do projeto - requer MANAGE_PROJECT + ser owner atual
   * Middleware: requireProjectPermission("MANAGE_PROJECT")
   * Body: TransferProjectInput { ownerUserId }
   * Response: 200 Project
   */
  async transferProject(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const projectId = Number(req.params.id);
      const validated = req.validatedBody as { ownerUserId: number };
      const result = await projectService.transferProject(Number(req.user.sub), projectId, validated.ownerUserId);
      res.json(result);
    } catch (err) {
      next(err);
    }
  }

  // ----------------------------------------------------------
  // MEMBERS
  // ----------------------------------------------------------

  /**
   * GET /projects/:id/members
   * Listar membros do projeto - requer ser membro ativo
   * Middleware: requireProjectMembership
   * Query: ListProjectMembersQuery (page, limit, search)
   * Response: 200 { data: Member[], pagination }
   */
  async listMembers(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const projectId = Number(req.params.id);
      const page = Number(req.query.page ?? 1);
      const limit = Number(req.query.limit ?? 20);
      const search = typeof req.query.search === "string" ? req.query.search : undefined;
      const result = await projectService.listMembers(Number(req.user.sub), projectId, page, limit, search);
      res.json(result);
    } catch (err) {
      next(err);
    }
  }

  /**
   * POST /projects/:id/members
   * Adicionar membro ao projeto - requer INVITE_COLLABORATORS
   * Middleware: requireProjectPermission("INVITE_COLLABORATORS")
   * Body: AddProjectMemberInput { userId, roleId? }
   * Response: 201 Member
   */
  async addMember(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const projectId = Number(req.params.id);
      const validated = req.validatedBody as { userId: number; roleId?: number };
      const result = await projectService.addMember(
        Number(req.user.sub),
        projectId,
        validated.userId,
        validated.roleId,
      );
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  }

  /**
   * POST /projects/:id/members/leave
   * Sair do projeto - membro ativo (não owner)
   * Middleware: requireProjectMembership
   * Response: 204
   */
  async leaveProject(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const projectId = Number(req.params.id);
      await projectService.leaveProject(Number(req.user.sub), projectId);
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  }

  /**
   * PATCH /projects/:id/members/:memberId
   * Atualizar cargo/permissões do membro - requer MANAGE_MEMBERS
   * Middleware: requireProjectPermission("MANAGE_MEMBERS")
   * Body: ProjectMemberRoleInput { roleId, permissionOverrides? }
   * Response: 200 Member
   */
  async updateMember(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const projectId = Number(req.params.id);
      const memberId = Number(req.params.memberId);
      const validated = req.validatedBody as { roleId: number; permissionOverrides?: Array<{ permission: "MANAGE_MEMBERS" | "MANAGE_TASKS" | "MANAGE_PROJECT" | "INVITE_COLLABORATORS" | "EDIT_DESCRIPTION" | "UPLOAD_FILES" | "DELETE_FILES" | "MANAGE_VERSIONS" | "REVIEW_CONTRIBUTIONS" | "PUBLISH_PROJECT" | "VIEW_HISTORY"; allowed: boolean }> };
      const result = await projectService.updateMember(
        Number(req.user.sub),
        projectId,
        memberId,
        validated.roleId,
        validated.permissionOverrides,
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  }

  /**
   * DELETE /projects/:id/members/:memberId
   * Remover membro - requer MANAGE_MEMBERS
   * Middleware: requireProjectPermission("MANAGE_MEMBERS")
   * Response: 204
   */
  async removeMember(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const projectId = Number(req.params.id);
      const memberId = Number(req.params.memberId);
      await projectService.removeMember(Number(req.user.sub), projectId, memberId);
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  }

  // ----------------------------------------------------------
  // ROLES
  // ----------------------------------------------------------

  /**
   * GET /projects/:id/roles
   * Listar cargos do projeto - requer ser membro ativo
   * Middleware: requireProjectMembership
   * Response: 200 { data: Role[] }
   */
  async listRoles(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const projectId = Number(req.params.id);
      const result = await projectService.listRoles(Number(req.user.sub), projectId);
      res.json({ data: result });
    } catch (err) {
      next(err);
    }
  }

  /**
   * POST /projects/:id/roles
   * Criar cargo - requer MANAGE_MEMBERS
   * Middleware: requireProjectPermission("MANAGE_MEMBERS")
   * Body: CreateProjectRoleInput
   * Response: 201 Role
   */
  async createRole(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const projectId = Number(req.params.id);
      const result = await projectService.createRole(Number(req.user.sub), projectId, req.validatedBody as CreateProjectRoleInput);
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  }

  /**
   * PATCH /projects/:id/roles/:roleId
   * Atualizar cargo - requer MANAGE_MEMBERS
   * Middleware: requireProjectPermission("MANAGE_MEMBERS")
   * Body: UpdateProjectRoleInput
   * Response: 200 Role
   */
  async updateRole(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const projectId = Number(req.params.id);
      const roleId = Number(req.params.roleId);
      const result = await projectService.updateRole(Number(req.user.sub), projectId, roleId, req.validatedBody as UpdateProjectRoleInput);
      res.json(result);
    } catch (err) {
      next(err);
    }
  }

  /**
   * DELETE /projects/:id/roles/:roleId
   * Excluir cargo - requer MANAGE_MEMBERS
   * Middleware: requireProjectPermission("MANAGE_MEMBERS")
   * Response: 204
   */
  async deleteRole(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const projectId = Number(req.params.id);
      const roleId = Number(req.params.roleId);
      await projectService.deleteRole(Number(req.user.sub), projectId, roleId);
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  }

  // ----------------------------------------------------------
  // VERSIONS
  // ----------------------------------------------------------

  /**
   * GET /projects/:id/versions
   * Listar versões do projeto - requer ser membro ativo
   * Middleware: requireProjectMembership
   * Query: ProjectHistoryQuery (page, limit)
   * Response: 200 { data: Version[], pagination }
   */
  async listVersions(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const projectId = Number(req.params.id);
      const page = Number(req.query.page ?? 1);
      const limit = Number(req.query.limit ?? 20);
      const result = await projectService.listVersions(Number(req.user.sub), projectId, page, limit);
      res.json(result);
    } catch (err) {
      next(err);
    }
  }

  /**
   * POST /projects/:id/versions
   * Criar versão - requer MANAGE_VERSIONS
   * Middleware: requireProjectPermission("MANAGE_VERSIONS")
   * Body: CreateProjectVersionInput { description? }
   * Response: 201 Version
   */
  async createVersion(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const projectId = Number(req.params.id);
      const validated = req.validatedBody as CreateProjectVersionInput;
      const result = await projectService.createVersion(Number(req.user.sub), projectId, validated.description);
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  }

  /**
   * GET /projects/:id/versions/:versionId
   * Detalhes da versão - requer ser membro ativo
   * Middleware: requireProjectMembership
   * Response: 200 VersionDetail
   */
  async getVersion(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const projectId = Number(req.params.id);
      const versionId = Number(req.params.versionId);
      const result = await projectService.getVersion(Number(req.user.sub), projectId, versionId);
      res.json(result);
    } catch (err) {
      next(err);
    }
  }

  // ----------------------------------------------------------
  // FILES
  // ----------------------------------------------------------

  /**
   * POST /projects/:id/files/presign
   * Gerar presigned URL para upload de arquivo - requer UPLOAD_FILES
   * Middleware: requireProjectPermission("UPLOAD_FILES")
   * Body: ProjectFileUploadInput { versionId, originalName, mimeType, sizeBytes, logicalPath }
   * Response: 201 { uploadUrl, downloadUrl, key, file }
   */
  async createFileUpload(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const projectId = Number(req.params.id);
      const validated = req.validatedBody as ProjectFileUploadInput;
      const result = await projectService.createProjectFileUpload(Number(req.user.sub), projectId, validated);
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  }

  /**
   * GET /projects/:id/files
   * Listar arquivos do projeto - requer ser membro ativo
   * Middleware: requireProjectMembership
   * Query: ListProjectFilesQuery (page, limit, current, versionId)
   * Response: 200 { data: File[], pagination }
   */
  async listFiles(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const projectId = Number(req.params.id);
      const page = Number(req.query.page ?? 1);
      const limit = Number(req.query.limit ?? 20);
      const current = req.query.current === undefined ? true : req.query.current === "true";
      const versionId = req.query.versionId === undefined ? undefined : Number(req.query.versionId);
      const result = await projectService.listFiles(Number(req.user.sub), projectId, page, limit, current, versionId);
      res.json(result);
    } catch (err) {
      next(err);
    }
  }

  /**
   * GET /projects/:id/files/:fileId/download
   * Gerar URL de download - requer permissão de download ou ser membro
   * Middleware: requireProjectMembership (base), verificação fina no service
   * Response: 200 { downloadUrl }
   */
  async getFileDownloadUrl(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const projectId = Number(req.params.id);
      const fileId = Number(req.params.fileId);
      const result = await projectService.getFileDownloadUrl(Number(req.user.sub), projectId, fileId);
      res.json(result);
    } catch (err) {
      next(err);
    }
  }

  /**
   * DELETE /projects/:id/files/:fileId
   * Remover arquivo da versão atual - requer DELETE_FILES
   * Middleware: requireProjectPermission("DELETE_FILES")
   * Response: 204
   */
  async deleteFile(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const projectId = Number(req.params.id);
      const fileId = Number(req.params.fileId);
      await projectService.deleteFile(Number(req.user.sub), projectId, fileId);
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  }

  // ----------------------------------------------------------
  // TASKS
  // ----------------------------------------------------------

  /**
   * GET /projects/:id/tasks
   * Listar tarefas do projeto - requer ser membro ativo
   * Middleware: requireProjectMembership
   * Query: ProjectHistoryQuery (page, limit)
   * Response: 200 { data: Task[], pagination }
   */
  async listTasks(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const projectId = Number(req.params.id);
      const page = Number(req.query.page ?? 1);
      const limit = Number(req.query.limit ?? 20);
      const result = await projectService.listTasks(Number(req.user.sub), projectId, page, limit);
      res.json(result);
    } catch (err) {
      next(err);
    }
  }

  /**
   * POST /projects/:id/tasks
   * Criar tarefa - requer MANAGE_TASKS
   * Middleware: requireProjectPermission("MANAGE_TASKS")
   * Body: CreateProjectTaskInput
   * Response: 201 Task
   */
  async createTask(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const projectId = Number(req.params.id);
      // Use validatedBody which has Zod defaults applied (assigneeMemberIds=[])
      const result = await projectService.createTask(Number(req.user.sub), projectId, req.validatedBody as CreateProjectTaskInput);
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  }

  /**
   * PATCH /projects/:id/tasks/:taskId
   * Atualizar tarefa - requer permissão apropriada (autor, assignee, owner, MANAGE_TASKS)
   * Middleware: requireProjectMembership (base), permissão fina no service
   * Body: UpdateProjectTaskInput
   * Response: 200 Task
   */
  async updateTask(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const projectId = Number(req.params.id);
      const taskId = Number(req.params.taskId);
      const result = await projectService.updateTask(Number(req.user.sub), projectId, taskId, req.validatedBody as UpdateProjectTaskInput);
      res.json(result);
    } catch (err) {
      next(err);
    }
  }

  /**
   * DELETE /projects/:id/tasks/:taskId
   * Excluir tarefa - requer MANAGE_TASKS
   * Middleware: requireProjectPermission("MANAGE_TASKS")
   * Response: 204
   */
  async deleteTask(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const projectId = Number(req.params.id);
      const taskId = Number(req.params.taskId);
      await projectService.deleteTask(Number(req.user.sub), projectId, taskId);
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  }

  // ----------------------------------------------------------
  // CONTRIBUTION REQUESTS
  // ----------------------------------------------------------

  /**
   * POST /projects/:id/contributions
   * Criar solicitação de contribuição - projeto deve permitir e usuário não pode ser membro/owner
   * Middleware: requireProjectMembership NÃO (pode não ser membro ainda)
   * Body: CreateContributionInput { message }
   * Response: 201 ContributionRequest
   */
  async createContributionRequest(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const projectId = Number(req.params.id);
      const result = await projectService.createContributionRequest(Number(req.user.sub), projectId, req.validatedBody as CreateContributionInput);
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  }

  /**
   * GET /projects/:id/contributions
   * Listar solicitações de contribuição - requer REVIEW_CONTRIBUTIONS
   * Middleware: requireProjectPermission("REVIEW_CONTRIBUTIONS")
   * Query: ContributionListQuery (page, limit, status)
   * Response: 200 { data: ContributionRequest[], pagination }
   */
  async listContributionRequests(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const projectId = Number(req.params.id);
      // Use validatedQuery which has Zod defaults applied (page=1, limit=20)
      const result = await projectService.listContributionRequests(Number(req.user.sub), projectId, req.validatedQuery as ContributionListQuery);
      res.json(result);
    } catch (err) {
      next(err);
    }
  }

  /**
   * GET /projects/:id/contributions/mine
   * Listar minhas solicitações de contribuição - requer ser membro ativo
   * Middleware: requireProjectMembership
   * Query: ContributionListQuery (page, limit, status)
   * Response: 200 { data: ContributionRequest[], pagination }
   */
  async listMyContributionRequests(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      // Use validatedQuery which has Zod defaults applied (page=1, limit=20)
      const result = await projectService.listMyContributionRequests(Number(req.user.sub), req.validatedQuery as ContributionListQuery);
      res.json(result);
    } catch (err) {
      next(err);
    }
  }

  /**
   * POST /projects/:id/contributions/:requestId/review
   * Aprovar/rejeitar solicitação - requer REVIEW_CONTRIBUTIONS
   * Middleware: requireProjectPermission("REVIEW_CONTRIBUTIONS")
   * Body: ResolveContributionInput { status: ACCEPTED|REJECTED }
   * Response: 200 ContributionRequest
   */
  async resolveContributionRequest(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const projectId = Number(req.params.id);
      const requestId = Number(req.params.requestId);
      const result = await projectService.resolveContributionRequest(
        Number(req.user.sub),
        projectId,
        requestId,
        req.validatedBody as ResolveContributionInput,
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  }

  /**
   * POST /projects/:id/contributions/:requestId/withdraw
   * Retirar solicitação própria - requer ser o solicitante
   * Middleware: requireProjectMembership (base), verificação de ownership no service
   * Response: 204
   */
  async withdrawContributionRequest(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const projectId = Number(req.params.id);
      const requestId = Number(req.params.requestId);
      await projectService.withdrawContributionRequest(Number(req.user.sub), projectId, requestId);
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  }

  /**
   * GET /projects/:id/contributions/:requestId
   * Detalhes de uma solicitação
   * Middleware: requireProjectMembership (base), verificação fina no service
   * Response: 200 ContributionRequest
   */
  async getContributionRequest(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const projectId = Number(req.params.id);
      const requestId = Number(req.params.requestId);
      const result = await projectService.getContributionRequest(Number(req.user.sub), projectId, requestId);
      res.json(result);
    } catch (err) {
      next(err);
    }
  }

  /**
   * POST /projects/:id/contributions/:requestId/attachments/presign
   * Gerar presigned URL para anexo da solicitação - requer ser o solicitante
   * Middleware: requireProjectMembership (base), verificação no service
   * Body: CreateContributionAttachmentInput { originalName, mimeType, sizeBytes }
   * Response: 201 { uploadUrl, key, downloadUrl }
   */
  async createContributionAttachmentPresignedUrl(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const projectId = Number(req.params.id);
      const requestId = Number(req.params.requestId);
      const result = await projectService.createContributionAttachmentPresignedUrl(
        Number(req.user.sub),
        projectId,
        requestId,
        req.validatedBody as CreateContributionAttachmentInput,
      );
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  }

  /**
   * DELETE /projects/:id/contributions/:requestId/attachments/:attachmentId
   * Remover anexo da solicitação
   * Middleware: requireProjectMembership (base), verificação fina no service
   * Response: 204
   */
  async deleteContributionAttachment(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const projectId = Number(req.params.id);
      const requestId = Number(req.params.requestId);
      const attachmentId = Number(req.params.attachmentId);
      await projectService.deleteContributionAttachment(Number(req.user.sub), projectId, requestId, attachmentId);
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  }

  /**
   * GET /projects/:id/contributions/:requestId/attachments/:attachmentId/download
   * Gerar URL de download do anexo - requer ser solicitante, membro (se aceito) ou REVIEW_CONTRIBUTIONS
   * Middleware: requireProjectMembership (base), verificação fina no service
   * Response: 200 { downloadUrl }
   */
  async getContributionAttachmentDownloadUrl(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const projectId = Number(req.params.id);
      const requestId = Number(req.params.requestId);
      const attachmentId = Number(req.params.attachmentId);
      const result = await projectService.getContributionAttachmentDownloadUrl(
        Number(req.user.sub),
        projectId,
        requestId,
        attachmentId,
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  }

  // ----------------------------------------------------------
  // LIKES, FAVORITES, HISTORY
  // ----------------------------------------------------------

  /**
   * PUT /projects/:id/like
   * Curtir projeto - requer ser membro ativo
   * Middleware: requireProjectMembership
   * Response: 200 { liked: true }
   */
  async toggleLike(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const projectId = Number(req.params.id);
      const result = await projectService.toggleLike(Number(req.user.sub), projectId, req.method === "PUT");
      res.json(result);
    } catch (err) {
      next(err);
    }
  }

  /**
   * PUT /projects/:id/favorite
   * Favoritar projeto - requer ser membro ativo
   * Middleware: requireProjectMembership
   * Response: 200 { favorited: true }
   */
  async toggleFavorite(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const projectId = Number(req.params.id);
      const result = await projectService.toggleFavorite(Number(req.user.sub), projectId, req.method === "PUT");
      res.json(result);
    } catch (err) {
      next(err);
    }
  }

  /**
   * GET /projects/favorites
   * Listar projetos favoritos do usuário
   * Middleware: requireAuth (já no router)
   * Query: ProjectHistoryQuery (page, limit)
   * Response: 200 { data: Project[], pagination }
   */
  async listFavorites(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const page = Number(req.query.page ?? 1);
      const limit = Number(req.query.limit ?? 20);
      const result = await projectService.listFavorites(Number(req.user.sub), page, limit);
      res.json(result);
    } catch (err) {
      next(err);
    }
  }

  /**
   * GET /projects/:id/history
   * Histórico de auditoria do projeto - requer VIEW_HISTORY
   * Middleware: requireProjectPermission("VIEW_HISTORY")
   * Query: ProjectHistoryQuery (page, limit)
   * Response: 200 { data: Event[], pagination }
   */
  async listEvents(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Não autenticado" });
        return;
      }
      const projectId = Number(req.params.id);
      const page = Number(req.query.page ?? 1);
      const limit = Number(req.query.limit ?? 20);
      const result = await projectService.listEvents(Number(req.user.sub), projectId, page, limit);
      res.json(result);
    } catch (err) {
      next(err);
    }
  }
}

export const projectController = new ProjectController();