import { createHash, randomBytes } from "node:crypto";
import { prisma } from "../lib/prisma";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "../lib/errors";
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
import { buildPaginatedResponse } from "../lib/validators/common";

type MembershipWithRole = NonNullable<Awaited<ReturnType<typeof prisma.organizationMember.findFirst>>> & {
  role: { permissions: Array<{ permission: string; allowed: boolean }> };
  permissionOverrides: Array<{ permission: string; allowed: boolean }>;
};

export class OrganizationService {
  private async findOrganization(orgId: number) {
    const organization = await prisma.organization.findFirst({
      where: { id: orgId, deletedAt: null },
    });
    if (!organization) throw new NotFoundError("Organização", orgId);
    return organization;
  }

  private async getMembership(orgId: number, userId: number): Promise<MembershipWithRole | null> {
    return prisma.organizationMember.findFirst({
      where: { organizationId: orgId, userId, status: "ACTIVE" },
      include: {
        role: { include: { permissions: true } },
        permissionOverrides: true,
      },
    });
  }

  private hasPermission(
    membership: NonNullable<MembershipWithRole>,
    organizationOwnerId: number,
    userId: number,
    permission: string,
  ): boolean {
    if (organizationOwnerId === userId) return true;
    const override = membership.permissionOverrides.find((item) => item.permission === permission);
    if (override) return override.allowed;
    return membership.role.permissions.some((item) => item.permission === permission && item.allowed);
  }

  private async requirePermission(orgId: number, userId: number, permission: string) {
    const organization = await this.findOrganization(orgId);
    const membership = await this.getMembership(orgId, userId);
    if (!membership || !this.hasPermission(membership, organization.ownerId, userId, permission)) {
      throw new ForbiddenError(`Permissão necessária: ${permission}`);
    }
    return { organization, membership };
  }

  // ----------------------------------------------------------
  // ORGANIZATION CRUD
  // ----------------------------------------------------------

  async createOrganization(userId: number, data: CreateOrganizationInput) {
    return prisma.$transaction(async (tx) => {
      const organization = await tx.organization.create({
        data: {
          name: data.name,
          description: data.description ?? null,
          tags: data.tags,
          visibility: data.visibility,
          joinPolicy: data.joinPolicy,
          contextEnrollmentId: data.contextEnrollmentId ?? null,
          ownerId: userId,
          createdById: userId,
        },
      });

      // Roles padrão: Proprietário, Administrador, Membro
      const roles = await Promise.all([
        tx.organizationRole.create({
          data: { organizationId: organization.id, name: "Proprietário", description: "Responsável principal pela organização." },
        }),
        tx.organizationRole.create({
          data: { organizationId: organization.id, name: "Administrador", description: "Gerencia membros e canais." },
        }),
        tx.organizationRole.create({
          data: { organizationId: organization.id, name: "Membro", description: "Participante padrão da organização.", isDefault: true },
        }),
      ]);

      // Permissões por role
      const allPermissions = [
        "MANAGE_ORGANIZATION", "MANAGE_MEMBERS", "INVITE_MEMBERS", "MANAGE_ROLES",
        "CREATE_CHANNELS", "MANAGE_CHANNELS", "SEND_MESSAGES", "ATTACH_FILES",
        "MANAGE_MESSAGES", "CREATE_PROJECTS", "MANAGE_PROJECTS", "MANAGE_TASKS",
      ] as const;

      for (const role of roles) {
        const permissions = role.name === "Proprietário"
          ? allPermissions
          : role.name === "Administrador"
            ? allPermissions.filter((p) => p !== "MANAGE_ORGANIZATION")
            : ["SEND_MESSAGES", "ATTACH_FILES", "CREATE_PROJECTS"] as const;
        await tx.organizationRolePermission.createMany({
          data: permissions.map((permission) => ({ roleId: role.id, permission: permission as any, allowed: true })),
          skipDuplicates: true,
        });
      }

      // Owner como membro com role "Proprietário"
      await tx.organizationMember.create({
        data: { organizationId: organization.id, userId, roleId: roles[0].id, status: "ACTIVE" },
      });

      // Canal "geral" automático
      const ownerMember = await tx.organizationMember.findFirst({ where: { organizationId: organization.id, userId } });
      await tx.organizationChannel.create({
        data: {
          organizationId: organization.id,
          createdByMemberId: ownerMember!.id,
          name: "geral",
          description: "Canal geral da organização.",
          isPrivate: false,
        },
      });

      // Evento de auditoria
      await tx.organizationEvent.create({
        data: { organizationId: organization.id, actorMemberId: ownerMember?.id ?? null, eventType: "ORGANIZATION_CREATED", details: { organizationId: organization.id } },
      });

      return organization;
    });
  }

