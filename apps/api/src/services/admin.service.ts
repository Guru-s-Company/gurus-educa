import { randomUUID } from "node:crypto";
import { prisma } from "../lib/prisma";
import { NotFoundError, ForbiddenError, ConflictError, ValidationError } from "../lib/errors";
import { hashPassword } from "../lib/auth";
import { buildPaginatedResponse } from "../lib/validators/common";
import { adminAuditService } from "./adminAudit.service";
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

export interface AdminUserListItem {
  id: number;
  name: string;
  email: string;
  phone: string;
  education: string | null;
  avatar: string | null;
  isActive: boolean;
  isMasterAdmin: boolean;
  roles: string[];
  createdAt: Date;
  updatedAt: Date;
  _count: {
    ownedOrganizations: number;
    ownedProjects: number;
    organizationMemberships: number;
    projectMemberships: number;
  };
}

export interface AdminUserDetail extends AdminUserListItem {
  organizationMemberships: Array<{
    id: number;
    organizationId: number;
    organizationName: string;
    roleId: number;
    roleName: string;
    status: string;
    joinedAt: Date | null;
  }>;
  projectMemberships: Array<{
    id: number;
    projectId: number;
    projectName: string;
    roleId: number;
    roleName: string;
    status: string;
    joinedAt: Date | null;
  }>;
  /**
   * Resumo da atividade pública do usuário nas Comunidades.
   * Mensagens diretas nunca entram neste cálculo.
   */
  communityActivity: {
    messageCount: number;
    callCount: number;
    lastPublicActivityAt: Date | null;
  };
}

export interface AdminOrganizationListItem {
  id: number;
  name: string;
  description: string | null;
  visibility: string;
  joinPolicy: string;
  ownerId: number;
  ownerName: string;
  ownerEmail: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
  _count: {
    members: number;
    channels: number;
    projects: number;
  };
}

export interface AdminProjectListItem {
  id: number;
  name: string;
  description: string | null;
  visibility: string;
  allowContributionRequests: boolean;
  ownerUserId: number | null;
  ownerName: string | null;
  ownerEmail: string | null;
  organizationId: number | null;
  organizationName: string | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
  _count: {
    members: number;
    versions: number;
    tasks: number;
  };
}

export interface AdminStats {
  users: {
    total: number;
    active: number;
    inactive: number;
    byRole: Record<string, number>;
    newInPeriod: number;
  };
  organizations: {
    total: number;
    public: number;
    private: number;
    active: number;
    inactive: number;
    newInPeriod: number;
  };
  projects: {
    total: number;
    private: number;
    organization: number;
    public: number;
    deleted: number;
    newInPeriod: number;
  };
  activity: {
    // Apenas atividade pública das Comunidades. Mensagens diretas não são expostas.
    messagesInPeriod: number;
    callsInPeriod: number;
  };
}

export class AdminService {
  // ----------------------------------------------------------
  // USERS
  // ----------------------------------------------------------

