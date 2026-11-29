import { prisma } from "../lib/prisma";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "../lib/errors";
import {
  generateDownloadPresignedUrl,
  generateStorageKey,
  generateUploadPresignedUrl,
  isAllowedMimeType,
  isValidFileSize,
  STORAGE_PREFIXES,
} from "../lib/storage";
import { buildPaginatedResponse } from "../lib/validators/common";
import { WorkItemStatus, ProjectVisibility, ProjectMemberStatus, ProjectContributionStatus } from "../../generated/prisma/enums";
import type {
  CreateProjectInput,
  CreateProjectRoleInput,
  CreateProjectTaskInput,
  ListProjectsQuery,
  UpdateProjectInput,
  UpdateProjectRoleInput,
  UpdateProjectTaskInput,
  CreateContributionInput,
  ResolveContributionInput,
  ContributionListQuery,
  CreateContributionAttachmentInput,
} from "../lib/validators/project";

const PROJECT_PERMISSIONS = [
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
] as const;

const PROJECT_DETAILS = {
  ownerUser: { select: { id: true, name: true } },
  organization: { select: { id: true, name: true } },
  _count: {
    select: {
      members: { where: { status: "ACTIVE" } },
      likes: true,
      favorites: true,
      versions: true,
      tasks: true,
    },
  },
} as const;

type ProjectPermission = typeof PROJECT_PERMISSIONS[number];

export class ProjectService {
  private async findProject(projectId: number) {
    const project = await prisma.project.findFirst({
      where: { id: projectId, deletedAt: null },
    });
    if (!project) throw new NotFoundError("Projeto", projectId);
    return project;
  }

  // Visibilidade permite leitura; permissões da organização também podem administrar projetos.
  private async requireProjectVisibility(projectId: number, userId: number) {
    const project = await this.findProject(projectId);
    if (project.visibility === "PUBLIC" || project.ownerUserId === userId) return project;

    const member = await prisma.projectMember.findFirst({
      where: { projectId, userId, status: "ACTIVE" },
      select: { id: true },
    });
    if (member) return project;

    if (project.organizationId && project.visibility === "ORGANIZATION") {
      const organizationMember = await prisma.organizationMember.findFirst({
        where: { organizationId: project.organizationId, userId, status: "ACTIVE" },
        select: { id: true },
      });
      if (organizationMember) return project;
    }

    if (project.organizationId
      && await this.hasOrganizationPermission(project.organizationId, userId, "MANAGE_ORGANIZATION")) return project;
    throw new ForbiddenError("Você não tem acesso a este projeto");
  }

  private async hasOrganizationPermission(
    organizationId: number,
    userId: number,
    permission: string,
  ): Promise<boolean> {
    const organization = await prisma.organization.findFirst({
      where: { id: organizationId, deletedAt: null },
      select: { ownerId: true },
    });
    if (!organization) return false;
    if (organization.ownerId === userId) return true;

    const membership = await prisma.organizationMember.findFirst({
      where: { organizationId, userId, status: "ACTIVE" },
      include: { role: { include: { permissions: true } }, permissionOverrides: true },
    });
    if (!membership) return false;
    const override = membership.permissionOverrides.find((item) => item.permission === permission);
    return override?.allowed
      ?? membership.role.permissions.some((item) => item.permission === permission && item.allowed);
  }

  // ----------------------------------------------------------
  // CRUD E TRANSFERÊNCIA DE PROJETOS
  // ----------------------------------------------------------

  async createProject(userId: number, data: CreateProjectInput) {
    // Validação de negócio: visibilidade ORGANIZATION exige organizationId
    // (Também validado no schema Zod via .refine)
    if (data.visibility === "ORGANIZATION" && !data.organizationId) {
      throw new ValidationError("Projetos com visibilidade ORGANIZATION devem pertencer a uma organização");
    }

    if (data.organizationId) {
      const organization = await prisma.organization.findFirst({
        where: { id: data.organizationId, deletedAt: null },
        select: { ownerId: true },
      });
      if (!organization) throw new NotFoundError("Organização", data.organizationId);

      const canCreate = organization.ownerId === userId
        || await this.hasOrganizationPermission(data.organizationId, userId, "CREATE_PROJECTS");
      if (!canCreate) throw new ForbiddenError("Permissão necessária: CREATE_PROJECTS");
    }

    return prisma.$transaction(async (tx) => {
      const project = await tx.project.create({
        data: {
          name: data.name,
          description: data.description ?? null,
          visibility: data.visibility,
          allowDownload: data.allowDownload,
          allowContributionRequests: data.allowContributionRequests,
          createdById: userId,
          ownerUserId: data.organizationId ? null : userId,
          organizationId: data.organizationId ?? null,
        },
      });

      const ownerRole = await tx.projectRole.create({
        data: {
          projectId: project.id,
          name: "Proprietário",
          description: "Gerencia todas as áreas do projeto.",
          permissions: { create: PROJECT_PERMISSIONS.map((permission) => ({ permission, allowed: true })) },
        },
      });
      await tx.projectRole.create({
        data: {
          projectId: project.id,
          name: "Colaborador",
          description: "Pode visualizar e contribuir com o projeto.",
          isDefault: true,
          permissions: { create: [{ permission: "UPLOAD_FILES", allowed: true }] },
        },
      });
      await tx.projectMember.create({
        data: { projectId: project.id, userId, roleId: ownerRole.id, status: "ACTIVE" },
      });
      await tx.projectEvent.create({
        data: { projectId: project.id, actorId: userId, eventType: "PROJECT_CREATED" },
      });

      return tx.project.findUnique({ where: { id: project.id }, include: PROJECT_DETAILS });
    });
  }

