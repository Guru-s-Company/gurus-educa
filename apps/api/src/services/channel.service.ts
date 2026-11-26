import { prisma } from "../lib/prisma";
import { ForbiddenError, NotFoundError, ValidationError, ConflictError } from "../lib/errors";

export class ChannelService {
  /**
   * Lista canais de uma organização
   * Permissão: ser membro ativo da organização (verificado no middleware)
   * Canais privados só aparecem se usuário tem VIEW_CHANNEL ou é owner
   */
  async listChannels(userId: number, orgId: number) {
    const organization = await prisma.organization.findFirst({ where: { id: orgId, deletedAt: null } });
    if (!organization) throw new NotFoundError("Organização", orgId);

    const membership = await prisma.organizationMember.findFirst({
      where: { organizationId: orgId, userId, status: "ACTIVE" },
      include: { role: { include: { permissions: true } }, permissionOverrides: true },
    });

    // Organização privada sem membership = não pode listar (já barrado no middleware)
    // Mas por segurança mantemos a checagem
    if (!membership && organization.visibility === "PRIVATE" && organization.ownerId !== userId) {
      throw new ForbiddenError("Esta organização é privada");
    }

    const channels = await prisma.organizationChannel.findMany({
      where: { organizationId: orgId, archivedAt: null },
      include: {
        createdBy: { include: { user: { select: { id: true, name: true, email: true } } } },
        _count: { select: { messages: true } },
      },
      orderBy: { createdAt: "asc" },
    });

    // Filtra canais privados que o usuário não tem permissão para ver
    const visible = [];
    for (const channel of channels) {
      if (!channel.isPrivate) {
        visible.push(channel);
        continue;
      }
      if (organization.ownerId === userId) {
        visible.push(channel);
        continue;
      }
      if (!membership) continue;
      const permission = await prisma.organizationChannelRolePermission.findUnique({
        where: {
          channelId_roleId_permission: {
            channelId: channel.id,
            roleId: membership.roleId,
            permission: "VIEW_CHANNEL",
          },
        },
      });
      if (permission?.allowed) visible.push(channel);
    }
    return visible;
  }

  /**
   * Busca um canal específico
   * Permissão: ser membro ativo + VIEW_CHANNEL no canal (ou owner)
   */
  async getChannel(userId: number, channelId: number) {
    const channel = await prisma.organizationChannel.findUnique({
      where: { id: channelId },
      include: { organization: true },
    });
    if (!channel || channel.archivedAt) throw new NotFoundError("Canal", channelId);
    if (channel.organization.deletedAt) throw new NotFoundError("Organização", channel.organizationId);

    const membership = await prisma.organizationMember.findFirst({
      where: { organizationId: channel.organizationId, userId, status: "ACTIVE" },
      include: { role: { include: { permissions: true } }, permissionOverrides: true },
    });

    if (!membership) {
      if (!channel.isPrivate && channel.organization.visibility === "PUBLIC") {
        return this.getChannelWithDetails(channelId);
      }
      throw new ForbiddenError("Você não tem acesso a este canal");
    }

    if (channel.organization.ownerId === userId) {
      return this.getChannelWithDetails(channelId);
    }

    if (!channel.isPrivate) {
      return this.getChannelWithDetails(channelId);
    }

    const permission = await prisma.organizationChannelRolePermission.findUnique({
      where: { channelId_roleId_permission: { channelId, roleId: membership.roleId, permission: "VIEW_CHANNEL" } },
    });
    if (!permission?.allowed) throw new ForbiddenError("Este canal é privado");

    return this.getChannelWithDetails(channelId);
  }

  private async getChannelWithDetails(channelId: number) {
    return prisma.organizationChannel.findUnique({
      where: { id: channelId },
      include: {
        createdBy: { include: { user: { select: { id: true, name: true, email: true } } } },
        rolePermissions: true,
        _count: { select: { messages: true } },
      },
    });
  }

