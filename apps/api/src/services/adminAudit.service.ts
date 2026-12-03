import { Prisma } from "../../generated/prisma/client";
import { prisma } from "../lib/prisma";

/**
 * Trilha de auditoria das operações administrativas da Guru's Company.
 *
 * Os registros são somente-leitura: nenhum endpoint de escrita ou remoção é
 * exposto, então operadores administrativos não conseguem alterar a trilha.
 */
export interface AdminAuditEntry {
  adminUserId: number;
  action: string;
  entityType: string;
  entityId?: number | null;
  metadata?: Record<string, unknown> | null;
}

export class AdminAuditService {
  async record(entry: AdminAuditEntry): Promise<void> {
    await prisma.adminAuditLog.create({
      data: {
        adminUserId: entry.adminUserId,
        action: entry.action,
        entityType: entry.entityType,
        entityId: entry.entityId ?? null,
        ...(entry.metadata ? { metadata: entry.metadata as Prisma.InputJsonValue } : {}),
      },
    });
  }
}

export const adminAuditService = new AdminAuditService();