  async listProjects(userId: number, query: ListProjectsQuery) {
    const { page, limit, search, visibility, organizationId, mine, sortBy, sortOrder } = query;
    const where: Record<string, unknown> = { deletedAt: null };
    if (visibility) where.visibility = visibility;
    if (organizationId) where.organizationId = organizationId;
    if (mine === true) {
      where.OR = [
        { ownerUserId: userId },
        { members: { some: { userId, status: "ACTIVE" } } },
      ];
    } else if (mine === false) {
      where.visibility = "PUBLIC";
    } else {
      where.OR = [
        { visibility: "PUBLIC" },
        { ownerUserId: userId },
        { members: { some: { userId, status: "ACTIVE" } } },
        {
          visibility: "ORGANIZATION",
          organization: { members: { some: { userId, status: "ACTIVE" } } },
        },
        { organization: { ownerId: userId } },
      ];
    }
    if (search) {
      where.AND = [{
        OR: [
          { name: { contains: search, mode: "insensitive" } },
          { description: { contains: search, mode: "insensitive" } },
        ],
      }];
    }

    const allowedSortFields = ["name", "createdAt", "updatedAt"];
    const orderField = sortBy && allowedSortFields.includes(sortBy) ? sortBy : "createdAt";
    const [projects, total] = await Promise.all([
      prisma.project.findMany({
        where,
        include: {
          ...PROJECT_DETAILS,
          likes: { where: { userId }, select: { userId: true } },
          favorites: { where: { userId }, select: { userId: true } },
        },
        orderBy: { [orderField]: sortOrder },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.project.count({ where }),
    ]);

    return buildPaginatedResponse(
      projects.map(({ likes, favorites, ...project }) => ({
        ...project,
        likedByMe: likes.length > 0,
        favoritedByMe: favorites.length > 0,
      })),
      total,
      page,
      limit,
    );
  }

  async getProject(userId: number, projectId: number) {
    await this.requireProjectVisibility(projectId, userId);
    const project = await prisma.project.findUnique({
      where: { id: projectId },
      include: {
        ...PROJECT_DETAILS,
        likes: { where: { userId }, select: { userId: true } },
        favorites: { where: { userId }, select: { userId: true } },
      },
    });
    if (!project) throw new NotFoundError("Projeto", projectId);
    const { likes, favorites, ...details } = project;
    return { ...details, likedByMe: likes.length > 0, favoritedByMe: favorites.length > 0 };
  }

  async updateProject(userId: number, projectId: number, data: UpdateProjectInput) {
    // Permissão MANAGE_PROJECT verificada no middleware requireProjectPermission
    const project = await this.findProject(projectId);

    // Verificações de negócio adicionais
    if (data.visibility === "ORGANIZATION" && !project.organizationId) {
      throw new ValidationError("A visibilidade ORGANIZATION exige um projeto de organização");
    }
    if (data.visibility !== undefined && data.visibility !== project.visibility) {
      // Troca de visibilidade requer PUBLISH_PROJECT
      if (project.ownerUserId !== userId) {
        const member = await prisma.projectMember.findFirst({
          where: { projectId, userId, status: "ACTIVE" },
          include: { role: { include: { permissions: true } }, permissionOverrides: true },
        });
        if (!member) throw new ForbiddenError("Você não é membro deste projeto");
        const override = member.permissionOverrides.find((item) => item.permission === "PUBLISH_PROJECT");
        const allowed = override?.allowed
          ?? member.role.permissions.some((item) => item.permission === "PUBLISH_PROJECT" && item.allowed);
        if (!allowed) throw new ForbiddenError("Permissão necessária: PUBLISH_PROJECT");
      }
    }
    return prisma.$transaction(async (tx) => {
      const updated = await tx.project.update({
        where: { id: projectId },
        data: Object.fromEntries(Object.entries(data).filter(([, value]) => value !== undefined)),
        include: PROJECT_DETAILS,
      });
      await tx.projectEvent.create({ data: { projectId, actorId: userId, eventType: "PROJECT_UPDATED" } });
      return updated;
    });
  }

  async deleteProject(userId: number, projectId: number) {
    // Permissão MANAGE_PROJECT verificada no middleware requireProjectPermission
    await prisma.$transaction([
      prisma.project.update({ where: { id: projectId }, data: { deletedAt: new Date() } }),
      prisma.projectEvent.create({ data: { projectId, actorId: userId, eventType: "PROJECT_DELETED" } }),
    ]);
  }

  async transferProject(userId: number, projectId: number, newOwnerId: number) {
    // Permissão MANAGE_PROJECT verificada no middleware requireProjectPermission
    const project = await this.findProject(projectId);
    if (project.ownerUserId !== userId) {
      throw new ForbiddenError("Somente o proprietário atual pode transferir este projeto");
    }
    if (newOwnerId === userId) throw new ValidationError("O novo proprietário já é o proprietário atual");
    const newOwner = await prisma.user.findUnique({ where: { id: newOwnerId }, select: { id: true, isActive: true } });
    if (!newOwner?.isActive) throw new NotFoundError("Usuário ativo", newOwnerId);

    await prisma.$transaction(async (tx) => {
      const ownerMembership = await tx.projectMember.findUnique({
        where: { projectId_userId: { projectId, userId } },
        select: { roleId: true },
      });
      const ownerRole = ownerMembership
        ? await tx.projectRole.findFirst({ where: { id: ownerMembership.roleId, projectId } })
        : null;
      const defaultRole = await tx.projectRole.findFirst({
        where: { projectId, isDefault: true, ...(ownerRole ? { id: { not: ownerRole.id } } : {}) },
      });
      if (!ownerRole || !defaultRole) throw new ConflictError("Os cargos padrão do projeto estão inconsistentes");
      await tx.projectRolePermission.deleteMany({ where: { roleId: ownerRole.id } });
      await tx.projectRolePermission.createMany({
        data: PROJECT_PERMISSIONS.map((permission) => ({ roleId: ownerRole.id, permission, allowed: true })),
      });

      const newMembership = await tx.projectMember.findUnique({
        where: { projectId_userId: { projectId, userId: newOwnerId } },
      });
      if (newMembership) {
        await tx.projectMember.update({
          where: { id: newMembership.id },
          data: { roleId: ownerRole.id, status: "ACTIVE", joinedAt: new Date(), leftAt: null, removedAt: null },
        });
      } else {
        await tx.projectMember.create({ data: { projectId, userId: newOwnerId, roleId: ownerRole.id } });
      }

      const oldMembership = await tx.projectMember.findUnique({
        where: { projectId_userId: { projectId, userId } },
      });
      if (oldMembership) {
        await tx.projectMember.update({ where: { id: oldMembership.id }, data: { roleId: defaultRole.id } });
      }
      if (newMembership) {
        await tx.projectMemberPermission.deleteMany({ where: { memberId: newMembership.id } });
      }
      if (oldMembership) {
        await tx.projectMemberPermission.deleteMany({ where: { memberId: oldMembership.id } });
      }
      await tx.project.update({ where: { id: projectId }, data: { ownerUserId: newOwnerId } });
      await tx.projectEvent.create({
        data: { projectId, actorId: userId, eventType: "PROJECT_OWNERSHIP_TRANSFERRED", details: { newOwnerId } },
      });
    });
    return this.getProject(newOwnerId, projectId);
  }

  // ----------------------------------------------------------
  // MEMBROS E CARGOS
  // ----------------------------------------------------------

  async listMembers(userId: number, projectId: number, page: number, limit: number, search?: string) {
    await this.requireProjectVisibility(projectId, userId);
    const where = {
      projectId,
      status: "ACTIVE" as const,
      ...(search ? { user: { name: { contains: search, mode: "insensitive" as const } } } : {}),
    };
    const [members, total] = await Promise.all([
      prisma.projectMember.findMany({
        where,
        include: {
          user: { select: { id: true, name: true } },
          role: { select: { id: true, name: true } },
        },
        orderBy: { joinedAt: "asc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.projectMember.count({ where }),
    ]);
    return buildPaginatedResponse(members, total, page, limit);
  }

  async addMember(userId: number, projectId: number, targetUserId: number, roleId?: number) {
    // Permissão INVITE_COLLABORATORS verificada no middleware requireProjectPermission
    const project = await this.findProject(projectId);
    const targetUser = await prisma.user.findUnique({ where: { id: targetUserId }, select: { id: true, isActive: true } });
    if (!targetUser?.isActive) throw new NotFoundError("Usuário ativo", targetUserId);

    const role = roleId
      ? await prisma.projectRole.findFirst({ where: { id: roleId, projectId } })
      : await prisma.projectRole.findFirst({ where: { projectId, isDefault: true } });
    if (!role) throw new ValidationError("Cargo inválido para este projeto");

    const existing = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId, userId: targetUserId } },
    });
    if (existing?.status === "ACTIVE") throw new ConflictError("O usuário já é membro deste projeto");

    return prisma.$transaction(async (tx) => {
      const member = existing
        ? await tx.projectMember.update({
          where: { id: existing.id },
          data: { roleId: role.id, status: "ACTIVE", joinedAt: new Date(), leftAt: null, removedAt: null },
          include: { user: { select: { id: true, name: true } }, role: { select: { id: true, name: true } } },
        })
        : await tx.projectMember.create({
          data: { projectId, userId: targetUserId, roleId: role.id },
          include: { user: { select: { id: true, name: true } }, role: { select: { id: true, name: true } } },
        });
      await tx.projectMemberPermission.deleteMany({ where: { memberId: member.id } });
      await tx.projectEvent.create({
        data: { projectId, actorId: userId, eventType: "PROJECT_MEMBER_ADDED", details: { memberUserId: targetUserId } },
      });
      return { ...member, projectName: project.name };
    });
  }

  async updateMember(
    actorId: number,
    projectId: number,
    memberId: number,
    roleId: number,
    permissionOverrides?: Array<{ permission: ProjectPermission; allowed: boolean }>,
  ) {
    // Permissão MANAGE_MEMBERS verificada no middleware requireProjectPermission
    const member = await prisma.projectMember.findFirst({ where: { id: memberId, projectId, status: "ACTIVE" } });
    if (!member) throw new NotFoundError("Membro", memberId);
    const project = await this.findProject(projectId);
    if (project.ownerUserId === member.userId) {
      throw new ValidationError("A propriedade do projeto não pode ser alterada pelo cargo do membro");
    }
    const role = await prisma.projectRole.findFirst({ where: { id: roleId, projectId } });
    if (!role) throw new ValidationError("Cargo inválido para este projeto");

    return prisma.$transaction(async (tx) => {
      if (permissionOverrides) {
        await tx.projectMemberPermission.deleteMany({ where: { memberId } });
        if (permissionOverrides.length) {
          await tx.projectMemberPermission.createMany({
            data: permissionOverrides.map((item) => ({ memberId, ...item })),
          });
        }
      }
      const updated = await tx.projectMember.update({
        where: { id: memberId },
        data: { roleId },
        include: {
          user: { select: { id: true, name: true } },
          role: { select: { id: true, name: true } },
          permissionOverrides: true,
        },
      });
      await tx.projectEvent.create({
        data: { projectId, actorId, eventType: "PROJECT_MEMBER_UPDATED", details: { memberUserId: member.userId } },
      });
      return updated;
    });
  }

  async removeMember(actorId: number, projectId: number, memberId: number) {
    const project = await this.findProject(projectId);
    const member = await prisma.projectMember.findFirst({ where: { id: memberId, projectId, status: "ACTIVE" } });
    if (!member) throw new NotFoundError("Membro", memberId);
    const isSelf = member.userId === actorId;
    if (isSelf) {
      if (project.ownerUserId === actorId) throw new ValidationError("O proprietário deve transferir o projeto antes de sair");
    } else {
      // Permissão MANAGE_MEMBERS verificada no middleware requireProjectPermission
      if (project.ownerUserId === member.userId) throw new ValidationError("Transfira a propriedade antes de remover o proprietário");
    }
    await prisma.$transaction([
      prisma.projectMember.update({
        where: { id: memberId },
        data: { status: isSelf ? "LEFT" : "REMOVED", leftAt: isSelf ? new Date() : null, removedAt: isSelf ? null : new Date() },
      }),
      prisma.projectEvent.create({
        data: { projectId, actorId, eventType: isSelf ? "PROJECT_MEMBER_LEFT" : "PROJECT_MEMBER_REMOVED", details: { memberUserId: member.userId } },
      }),
    ]);
  }

  async leaveProject(userId: number, projectId: number) {
    const project = await this.findProject(projectId);
    if (project.ownerUserId === userId) {
      throw new ValidationError("O proprietário deve transferir o projeto antes de sair");
    }
    const member = await prisma.projectMember.findFirst({
      where: { projectId, userId, status: "ACTIVE" },
      select: { id: true },
    });
    if (!member) throw new NotFoundError("Membro ativo do projeto", userId);
    await this.removeMember(userId, projectId, member.id);
  }

  async listRoles(userId: number, projectId: number) {
    await this.requireProjectVisibility(projectId, userId);
    return prisma.projectRole.findMany({
      where: { projectId },
      include: { permissions: true, _count: { select: { members: { where: { status: "ACTIVE" } } } } },
      orderBy: [{ isDefault: "desc" }, { name: "asc" }],
    });
  }

  async createRole(userId: number, projectId: number, data: CreateProjectRoleInput) {
    // Permissão MANAGE_MEMBERS verificada no middleware requireProjectPermission
    return prisma.$transaction(async (tx) => {
      if (data.isDefault) await tx.projectRole.updateMany({ where: { projectId, isDefault: true }, data: { isDefault: false } });
      const role = await tx.projectRole.create({
        data: {
          projectId,
          name: data.name,
          description: data.description ?? null,
          isDefault: data.isDefault,
          permissions: { create: data.permissions.map((permission) => ({ permission, allowed: true })) },
        },
        include: { permissions: true },
      });
      await tx.projectEvent.create({ data: { projectId, actorId: userId, eventType: "PROJECT_ROLE_CREATED", details: { roleId: role.id } } });
      return role;
    });
  }

  async updateRole(userId: number, projectId: number, roleId: number, data: UpdateProjectRoleInput) {
    // Permissão MANAGE_MEMBERS verificada no middleware requireProjectPermission
    const existing = await prisma.projectRole.findFirst({ where: { id: roleId, projectId } });
    if (!existing) throw new NotFoundError("Cargo", roleId);
    if (existing.isDefault && data.isDefault === false) {
      throw new ConflictError("Defina outro cargo padrão antes de remover o padrão atual");
    }
    return prisma.$transaction(async (tx) => {
      if (data.isDefault) await tx.projectRole.updateMany({ where: { projectId, isDefault: true, id: { not: roleId } }, data: { isDefault: false } });
      if (data.permissions) {
        await tx.projectRolePermission.deleteMany({ where: { roleId } });
      }
      const role = await tx.projectRole.update({
        where: { id: roleId },
        data: {
          ...(data.name !== undefined ? { name: data.name } : {}),
          ...(data.description !== undefined ? { description: data.description } : {}),
          ...(data.isDefault !== undefined ? { isDefault: data.isDefault } : {}),
          ...(data.permissions ? { permissions: { create: data.permissions.map((permission) => ({ permission, allowed: true })) } } : {}),
        },
        include: { permissions: true },
      });
      await tx.projectEvent.create({ data: { projectId, actorId: userId, eventType: "PROJECT_ROLE_UPDATED", details: { roleId } } });
      return role;
    });
  }

  async deleteRole(userId: number, projectId: number, roleId: number) {
    // Permissão MANAGE_MEMBERS verificada no middleware requireProjectPermission
    const role = await prisma.projectRole.findFirst({
      where: { id: roleId, projectId },
      include: { _count: { select: { members: true } } },
    });
    if (!role) throw new NotFoundError("Cargo", roleId);
    if (role.isDefault || role._count.members > 0) {
      throw new ConflictError("Não é possível excluir o cargo padrão ou um cargo ainda atribuído");
    }
    await prisma.$transaction([
      prisma.projectRole.delete({ where: { id: roleId } }),
      prisma.projectEvent.create({ data: { projectId, actorId: userId, eventType: "PROJECT_ROLE_DELETED", details: { roleId } } }),
    ]);
  }

  // ----------------------------------------------------------
  // VERSÕES E ARQUIVOS
  // ----------------------------------------------------------

  async createVersion(userId: number, projectId: number, description?: string | null) {
    // Permissão MANAGE_VERSIONS verificada no middleware requireProjectPermission
    return prisma.$transaction(async (tx) => {
      const latest = await tx.projectVersion.findFirst({
        where: { projectId },
        orderBy: { versionNumber: "desc" },
        select: { versionNumber: true },
      });
      const version = await tx.projectVersion.create({
        data: {
          projectId,
          versionNumber: (latest?.versionNumber ?? 0) + 1,
          description: description ?? null,
          createdById: userId,
        },
        include: { createdBy: { select: { id: true, name: true } }, files: true },
      });
      // Cada versão registra alterações; arquivos sem mudança continuam na versão original.
      await tx.projectEvent.create({
        data: { projectId, actorId: userId, eventType: "PROJECT_VERSION_CREATED", details: { versionId: version.id, versionNumber: version.versionNumber } },
      });
      return version;
    });
  }

  async listVersions(userId: number, projectId: number, page: number, limit: number) {
    await this.requireProjectVisibility(projectId, userId);
    const [versions, total] = await Promise.all([
      prisma.projectVersion.findMany({
        where: { projectId },
        include: { createdBy: { select: { id: true, name: true } }, _count: { select: { files: true } } },
        orderBy: { versionNumber: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.projectVersion.count({ where: { projectId } }),
    ]);
    return buildPaginatedResponse(versions, total, page, limit);
  }

  async getVersion(userId: number, projectId: number, versionId: number) {
    await this.requireProjectVisibility(projectId, userId);
    const version = await prisma.projectVersion.findFirst({
      where: { id: versionId, projectId },
      include: {
        createdBy: { select: { id: true, name: true } },
        files: { where: { removedAt: null }, include: { uploadedBy: { select: { id: true, name: true } } } },
      },
    });
    if (!version) throw new NotFoundError("Versão", versionId);
    return {
      ...version,
      files: version.files.map((file) => ({ ...file, sizeBytes: file.sizeBytes?.toString() ?? null })),
    };
  }

  async createProjectFileUpload(userId: number, projectId: number, data: {
    versionId: number;
    originalName: string;
    mimeType: string;
    sizeBytes: number;
    logicalPath: string;
  }) {
    // Permissão UPLOAD_FILES verificada no middleware requireProjectPermission
    if (!isAllowedMimeType(data.mimeType)) throw new ValidationError("Tipo de arquivo não permitido");
    if (!isValidFileSize(data.sizeBytes)) throw new ValidationError("Tamanho de arquivo inválido");
    const logicalPath = data.logicalPath.replace(/\\/g, "/").replace(/^\/+|\/+$/g, "");
    if (logicalPath.includes("\0") || logicalPath.split("/").some((part) => !part || part === "." || part === "..")) {
      throw new ValidationError("Caminho lógico inválido");
    }
    const version = await prisma.projectVersion.findFirst({ where: { id: data.versionId, projectId }, select: { id: true } });
    if (!version) throw new NotFoundError("Versão", data.versionId);

    const key = generateStorageKey(`${STORAGE_PREFIXES.PROJECT_FILE}/${projectId}`, userId, data.originalName);
    const { uploadUrl } = await generateUploadPresignedUrl(key, data.mimeType);
    const file = await prisma.$transaction(async (tx) => {
      // A substituição preserva o histórico e mantém atual apenas o arquivo mais recente do caminho.
      await tx.projectFile.updateMany({
        where: { logicalPath, isCurrent: true, removedAt: null, version: { projectId } },
        data: { isCurrent: false },
      });
      const created = await tx.projectFile.create({
        data: {
          versionId: data.versionId,
          uploadedById: userId,
          originalName: data.originalName,
          storageKey: key,
          mimeType: data.mimeType,
          sizeBytes: BigInt(data.sizeBytes),
          logicalPath,
        },
        include: { uploadedBy: { select: { id: true, name: true } } },
      });
      await tx.projectEvent.create({
        data: { projectId, actorId: userId, eventType: "PROJECT_FILE_UPLOADED", details: { fileId: created.id, logicalPath } },
      });
      return created;
    });
    return { ...file, sizeBytes: file.sizeBytes?.toString() ?? null, uploadUrl, key };
  }

  async listFiles(userId: number, projectId: number, page: number, limit: number, current?: boolean, versionId?: number) {
    await this.requireProjectVisibility(projectId, userId);
    const where = {
      version: { projectId },
      removedAt: null,
      ...(current === undefined ? {} : { isCurrent: current }),
      ...(versionId ? { versionId } : {}),
    };
    const [files, total] = await Promise.all([
      prisma.projectFile.findMany({
        where,
        include: {
          uploadedBy: { select: { id: true, name: true } },
          version: { select: { id: true, versionNumber: true } },
        },
        orderBy: [{ logicalPath: "asc" }, { uploadedAt: "desc" }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.projectFile.count({ where }),
    ]);
    return buildPaginatedResponse(
      files.map((file) => ({ ...file, sizeBytes: file.sizeBytes?.toString() ?? null })),
      total,
      page,
      limit,
    );
  }

  async getFileDownloadUrl(userId: number, projectId: number, fileId: number) {
    // Verificação de permissão de download (lógica de negócio complexa - mantida no service)
    const project = await this.requireProjectVisibility(projectId, userId);
    if (!project.allowDownload) {
      const member = await prisma.projectMember.findFirst({ where: { projectId, userId, status: "ACTIVE" }, select: { id: true } });
      const organizationManager = project.organizationId
        ? await this.hasOrganizationPermission(project.organizationId, userId, "MANAGE_ORGANIZATION")
        : false;
      if (!member && project.ownerUserId !== userId && !organizationManager) {
        throw new ForbiddenError("O download deste projeto não está habilitado");
      }
    }
    const file = await prisma.projectFile.findFirst({
      where: { id: fileId, version: { projectId }, removedAt: null },
      select: { storageKey: true },
    });
    if (!file) throw new NotFoundError("Arquivo", fileId);
    return { downloadUrl: await generateDownloadPresignedUrl(file.storageKey) };
  }

  async deleteFile(userId: number, projectId: number, fileId: number) {
    // Permissão DELETE_FILES verificada no middleware requireProjectPermission
    const file = await prisma.projectFile.findFirst({ where: { id: fileId, version: { projectId }, removedAt: null } });
    if (!file) throw new NotFoundError("Arquivo", fileId);
    // Keep the stored object and historical row; removal only clears the current version.
    await prisma.$transaction([
      prisma.projectFile.update({ where: { id: fileId }, data: { isCurrent: false } }),
      prisma.projectEvent.create({ data: { projectId, actorId: userId, eventType: "PROJECT_FILE_REMOVED", details: { fileId } } }),
    ]);
  }

  // ----------------------------------------------------------
  // TAREFAS DO PROJETO
  // ----------------------------------------------------------

  async listTasks(userId: number, projectId: number, page: number, limit: number) {
    await this.requireProjectVisibility(projectId, userId);
    const [tasks, total] = await Promise.all([
      prisma.projectTask.findMany({
        where: { projectId },
        include: {
          createdBy: { select: { id: true, name: true } },
          assignees: { include: { member: { include: { user: { select: { id: true, name: true } } } } } },
        },
        orderBy: [{ dueAt: "asc" }, { createdAt: "desc" }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.projectTask.count({ where: { projectId } }),
    ]);
    return buildPaginatedResponse(tasks, total, page, limit);
  }

  async createTask(userId: number, projectId: number, data: CreateProjectTaskInput) {
    // Permissão MANAGE_TASKS verificada no middleware requireProjectPermission
    await this.validateAssignees(projectId, data.assigneeMemberIds);
    return prisma.$transaction(async (tx) => {
      const task = await tx.projectTask.create({
        data: {
          projectId,
          createdById: userId,
          title: data.title,
          description: data.description ?? null,
          dueAt: data.dueAt ?? null,
          assignees: { create: data.assigneeMemberIds.map((memberId) => ({ memberId })) },
        },
        include: { assignees: true },
      });
      await tx.projectEvent.create({ data: { projectId, actorId: userId, eventType: "PROJECT_TASK_CREATED", details: { taskId: task.id } } });
      return task;
    });
  }

  async updateTask(userId: number, projectId: number, taskId: number, data: UpdateProjectTaskInput) {
    // Lógica de permissão complexa (autor, assignee, owner, MANAGE_TASKS) - mantida no service
    const project = await this.requireProjectVisibility(projectId, userId);
    const task = await prisma.projectTask.findFirst({ where: { id: taskId, projectId } });
    if (!task) throw new NotFoundError("Tarefa", taskId);
    const member = await prisma.projectMember.findFirst({
      where: { projectId, userId, status: "ACTIVE" },
      select: { id: true },
    });
    const isAssignee = await prisma.projectTaskAssignee.findFirst({
      where: { taskId, member: { userId, status: "ACTIVE" } },
      select: { memberId: true },
    });
    const isProjectOwner = project.ownerUserId === userId
      || (project.organizationId !== null
        && await this.hasOrganizationPermission(project.organizationId, userId, "MANAGE_ORGANIZATION"));
    if (task.createdById !== userId && !isAssignee && !isProjectOwner) {
      // Verifica MANAGE_TASKS se não é autor, assignee ou owner
      const membership = await prisma.projectMember.findFirst({
        where: { projectId, userId, status: "ACTIVE" },
        include: { role: { include: { permissions: true } }, permissionOverrides: true },
      });
      if (!membership) throw new ForbiddenError("Você não é membro deste projeto");
      const override = membership.permissionOverrides.find((item) => item.permission === "MANAGE_TASKS");
      const allowed = override?.allowed
        ?? membership.role.permissions.some((item) => item.permission === "MANAGE_TASKS" && item.allowed);
      if (!allowed) throw new ForbiddenError("Permissão necessária: MANAGE_TASKS");
    }
    if (!member && task.createdById === userId && !isProjectOwner) {
      throw new ForbiddenError("Você não é membro deste projeto");
    }
    if (isAssignee && task.createdById !== userId && !isProjectOwner
      && (data.title !== undefined || data.description !== undefined || data.dueAt !== undefined || data.assigneeMemberIds !== undefined)) {
      throw new ForbiddenError("Responsáveis podem alterar somente o status da tarefa");
    }
    if (data.assigneeMemberIds) await this.validateAssignees(projectId, data.assigneeMemberIds);

    return prisma.$transaction(async (tx) => {
      if (data.assigneeMemberIds) {
        await tx.projectTaskAssignee.deleteMany({ where: { taskId } });
        if (data.assigneeMemberIds.length) {
          await tx.projectTaskAssignee.createMany({
            data: data.assigneeMemberIds.map((memberId) => ({ taskId, memberId })),
          });
        }
      }
      const updated = await tx.projectTask.update({
        where: { id: taskId },
        data: {
          ...(data.title !== undefined ? { title: data.title } : {}),
          ...(data.description !== undefined ? { description: data.description } : {}),
          ...(data.status !== undefined ? { status: data.status } : {}),
          ...(data.dueAt !== undefined ? { dueAt: data.dueAt } : {}),
        },
        include: { assignees: true },
      });
      await tx.projectEvent.create({ data: { projectId, actorId: userId, eventType: "PROJECT_TASK_UPDATED", details: { taskId } } });
      return updated;
    });
  }

  async deleteTask(userId: number, projectId: number, taskId: number) {
    // Permissão MANAGE_TASKS verificada no middleware requireProjectPermission
    const task = await prisma.projectTask.findFirst({ where: { id: taskId, projectId }, select: { id: true } });
    if (!task) throw new NotFoundError("Tarefa", taskId);
    await prisma.$transaction([
      prisma.projectTask.delete({ where: { id: taskId } }),
      prisma.projectEvent.create({ data: { projectId, actorId: userId, eventType: "PROJECT_TASK_DELETED", details: { taskId } } }),
    ]);
  }

  private async validateAssignees(projectId: number, memberIds: number[]) {
    if (!memberIds.length) return;
    const members = await prisma.projectMember.findMany({
      where: { projectId, id: { in: memberIds }, status: "ACTIVE" },
      select: { id: true },
    });
    if (new Set(memberIds).size !== memberIds.length || members.length !== memberIds.length) {
      throw new ValidationError("Todos os responsáveis devem ser membros ativos e únicos do projeto");
    }
  }

  // ----------------------------------------------------------
  // LIKES, FAVORITES, HISTORY
  // ----------------------------------------------------------

  async toggleLike(userId: number, projectId: number, liked: boolean) {
    await this.requireProjectVisibility(projectId, userId);
    if (liked) {
      await prisma.projectLike.upsert({
        where: { projectId_userId: { projectId, userId } },
        create: { projectId, userId },
        update: {},
      });
    } else {
      await prisma.projectLike.deleteMany({ where: { projectId, userId } });
    }
    return { liked };
  }

  async toggleFavorite(userId: number, projectId: number, favorited: boolean) {
    await this.requireProjectVisibility(projectId, userId);
    if (favorited) {
      await prisma.projectFavorite.upsert({
        where: { projectId_userId: { projectId, userId } },
        create: { projectId, userId },
        update: {},
      });
    } else {
      await prisma.projectFavorite.deleteMany({ where: { projectId, userId } });
    }
    return { favorited };
  }

  async listFavorites(userId: number, page: number, limit: number) {
    const where = {
      userId,
      project: {
        deletedAt: null,
        OR: [
          { visibility: "PUBLIC" as const },
          { ownerUserId: userId },
          { members: { some: { userId, status: "ACTIVE" as const } } },
          { organization: { ownerId: userId } },
          {
            visibility: "ORGANIZATION" as const,
            organization: { members: { some: { userId, status: "ACTIVE" as const } } },
          },
        ],
      },
    };
    const [favorites, total] = await Promise.all([
      prisma.projectFavorite.findMany({
        where,
        include: { project: { include: PROJECT_DETAILS } },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.projectFavorite.count({ where }),
    ]);
    return buildPaginatedResponse(favorites.map(({ project, createdAt }) => ({ ...project, favoritedAt: createdAt })), total, page, limit);
  }

  async listEvents(userId: number, projectId: number, page: number, limit: number) {
    // Permissão VIEW_HISTORY verificada no middleware requireProjectPermission
    const [events, total] = await Promise.all([
      prisma.projectEvent.findMany({
        where: { projectId },
        include: { actor: { select: { id: true, name: true } } },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.projectEvent.count({ where: { projectId } }),
    ]);
    return buildPaginatedResponse(events, total, page, limit);
  }

  // ----------------------------------------------------------
  // CONTRIBUTION REQUESTS
  // ----------------------------------------------------------

  /**
   * Cria solicitação de contribuição (usuário externo)
   * Projeto deve ter allowContributionRequests = true
   */
  async createContributionRequest(userId: number, projectId: number, data: CreateContributionInput) {
    const project = await prisma.project.findUnique({
      where: { id: projectId, deletedAt: null },
      select: { id: true, allowContributionRequests: true, ownerUserId: true, organizationId: true, visibility: true },
    });
    if (!project) throw new NotFoundError("Projeto", projectId);

    if (!project.allowContributionRequests) {
      throw new ForbiddenError("Este projeto não aceita solicitações de contribuição");
    }

    // Verifica se usuário já tem solicitação pendente
    const existing = await prisma.projectContributionRequest.findFirst({
      where: { projectId, requesterId: userId, status: "PENDING" },
    });
    if (existing) throw new ConflictError("Você já tem uma solicitação pendente para este projeto");

    return prisma.$transaction(async (tx) => {
      const request = await tx.projectContributionRequest.create({
        data: {
          projectId,
          requesterId: userId,
          message: data.message,
          status: "PENDING",
        },
        include: { requester: { select: { id: true, name: true, email: true } } },
      });

      await tx.projectEvent.create({
        data: { projectId, actorId: userId, eventType: "CONTRIBUTION_REQUESTED", details: { requestId: request.id } },
      });

      return request;
    });
  }

  /**
   * Lista solicitações de contribuição (apenas quem tem REVIEW_CONTRIBUTIONS)
   */
  async listContributionRequests(userId: number, projectId: number, query: ContributionListQuery) {
    await this.requireProjectPermission(projectId, userId, "REVIEW_CONTRIBUTIONS");

    const { page = 1, limit = 20, sortBy = "createdAt", sortOrder = "desc", status } = query;
    const where: any = { projectId };
    if (status) where.status = status;

    const [requests, total] = await Promise.all([
      prisma.projectContributionRequest.findMany({
        where,
        include: {
          requester: { select: { id: true, name: true, email: true } },
          reviewedBy: { select: { id: true, name: true } },
          attachments: true,
        },
        orderBy: { [sortBy]: sortOrder },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.projectContributionRequest.count({ where }),
    ]);

    return buildPaginatedResponse(requests, total, page, limit);
  }

  /**
   * Minhas solicitações de contribuição
   */
  async listMyContributionRequests(userId: number, query: ContributionListQuery) {
    const { page = 1, limit = 20, sortBy = "createdAt", sortOrder = "desc", status } = query;
    const where: any = { requesterId: userId };
    if (status) where.status = status;

    const [requests, total] = await Promise.all([
      prisma.projectContributionRequest.findMany({
        where,
        include: {
          project: { select: { id: true, name: true, ownerUserId: true } },
          reviewedBy: { select: { id: true, name: true } },
          attachments: true,
        },
        orderBy: { [sortBy]: sortOrder },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.projectContributionRequest.count({ where }),
    ]);

    return buildPaginatedResponse(requests, total, page, limit);
  }

  /**
   * Busca detalhes de uma solicitação
   */
  async getContributionRequest(userId: number, projectId: number, requestId: number) {
    await this.requireProjectVisibility(projectId, userId);

    const request = await prisma.projectContributionRequest.findFirst({
      where: { id: requestId, projectId },
      include: {
        requester: { select: { id: true, name: true, email: true } },
        reviewedBy: { select: { id: true, name: true } },
        attachments: true,
      },
    });
    if (!request) throw new NotFoundError("Solicitação de contribuição", requestId);

    // Apenas requester ou quem tem REVIEW_CONTRIBUTIONS pode ver
    const membership = await this.getProjectMembership(projectId, userId);
    const isOwner = await this.isProjectOwner(projectId, userId);
    const canReview = membership ? this.hasProjectPermission(membership, "REVIEW_CONTRIBUTIONS") : isOwner;

    if (request.requesterId !== userId && !canReview) {
      throw new ForbiddenError("Você não tem permissão para ver esta solicitação");
    }

    return request;
  }

  /**
   * Aprova/Rejeita solicitação (requer REVIEW_CONTRIBUTIONS)
   */
  async resolveContributionRequest(userId: number, projectId: number, requestId: number, data: ResolveContributionInput) {
    const { membership } = await this.requireProjectPermission(projectId, userId, "REVIEW_CONTRIBUTIONS");

    const request = await prisma.projectContributionRequest.findFirst({ where: { id: requestId, projectId } });
    if (!request) throw new NotFoundError("Solicitação de contribuição", requestId);
    if (request.status !== "PENDING") throw new ConflictError("Solicitação já foi processada");

    return prisma.$transaction(async (tx) => {
      const updated = await tx.projectContributionRequest.update({
        where: { id: requestId },
        data: {
          status: data.status === "ACCEPTED" ? "ACCEPTED" : "REJECTED",
          reviewedById: userId,
          reviewedAt: new Date(),
        },
        include: { requester: { select: { id: true, name: true, email: true } } },
      });

      // Se aceita, adiciona como membro com role padrão
      if (data.status === "ACCEPTED") {
        const defaultRole = await tx.projectRole.findFirst({ where: { projectId, isDefault: true } });
        if (defaultRole) {
          await tx.projectMember.upsert({
            where: { projectId_userId: { projectId, userId: request.requesterId } },
            create: { projectId, userId: request.requesterId, roleId: defaultRole.id, status: "ACTIVE" },
            update: { roleId: defaultRole.id, status: "ACTIVE", joinedAt: new Date(), leftAt: null, removedAt: null },
          });
        }
      }

      await tx.projectEvent.create({
        data: { projectId, actorId: userId, eventType: "CONTRIBUTION_RESOLVED", details: { requestId, status: data.status } },
      });

      return updated;
    });
  }

  /**
   * Cancela própria solicitação (requer ser o requester)
   */
  async withdrawContributionRequest(userId: number, projectId: number, requestId: number) {
    const request = await prisma.projectContributionRequest.findFirst({ where: { id: requestId, projectId, requesterId: userId } });
    if (!request) throw new NotFoundError("Solicitação de contribuição", requestId);
    if (request.status !== "PENDING") throw new ConflictError("Apenas solicitações pendentes podem ser canceladas");

    return prisma.$transaction(async (tx) => {
      await tx.projectContributionRequest.update({ where: { id: requestId }, data: { status: "WITHDRAWN" } });
      await tx.projectEvent.create({ data: { projectId, actorId: userId, eventType: "CONTRIBUTION_WITHDRAWN", details: { requestId } } });
      return { withdrawn: true };
    });
  }

  // ----------------------------------------------------------
  // CONTRIBUTION ATTACHMENTS
  // ----------------------------------------------------------

  /**
   * Gera presigned URL para anexo em solicitação de contribuição
   */
  async createContributionAttachmentPresignedUrl(userId: number, projectId: number, requestId: number, data: CreateContributionAttachmentInput) {
    await this.requireProjectVisibility(projectId, userId);

    const request = await prisma.projectContributionRequest.findFirst({ where: { id: requestId, projectId } });
    if (!request) throw new NotFoundError("Solicitação de contribuição", requestId);
    if (request.requesterId !== userId) throw new ForbiddenError("Apenas o solicitante pode anexar arquivos");

    if (!isAllowedMimeType(data.mimeType) || !isValidFileSize(data.sizeBytes)) {
      throw new ValidationError("Tipo ou tamanho de arquivo inválido");
    }

    const key = generateStorageKey(STORAGE_PREFIXES.CONTRIBUTION_ATTACHMENT, userId, data.originalName);
    const { uploadUrl } = await generateUploadPresignedUrl(key, data.mimeType);

    await prisma.projectContributionAttachment.create({
      data: { requestId, originalName: data.originalName, storageKey: key, mimeType: data.mimeType, sizeBytes: BigInt(data.sizeBytes) },
    });

    return { uploadUrl, key, downloadUrl: await generateDownloadPresignedUrl(key) };
  }

  /**
   * Remove anexo de solicitação
   */
  async deleteContributionAttachment(userId: number, projectId: number, requestId: number, attachmentId: number) {
    const request = await prisma.projectContributionRequest.findFirst({ where: { id: requestId, projectId } });
    if (!request) throw new NotFoundError("Solicitação de contribuição", requestId);

    const attachment = await prisma.projectContributionAttachment.findFirst({ where: { id: attachmentId, requestId } });
    if (!attachment) throw new NotFoundError("Anexo", attachmentId);

    // Apenas requester ou reviewer/admin pode remover
    const membership = await this.getProjectMembership(projectId, userId);
    const isOwner = await this.isProjectOwner(projectId, userId);
    const canReview = membership ? this.hasProjectPermission(membership, "REVIEW_CONTRIBUTIONS") : isOwner;

    if (request.requesterId !== userId && !canReview) {
      throw new ForbiddenError("Você não tem permissão para remover este anexo");
    }

    // Note: deleteObject do storage seria ideal aqui
    await prisma.projectContributionAttachment.delete({ where: { id: attachmentId } });
  }

  /**
   * Gera URL de download para anexo de solicitação de contribuição
   */
  async getContributionAttachmentDownloadUrl(userId: number, projectId: number, requestId: number, attachmentId: number) {
    await this.requireProjectVisibility(projectId, userId);

    const request = await prisma.projectContributionRequest.findFirst({ where: { id: requestId, projectId } });
    if (!request) throw new NotFoundError("Solicitação de contribuição", requestId);

    const attachment = await prisma.projectContributionAttachment.findFirst({ where: { id: attachmentId, requestId } });
    if (!attachment) throw new NotFoundError("Anexo", attachmentId);

    // Permissão: requester, reviewer/admin, ou membro se solicitação aceita
    const membership = await this.getProjectMembership(projectId, userId);
    const isOwner = await this.isProjectOwner(projectId, userId);
    const canReview = membership ? this.hasProjectPermission(membership, "REVIEW_CONTRIBUTIONS") : isOwner;
    const isRequester = request.requesterId === userId;
    const isMemberWithAccess = request.status === "ACCEPTED" && membership;

    if (!isRequester && !canReview && !isMemberWithAccess) {
      throw new ForbiddenError("Você não tem permissão para acessar este anexo");
    }

    const downloadUrl = await generateDownloadPresignedUrl(attachment.storageKey);
    return { downloadUrl };
  }

  // ----------------------------------------------------------
  // HELPER METHODS FOR PERMISSIONS
  // ----------------------------------------------------------

  /**
   * Verifica se usuário tem permissão no projeto (requer membership ativo)
   */
  private async requireProjectPermission(projectId: number, userId: number, permission: string) {
    const membership = await prisma.projectMember.findFirst({
      where: { projectId, userId, status: "ACTIVE" },
      include: { role: { include: { permissions: true } }, permissionOverrides: true },
    });

    if (!membership) throw new ForbiddenError("Você não é membro deste projeto");

    const override = membership.permissionOverrides.find((p) => p.permission === permission);
    const allowed = override?.allowed ?? membership.role.permissions.some((p) => p.permission === permission && p.allowed);

    if (!allowed) throw new ForbiddenError(`Permissão necessária: ${permission}`);

    return { membership };
  }

  /**
   * Busca membership do usuário no projeto
   */
  private async getProjectMembership(projectId: number, userId: number) {
    return prisma.projectMember.findFirst({
      where: { projectId, userId, status: "ACTIVE" },
      include: { role: { include: { permissions: true } }, permissionOverrides: true },
    });
  }

  /**
   * Verifica se usuário é owner do projeto
   */
  private async isProjectOwner(projectId: number, userId: number) {
    const project = await prisma.project.findUnique({
      where: { id: projectId, deletedAt: null },
      select: { ownerUserId: true },
    });
    return project?.ownerUserId === userId;
  }

  /**
   * Verifica se membership tem permissão específica
   */
  private hasProjectPermission(membership: Awaited<ReturnType<typeof this.getProjectMembership>>, permission: string): boolean {
    if (!membership) return false;
    const override = membership.permissionOverrides.find((p) => p.permission === permission);
    return override?.allowed ?? membership.role.permissions.some((p) => p.permission === permission && p.allowed);
  }
}

export const projectService = new ProjectService();