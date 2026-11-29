import { prisma } from "../lib/prisma";
import { hashPassword, verifyPassword } from "../lib/auth";
import { NotFoundError, ForbiddenError, ConflictError, ValidationError } from "../lib/errors";
import {
  generateStorageKey,
  generateUploadPresignedUrl,
  generateDownloadPresignedUrl,
  isAllowedMimeType,
  isValidFileSize,
  STORAGE_PREFIXES,
} from "../lib/storage";
import type {
  UpdateProfileInput,
  ChangePasswordInput,
  AvatarPresignInput,
  NotificationPreferencesInput,
  PrivacySettingsInput,
  DeleteAccountInput,
} from "../lib/validators/profile";
import { EducationLevel } from "../../generated/prisma/enums";

export interface PublicProfile {
  id: number;
  name: string;
  email: string;
  education: string | null;
  avatar: string | null;
  createdAt: Date;
}

export interface FullProfile extends PublicProfile {
  phone: string;
  roles: string[];
  isActive: boolean;
  timezone: string | null;
  language: string | null;
  notificationPreferences: Record<string, unknown> | null;
  privacySettings: Record<string, unknown> | null;
}

export class ProfileService {
  async getMyProfile(userId: number): Promise<FullProfile> {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { userRoles: { include: { role: true } } },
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
      timezone: user.timezone,
      language: user.language,
      notificationPreferences: user.notificationPreferences as Record<string, unknown> | null,
      privacySettings: user.privacySettings as Record<string, unknown> | null,
      createdAt: user.createdAt,
    };
  }

  async getPublicProfile(userId: number): Promise<PublicProfile> {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        education: true,
        avatar: true,
        createdAt: true,
      },
    });

    if (!user) throw new NotFoundError("Usuário", userId);

    return user;
  }

  async updateProfile(userId: number, data: UpdateProfileInput): Promise<FullProfile> {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundError("Usuário", userId);

    if (data.phone && data.phone !== user.phone) {
      const existingPhone = await prisma.user.findFirst({ where: { phone: data.phone } });
      if (existingPhone && existingPhone.id !== userId) {
        throw new ConflictError("Telefone já cadastrado");
      }
    }

    const educationMap = {
      "ensino-fundamental": EducationLevel.ENSINO_FUNDAMENTAL,
      "ensino-medio": EducationLevel.ENSINO_MEDIO,
      "graduacao": EducationLevel.GRADUACAO,
      "pos-graduacao": EducationLevel.POS_GRADUACAO,
    } as const;

    const updateData: Record<string, unknown> = {};
    if (data.fullName !== undefined) updateData.name = data.fullName;
    if (data.phone !== undefined) updateData.phone = data.phone;
    if (data.education !== undefined) {
      const mapped = educationMap[data.education as keyof typeof educationMap];
      updateData.education = mapped;
    }
    if (data.timezone !== undefined) updateData.timezone = data.timezone;
    if (data.language !== undefined) updateData.language = data.language;

    const updated = await prisma.user.update({
      where: { id: userId },
      data: updateData,
      include: { userRoles: { include: { role: true } } },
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
      timezone: updated.timezone,
      language: updated.language,
      notificationPreferences: updated.notificationPreferences as Record<string, unknown> | null,
      privacySettings: updated.privacySettings as Record<string, unknown> | null,
      createdAt: updated.createdAt,
    };
  }

  async changePassword(userId: number, data: ChangePasswordInput): Promise<void> {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundError("Usuário", userId);

    const valid = await verifyPassword(data.currentPassword, user.passwordHash);
    if (!valid) throw new ForbiddenError("Senha atual incorreta");

    const newHash = await hashPassword(data.newPassword);
    await prisma.user.update({
      where: { id: userId },
      data: { passwordHash: newHash },
    });

    await prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async deactivateAccount(userId: number): Promise<void> {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundError("Usuário", userId);

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: { isActive: false },
      });

      await tx.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    });
  }

  // ----------------------------------------------------------
  // FASE 5: AVATAR
  // ----------------------------------------------------------

  /**
   * Gera presigned URL para upload de avatar
   */
  async createAvatarPresignedUrl(userId: number, data: AvatarPresignInput) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundError("Usuário", userId);

    if (!isAllowedMimeType(data.mimeType)) throw new ValidationError("Tipo de arquivo não permitido (use JPEG, PNG, GIF ou WebP)");
    if (!isValidFileSize(data.sizeBytes, 5 * 1024 * 1024)) throw new ValidationError("Arquivo muito grande (máx. 5MB)");

    const key = generateStorageKey(STORAGE_PREFIXES.AVATAR, userId, data.originalName);
    const presigned = await generateUploadPresignedUrl(key, data.mimeType);

    // Retorna também a URL de download para uso imediato
    return { ...presigned, downloadUrl: await generateDownloadPresignedUrl(key) };
  }

  /**
   * Confirma upload do avatar e atualiza o usuário
   */
  async confirmAvatarUpload(userId: number, storageKey: string): Promise<FullProfile> {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundError("Usuário", userId);

    // TODO: Opcional - deletar avatar antigo do storage
    // if (user.avatar) await deleteObject(user.avatar);

    const updated = await prisma.user.update({
      where: { id: userId },
      data: { avatar: storageKey },
      include: { userRoles: { include: { role: true } } },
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
      timezone: updated.timezone,
      language: updated.language,
      notificationPreferences: updated.notificationPreferences as Record<string, unknown> | null,
      privacySettings: updated.privacySettings as Record<string, unknown> | null,
      createdAt: updated.createdAt,
    };
  }

  /**
   * Remove avatar do usuário
   */
  async deleteAvatar(userId: number): Promise<FullProfile> {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundError("Usuário", userId);

    // TODO: Opcional - deletar do storage
    // if (user.avatar) await deleteObject(user.avatar);

    const updated = await prisma.user.update({
      where: { id: userId },
      data: { avatar: null },
      include: { userRoles: { include: { role: true } } },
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
      timezone: updated.timezone,
      language: updated.language,
      notificationPreferences: updated.notificationPreferences as Record<string, unknown> | null,
      privacySettings: updated.privacySettings as Record<string, unknown> | null,
      createdAt: updated.createdAt,
    };
  }

  // ----------------------------------------------------------
  // FASE 5: NOTIFICATIONS PREFERENCES
  // ----------------------------------------------------------

  async getNotificationPreferences(userId: number): Promise<Record<string, unknown> | null> {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { notificationPreferences: true },
    });
    if (!user) throw new NotFoundError("Usuário", userId);
    return user.notificationPreferences as Record<string, unknown> | null;
  }

  async updateNotificationPreferences(userId: number, data: NotificationPreferencesInput): Promise<Record<string, unknown> | null> {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundError("Usuário", userId);

    const current = (user.notificationPreferences as Record<string, unknown>) ?? {};
    const merged = { ...current, ...data };

    const updated = await prisma.user.update({
      where: { id: userId },
      data: { notificationPreferences: merged },
      select: { notificationPreferences: true },
    });

    return updated.notificationPreferences as Record<string, unknown> | null;
  }

  // ----------------------------------------------------------
  // FASE 5: PRIVACY SETTINGS
  // ----------------------------------------------------------

  async getPrivacySettings(userId: number): Promise<Record<string, unknown> | null> {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { privacySettings: true },
    });
    if (!user) throw new NotFoundError("Usuário", userId);
    return user.privacySettings as Record<string, unknown> | null;
  }

  async updatePrivacySettings(userId: number, data: PrivacySettingsInput): Promise<Record<string, unknown> | null> {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundError("Usuário", userId);

    const current = (user.privacySettings as Record<string, unknown>) ?? {};
    const merged = { ...current, ...data };

    const updated = await prisma.user.update({
      where: { id: userId },
      data: { privacySettings: merged },
      select: { privacySettings: true },
    });

    return updated.privacySettings as Record<string, unknown> | null;
  }

  // ----------------------------------------------------------
  // FASE 5: DELETE ACCOUNT (hard delete com cascade)
  // ----------------------------------------------------------

  /**
   * Exclusão definitiva da conta (hard delete)
   * Remove usuário e todos os dados relacionados em cascata
   * Requer confirmação de senha
   */
  async deleteAccount(userId: number, data: DeleteAccountInput): Promise<void> {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundError("Usuário", userId);

    const valid = await verifyPassword(data.password, user.passwordHash);
    if (!valid) throw new ForbiddenError("Senha incorreta");

    // Verifica se o usuário é owner de organizações ou projetos que não podem ser deletados em cascata
    // (Prisma fará cascade delete nas relações configuradas com onDelete: Cascade)
    // Mas precisamos verificar se há organizações/projetos onde ele é owner
    const ownedOrgs = await prisma.organization.count({ where: { ownerId: userId } });
    const ownedProjects = await prisma.project.count({ where: { ownerUserId: userId } });

    if (ownedOrgs > 0 || ownedProjects > 0) {
      throw new ValidationError(
        "Não é possível excluir a conta enquanto você for proprietário de organizações ou projetos. Transfira a propriedade primeiro."
      );
    }

    await prisma.$transaction(async (tx) => {
      // O Prisma fará cascade delete nas relações configuradas
      // Refresh tokens
      await tx.refreshToken.deleteMany({ where: { userId } });
      // User roles
      await tx.userRole.deleteMany({ where: { userId } });
      // Enrollments
      await tx.enrollment.deleteMany({ where: { userId } });
      // Contents authored
      await tx.learningContent.deleteMany({ where: { createdById: userId } });
      // Organization memberships
      await tx.organizationMember.deleteMany({ where: { userId } });
      // Organization join requests
      await tx.organizationJoinRequest.deleteMany({ where: { userId } });
      // Organization invites
      await tx.organizationInvite.deleteMany({ where: { targetUserId: userId } });
      // Direct conversations
      await tx.directConversation.deleteMany({ where: { OR: [{ userAId: userId }, { userBId: userId }] } });
      // Direct messages
      await tx.directMessage.deleteMany({ where: { authorId: userId } });
      // Project memberships
      await tx.projectMember.deleteMany({ where: { userId } });
      // Project versions
      await tx.projectVersion.deleteMany({ where: { createdById: userId } });
      // Project files
      await tx.projectFile.deleteMany({ where: { uploadedById: userId } });
      // Project contribution requests
      await tx.projectContributionRequest.deleteMany({ where: { requesterId: userId } });
      // Project tasks
      await tx.projectTask.deleteMany({ where: { createdById: userId } });
      // Project likes
      await tx.projectLike.deleteMany({ where: { userId } });
      // Project favorites
      await tx.projectFavorite.deleteMany({ where: { userId } });
      // Project events
      await tx.projectEvent.deleteMany({ where: { actorId: userId } });
      // Channel message mentions
      await tx.channelMessageMention.deleteMany({ where: { userId } });

      // Busca IDs dos membros da organização do usuário
      const orgMemberIds = (
        await tx.organizationMember.findMany({ where: { userId }, select: { id: true } })
      ).map((m) => m.id);

      // Organization tasks created
      if (orgMemberIds.length > 0) {
        await tx.organizationTask.deleteMany({ where: { createdByMemberId: { in: orgMemberIds } } });
        // Organization task assignees
        await tx.organizationTaskAssignee.deleteMany({ where: { memberId: { in: orgMemberIds } } });
        // Organization events
        await tx.organizationEvent.deleteMany({ where: { actorMemberId: { in: orgMemberIds } } });
      }

      // Finalmente, deleta o usuário
      await tx.user.delete({ where: { id: userId } });
    });
  }
}

export const profileService = new ProfileService();