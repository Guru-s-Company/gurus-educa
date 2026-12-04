import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import request from "supertest";
import { app } from "../src/server";
import { prisma } from "../src/lib/prisma";
import {
  createTestUser,
  createTestAdmin,
  createTestOrganization,
  addOrganizationMember,
  authenticatedRequest,
  adminRequest,
  expectErrorResponse,
  expectPaginatedResponse,
  cleanupTestData,
  uniqueEmail,
} from "./helpers";

describe("Admin Routes", () => {
  let adminUser: Awaited<ReturnType<typeof createTestAdmin>>;
  let regularUser: Awaited<ReturnType<typeof createTestUser>>;
  let teacherUser: Awaited<ReturnType<typeof createTestUser>>;
  let testOrg: Awaited<ReturnType<typeof createTestOrganization>>;
  let testProject: any;

  beforeAll(async () => {
    // Roles já são criadas no setup.ts
  });

  afterAll(async () => {
    await cleanupTestData();
  });

  beforeEach(async () => {
    console.log("[test] beforeEach: starting...");
    // Cria usuários de teste frescos para cada teste com emails únicos
    adminUser = await createTestAdmin({ email: uniqueEmail("admin"), name: "Admin User" });
    regularUser = await createTestUser({ email: uniqueEmail("user"), name: "Regular User", roles: ["STUDENT"] });
    teacherUser = await createTestUser({ email: uniqueEmail("teacher"), name: "Teacher User", roles: ["TEACHER"] });

    // Cria organização de teste
    testOrg = await createTestOrganization(adminUser.id, { name: `Test Org ${Date.now()}` });
    await addOrganizationMember(testOrg.id, regularUser.id, "MEMBER");

    // Cria projeto de teste
    testProject = await prisma.project.create({
      data: {
        name: "Test Project",
        description: "Test project description",
        visibility: "PRIVATE",
        ownerUserId: regularUser.id,
        createdById: regularUser.id,
      },
    });
  });

  describe("GET /admin/users", () => {
    it("deve retornar 401 sem autenticação", async () => {
      const res = await request(app).get("/admin/users");
      expectErrorResponse(res, 401, "UNAUTHORIZED");
    });

    it("deve retornar 403 para usuário não-admin", async () => {
      const res = await authenticatedRequest(app, regularUser.accessToken).get("/admin/users");
      expectErrorResponse(res, 403, "FORBIDDEN");
    });

    it("deve listar usuários para admin", async () => {
      const res = await authenticatedRequest(app, adminUser.accessToken).get("/admin/users");
      expectPaginatedResponse(res);
      expect(res.body.data.length).toBeGreaterThanOrEqual(3); // admin + regular + teacher
      expect(res.body.data.some((u: any) => u.email === adminUser.email)).toBe(true);
    });

    it("deve filtrar por search", async () => {
      const res = await authenticatedRequest(app, adminUser.accessToken)
        .get("/admin/users")
        .query({ search: "admin" });
      expectPaginatedResponse(res);
      expect(res.body.data.every((u: any) => u.email.includes("admin") || u.name.includes("admin"))).toBe(true);
    });

    it("deve filtrar por role", async () => {
      const res = await authenticatedRequest(app, adminUser.accessToken)
        .get("/admin/users")
        .query({ role: "TEACHER" });
      expectPaginatedResponse(res);
      expect(res.body.data.every((u: any) => u.roles.includes("TEACHER"))).toBe(true);
    });

    it("deve filtrar por isActive", async () => {
      const res = await authenticatedRequest(app, adminUser.accessToken)
        .get("/admin/users")
        .query({ isActive: "true" });
      expectPaginatedResponse(res);
      expect(res.body.data.every((u: any) => u.isActive === true)).toBe(true);
    });

    it("deve suportar paginação", async () => {
      const res = await authenticatedRequest(app, adminUser.accessToken)
        .get("/admin/users")
        .query({ page: 1, limit: 2 });
      expectPaginatedResponse(res);
      expect(res.body.data.length).toBeLessThanOrEqual(2);
      expect(res.body.pagination.page).toBe(1);
      expect(res.body.pagination.limit).toBe(2);
    });

    it("deve suportar ordenação", async () => {
      const res = await authenticatedRequest(app, adminUser.accessToken)
        .get("/admin/users")
        .query({ sortBy: "name", sortOrder: "asc" });
      expectPaginatedResponse(res);
      // Verifica se está ordenado por nome
      const names = res.body.data.map((u: any) => u.name);
      const sortedNames = [...names].sort();
      expect(names).toEqual(sortedNames);
    });
  });

  describe("GET /admin/users/:id", () => {
    it("deve retornar detalhes do usuário", async () => {
      const res = await authenticatedRequest(app, adminUser.accessToken)
        .get(`/admin/users/${regularUser.id}`);
      expect(res.status).toBe(200);
      expect(res.body.id).toBe(regularUser.id);
      expect(res.body.email).toBe(regularUser.email);
      expect(res.body).toHaveProperty("organizationMemberships");
      expect(res.body).toHaveProperty("projectMemberships");
    });

    it("deve retornar 404 para usuário inexistente", async () => {
      const res = await authenticatedRequest(app, adminUser.accessToken)
        .get("/admin/users/999999");
      expectErrorResponse(res, 404, "NOT_FOUND");
    });
  });

  describe("PATCH /admin/users/:id", () => {
    it("deve atualizar dados do usuário", async () => {
      const res = await authenticatedRequest(app, adminUser.accessToken)
        .patch(`/admin/users/${regularUser.id}`)
        .send({ name: "Updated Name", education: "GRADUACAO" });
      expect(res.status).toBe(200);
      expect(res.body.name).toBe("Updated Name");
      expect(res.body.education).toBe("GRADUACAO");
    });

    it("deve retornar 400 ao tentar modificar próprio usuário", async () => {
      const res = await authenticatedRequest(app, adminUser.accessToken)
        .patch(`/admin/users/${adminUser.id}`)
        .send({ name: "Self Update" });
      expectErrorResponse(res, 400, "VALIDATION_ERROR");
    });

    it("deve retornar 409 para email duplicado", async () => {
      const res = await authenticatedRequest(app, adminUser.accessToken)
        .patch(`/admin/users/${regularUser.id}`)
        .send({ email: teacherUser.email });
      expectErrorResponse(res, 409, "CONFLICT");
    });

    it("deve retornar 404 para usuário inexistente", async () => {
      const res = await authenticatedRequest(app, adminUser.accessToken)
        .patch("/admin/users/999999")
        .send({ name: "Test" });
      expectErrorResponse(res, 404, "NOT_FOUND");
    });
  });

  describe("PATCH /admin/users/:id/roles", () => {
    it("deve atualizar roles do usuário", async () => {
      const res = await authenticatedRequest(app, adminUser.accessToken)
        .patch(`/admin/users/${regularUser.id}/roles`)
        .send({ roles: ["TEACHER", "STUDENT"] });
      expect(res.status).toBe(200);
      expect(res.body.roles).toContain("TEACHER");
      expect(res.body.roles).toContain("STUDENT");
      expect(res.body.roles).not.toContain("ADMIN");
    });

    it("deve retornar 400 para roles inválidas", async () => {
      const res = await authenticatedRequest(app, adminUser.accessToken)
        .patch(`/admin/users/${regularUser.id}/roles`)
        .send({ roles: ["INVALID_ROLE"] });
      expectErrorResponse(res, 400, "VALIDATION_ERROR");
    });

    it("deve retornar 400 ao tentar modificar próprias roles", async () => {
      const res = await authenticatedRequest(app, adminUser.accessToken)
        .patch(`/admin/users/${adminUser.id}/roles`)
        .send({ roles: ["STUDENT"] });
      expectErrorResponse(res, 400, "VALIDATION_ERROR");
    });

    it("deve exigir pelo menos uma role", async () => {
      const res = await authenticatedRequest(app, adminUser.accessToken)
        .patch(`/admin/users/${regularUser.id}/roles`)
        .send({ roles: [] });
      expectErrorResponse(res, 400, "VALIDATION_ERROR");
    });
  });

  describe("PATCH /admin/users/:id/active", () => {
    it("deve desativar usuário", async () => {
      const res = await authenticatedRequest(app, adminUser.accessToken)
        .patch(`/admin/users/${regularUser.id}/active`)
        .send({ isActive: false });
      expect(res.status).toBe(200);
      expect(res.body.isActive).toBe(false);
    });

    it("deve reativar usuário", async () => {
      // Primeiro desativa
      await authenticatedRequest(app, adminUser.accessToken)
        .patch(`/admin/users/${regularUser.id}/active`)
        .send({ isActive: false });

      // Depois reativa
      const res = await authenticatedRequest(app, adminUser.accessToken)
        .patch(`/admin/users/${regularUser.id}/active`)
        .send({ isActive: true });
      expect(res.status).toBe(200);
      expect(res.body.isActive).toBe(true);
    });

    it("deve retornar 400 ao tentar desativar próprio usuário", async () => {
      const res = await authenticatedRequest(app, adminUser.accessToken)
        .patch(`/admin/users/${adminUser.id}/active`)
        .send({ isActive: false });
      expectErrorResponse(res, 400, "VALIDATION_ERROR");
    });

    it("deve revogar refresh tokens ao desativar", async () => {
      await authenticatedRequest(app, adminUser.accessToken)
        .patch(`/admin/users/${regularUser.id}/active`)
        .send({ isActive: false });

      const tokens = await prisma.refreshToken.findMany({
        where: { userId: regularUser.id, revokedAt: null },
      });
      expect(tokens.length).toBe(0);
    });
  });

  describe("GET /admin/organizations", () => {
    it("deve listar organizações para admin", async () => {
      const res = await authenticatedRequest(app, adminUser.accessToken).get("/admin/organizations");
      expectPaginatedResponse(res);
      expect(res.body.data.some((o: any) => o.id === testOrg.id)).toBe(true);
    });

    it("deve filtrar por visibility", async () => {
      const res = await authenticatedRequest(app, adminUser.accessToken)
        .get("/admin/organizations")
        .query({ visibility: "PRIVATE" });
      expectPaginatedResponse(res);
      expect(res.body.data.every((o: any) => o.visibility === "PRIVATE")).toBe(true);
    });

    it("deve filtrar por search", async () => {
      const res = await authenticatedRequest(app, adminUser.accessToken)
        .get("/admin/organizations")
        .query({ search: "Test" });
      expectPaginatedResponse(res);
      expect(res.body.data.some((o: any) => o.name.includes("Test"))).toBe(true);
    });
  });

  describe("PATCH /admin/organizations/:id", () => {
    it("deve atualizar organização (bypass permissões)", async () => {
      const res = await authenticatedRequest(app, adminUser.accessToken)
        .patch(`/admin/organizations/${testOrg.id}`)
        .send({ name: "Updated Org Name", visibility: "PUBLIC" });
      expect(res.status).toBe(200);
      expect(res.body.name).toBe("Updated Org Name");
      expect(res.body.visibility).toBe("PUBLIC");
    });

    it("deve fazer soft delete via isActive=false", async () => {
      const res = await authenticatedRequest(app, adminUser.accessToken)
        .patch(`/admin/organizations/${testOrg.id}`)
        .send({ isActive: false });
      expect(res.status).toBe(200);
      expect(res.body.deletedAt).not.toBeNull();
    });

    it("deve reativar organização via isActive=true", async () => {
      // Primeiro desativa
      await authenticatedRequest(app, adminUser.accessToken)
        .patch(`/admin/organizations/${testOrg.id}`)
        .send({ isActive: false });

      // Depois reativa
      const res = await authenticatedRequest(app, adminUser.accessToken)
        .patch(`/admin/organizations/${testOrg.id}`)
        .send({ isActive: true });
      expect(res.status).toBe(200);
      expect(res.body.deletedAt).toBeNull();
    });

    it("deve retornar 409 para nome duplicado", async () => {
      // Cria outra org
      const otherOrg = await createTestOrganization(adminUser.id, { name: "Other Org" });
      const res = await authenticatedRequest(app, adminUser.accessToken)
        .patch(`/admin/organizations/${testOrg.id}`)
        .send({ name: "Other Org" });
      expectErrorResponse(res, 409, "CONFLICT");
    });
  });

  describe("GET /admin/projects", () => {
    it("deve listar projetos para admin", async () => {
      const res = await authenticatedRequest(app, adminUser.accessToken).get("/admin/projects");
      expectPaginatedResponse(res);
      expect(res.body.data.some((p: any) => p.id === testProject.id)).toBe(true);
    });

    it("deve filtrar por visibility", async () => {
      const res = await authenticatedRequest(app, adminUser.accessToken)
        .get("/admin/projects")
        .query({ visibility: "PRIVATE" });
      expectPaginatedResponse(res);
      expect(res.body.data.every((p: any) => p.visibility === "PRIVATE")).toBe(true);
    });
  });

  describe("PATCH /admin/projects/:id", () => {
    it("deve atualizar projeto (bypass permissões)", async () => {
      const res = await authenticatedRequest(app, adminUser.accessToken)
        .patch(`/admin/projects/${testProject.id}`)
        .send({ name: "Updated Project", visibility: "PUBLIC" });
      expect(res.status).toBe(200);
      expect(res.body.name).toBe("Updated Project");
      expect(res.body.visibility).toBe("PUBLIC");
    });

    it("deve fazer soft delete via isActive=false", async () => {
      const res = await authenticatedRequest(app, adminUser.accessToken)
        .patch(`/admin/projects/${testProject.id}`)
        .send({ isActive: false });
      expect(res.status).toBe(200);
      expect(res.body.deletedAt).not.toBeNull();
    });
  });

  describe("GET /admin/stats", () => {
    it("deve retornar estatísticas gerais", async () => {
      const res = await authenticatedRequest(app, adminUser.accessToken).get("/admin/stats");
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty("users");
      expect(res.body).toHaveProperty("organizations");
      expect(res.body).toHaveProperty("projects");
      expect(res.body).toHaveProperty("activity");
      expect(res.body.users).toHaveProperty("total");
      expect(res.body.users).toHaveProperty("active");
      expect(res.body.users).toHaveProperty("inactive");
      expect(res.body.users).toHaveProperty("byRole");
      expect(res.body.users).toHaveProperty("newInPeriod");
    });

    it("deve suportar filtro de período", async () => {
      const res = await authenticatedRequest(app, adminUser.accessToken)
        .get("/admin/stats")
        .query({ period: "7d" });
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty("users");
    });
  });
});