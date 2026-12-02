import { prisma } from "../lib/prisma";
import { NotFoundError, ForbiddenError, ConflictError, ValidationError } from "../lib/errors";
import { buildPaginatedResponse } from "../lib/validators/common";
import type {
  ListAdminUsersQuery,
  UpdateAdminUserInput,
  UpdateUserRolesInput,
  ListAdminOrganizationsQuery,
  UpdateAdminOrganizationInput,
  ListAdminProjectsQuery,
  UpdateAdminProjectInput,
  AdminStatsQuery,
} from "../lib/validators/admin";

export interface AdminUserListItem {
  id: number;
  name: string;
  email: string;
  phone: string;
  education: string | null;
  avatar: string | null;
  isActive: boolean;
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
    files: number;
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
    deleted: number;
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
    messagesInPeriod: number;
    directMessagesInPeriod: number;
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

    return {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      education: user.education,
      avatar: user.avatar,
      isActive: user.isActive,
      roles: user.userRoles.map((ur) => ur.role.code),
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
      _count: user._count,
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
   * Atualiza dados básicos do usuário
   */
  async updateUser(adminUserId: number, userId: number, data: UpdateAdminUserInput): Promise<AdminUserListItem> {
    if (adminUserId === userId) {
      throw new ValidationError("Não é possível modificar seu próprio usuário via admin. Use /profile/me.");
    }

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundError("Usuário", userId);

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
    if (data.isActive !== undefined) updateData.isActive = data.isActive;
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

    return {
      id: updated.id,
      name: updated.name,
      email: updated.email,
      phone: updated.phone,
      education: updated.education,
      avatar: updated.avatar,
      isActive: updated.isActive,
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
      roles: updated!.userRoles.map((ur) => ur.role.code),
      createdAt: updated!.createdAt,
      updatedAt: updated!.updatedAt,
      _count: updated!._count,
    };
  }

  // ----------------------------------------------------------
  // ORGANIZATIONS
  // ----------------------------------------------------------

  /**
   * Lista todas as organizações (apenas ADMIN)
   */
  async listOrganizations(query: ListAdminOrganizationsQuery) {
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
  async updateOrganization(orgId: number, data: UpdateAdminOrganizationInput) {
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
              files: true,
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
            files: true,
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
      deletedOrgs,
      newOrgsInPeriod,
      totalProjects,
      privateProjects,
      orgProjects,
      publicProjects,
      deletedProjects,
      newProjectsInPeriod,
      messagesInPeriod,
      directMessagesInPeriod,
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
      prisma.organization.count({ where: { deletedAt: { not: null } } }),
      since ? prisma.organization.count({ where: { createdAt: { gte: since } } }) : prisma.organization.count(),
      prisma.project.count(),
      prisma.project.count({ where: { visibility: "PRIVATE" } }),
      prisma.project.count({ where: { visibility: "ORGANIZATION" } }),
      prisma.project.count({ where: { visibility: "PUBLIC" } }),
      prisma.project.count({ where: { deletedAt: { not: null } } }),
      since ? prisma.project.count({ where: { createdAt: { gte: since } } }) : prisma.project.count(),
      since ? prisma.channelMessage.count({ where: { createdAt: { gte: since } } }) : prisma.channelMessage.count(),
      since ? prisma.directMessage.count({ where: { createdAt: { gte: since } } }) : prisma.directMessage.count(),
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
        deleted: deletedOrgs,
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
        directMessagesInPeriod,
      },
    };
  }
}

export const adminService = new AdminService();