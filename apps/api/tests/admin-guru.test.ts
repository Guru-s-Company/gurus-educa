import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import request from "supertest";
import { app } from "../src/server";
import { prisma } from "../src/lib/prisma";
import {
  createTestUser,
  createTestAdmin,
  createTestMasterAdmin,
  createTestOrganization,
  addOrganizationMember,
  authenticatedRequest,
  expectErrorResponse,
  expectPaginatedResponse,
  cleanupTestData,
  uniqueEmail,
} from "./helpers";

/**
 * Cobertura do Dashboard Administrativo da Guru's Company:
 * - proteção da Conta Mestra contra ações destrutivas
 * - exclusão controlada de contas e Comunidades
 * - históricos comunitários (mensagens e chamadas) com isolamento das DMs
 * - trilha de auditoria administrativa
 */
describe("Admin — Guru's Company", () => {
  let adminUser: Awaited<ReturnType<typeof createTestAdmin>>;
  let masterAdmin: Awaited<ReturnType<typeof createTestMasterAdmin>>;
  let regularUser: Awaited<ReturnType<typeof createTestUser>>;
  let testOrg: Awaited<ReturnType<typeof createTestOrganization>>;
  let testChannel: any;
  let testMember: any;

  beforeAll(() => {
    // Roles já são criadas no setup.ts
  });

  afterAll(async () => {
    await cleanupTestData();
  });

  beforeEach(async () => {
    adminUser = await createTestAdmin({ email: uniqueEmail("guru-admin"), name: "Admin User" });
    masterAdmin = await createTestMasterAdmin({ email: uniqueEmail("guru-master"), name: "Conta Mestra" });
    regularUser = await createTestUser({ email: uniqueEmail("guru-user"), name: "Regular User", roles: ["STUDENT"] });

    testOrg = await createTestOrganization(adminUser.id, { name: `Comunidade Teste ${Date.now()}` });
    testMember = await addOrganizationMember(testOrg.id, regularUser.id, "MEMBER");

    testChannel = await prisma.organizationChannel.create({
      data: {
        organizationId: testOrg.id,
        createdByMemberId: testMember.id,
        name: "geral",
      },
    });
  });

  describe("Proteção da Conta Mestra", () => {
    it("não permite desativar a Conta Mestra", async () => {
      const res = await authenticatedRequest(app, masterAdmin.accessToken)
        .patch(`/admin/users/${masterAdmin.id}/active`)
        .send({ isActive: false });

      expectErrorResponse(res, 400, "VALIDATION_ERROR");
    });

    it("não permite excluir a Conta Mestra", async () => {
      const res = await authenticatedRequest(app, masterAdmin.accessToken)
        .delete(`/admin/users/${masterAdmin.id}`);

      expectErrorResponse(res, 400, "VALIDATION_ERROR");
    });

    it("não permite alterar as permissões da Conta Mestra", async () => {
      const res = await authenticatedRequest(app, masterAdmin.accessToken)
        .patch(`/admin/users/${masterAdmin.id}/roles`)
        .send({ roles: ["STUDENT"] });

      expectErrorResponse(res, 400, "VALIDATION_ERROR");
    });

    it("impede que um admin comum conceda acesso administrativo", async () => {
      const res = await authenticatedRequest(app, adminUser.accessToken)
        .patch(`/admin/users/${regularUser.id}/roles`)
        .send({ roles: ["ADMIN"] });

      expectErrorResponse(res, 403, "FORBIDDEN");
    });

    it("permite que a Conta Mestra conceda acesso administrativo", async () => {
      const res = await authenticatedRequest(app, masterAdmin.accessToken)
        .patch(`/admin/users/${regularUser.id}/roles`)
        .send({ roles: ["STUDENT", "ADMIN"] });

      expect(res.status).toBe(200);
      expect(res.body.roles).toContain("ADMIN");
    });
  });

  describe("DELETE /admin/users/:id", () => {
    it("anonimiza a conta, revoga sessões e preserva o histórico", async () => {
      await prisma.channelMessage.create({
        data: {
          channelId: testChannel.id,
          authorMemberId: testMember.id,
          content: "Mensagem que deve sobreviver à exclusão",
        },
      });

      const res = await authenticatedRequest(app, adminUser.accessToken)
        .delete(`/admin/users/${regularUser.id}`);

      expect(res.status).toBe(200);
      expect(res.body.isActive).toBe(false);
      expect(res.body.name).toBe("Conta removida");

      const tokens = await prisma.refreshToken.findMany({
        where: { userId: regularUser.id, revokedAt: null },
      });
      expect(tokens.length).toBe(0);

      // O histórico comunitário continua referenciando o registro original.
      const messages = await prisma.channelMessage.count();
      expect(messages).toBe(1);
    });

    it("não permite excluir o próprio usuário", async () => {
      const res = await authenticatedRequest(app, adminUser.accessToken)
        .delete(`/admin/users/${adminUser.id}`);

      expectErrorResponse(res, 400, "VALIDATION_ERROR");
    });

    it("exige autorização administrativa", async () => {
      const res = await authenticatedRequest(app, regularUser.accessToken)
        .delete(`/admin/users/${adminUser.id}`);

      expectErrorResponse(res, 403, "FORBIDDEN");
    });
  });

  describe("Histórico de mensagens comunitárias", () => {
    it("lista apenas mensagens das Comunidades, nunca mensagens diretas", async () => {
      await prisma.channelMessage.create({
        data: {
          channelId: testChannel.id,
          authorMemberId: testMember.id,
          content: "Mensagem pública da Comunidade",
        },
      });

      // Mensagem direta entre os mesmos usuários: NÃO pode aparecer.
      const conversation = await prisma.directConversation.create({
        data: { userAId: regularUser.id, userBId: adminUser.id },
      });
      await prisma.directMessage.create({
        data: {
          conversationId: conversation.id,
          authorId: regularUser.id,
          content: "Mensagem direta privada",
        },
      });

      const res = await authenticatedRequest(app, adminUser.accessToken)
        .get(`/admin/users/${regularUser.id}/community-messages`);

      expect(res.status).toBe(200);
      expectPaginatedResponse(res);
      expect(res.body.data.length).toBe(1);
      expect(res.body.data[0].content).toBe("Mensagem pública da Comunidade");
      expect(res.body.data[0].channel.organizationName).toBe(testOrg.name);
      expect(res.body.data.some((m: any) => m.content === "Mensagem direta privada")).toBe(false);
    });

    it("registra a consulta na trilha de auditoria", async () => {
      await authenticatedRequest(app, adminUser.accessToken)
        .get(`/admin/users/${regularUser.id}/community-messages`);

      const logs = await prisma.adminAuditLog.findMany({
        where: {
          adminUserId: adminUser.id,
          action: "COMMUNITY_MESSAGES_VIEWED",
        },
      });
      expect(logs.length).toBe(1);
    });
  });

  describe("Histórico de chamadas comunitárias", () => {
    it("lista apenas chamadas comunitárias", async () => {
      const call = await prisma.communityCall.create({
        data: {
          organizationId: testOrg.id,
          channelId: testChannel.id,
          title: "Reunião da Comunidade",
          callType: "VIDEO",
          status: "ENDED",
          startedAt: new Date(Date.now() - 60_000),
          endedAt: new Date(),
          durationSeconds: 60,
          hostUserId: adminUser.id,
        },
      });

      await prisma.communityCallParticipant.create({
        data: { callId: call.id, userId: regularUser.id },
      });

      const res = await authenticatedRequest(app, adminUser.accessToken)
        .get(`/admin/users/${regularUser.id}/community-calls`);

      expect(res.status).toBe(200);
      expectPaginatedResponse(res);
      expect(res.body.data.length).toBe(1);
      expect(res.body.data[0].title).toBe("Reunião da Comunidade");
      expect(res.body.data[0].organization.name).toBe(testOrg.name);
      expect(res.body.data[0].participants.length).toBe(1);
    });

    it("registra a consulta na trilha de auditoria", async () => {
      await authenticatedRequest(app, adminUser.accessToken)
        .get(`/admin/users/${regularUser.id}/community-calls`);

      const logs = await prisma.adminAuditLog.findMany({
        where: {
          adminUserId: adminUser.id,
          action: "COMMUNITY_CALLS_VIEWED",
        },
      });
      expect(logs.length).toBe(1);
    });
  });

  describe("Auditoria administrativa", () => {
    it("registra desativação e reativação de contas", async () => {
      await authenticatedRequest(app, adminUser.accessToken)
        .patch(`/admin/users/${regularUser.id}/active`)
        .send({ isActive: false });
      await authenticatedRequest(app, adminUser.accessToken)
        .patch(`/admin/users/${regularUser.id}/active`)
        .send({ isActive: true });

      const actions = await prisma.adminAuditLog.findMany({
        where: { entityType: "USER", entityId: regularUser.id },
        orderBy: { createdAt: "asc" },
      });

      expect(actions.map((log) => log.action)).toContain("USER_DEACTIVATED");
      expect(actions.map((log) => log.action)).toContain("USER_REACTIVATED");
    });

    it("registra a desativação de Comunidades", async () => {
      await authenticatedRequest(app, adminUser.accessToken)
        .patch(`/admin/organizations/${testOrg.id}`)
        .send({ isActive: false });

      const logs = await prisma.adminAuditLog.findMany({
        where: {
          action: "ORGANIZATION_DEACTIVATED",
          entityType: "ORGANIZATION",
          entityId: testOrg.id,
        },
      });
      expect(logs.length).toBe(1);
    });
  });

  describe("DELETE /admin/organizations/:id", () => {
    it("anonimiza a Comunidade e preserva canais e mensagens", async () => {
      await prisma.channelMessage.create({
        data: {
          channelId: testChannel.id,
          authorMemberId: testMember.id,
          content: "Mensagem preservada",
        },
      });

      const res = await authenticatedRequest(app, adminUser.accessToken)
        .delete(`/admin/organizations/${testOrg.id}`);

      expect(res.status).toBe(200);
      expect(res.body.deletedAt).not.toBeNull();
      expect(res.body.name).toContain("Comunidade removida");

      // Nada é removido em cascata - verifica apenas os dados desta organização
      expect(await prisma.organizationChannel.count({ where: { organizationId: testOrg.id } })).toBe(1);
      expect(await prisma.channelMessage.count({ where: { channel: { organizationId: testOrg.id } } })).toBe(1);
    });
  });

  describe("Bloqueio do Dashboard", () => {
    it("bloqueia requisições administrativas sem autenticação", async () => {
      const res = await request(app).get("/admin/stats");
      expectErrorResponse(res, 401, "UNAUTHORIZED");
    });

    it("bloqueia requisições administrativas de usuário comum", async () => {
      const res = await authenticatedRequest(app, regularUser.accessToken).get("/admin/stats");
      expectErrorResponse(res, 403, "FORBIDDEN");
    });
  });
});
