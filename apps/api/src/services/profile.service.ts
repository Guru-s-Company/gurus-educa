import { prisma } from "../lib/prisma";
import { hashPassword, verifyPassword } from "../lib/auth";
import { NotFoundError, ForbiddenError, ConflictError, ValidationError } from "../lib/errors";
import {
  generateStorageKey,
  generateUploadPresignedUrl,
  generateDownloadPresignedUrl,
  getObjectMetadata,
  hasValidImageSignature,
  deleteObject,
  isAllowedMimeType,
  isValidFileSize,
  STORAGE_PREFIXES,
} from "../lib/storage";
import type {
  UpdateProfileInput,
  ChangePasswordInput,
  AvatarPresignInput,
  BannerPresignInput,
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
  banner: string | null;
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
  private async toFullProfile(user: any): Promise<FullProfile> {
    const [avatar, banner] = await Promise.all([
      user.avatar ? generateDownloadPresignedUrl(user.avatar) : null,
      user.banner ? generateDownloadPresignedUrl(user.banner) : null,
    ]);

    return {
      id: user.id, name: user.name, email: user.email, phone: user.phone,
      education: user.education, avatar, banner, isActive: user.isActive,
      roles: user.userRoles.map((ur: any) => ur.role.code), timezone: user.timezone,
      language: user.language,
      notificationPreferences: user.notificationPreferences as Record<string, unknown> | null,
      privacySettings: user.privacySettings as Record<string, unknown> | null,
      createdAt: user.createdAt,
    };
  }

  private assertOwnedImageKey(userId: number, key: string, prefix: string) {
    if (!key.startsWith(`${prefix}/${userId}/`) || key.includes("..")) {
      throw new ForbiddenError("Arquivo não pertence a este usuário");
    }
  }

  private async validateUploadedImage(key: string, maxBytes: number) {
    try {
      const metadata = await getObjectMetadata(key);
      if (!metadata.contentType || !isAllowedMimeType(metadata.contentType) || !metadata.contentType.startsWith("image/")) {
        throw new ValidationError("O arquivo enviado não é uma imagem permitida");
      }
      if (!metadata.contentLength || !isValidFileSize(metadata.contentLength, maxBytes)) {
        throw new ValidationError("O arquivo enviado excede o limite permitido");
      }
      if (!(await hasValidImageSignature(key, metadata.contentType))) {
        throw new ValidationError("O conteúdo do arquivo não corresponde a uma imagem válida");
      }
    } catch (error) {
      if (error instanceof ValidationError) throw error;
      throw new ValidationError("Não foi possível confirmar o upload da imagem");
    }
  }

  async getMyProfile(userId: number): Promise<FullProfile> {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { userRoles: { include: { role: true } } },
    });

    if (!user) throw new NotFoundError("Usuário", userId);

    return this.toFullProfile(user);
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
        banner: true,
        createdAt: true,
      },
    });

    if (!user) throw new NotFoundError("Usuário", userId);

    return {
      ...user,
      avatar: user.avatar ? await generateDownloadPresignedUrl(user.avatar) : null,
      banner: user.banner ? await generateDownloadPresignedUrl(user.banner) : null,
    };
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

    return this.toFullProfile(updated);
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

    this.assertOwnedImageKey(userId, storageKey, STORAGE_PREFIXES.AVATAR);
    await this.validateUploadedImage(storageKey, 5 * 1024 * 1024);

    const updated = await prisma.user.update({
      where: { id: userId },
      data: { avatar: storageKey },
      include: { userRoles: { include: { role: true } } },
    });

    if (user.avatar && user.avatar !== storageKey) deleteObject(user.avatar).catch(() => undefined);
    return this.toFullProfile(updated);
  }

  /**
   * Remove avatar do usuário
   */
  async deleteAvatar(userId: number): Promise<FullProfile> {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundError("Usuário", userId);

    if (user.avatar) deleteObject(user.avatar).catch(() => undefined);

    const updated = await prisma.user.update({
      where: { id: userId },
      data: { avatar: null },
      include: { userRoles: { include: { role: true } } },
    });

    return this.toFullProfile(updated);
  }

  async createBannerPresignedUrl(userId: number, data: BannerPresignInput) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundError("Usuário", userId);
    const key = generateStorageKey(STORAGE_PREFIXES.BANNER, userId, data.originalName);
    return generateUploadPresignedUrl(key, data.mimeType);
  }

  async confirmBannerUpload(userId: number, storageKey: string): Promise<FullProfile> {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundError("Usuário", userId);
    this.assertOwnedImageKey(userId, storageKey, STORAGE_PREFIXES.BANNER);
    await this.validateUploadedImage(storageKey, 8 * 1024 * 1024);
    const updated = await prisma.user.update({
      where: { id: userId }, data: { banner: storageKey },
      include: { userRoles: { include: { role: true } } },
    });
    if (user.banner && user.banner !== storageKey) deleteObject(user.banner).catch(() => undefined);
    return this.toFullProfile(updated);
  }

  async deleteBanner(userId: number): Promise<FullProfile> {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundError("Usuário", userId);
    const updated = await prisma.user.update({
      where: { id: userId }, data: { banner: null },
      include: { userRoles: { include: { role: true } } },
    });
    if (user.banner) deleteObject(user.banner).catch(() => undefined);
    return this.toFullProfile(updated);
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
   *
   * ORDEM CRÍTICA DE DELEÇÃO (respeita FKs com onDelete: Restrict):
   * 1. Dependentes de OrganizationMember (canais, mensagens, convites, tarefas, eventos)
   * 2. OrganizationMember
   * 3. Dependentes de Enrollment (presenças, membros de entrega)
   * 4. Enrollment
   * 5. Dependentes de ProjectMember (assignees de tarefas)
   * 6. ProjectMember
   * 7. Demais relações diretas do User
   * 8. User
   */
  async deleteAccount(userId: number, data: DeleteAccountInput): Promise<void> {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundError("Usuário", userId);

    const valid = await verifyPassword(data.password, user.passwordHash);
    if (!valid) throw new ForbiddenError("Senha incorreta");

    // Verifica se o usuário é owner de organizações ou projetos que não podem ser deletados em cascata
    const ownedOrgs = await prisma.organization.count({ where: { ownerId: userId } });
    const ownedProjects = await prisma.project.count({ where: { ownerUserId: userId } });

    if (ownedOrgs > 0 || ownedProjects > 0) {
      throw new ValidationError(
        "Não é possível excluir a conta enquanto você for proprietário de organizações ou projetos. Transfira a propriedade primeiro."
      );
    }

    await prisma.$transaction(async (tx) => {
      // ============================================================
      // PASSO 1: Busca IDs de OrganizationMember e ProjectMember ANTES de deletar
      // ============================================================
      const orgMemberIds = (
        await tx.organizationMember.findMany({ where: { userId }, select: { id: true } })
      ).map((m) => m.id);

      const projectMemberIds = (
        await tx.projectMember.findMany({ where: { userId }, select: { id: true } })
      ).map((m) => m.id);

      const enrollmentIds = (
        await tx.enrollment.findMany({ where: { userId }, select: { id: true } })
      ).map((e) => e.id);

      // ============================================================
      // PASSO 2: Deleta dependentes de OrganizationMember (FKs Restrict)
      // OrganizationChannel.createdBy, ChannelMessage.author,
      // OrganizationInvite.createdBy, OrganizationTask.createdBy,
      // OrganizationTaskAssignee.member, OrganizationEvent.actor
      // ============================================================
      if (orgMemberIds.length > 0) {
        // Channel messages (referenciam authorMemberId)
        await tx.channelMessage.deleteMany({ where: { authorMemberId: { in: orgMemberIds } } });

        // Organization channels (referenciam createdByMemberId)
        await tx.organizationChannel.deleteMany({ where: { createdByMemberId: { in: orgMemberIds } } });

        // Organization invites (referenciam createdByMemberId)
        await tx.organizationInvite.deleteMany({ where: { createdByMemberId: { in: orgMemberIds } } });

        // Organization tasks (referenciam createdByMemberId)
        await tx.organizationTask.deleteMany({ where: { createdByMemberId: { in: orgMemberIds } } });

        // Organization task assignees (referenciam memberId)
        await tx.organizationTaskAssignee.deleteMany({ where: { memberId: { in: orgMemberIds } } });

        // Organization events (referenciam actorMemberId - onDelete: SetNull, mas limpar antes)
        await tx.organizationEvent.deleteMany({ where: { actorMemberId: { in: orgMemberIds } } });

        // Organization join requests reviewed (referenciam reviewedByMemberId)
        await tx.organizationJoinRequest.deleteMany({ where: { reviewedByMemberId: { in: orgMemberIds } } });
      }

      // ============================================================
      // PASSO 3: Deleta OrganizationMember
      // ============================================================
      await tx.organizationMember.deleteMany({ where: { userId } });

      // ============================================================
      // PASSO 4: Deleta dependentes de Enrollment (FKs Restrict)
      // Attendance.enrollment, SubmissionMember.enrollment
      // ============================================================
      if (enrollmentIds.length > 0) {
        // Attendances (referenciam enrollmentId - onDelete: Restrict)
        await tx.attendance.deleteMany({ where: { enrollmentId: { in: enrollmentIds } } });

        // Submission members (referenciam enrollmentId - onDelete: Cascade, mas limpar antes)
        await tx.submissionMember.deleteMany({ where: { enrollmentId: { in: enrollmentIds } } });
      }

      // ============================================================
      // PASSO 5: Deleta Enrollment
      // ============================================================
      await tx.enrollment.deleteMany({ where: { userId } });

      // ============================================================
      // PASSO 6: Deleta dependentes de ProjectMember (FKs Restrict)
      // ProjectTaskAssignee.member
      // ============================================================
      if (projectMemberIds.length > 0) {
        // Project task assignees (referenciam memberId - onDelete: Restrict)
        await tx.projectTaskAssignee.deleteMany({ where: { memberId: { in: projectMemberIds } } });
      }

      // ============================================================
      // PASSO 7: Deleta ProjectMember
      // ============================================================
      await tx.projectMember.deleteMany({ where: { userId } });

      // ============================================================
      // PASSO 8: Deleta relações diretas do User (FKs Cascade ou Restrict)
      // ============================================================
      // Refresh tokens (onDelete: Cascade)
      await tx.refreshToken.deleteMany({ where: { userId } });

      // User roles (onDelete: Cascade)
      await tx.userRole.deleteMany({ where: { userId } });

      // Contents authored (createdById - onDelete: SetNull, mas limpar)
      await tx.learningContent.deleteMany({ where: { createdById: userId } });

      // Organization join requests as requester (userId - onDelete: Restrict)
      await tx.organizationJoinRequest.deleteMany({ where: { userId } });

      // Organization invites as target (targetUserId - onDelete: Cascade)
      await tx.organizationInvite.deleteMany({ where: { targetUserId: userId } });

      // Direct conversations (userAId/userBId - onDelete: Restrict)
      await tx.directConversation.deleteMany({ where: { OR: [{ userAId: userId }, { userBId: userId }] } });

      // Direct messages (authorId - onDelete: Restrict)
      await tx.directMessage.deleteMany({ where: { authorId: userId } });

      // Channel message mentions (userId - onDelete: Restrict)
      await tx.channelMessageMention.deleteMany({ where: { userId } });

      // Project versions (createdById - onDelete: Restrict)
      await tx.projectVersion.deleteMany({ where: { createdById: userId } });

      // Project files (uploadedById - onDelete: Restrict)
      await tx.projectFile.deleteMany({ where: { uploadedById: userId } });

      // Project contribution requests (requesterId - onDelete: Restrict)
      await tx.projectContributionRequest.deleteMany({ where: { requesterId: userId } });

      // Project contribution requests reviewed (reviewedById - onDelete: SetNull)
      await tx.projectContributionRequest.deleteMany({ where: { reviewedById: userId } });

      // Project tasks (createdById - onDelete: Restrict)
      await tx.projectTask.deleteMany({ where: { createdById: userId } });

      // Project likes (userId - onDelete: Cascade)
      await tx.projectLike.deleteMany({ where: { userId } });

      // Project favorites (userId - onDelete: Cascade)
      await tx.projectFavorite.deleteMany({ where: { userId } });

      // Project events (actorId - onDelete: SetNull)
      await tx.projectEvent.deleteMany({ where: { actorId: userId } });

      // ============================================================
      // PASSO 9: Finalmente, deleta o User
      // ============================================================
      await tx.user.delete({ where: { id: userId } });
    });
  }
}

export const profileService = new ProfileService();