  /**
   * Lista todos os usuários (apenas ADMIN)
   */
  async listUsers(query: ListAdminUsersQuery) {
    const { page = 1, limit = 20, sortBy = "createdAt", sortOrder = "desc", search, role, isActive } = query;

    const where: any = {};

    if (search) {
      where.OR = [
        { name: { contains: search, mode: "insensitive" } },
        { email: { contains: search, mode: "insensitive" } },
        { phone: { contains: search, mode: "insensitive" } },
      ];
    }

    if (isActive !== undefined) {
      where.isActive = isActive;
    }

    if (role) {
      where.userRoles = {
        some: { role: { code: role } },
      };
    }

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where,
        include: {
          userRoles: { include: { role: true } },
          _count: {
            select: {
              ownedOrganizations: true,
              ownedProjects: true,
              organizationMemberships: true,
              projectMemberships: true,
            },
          },
        },
        orderBy: { [sortBy]: sortOrder },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.user.count({ where }),
    ]);

    const formatted: AdminUserListItem[] = users.map((user) => ({
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      education: user.education,
      avatar: user.avatar,
      isActive: user.isActive,
      isMasterAdmin: user.isMasterAdmin,
      roles: user.userRoles.map((ur) => ur.role.code),
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
      _count: user._count,
    }));

    return buildPaginatedResponse(formatted, total, page, limit);
  }

  /**
   * Busca detalhes completos de um usuário
   */
  async getUserDetail(userId: number): Promise<AdminUserDetail> {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: {
        userRoles: { include: { role: true } },
        organizationMemberships: {
          where: { status: "ACTIVE" },
          include: {
            organization: { select: { id: true, name: true } },
            role: { select: { id: true, name: true } },
          },
        },
        projectMemberships: {
          where: { status: "ACTIVE" },
          include: {
            project: { select: { id: true, name: true } },
            role: { select: { id: true, name: true } },
          },
        },
        _count: {
          select: {
            ownedOrganizations: true,
            ownedProjects: true,
            organizationMemberships: true,
            projectMemberships: true,
          },
        },
      },
    });

    if (!user) throw new NotFoundError("Usuário", userId);

    const communityActivity = await this.getCommunityActivitySummary(userId);

    return {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      education: user.education,
      avatar: user.avatar,
      isActive: user.isActive,
      isMasterAdmin: user.isMasterAdmin,
      roles: user.userRoles.map((ur) => ur.role.code),
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
      _count: user._count,
      communityActivity,
      organizationMemberships: user.organizationMemberships.map((m) => ({
        id: m.id,
        organizationId: m.organizationId,
        organizationName: m.organization.name,
        roleId: m.roleId,
        roleName: m.role.name,
        status: m.status,
        joinedAt: m.joinedAt,
      })),
      projectMemberships: user.projectMemberships.map((m) => ({
        id: m.id,
        projectId: m.projectId,
        projectName: m.project.name,
        roleId: m.roleId,
        roleName: m.role.name,
        status: m.status,
        joinedAt: m.joinedAt,
      })),
    };
  }

  /**
   * Resumo da atividade pública do usuário nas Comunidades.
   * Conta apenas ChannelMessage (canais) e CommunityCall — nunca DMs.
   */
  private async getCommunityActivitySummary(userId: number) {
    const [messageCount, callCount, lastMessage, lastCall] = await Promise.all([
      prisma.channelMessage.count({
        where: { author: { userId }, deletedAt: null },
      }),
      prisma.communityCall.count({
        where: { participants: { some: { userId } } },
      }),
      prisma.channelMessage.findFirst({
        where: { author: { userId }, deletedAt: null },
        orderBy: { createdAt: "desc" },
        select: { createdAt: true },
      }),
      prisma.communityCall.findFirst({
        where: { participants: { some: { userId } } },
        orderBy: { startedAt: "desc" },
        select: { startedAt: true },
      }),
    ]);

    const candidates = [lastMessage?.createdAt, lastCall?.startedAt].filter(Boolean) as Date[];

    return {
      messageCount,
      callCount,
      lastPublicActivityAt: candidates.length
        ? new Date(Math.max(...candidates.map((d) => d.getTime())))
        : null,
    };
  }

  /**
   * Atualiza dados básicos do usuário
   */
  async updateUser(adminUserId: number, userId: number, data: UpdateAdminUserInput): Promise<AdminUserListItem> {
    if (adminUserId === userId) {
      throw new ValidationError("Não é possível modificar seu próprio usuário via admin. Use /profile/me.");
    }

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundError("Usuário", userId);

    // A Conta Mestra é protegida contra ações destrutivas, mas pode ter
    // dados de perfil ajustados.
    if (user.isMasterAdmin && (data.email !== undefined || data.phone !== undefined)) {
      throw new ValidationError("A Conta Mestra não pode ter e-mail ou telefone alterados pelo dashboard.");
    }

    // Verifica email único se estiver sendo alterado
    if (data.email && data.email !== user.email) {
      const existing = await prisma.user.findFirst({ where: { email: data.email } });
      if (existing) throw new ConflictError("Email já cadastrado");
    }

    // Verifica phone único se estiver sendo alterado
    if (data.phone && data.phone !== user.phone) {
      const existing = await prisma.user.findFirst({ where: { phone: data.phone } });
      if (existing) throw new ConflictError("Telefone já cadastrado");
    }

    const updateData: Record<string, unknown> = {};
    if (data.name !== undefined) updateData.name = data.name;
    if (data.email !== undefined) updateData.email = data.email;
    if (data.phone !== undefined) updateData.phone = data.phone;
    if (data.education !== undefined) updateData.education = data.education;

    const updated = await prisma.user.update({
      where: { id: userId },
      data: updateData,
      include: {
        userRoles: { include: { role: true } },
        _count: {
          select: {
            ownedOrganizations: true,
            ownedProjects: true,
            organizationMemberships: true,
            projectMemberships: true,
          },
        },
      },
    });

    await adminAuditService.record({
      adminUserId,
      action: "USER_UPDATED",
      entityType: "USER",
      entityId: userId,
      metadata: { fields: Object.keys(data) },
    });

    return {
      id: updated.id,
      name: updated.name,
      email: updated.email,
      phone: updated.phone,
      education: updated.education,
      avatar: updated.avatar,
      isActive: updated.isActive,
      isMasterAdmin: updated.isMasterAdmin,
      roles: updated.userRoles.map((ur) => ur.role.code),
      createdAt: updated.createdAt,
      updatedAt: updated.updatedAt,
      _count: updated._count,
    };
  }

  /**
   * Atualiza roles globais do usuário
   */
  async updateUserRoles(adminUserId: number, userId: number, data: UpdateUserRolesInput): Promise<AdminUserListItem> {
    if (adminUserId === userId) {
      throw new ValidationError("Não é possível modificar suas próprias roles via admin.");
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { userRoles: { include: { role: true } } },
    });
    if (!user) throw new NotFoundError("Usuário", userId);

    // A Conta Mestra não pode perder o acesso administrativo pelo dashboard.
    if (user.isMasterAdmin) {
      throw new ValidationError("As permissões da Conta Mestra não podem ser alteradas pelo dashboard.");
    }

    // Somente a Conta Mestra concede acesso administrativo a terceiros.
    const grantsPrivilegedRole = data.roles.some((role) => role === "ADMIN" || role === "SUPER_ADMIN");
    const removesPrivilegedRole = user.userRoles.some(
      (ur) => ur.role.code === "ADMIN" || ur.role.code === "SUPER_ADMIN",
    );

    if ((grantsPrivilegedRole || removesPrivilegedRole) && !(await this.isMasterAdmin(adminUserId))) {
      throw new ForbiddenError("Somente a Conta Mestra pode conceder ou revogar acesso administrativo.");
    }

    // Busca os IDs das roles solicitadas
    const roles = await prisma.role.findMany({
      where: { code: { in: data.roles } },
      select: { id: true },
    });

    if (roles.length !== data.roles.length) {
      throw new ValidationError("Uma ou mais roles inválidas");
    }

    const roleIds = roles.map((r) => r.id);

    await prisma.$transaction([
      prisma.userRole.deleteMany({ where: { userId } }),
      prisma.userRole.createMany({
        data: roleIds.map((roleId) => ({ userId, roleId })),
      }),
    ]);

    await adminAuditService.record({
      adminUserId,
      action: "USER_ROLES_UPDATED",
      entityType: "USER",
      entityId: userId,
      metadata: { roles: data.roles },
    });

    const updated = await prisma.user.findUnique({
      where: { id: userId },
      include: {
        userRoles: { include: { role: true } },
        _count: {
          select: {
            ownedOrganizations: true,
            ownedProjects: true,
            organizationMemberships: true,
            projectMemberships: true,
          },
        },
      },
    });

    return {
      id: updated!.id,
      name: updated!.name,
      email: updated!.email,
      phone: updated!.phone,
      education: updated!.education,
      avatar: updated!.avatar,
      isActive: updated!.isActive,
      isMasterAdmin: updated!.isMasterAdmin,
      roles: updated!.userRoles.map((ur) => ur.role.code),
      createdAt: updated!.createdAt,
      updatedAt: updated!.updatedAt,
      _count: updated!._count,
    };
  }

  /**
   * Desativa/reativa usuário (soft delete via isActive)
   */
  async toggleUserActive(adminUserId: number, userId: number, isActive: boolean): Promise<AdminUserListItem> {
    if (adminUserId === userId) {
      throw new ValidationError("Não é possível desativar seu próprio usuário.");
    }

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundError("Usuário", userId);

    // A Conta Mestra não pode ser desativada pelo próprio dashboard.
    if (user.isMasterAdmin && !isActive) {
      throw new ValidationError("A Conta Mestra não pode ser desativada pelo dashboard.");
    }

    await prisma.user.update({
      where: { id: userId },
      data: { isActive },
    });

    // Se desativando, revoga refresh tokens
    if (!isActive) {
      await prisma.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }

    await adminAuditService.record({
      adminUserId,
      action: isActive ? "USER_REACTIVATED" : "USER_DEACTIVATED",
      entityType: "USER",
      entityId: userId,
    });

    const updated = await prisma.user.findUnique({
      where: { id: userId },
      include: {
        userRoles: { include: { role: true } },
        _count: {
          select: {
            ownedOrganizations: true,
            ownedProjects: true,
            organizationMemberships: true,
            projectMemberships: true,
          },
        },
      },
    });

    return {
      id: updated!.id,
      name: updated!.name,
      email: updated!.email,
      phone: updated!.phone,
      education: updated!.education,
      avatar: updated!.avatar,
      isActive: updated!.isActive,
      isMasterAdmin: updated!.isMasterAdmin,
      roles: updated!.userRoles.map((ur) => ur.role.code),
      createdAt: updated!.createdAt,
      updatedAt: updated!.updatedAt,
      _count: updated!._count,
    };
  }

  /**
   * Exclusão controlada de conta: desativa, revoga sessões e anonimiza os
   * dados pessoais, preservando as referências históricas (mensagens,
   * comunidades, projetos) para não quebrar integridade relacional.
   */
  async deleteUser(adminUserId: number, userId: number): Promise<AdminUserListItem> {
    if (adminUserId === userId) {
      throw new ValidationError("Não é possível excluir seu próprio usuário.");
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { userRoles: { include: { role: true } } },
    });
    if (!user) throw new NotFoundError("Usuário", userId);

    if (user.isMasterAdmin) {
      throw new ValidationError("A Conta Mestra não pode ser excluída pelo dashboard.");
    }

    const anonymized = await prisma.$transaction(async (tx) => {
      await tx.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });

      await tx.userRole.deleteMany({ where: { userId } });

      const updated = await tx.user.update({
        where: { id: userId },
        data: {
          name: "Conta removida",
          email: `removido-${userId}@gurus-educa.invalid`,
          phone: `0000000${String(userId).padStart(4, "0")}`,
          cpf: `0000000${String(userId).padStart(4, "0")}`,
          avatar: null,
          passwordHash: await hashPassword(randomUUID()),
          isActive: false,
        },
        include: {
          userRoles: { include: { role: true } },
          _count: {
            select: {
              ownedOrganizations: true,
              ownedProjects: true,
              organizationMemberships: true,
              projectMemberships: true,
            },
          },
        },
      });

      return updated;
    });

    await adminAuditService.record({
      adminUserId,
      action: "USER_DELETED",
      entityType: "USER",
      entityId: userId,
    });

    return {
      id: anonymized.id,
      name: anonymized.name,
      email: anonymized.email,
      phone: anonymized.phone,
      education: anonymized.education,
      avatar: anonymized.avatar,
      isActive: anonymized.isActive,
      isMasterAdmin: anonymized.isMasterAdmin,
      roles: anonymized.userRoles.map((ur) => ur.role.code),
      createdAt: anonymized.createdAt,
      updatedAt: anonymized.updatedAt,
      _count: anonymized._count,
    };
  }

  /**
   * Verifica se o administrador atuante é a Conta Mestra.
   * A identificação vem do banco (coluna isMasterAdmin), não de comparação de e-mail.
   */
  private async isMasterAdmin(userId: number): Promise<boolean> {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { isMasterAdmin: true },
    });
    return Boolean(user?.isMasterAdmin);
  }

  // ----------------------------------------------------------
  // ORGANIZATIONS
  // ----------------------------------------------------------

  /**
   * Lista todas as organizações (apenas ADMIN)
   */
  async listOrganizations(query: ListAdminOrganizationsQuery) {
    const { page = 1, limit = 20, sortBy = "createdAt", sortOrder = "desc", search, visibility, isActive } = query;

    const where: any = {};

    if (search) {
      where.OR = [
        { name: { contains: search, mode: "insensitive" } },
        { description: { contains: search, mode: "insensitive" } },
      ];
    }

    if (visibility) {
      where.visibility = visibility;
    }

    if (isActive !== undefined) {
      where.deletedAt = isActive ? null : { not: null };
    }

    const [orgs, total] = await Promise.all([
      prisma.organization.findMany({
        where,
        include: {
          owner: { select: { id: true, name: true, email: true } },
          _count: {
            select: {
              members: { where: { status: "ACTIVE" } },
              channels: { where: { archivedAt: null } },
              projects: { where: { deletedAt: null } },
            },
          },
        },
        orderBy: { [sortBy]: sortOrder },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.organization.count({ where }),
    ]);

    const formatted: AdminOrganizationListItem[] = orgs.map((org) => ({
      id: org.id,
      name: org.name,
      description: org.description,
      visibility: org.visibility,
      joinPolicy: org.joinPolicy,
      ownerId: org.ownerId,
      ownerName: org.owner.name,
      ownerEmail: org.owner.email,
      createdAt: org.createdAt,
      updatedAt: org.updatedAt,
      deletedAt: org.deletedAt,
      _count: org._count,
    }));

    return buildPaginatedResponse(formatted, total, page, limit);
  }

  /**
   * Atualiza organização (apenas ADMIN - bypass de permissões da org)
   */
  async updateOrganization(adminUserId: number, orgId: number, data: UpdateAdminOrganizationInput) {
    const org = await prisma.organization.findUnique({ where: { id: orgId } });
    if (!org) throw new NotFoundError("Organização", orgId);

    const updateData: Record<string, unknown> = {};
    if (data.name !== undefined) {
      const existing = await prisma.organization.findFirst({
        where: { name: data.name, id: { not: orgId } },
      });
      if (existing) throw new ConflictError("Já existe uma organização com este nome");
      updateData.name = data.name;
    }
    if (data.description !== undefined) updateData.description = data.description;
    if (data.visibility !== undefined) updateData.visibility = data.visibility;
    if (data.joinPolicy !== undefined) updateData.joinPolicy = data.joinPolicy;
    if (data.isActive === false) updateData.deletedAt = new Date();
    if (data.isActive === true) updateData.deletedAt = null;

    const updated = await prisma.organization.update({
      where: { id: orgId },
      data: updateData,
      include: {
        owner: { select: { id: true, name: true, email: true } },
        _count: {
          select: {
            members: { where: { status: "ACTIVE" } },
            channels: { where: { archivedAt: null } },
            projects: { where: { deletedAt: null } },
          },
        },
      },
    });

    if (data.isActive !== undefined) {
      await adminAuditService.record({
        adminUserId,
        action: data.isActive ? "ORGANIZATION_REACTIVATED" : "ORGANIZATION_DEACTIVATED",
        entityType: "ORGANIZATION",
        entityId: orgId,
      });
    } else {
      await adminAuditService.record({
        adminUserId,
        action: "ORGANIZATION_UPDATED",
        entityType: "ORGANIZATION",
        entityId: orgId,
        metadata: { fields: Object.keys(data) },
      });
    }

    return {
      id: updated.id,
      name: updated.name,
      description: updated.description,
      visibility: updated.visibility,
      joinPolicy: updated.joinPolicy,
      ownerId: updated.ownerId,
      ownerName: updated.owner.name,
      ownerEmail: updated.owner.email,
      createdAt: updated.createdAt,
      updatedAt: updated.updatedAt,
      deletedAt: updated.deletedAt,
      _count: updated._count,
    };
  }

  /**
   * Exclusão controlada de Comunidade: desativa e anonimiza o nome e a
   * descrição, preservando canais, mensagens e projetos (nada é removido em
   * cascata, então o histórico continua consistente).
   */
  async deleteOrganization(adminUserId: number, orgId: number) {
    const org = await prisma.organization.findUnique({ where: { id: orgId } });
    if (!org) throw new NotFoundError("Organização", orgId);

    const updated = await prisma.organization.update({
      where: { id: orgId },
      data: {
        name: `Comunidade removida ${orgId}`,
        description: null,
        tags: [],
        deletedAt: new Date(),
      },
      include: {
        owner: { select: { id: true, name: true, email: true } },
        _count: {
          select: {
            members: { where: { status: "ACTIVE" } },
            channels: { where: { archivedAt: null } },
            projects: { where: { deletedAt: null } },
          },
        },
      },
    });

    await adminAuditService.record({
      adminUserId,
      action: "ORGANIZATION_DELETED",
      entityType: "ORGANIZATION",
      entityId: orgId,
    });

    return {
      id: updated.id,
      name: updated.name,
      description: updated.description,
      visibility: updated.visibility,
      joinPolicy: updated.joinPolicy,
      ownerId: updated.ownerId,
      ownerName: updated.owner.name,
      ownerEmail: updated.owner.email,
      createdAt: updated.createdAt,
      updatedAt: updated.updatedAt,
      deletedAt: updated.deletedAt,
      _count: updated._count,
    };
  }

  // ----------------------------------------------------------
  // PROJECTS
  // ----------------------------------------------------------

  /**
   * Lista todos os projetos (apenas ADMIN)
   */
  async listProjects(query: ListAdminProjectsQuery) {
    const { page = 1, limit = 20, sortBy = "createdAt", sortOrder = "desc", search, visibility } = query;

    const where: any = {};

    if (search) {
      where.OR = [
        { name: { contains: search, mode: "insensitive" } },
        { description: { contains: search, mode: "insensitive" } },
      ];
    }

    if (visibility) {
      where.visibility = visibility;
    }

    const [projects, total] = await Promise.all([
      prisma.project.findMany({
        where,
        include: {
          ownerUser: { select: { id: true, name: true, email: true } },
          organization: { select: { id: true, name: true } },
          _count: {
            select: {
              members: { where: { status: "ACTIVE" } },
              versions: true,
              tasks: true,
            },
          },
        },
        orderBy: { [sortBy]: sortOrder },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.project.count({ where }),
    ]);

    const formatted: AdminProjectListItem[] = projects.map((p) => ({
      id: p.id,
      name: p.name,
      description: p.description,
      visibility: p.visibility,
      allowContributionRequests: p.allowContributionRequests,
      ownerUserId: p.ownerUserId,
      ownerName: p.ownerUser?.name ?? null,
      ownerEmail: p.ownerUser?.email ?? null,
      organizationId: p.organizationId,
      organizationName: p.organization?.name ?? null,
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
      deletedAt: p.deletedAt,
      _count: p._count,
    }));

    return buildPaginatedResponse(formatted, total, page, limit);
  }

  /**
   * Atualiza projeto (apenas ADMIN - bypass de permissões do projeto)
   */
  async updateProject(projectId: number, data: UpdateAdminProjectInput) {
    const project = await prisma.project.findUnique({ where: { id: projectId } });
    if (!project) throw new NotFoundError("Projeto", projectId);

    const updateData: Record<string, unknown> = {};
    if (data.name !== undefined) {
      const existing = await prisma.project.findFirst({
        where: { name: data.name, id: { not: projectId } },
      });
      if (existing) throw new ConflictError("Já existe um projeto com este nome");
      updateData.name = data.name;
    }
    if (data.description !== undefined) updateData.description = data.description;
    if (data.visibility !== undefined) updateData.visibility = data.visibility;
    if (data.allowContributionRequests !== undefined) updateData.allowContributionRequests = data.allowContributionRequests;
    if (data.isActive === false) updateData.deletedAt = new Date();
    if (data.isActive === true) updateData.deletedAt = null;

    const updated = await prisma.project.update({
      where: { id: projectId },
      data: updateData,
      include: {
        ownerUser: { select: { id: true, name: true, email: true } },
        organization: { select: { id: true, name: true } },
        _count: {
          select: {
            members: { where: { status: "ACTIVE" } },
            versions: true,
            tasks: true,
          },
        },
      },
    });

    return {
      id: updated.id,
      name: updated.name,
      description: updated.description,
      visibility: updated.visibility,
      allowContributionRequests: updated.allowContributionRequests,
      ownerUserId: updated.ownerUserId,
      ownerName: updated.ownerUser?.name ?? null,
      ownerEmail: updated.ownerUser?.email ?? null,
      organizationId: updated.organizationId,
      organizationName: updated.organization?.name ?? null,
      createdAt: updated.createdAt,
      updatedAt: updated.updatedAt,
      deletedAt: updated.deletedAt,
      _count: updated._count,
    };
  }

  // ----------------------------------------------------------
  // HISTÓRICOS COMUNITÁRIOS (somente leitura)
  // ----------------------------------------------------------

  /**
   * Histórico de mensagens públicas do usuário nas Comunidades.
   *
   * Restrição de privacidade: consulta apenas ChannelMessage (canais de
   * Comunidade). DirectMessage e conversas privadas nunca são acessadas.
   */
  async listCommunityMessages(
    adminUserId: number,
    userId: number,
    query: ListAdminCommunityMessagesQuery,
  ) {
    const { page = 1, limit = 20, period = "all" } = query;

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true },
    });
    if (!user) throw new NotFoundError("Usuário", userId);

    const since = this.periodStart(period);

    const where = {
      author: { userId },
      deletedAt: null,
      ...(since ? { createdAt: { gte: since } } : {}),
    };

    const [messages, total] = await Promise.all([
      prisma.channelMessage.findMany({
        where,
        include: {
          channel: {
            select: {
              id: true,
              name: true,
              organization: { select: { id: true, name: true } },
            },
          },
          attachments: { select: { id: true, originalName: true, mimeType: true } },
        },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.channelMessage.count({ where }),
    ]);

    await adminAuditService.record({
      adminUserId,
      action: "COMMUNITY_MESSAGES_VIEWED",
      entityType: "USER",
      entityId: userId,
      metadata: { period, page, limit, total },
    });

    const data = messages.map((message) => ({
      id: message.id,
      content: message.content,
      createdAt: message.createdAt,
      editedAt: message.editedAt,
      channel: {
        id: message.channel.id,
        name: message.channel.name,
        organizationId: message.channel.organization.id,
        organizationName: message.channel.organization.name,
      },
      attachments: message.attachments.map((attachment) => ({
        id: attachment.id,
        originalName: attachment.originalName,
        mimeType: attachment.mimeType,
      })),
    }));

    return buildPaginatedResponse(data, total, page, limit);
  }

  /**
   * Histórico de chamadas públicas do usuário nas Comunidades.
   *
   * Somente CommunityCall (chamadas comunitárias). Chamadas particulares e o
   * histórico acadêmico de ClassSession/Attendance não fazem parte deste
   * consulta.
   */
  async listCommunityCalls(
    adminUserId: number,
    userId: number,
    query: ListAdminCommunityCallsQuery,
  ) {
    const { page = 1, limit = 20, period = "all" } = query;

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true },
    });
    if (!user) throw new NotFoundError("Usuário", userId);

    const since = this.periodStart(period);

    const where = {
      participants: { some: { userId } },
      ...(since ? { startedAt: { gte: since } } : {}),
    };

    const [calls, total] = await Promise.all([
      prisma.communityCall.findMany({
        where,
        include: {
          organization: { select: { id: true, name: true } },
          channel: { select: { id: true, name: true } },
          hostUser: { select: { id: true, name: true } },
          participants: {
            include: { user: { select: { id: true, name: true, avatar: true } } },
            orderBy: { joinedAt: "asc" },
          },
        },
        orderBy: { startedAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.communityCall.count({ where }),
    ]);

    await adminAuditService.record({
      adminUserId,
      action: "COMMUNITY_CALLS_VIEWED",
      entityType: "USER",
      entityId: userId,
      metadata: { period, page, limit, total },
    });

    const data = calls.map((call) => ({
      id: call.id,
      title: call.title,
      callType: call.callType,
      status: call.status,
      startedAt: call.startedAt,
      endedAt: call.endedAt,
      durationSeconds: call.durationSeconds,
      recordingUrl: call.recordingUrl,
      organization: { id: call.organization.id, name: call.organization.name },
      channel: call.channel ? { id: call.channel.id, name: call.channel.name } : null,
      host: { id: call.hostUser.id, name: call.hostUser.name },
      participants: call.participants.map((participant) => ({
        id: participant.user.id,
        name: participant.user.name,
        avatar: participant.user.avatar,
        joinedAt: participant.joinedAt,
        leftAt: participant.leftAt,
      })),
    }));

    return buildPaginatedResponse(data, total, page, limit);
  }

  /**
   * Data inicial do período filtrado ("all" não aplica filtro).
   */
  private periodStart(period: string): Date | null {
    const days = period === "7d" ? 7 : period === "30d" ? 30 : period === "90d" ? 90 : null;
    return days ? new Date(Date.now() - days * 24 * 60 * 60 * 1000) : null;
  }

  // ----------------------------------------------------------
  // STATS / ANALYTICS
  // ----------------------------------------------------------

  /**
   * Estatísticas gerais para dashboard admin
   */
  async getStats(query: AdminStatsQuery): Promise<AdminStats> {
    const period = query.period ?? "30d";
    const periodDays = period === "7d" ? 7 : period === "30d" ? 30 : period === "90d" ? 90 : null;
    const since = periodDays ? new Date(Date.now() - periodDays * 24 * 60 * 60 * 1000) : null;

    const [
      totalUsers,
      activeUsers,
      inactiveUsers,
      usersByRole,
      newUsersInPeriod,
      totalOrgs,
      publicOrgs,
      privateOrgs,
      activeOrgs,
      inactiveOrgs,
      newOrgsInPeriod,
      totalProjects,
      privateProjects,
      orgProjects,
      publicProjects,
      deletedProjects,
      newProjectsInPeriod,
      messagesInPeriod,
      callsInPeriod,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { isActive: true } }),
      prisma.user.count({ where: { isActive: false } }),
      prisma.userRole.groupBy({
        by: ["roleId"],
        _count: { roleId: true },
      }),
      since ? prisma.user.count({ where: { createdAt: { gte: since } } }) : prisma.user.count(),
      prisma.organization.count(),
      prisma.organization.count({ where: { visibility: "PUBLIC" } }),
      prisma.organization.count({ where: { visibility: "PRIVATE" } }),
      prisma.organization.count({ where: { deletedAt: null } }),
      prisma.organization.count({ where: { deletedAt: { not: null } } }),
      since ? prisma.organization.count({ where: { createdAt: { gte: since } } }) : prisma.organization.count(),
      prisma.project.count(),
      prisma.project.count({ where: { visibility: "PRIVATE" } }),
      prisma.project.count({ where: { visibility: "ORGANIZATION" } }),
      prisma.project.count({ where: { visibility: "PUBLIC" } }),
      prisma.project.count({ where: { deletedAt: { not: null } } }),
      since ? prisma.project.count({ where: { createdAt: { gte: since } } }) : prisma.project.count(),
      since ? prisma.channelMessage.count({ where: { createdAt: { gte: since } } }) : prisma.channelMessage.count(),
      since ? prisma.communityCall.count({ where: { startedAt: { gte: since } } }) : prisma.communityCall.count(),
    ]);

    // Mapear roleId para code
    const roleIds = usersByRole.map((r) => r.roleId);
    const roles = await prisma.role.findMany({
      where: { id: { in: roleIds } },
      select: { id: true, code: true },
    });
    const roleMap = Object.fromEntries(roles.map((r) => [r.id, r.code]));
    const byRole: Record<string, number> = {};
    for (const r of usersByRole) {
      byRole[roleMap[r.roleId] ?? "UNKNOWN"] = r._count.roleId;
    }

    return {
      users: {
        total: totalUsers,
        active: activeUsers,
        inactive: inactiveUsers,
        byRole,
        newInPeriod: newUsersInPeriod,
      },
      organizations: {
        total: totalOrgs,
        public: publicOrgs,
        private: privateOrgs,
        active: activeOrgs,
        inactive: inactiveOrgs,
        newInPeriod: newOrgsInPeriod,
      },
      projects: {
        total: totalProjects,
        private: privateProjects,
        organization: orgProjects,
        public: publicProjects,
        deleted: deletedProjects,
        newInPeriod: newProjectsInPeriod,
      },
      activity: {
        messagesInPeriod,
        callsInPeriod,
      },
    };
  }
}

export const adminService = new AdminService();