  /**
   * Cria um canal na organização
   * Permissão: CREATE_CHANNELS (verificado no middleware)
   */
  async createChannel(userId: number, orgId: number, data: {
    name: string;
    description?: string | null;
    isPrivate?: boolean;
    rolePermissions?: Array<{ roleId: number; permission: "VIEW_CHANNEL" | "SEND_MESSAGES" | "ATTACH_FILES" | "MANAGE_CHANNEL"; allowed: boolean }>;
  }) {
    const creator = await prisma.organizationMember.findFirst({
      where: { organizationId: orgId, userId, status: "ACTIVE" },
      include: { role: { include: { permissions: true } }, permissionOverrides: true },
    });
    const organization = await prisma.organization.findFirst({ where: { id: orgId, deletedAt: null } });
    if (!organization) throw new NotFoundError("Organização", orgId);
    if (!creator && organization.ownerId !== userId) throw new ForbiddenError("Você não é membro desta organização");

    let creatorMember = creator;
    if (!creatorMember) {
      creatorMember = await prisma.organizationMember.findFirst({
        where: { organizationId: orgId, userId, status: "ACTIVE" },
        include: { role: { include: { permissions: true } }, permissionOverrides: true },
      });
    }
    if (!creatorMember) throw new ForbiddenError("Você não é membro desta organização");

    const existing = await prisma.organizationChannel.findUnique({ where: { organizationId_name: { organizationId: orgId, name: data.name } } });
    if (existing) throw new ConflictError("Já existe um canal com este nome");

    return prisma.$transaction(async (tx) => {
      const channel = await tx.organizationChannel.create({
        data: {
          organizationId: orgId,
          createdByMemberId: creatorMember!.id,
          name: data.name,
          description: data.description ?? null,
          isPrivate: data.isPrivate ?? false,
        },
      });
      if (data.rolePermissions) {
        for (const item of data.rolePermissions) {
          const role = await tx.organizationRole.findFirst({ where: { id: item.roleId, organizationId: orgId } });
          if (!role) throw new ValidationError(`Cargo inválido: ${item.roleId}`);
          await tx.organizationChannelRolePermission.create({
            data: { channelId: channel.id, roleId: item.roleId, permission: item.permission, allowed: item.allowed },
          });
        }
      }
      return tx.organizationChannel.findUnique({ where: { id: channel.id }, include: { rolePermissions: true } });
    });
  }

  /**
   * Atualiza um canal
   * Permissão: MANAGE_CHANNELS (verificado no middleware)
   */
  async updateChannel(userId: number, orgId: number, channelId: number, data: {
    name?: string;
    description?: string | null;
    isPrivate?: boolean;
    archived?: boolean;
  }) {
    const channel = await prisma.organizationChannel.findFirst({ where: { id: channelId, organizationId: orgId } });
    if (!channel) throw new NotFoundError("Canal", channelId);

    if (data.name) {
      const existing = await prisma.organizationChannel.findFirst({ where: { organizationId: orgId, name: data.name, id: { not: channelId } } });
      if (existing) throw new ConflictError("Já existe um canal com este nome");
    }

    const updateData: any = {};
    if (data.name !== undefined) updateData.name = data.name;
    if (data.description !== undefined) updateData.description = data.description;
    if (data.isPrivate !== undefined) updateData.isPrivate = data.isPrivate;
    if (data.archived !== undefined) updateData.archivedAt = data.archived ? new Date() : null;

    return prisma.organizationChannel.update({ where: { id: channelId }, data: updateData });
  }

  /**
   * Arquiva um canal (soft delete)
   * Permissão: MANAGE_CHANNELS (verificado no middleware)
   */
  async archiveChannel(userId: number, orgId: number, channelId: number) {
    const channel = await prisma.organizationChannel.findFirst({ where: { id: channelId, organizationId: orgId } });
    if (!channel) throw new NotFoundError("Canal", channelId);
    await prisma.organizationChannel.update({ where: { id: channelId }, data: { archivedAt: new Date() } });
  }
}

export const channelService = new ChannelService();