  async listOrganizations(userId: number, query: ListOrganizationsQuery) {
    const { page = 1, limit = 20, sortBy, sortOrder = "desc", mine, search, visibility } = query;
    const where: any = { deletedAt: null };

    if (mine) {
      where.members = { some: { userId, status: "ACTIVE" } };
    } else if (mine === false) {
      where.visibility = "PUBLIC";
    }
    if (visibility) where.visibility = visibility;
    if (search) {
      where.OR = [
        { name: { contains: search, mode: "insensitive" } },
        { description: { contains: search, mode: "insensitive" } },
        { tags: { hasSome: [search] } },
      ];
    }

    const [organizations, total] = await Promise.all([
      prisma.organization.findMany({
        where,
        include: {
          owner: { select: { id: true, name: true, email: true } },
          _count: { select: { members: true, channels: true } },
        },
        orderBy: sortBy === "members"
          ? { members: { _count: sortOrder } }
          : { [sortBy && ["name", "createdAt", "updatedAt"].includes(sortBy) ? sortBy : "createdAt"]: sortOrder },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.organization.count({ where }),
    ]);
    const memberships = await prisma.organizationMember.findMany({
      where: {
        organizationId: { in: organizations.map((organization) => organization.id) },
        userId,
        status: "ACTIVE",
      },
      select: { organizationId: true },
    });
    const memberOrganizationIds = new Set(memberships.map((membership) => membership.organizationId));

    return buildPaginatedResponse(
      organizations.map((org) => ({
        ...org,
        memberCount: org._count.members,
        channelCount: org._count.channels,
        isMember: memberOrganizationIds.has(org.id),
      })),
      total,
      page,
      limit
    );
  }

  async getOrganization(userId: number, orgId: number) {
    const organization = await this.findOrganization(orgId);
    if (organization.visibility === "PRIVATE") {
      const membership = await this.getMembership(orgId, userId);
      if (!membership && organization.ownerId !== userId) throw new ForbiddenError("Esta organização é privada");
    }
    return prisma.organization.findUnique({
      where: { id: orgId },
      include: {
        owner: { select: { id: true, name: true, email: true } },
        createdBy: { select: { id: true, name: true, email: true } },
        roles: { include: { permissions: true } },
        _count: { select: { members: true, channels: true, projects: true } },
      },
    });
  }

  async updateOrganization(userId: number, orgId: number, data: UpdateOrganizationInput) {
    await this.requirePermission(orgId, userId, "MANAGE_ORGANIZATION");

    if (data.ownerId !== undefined) {
      const membership = await prisma.organizationMember.findFirst({
        where: { organizationId: orgId, userId: data.ownerId, status: "ACTIVE" },
      });
      if (!membership) throw new ValidationError("Novo proprietário deve ser membro ativo da organização");
    }

    const updateData: any = {};
    if (data.name !== undefined) updateData.name = data.name;
    if (data.description !== undefined) updateData.description = data.description;
    if (data.tags !== undefined) updateData.tags = data.tags;
    if (data.visibility !== undefined) updateData.visibility = data.visibility;
    if (data.joinPolicy !== undefined) updateData.joinPolicy = data.joinPolicy;

    if (data.ownerId !== undefined) {
      const newOwnerId = data.ownerId;
      return prisma.$transaction(async (tx) => {
        const organization = await tx.organization.findUnique({ where: { id: orgId } });
        if (!organization) throw new NotFoundError("Organização", orgId);
        const ownerRole = await tx.organizationRole.findFirst({ where: { organizationId: orgId, name: "Proprietário" } });
        const previousOwner = await tx.organizationMember.findFirst({ where: { organizationId: orgId, userId: organization.ownerId, status: "ACTIVE" } });
        const newOwner = await tx.organizationMember.findFirst({ where: { organizationId: orgId, userId: newOwnerId, status: "ACTIVE" } });
        if (ownerRole && previousOwner) {
          const defaultRole = await tx.organizationRole.findFirst({ where: { organizationId: orgId, isDefault: true } });
          await tx.organizationMember.update({ where: { id: previousOwner.id }, data: { roleId: defaultRole?.id ?? previousOwner.roleId } });
        }
        if (ownerRole && newOwner) {
          await tx.organizationMember.update({ where: { id: newOwner.id }, data: { roleId: ownerRole.id } });
        }
        return tx.organization.update({ where: { id: orgId }, data: updateData });
      });
    }

    return prisma.organization.update({ where: { id: orgId }, data: updateData });
  }

  async deleteOrganization(userId: number, orgId: number) {
    await this.requirePermission(orgId, userId, "MANAGE_ORGANIZATION");
    await prisma.organization.update({ where: { id: orgId }, data: { deletedAt: new Date() } });
  }

  // ----------------------------------------------------------
  // MEMBERS
  // ----------------------------------------------------------

  async listMembers(userId: number, orgId: number, query: ListMembersQuery) {
    const page = query.page && query.page > 0 ? query.page : 1;
    const limit = query.limit && query.limit > 0 ? Math.min(query.limit, 100) : 20;

    // Qualquer membro ativo pode listar (permission check no middleware)
    await this.findOrganization(orgId);
    const membership = await this.getMembership(orgId, userId);
    if (!membership) throw new ForbiddenError("Você não é membro desta organização");

    const where: any = { organizationId: orgId, status: "ACTIVE" };
    if (query.search) {
      where.user = {
        OR: [
          { name: { contains: query.search, mode: "insensitive" } },
          { email: { contains: query.search, mode: "insensitive" } },
        ],
      };
    }

    const [members, total] = await Promise.all([
      prisma.organizationMember.findMany({
        where,
        include: { user: { select: { id: true, name: true, email: true, phone: true } }, role: true },
        orderBy: { joinedAt: "asc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.organizationMember.count({ where }),
    ]);

    return buildPaginatedResponse(members, total, page, limit);
  }

  async updateMemberRole(userId: number, orgId: number, memberId: number, roleId: number) {
    await this.requirePermission(orgId, userId, "MANAGE_MEMBERS");
    const organization = await this.findOrganization(orgId);
    const member = await prisma.organizationMember.findFirst({ where: { id: memberId, organizationId: orgId, status: "ACTIVE" } });
    if (!member) throw new NotFoundError("Membro", memberId);
    if (member.userId === organization.ownerId) throw new ForbiddenError("O proprietário não pode ter seu cargo alterado");
    const role = await prisma.organizationRole.findFirst({ where: { id: roleId, organizationId: orgId } });
    if (!role) throw new NotFoundError("Cargo", roleId);
    return prisma.organizationMember.update({ where: { id: memberId }, data: { roleId } });
  }

  async removeMember(userId: number, orgId: number, memberId: number) {
    await this.requirePermission(orgId, userId, "MANAGE_MEMBERS");
    const organization = await this.findOrganization(orgId);
    const member = await prisma.organizationMember.findFirst({ where: { id: memberId, organizationId: orgId, status: "ACTIVE" } });
    if (!member) throw new NotFoundError("Membro", memberId);
    if (member.userId === organization.ownerId) throw new ForbiddenError("O proprietário não pode ser removido");
    return prisma.organizationMember.update({ where: { id: memberId }, data: { status: "REMOVED", removedAt: new Date() } });
  }

  async leaveOrganization(userId: number, orgId: number) {
    const organization = await this.findOrganization(orgId);
    if (organization.ownerId === userId) throw new ForbiddenError("O proprietário não pode sair da organização");
    const member = await prisma.organizationMember.findFirst({ where: { organizationId: orgId, userId, status: "ACTIVE" } });
    if (!member) throw new NotFoundError("Associação ativa");
    await prisma.organizationMember.update({ where: { id: member.id }, data: { status: "LEFT", leftAt: new Date() } });
  }

  // ----------------------------------------------------------
  // ROLES
  // ----------------------------------------------------------

  async listRoles(userId: number, orgId: number) {
    // Qualquer membro ativo pode listar roles (permission check no middleware)
    await this.findOrganization(orgId);
    const membership = await this.getMembership(orgId, userId);
    if (!membership) throw new ForbiddenError("Você não é membro desta organização");
    return prisma.organizationRole.findMany({
      where: { organizationId: orgId },
      include: { permissions: true },
      orderBy: { id: "asc" },
    });
  }

  async createRole(userId: number, orgId: number, data: CreateRoleInput) {
    await this.requirePermission(orgId, userId, "MANAGE_ROLES");
    if (data.isDefault) {
      await prisma.organizationRole.updateMany({ where: { organizationId: orgId, isDefault: true }, data: { isDefault: false } });
    }
    const roleData: any = {
      organizationId: orgId,
      name: data.name,
      description: data.description ?? null,
      isDefault: data.isDefault,
    };
    if (data.permissions) {
      roleData.permissions = { create: data.permissions.map((permission) => ({ permission: permission as any, allowed: true })) };
    }
    return prisma.organizationRole.create({
      data: roleData,
      include: { permissions: true },
    });
  }

  async updateRole(userId: number, orgId: number, roleId: number, data: UpdateRoleInput) {
    await this.requirePermission(orgId, userId, "MANAGE_ROLES");
    const role = await prisma.organizationRole.findFirst({ where: { id: roleId, organizationId: orgId } });
    if (!role) throw new NotFoundError("Cargo", roleId);
    if (data.isDefault) {
      await prisma.organizationRole.updateMany({ where: { organizationId: orgId, isDefault: true, id: { not: roleId } }, data: { isDefault: false } });
    }
    return prisma.$transaction(async (tx) => {
      const roleUpdate: any = {};
      if (data.name !== undefined) roleUpdate.name = data.name;
      if (data.description !== undefined) roleUpdate.description = data.description;
      if (data.isDefault !== undefined) roleUpdate.isDefault = data.isDefault;
      const updated = await tx.organizationRole.update({
        where: { id: roleId },
        data: roleUpdate,
        include: { permissions: true },
      });
      if (data.permissions) {
        await tx.organizationRolePermission.deleteMany({ where: { roleId } });
        await tx.organizationRolePermission.createMany({
          data: data.permissions.map((permission) => ({ roleId, permission: permission as any, allowed: true })),
        });
      }
      return tx.organizationRole.findUnique({ where: { id: roleId }, include: { permissions: true } }) ?? updated;
    });
  }

  async deleteRole(userId: number, orgId: number, roleId: number) {
    await this.requirePermission(orgId, userId, "MANAGE_ROLES");
    const role = await prisma.organizationRole.findFirst({ where: { id: roleId, organizationId: orgId }, include: { _count: { select: { members: true } } } });
    if (!role) throw new NotFoundError("Cargo", roleId);
    if (role._count.members > 0) throw new ConflictError("Não é possível excluir um cargo utilizado por membros");
    await prisma.organizationRole.delete({ where: { id: roleId } });
  }

  // ----------------------------------------------------------
  // INVITES
  // ----------------------------------------------------------

  async createInvite(userId: number, orgId: number, data: CreateInviteInput) {
    await this.requirePermission(orgId, userId, "INVITE_MEMBERS");
    const organization = await this.findOrganization(orgId);
    const creator = await this.getMembership(orgId, userId);
    if (!creator) throw new ForbiddenError("Você não é membro desta organização");
    if (data.targetUserId && data.targetEmail) throw new ValidationError("Informe apenas targetUserId ou targetEmail");
    if (data.targetUserId) {
      const target = await prisma.user.findUnique({ where: { id: data.targetUserId } });
      if (!target) throw new NotFoundError("Usuário", data.targetUserId);
    }
    const token = randomBytes(32).toString("hex");
    const tokenHash = createHash("sha256").update(token).digest("hex");
    await prisma.organizationInvite.create({
      data: {
        organizationId: organization.id,
        createdByMemberId: creator.id,
        targetUserId: data.targetUserId ?? null,
        targetEmail: data.targetEmail ?? null,
        tokenHash,
        maxUses: data.maxUses ?? null,
        expiresAt: data.expiresAt ?? null,
      },
    });
    return { token, expiresAt: data.expiresAt ?? null };
  }

  async listInvites(userId: number, orgId: number) {
    await this.requirePermission(orgId, userId, "INVITE_MEMBERS");
    return prisma.organizationInvite.findMany({
      where: { organizationId: orgId, revokedAt: null },
      include: { targetUser: { select: { id: true, name: true, email: true } } },
      orderBy: { createdAt: "desc" },
    });
  }

  async revokeInvite(userId: number, orgId: number, inviteId: number) {
    await this.requirePermission(orgId, userId, "INVITE_MEMBERS");
    const invite = await prisma.organizationInvite.findFirst({ where: { id: inviteId, organizationId: orgId } });
    if (!invite) throw new NotFoundError("Convite", inviteId);
    await prisma.organizationInvite.update({ where: { id: inviteId }, data: { revokedAt: new Date() } });
  }

  async validateInvite(token: string) {
    const tokenHash = createHash("sha256").update(token).digest("hex");
    const invite = await prisma.organizationInvite.findUnique({
      where: { tokenHash },
      include: { organization: { select: { id: true, name: true, description: true, visibility: true, deletedAt: true } } },
    });
    if (!invite || invite.revokedAt || invite.organization.deletedAt) throw new NotFoundError("Convite válido");
    if (invite.expiresAt && invite.expiresAt < new Date()) throw new ValidationError("Convite expirado");
    if (invite.maxUses !== null && invite.useCount >= invite.maxUses) throw new ValidationError("Convite já atingiu o limite de usos");
    return invite;
  }

  async acceptInvite(userId: number, token: string) {
    const invite = await this.validateInvite(token);
    if (invite.targetUserId && invite.targetUserId !== userId) throw new ForbiddenError("Convite destinado a outro usuário");
    if (invite.targetEmail) {
      const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true } });
      if (user?.email.toLowerCase() !== invite.targetEmail.toLowerCase()) throw new ForbiddenError("Convite destinado a outro usuário");
    }
    const existing = await prisma.organizationMember.findUnique({
      where: { organizationId_userId: { organizationId: invite.organizationId, userId } },
    });
    if (existing?.status === "ACTIVE") throw new ConflictError("Usuário já é membro da organização");

    const defaultRole = await prisma.organizationRole.findFirst({ where: { organizationId: invite.organizationId, isDefault: true } });
    if (!defaultRole) throw new ValidationError("Organização não possui cargo padrão");

    await prisma.$transaction([
      existing
        ? prisma.organizationMember.update({ where: { id: existing.id }, data: { roleId: defaultRole.id, status: "ACTIVE", joinedAt: new Date(), leftAt: null, removedAt: null } })
        : prisma.organizationMember.create({ data: { organizationId: invite.organizationId, userId, roleId: defaultRole.id, status: "ACTIVE" } }),
      prisma.organizationInvite.update({ where: { id: invite.id }, data: { useCount: { increment: 1 } } }),
    ]);
    return prisma.organization.findUnique({ where: { id: invite.organizationId } });
  }

  // ----------------------------------------------------------
  // JOIN REQUESTS
  // ----------------------------------------------------------

  async joinOrganization(userId: number, orgId: number, message?: string) {
    const organization = await this.findOrganization(orgId);
    const existing = await prisma.organizationMember.findUnique({ where: { organizationId_userId: { organizationId: orgId, userId } } });
    if (existing?.status === "ACTIVE") throw new ConflictError("Usuário já é membro da organização");

    if (organization.joinPolicy === "INVITE_ONLY") throw new ForbiddenError("Esta organização aceita membros apenas por convite");
    if (organization.joinPolicy === "APPROVAL") {
      const pending = await prisma.organizationJoinRequest.findFirst({ where: { organizationId: orgId, userId, status: "PENDING" } });
      if (pending) throw new ConflictError("Solicitação já pendente");
      return prisma.organizationJoinRequest.create({ data: { organizationId: orgId, userId, message: message ?? null } });
    }

    const defaultRole = await prisma.organizationRole.findFirst({ where: { organizationId: orgId, isDefault: true } });
    if (!defaultRole) throw new ValidationError("Organização não possui cargo padrão");
    await (existing
      ? prisma.organizationMember.update({ where: { id: existing.id }, data: { roleId: defaultRole.id, status: "ACTIVE", joinedAt: new Date(), leftAt: null, removedAt: null } })
      : prisma.organizationMember.create({ data: { organizationId: orgId, userId, roleId: defaultRole.id, status: "ACTIVE" } }));
    return { joined: true };
  }

  async listJoinRequests(userId: number, orgId: number) {
    await this.requirePermission(orgId, userId, "MANAGE_MEMBERS");
    return prisma.organizationJoinRequest.findMany({
      where: { organizationId: orgId },
      include: { user: { select: { id: true, name: true, email: true } } },
      orderBy: { requestedAt: "desc" },
    });
  }

  async resolveJoinRequest(userId: number, orgId: number, requestId: number, approved: boolean, roleId?: number) {
    await this.requirePermission(orgId, userId, "MANAGE_MEMBERS");
    const reviewer = await this.getMembership(orgId, userId);
    const request = await prisma.organizationJoinRequest.findFirst({ where: { id: requestId, organizationId: orgId, status: "PENDING" } });
    if (!request) throw new NotFoundError("Solicitação pendente", requestId);
    if (approved) {
      const defaultRole = roleId
        ? await prisma.organizationRole.findFirst({ where: { id: roleId, organizationId: orgId } })
        : await prisma.organizationRole.findFirst({ where: { organizationId: orgId, isDefault: true } });
      if (!defaultRole) throw new ValidationError("Cargo inválido");
      const existing = await prisma.organizationMember.findUnique({ where: { organizationId_userId: { organizationId: orgId, userId: request.userId } } });
      await prisma.$transaction([
        existing
          ? prisma.organizationMember.update({ where: { id: existing.id }, data: { roleId: defaultRole.id, status: "ACTIVE", joinedAt: new Date(), leftAt: null, removedAt: null } })
          : prisma.organizationMember.create({ data: { organizationId: orgId, userId: request.userId, roleId: defaultRole.id, status: "ACTIVE" } }),
        prisma.organizationJoinRequest.update({ where: { id: requestId }, data: { status: "APPROVED", resolvedAt: new Date(), reviewedByMemberId: reviewer?.id ?? null } }),
      ]);
    } else {
      await prisma.organizationJoinRequest.update({ where: { id: requestId }, data: { status: "REJECTED", resolvedAt: new Date(), reviewedByMemberId: reviewer?.id ?? null } });
    }
  }

  // ----------------------------------------------------------
  // ORGANIZATION TASKS
  // ----------------------------------------------------------

  /**
   * Lista tarefas da organização
   * Permissão: ser membro ativo (verificado no middleware)
   */
  async listTasks(userId: number, orgId: number, query: ListOrganizationTasksQuery) {
    const { page = 1, limit = 20, sortBy = "createdAt", sortOrder = "desc", status, assigneeMemberId } = query;

    await this.findOrganization(orgId);
    const membership = await this.getMembership(orgId, userId);
    if (!membership) throw new ForbiddenError("Você não é membro desta organização");

    const where: any = { organizationId: orgId };
    if (status && status !== "all") where.status = status;
    if (assigneeMemberId) where.assignees = { some: { memberId: assigneeMemberId } };

    const [tasks, total] = await Promise.all([
      prisma.organizationTask.findMany({
        where,
        include: {
          createdBy: { include: { user: { select: { id: true, name: true, email: true } } } },
          assignees: { include: { member: { include: { user: { select: { id: true, name: true, email: true } } } } } },
        },
        orderBy: { [sortBy]: sortOrder },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.organizationTask.count({ where }),
    ]);

    return buildPaginatedResponse(tasks, total, page, limit);
  }

  /**
   * Cria uma tarefa na organização
   * Permissão: MANAGE_TASKS
   */
  async createTask(userId: number, orgId: number, data: CreateOrganizationTaskInput) {
    const { organization, membership } = await this.requirePermission(orgId, userId, "MANAGE_TASKS");

    // Valida assignees
    if (data.assigneeMemberIds?.length) {
      const members = await prisma.organizationMember.findMany({
        where: { id: { in: data.assigneeMemberIds }, organizationId: orgId, status: "ACTIVE" },
      });
      if (members.length !== data.assigneeMemberIds.length) {
        throw new ValidationError("Um ou mais membros não existem ou não estão ativos nesta organização");
      }
    }

    return prisma.$transaction(async (tx) => {
      const createData: any = {
        organizationId: orgId,
        createdByMemberId: membership.id,
        title: data.title,
        description: data.description ?? null,
        dueAt: data.dueAt ?? null,
      };

      if (data.assigneeMemberIds?.length) {
        createData.assignees = { create: data.assigneeMemberIds.map((memberId) => ({ memberId })) };
      }

      const task = await tx.organizationTask.create({
        data: createData,
        include: {
          createdBy: { include: { user: { select: { id: true, name: true, email: true } } } },
          assignees: { include: { member: { include: { user: { select: { id: true, name: true, email: true } } } } } },
        },
      });

      await tx.organizationEvent.create({
        data: { organizationId: orgId, actorMemberId: membership.id, eventType: "TASK_CREATED", details: { taskId: task.id, title: task.title } },
      });

      return task;
    });
  }

  /**
   * Busca detalhes de uma tarefa
   */
  async getTask(userId: number, orgId: number, taskId: number) {
    await this.findOrganization(orgId);
    const membership = await this.getMembership(orgId, userId);
    if (!membership) throw new ForbiddenError("Você não é membro desta organização");

    const task = await prisma.organizationTask.findFirst({
      where: { id: taskId, organizationId: orgId },
      include: {
        createdBy: { include: { user: { select: { id: true, name: true, email: true } } } },
        assignees: { include: { member: { include: { user: { select: { id: true, name: true, email: true } } } } } },
      },
    });
    if (!task) throw new NotFoundError("Tarefa", taskId);

    return task;
  }

  /**
   * Atualiza uma tarefa
   * Permissão: MANAGE_TASKS
   */
  async updateTask(userId: number, orgId: number, taskId: number, data: UpdateOrganizationTaskInput) {
    const { organization, membership } = await this.requirePermission(orgId, userId, "MANAGE_TASKS");

    const task = await prisma.organizationTask.findFirst({ where: { id: taskId, organizationId: orgId } });
    if (!task) throw new NotFoundError("Tarefa", taskId);

    // Valida assignees se informados
    if (data.assigneeMemberIds !== undefined) {
      if (data.assigneeMemberIds.length > 0) {
        const members = await prisma.organizationMember.findMany({
          where: { id: { in: data.assigneeMemberIds }, organizationId: orgId, status: "ACTIVE" },
        });
        if (members.length !== data.assigneeMemberIds.length) {
          throw new ValidationError("Um ou mais membros não existem ou não estão ativos nesta organização");
        }
      }
    }

    return prisma.$transaction(async (tx) => {
      const updateData: any = {};
      if (data.title !== undefined) updateData.title = data.title;
      if (data.description !== undefined) updateData.description = data.description;
      if (data.status !== undefined) updateData.status = data.status;
      if (data.dueAt !== undefined) updateData.dueAt = data.dueAt;

      if (Object.keys(updateData).length > 0) {
        await tx.organizationTask.update({ where: { id: taskId }, data: updateData });
      }

      if (data.assigneeMemberIds !== undefined) {
        await tx.organizationTaskAssignee.deleteMany({ where: { taskId } });
        if (data.assigneeMemberIds.length > 0) {
          await tx.organizationTaskAssignee.createMany({
            data: data.assigneeMemberIds.map((memberId) => ({ taskId, memberId })),
            skipDuplicates: true,
          });
        }
      }

      await tx.organizationEvent.create({
        data: { organizationId: orgId, actorMemberId: membership.id, eventType: "TASK_UPDATED", details: { taskId, changes: Object.keys(updateData) } },
      });

      return tx.organizationTask.findUnique({
        where: { id: taskId },
        include: {
          createdBy: { include: { user: { select: { id: true, name: true, email: true } } } },
          assignees: { include: { member: { include: { user: { select: { id: true, name: true, email: true } } } } } },
        },
      });
    });
  }

  /**
   * Exclui uma tarefa
   * Permissão: MANAGE_TASKS
   */
  async deleteTask(userId: number, orgId: number, taskId: number) {
    await this.requirePermission(orgId, userId, "MANAGE_TASKS");

    const task = await prisma.organizationTask.findFirst({ where: { id: taskId, organizationId: orgId } });
    if (!task) throw new NotFoundError("Tarefa", taskId);

    const membership = await this.getMembership(orgId, userId);
    await prisma.$transaction([
      prisma.organizationTaskAssignee.deleteMany({ where: { taskId } }),
      prisma.organizationTask.delete({ where: { id: taskId } }),
      prisma.organizationEvent.create({
        data: { organizationId: orgId, actorMemberId: membership?.id ?? null, eventType: "TASK_DELETED", details: { taskId, title: task.title } },
      }),
    ]);
  }

  // ----------------------------------------------------------
  // ORGANIZATION EVENTS (History/Logs)
  // ----------------------------------------------------------

  /**
   * Lista eventos/histórico da organização
   * Permissão: MANAGE_ORGANIZATION (ou MANAGE_MEMBERS para auditoria)
   */
  async listEvents(userId: number, orgId: number, query: ListOrganizationEventsQuery) {
    const { page = 1, limit = 20, sortBy = "createdAt", sortOrder = "desc", eventType, actorMemberId } = query;

    await this.requirePermission(orgId, userId, "MANAGE_ORGANIZATION");

    const where: any = { organizationId: orgId };
    if (eventType) where.eventType = { contains: eventType, mode: "insensitive" };
    if (actorMemberId) where.actorMemberId = actorMemberId;

    const [events, total] = await Promise.all([
      prisma.organizationEvent.findMany({
        where,
        include: {
          actor: { include: { user: { select: { id: true, name: true, email: true } } } },
        },
        orderBy: { [sortBy]: sortOrder },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.organizationEvent.count({ where }),
    ]);

    return buildPaginatedResponse(events, total, page, limit);
  }
}

export const organizationService = new OrganizationService();