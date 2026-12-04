import { expect, vi } from "vitest";
import request from "supertest";
import { createAccessToken, createRefreshToken, hashPassword } from "../src/lib/auth";
import { prisma } from "../src/lib/prisma";
import { RoleCode } from "../generated/prisma/enums";

/**
 * Gera CPF válido para testes
 */
function generateTestCPF(): string {
  // Gera 9 dígitos aleatórios
  const digits: number[] = [];
  for (let i = 0; i < 9; i++) {
    digits.push(Math.floor(Math.random() * 10));
  }

  // Calcula primeiro dígito verificador
  let sum = 0;
  for (let i = 0; i < 9; i++) {
    sum += digits[i]! * (10 - i);
  }
  let digit1 = 11 - (sum % 11);
  if (digit1 >= 10) digit1 = 0;

  // Calcula segundo dígito verificador
  sum = 0;
  for (let i = 0; i < 9; i++) {
    sum += digits[i]! * (11 - i);
  }
  sum += digit1 * 2;
  let digit2 = 11 - (sum % 11);
  if (digit2 >= 10) digit2 = 0;

  return [...digits, digit1, digit2].join("");
}

/**
 * Helpers para testes de integração
 */

export interface TestUser {
  id: number;
  email: string;
  name: string;
  password: string;
  accessToken: string;
  refreshToken: string;
  roles: string[];
}

export interface TestAdminUser extends TestUser {
  roles: ["ADMIN"];
}

/**
 * Cria um usuário de teste no banco
 */
export async function createTestUser(overrides: Partial<{
  email: string;
  name: string;
  password: string;
  roles: string[];
  isActive: boolean;
  isMasterAdmin: boolean;
  cpf: string;
}> = {}): Promise<TestUser> {
  const email = overrides.email ?? `test-${Date.now()}-${Math.random().toString(36).slice(2)}@example.com`;
  const name = overrides.name ?? "Test User";
  const password = overrides.password ?? "Test@123";
  const roles = overrides.roles ?? ["STUDENT"];
  const isActive = overrides.isActive ?? true;
  const isMasterAdmin = overrides.isMasterAdmin ?? false;
  const cpf = overrides.cpf ?? generateTestCPF();

  const passwordHash = await hashPassword(password);

  const user = await prisma.user.create({
    data: {
      email,
      name,
      passwordHash,
      cpf,
      phone: "+5511999999999",
      isActive,
      isMasterAdmin,
      userRoles: {
        create: roles.map((roleCode) => ({
          role: { connect: { code: roleCode as RoleCode } },
        })),
      },
    },
    include: { userRoles: { include: { role: true } } },
  });

  const userWithRoles = user as typeof user & { userRoles: Array<{ role: { code: string } }> };
  const accessToken = await createAccessToken(user.id, user.email, userWithRoles.userRoles.map((ur) => ur.role.code));
  const refreshToken = await createRefreshToken(user.id, "test");

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    password,
    accessToken,
    refreshToken,
    roles: userWithRoles.userRoles.map((ur) => ur.role.code),
  };
}

/**
 * Cria um usuário ADMIN de teste
 */
export async function createTestAdmin(overrides: Partial<{
  email: string;
  name: string;
  password: string;
}> = {}): Promise<TestAdminUser> {
  return createTestUser({
    ...overrides,
    roles: ["ADMIN"],
  }) as Promise<TestAdminUser>;
}

/**
 * Cria a Conta Mestra (SUPER_ADMIN + isMasterAdmin no banco).
 */
export async function createTestMasterAdmin(overrides: Partial<{
  email: string;
  name: string;
  password: string;
}> = {}): Promise<TestUser> {
  return createTestUser({
    ...overrides,
    roles: ["SUPER_ADMIN"],
    isMasterAdmin: true,
  });
}

/**
 * Cria uma organização de teste
 */
export async function createTestOrganization(ownerId: number, overrides: Partial<{
  name: string;
  description: string;
  visibility: "PUBLIC" | "PRIVATE";
  joinPolicy: "OPEN" | "APPROVAL" | "INVITE_ONLY";
}> = {}) {
  return prisma.organization.create({
    data: {
      name: overrides.name ?? `Test Org ${Date.now()}`,
      description: overrides.description ?? "Test organization",
      visibility: overrides.visibility ?? "PRIVATE",
      joinPolicy: overrides.joinPolicy ?? "INVITE_ONLY",
      ownerId,
      createdById: ownerId,
    },
  });
}

/**
 * Adiciona membro à organização
 */
export async function addOrganizationMember(orgId: number, userId: number, roleName: string = "MEMBER") {
  // Busca role padrão da organização ou cria uma
  let role = await prisma.organizationRole.findFirst({
    where: { organizationId: orgId, name: roleName },
  });

  if (!role) {
    // Cria role se não existir
    role = await prisma.organizationRole.create({
      data: {
        organizationId: orgId,
        name: roleName,
        description: `Role ${roleName}`,
        isDefault: roleName === "MEMBER",
      },
    });
  }

  return prisma.organizationMember.create({
    data: {
      organizationId: orgId,
      userId,
      roleId: role.id,
      status: "ACTIVE",
    },
  });
}

/**
 * Faz requisição autenticada com supertest
 * Retorna um objeto com métodos HTTP que já incluem o header de Authorization
 */
export function authenticatedRequest(app: any, accessToken: string) {
  const authHeader = `Bearer ${accessToken}`;
  const agent = request(app);

  return {
    get: (path: string) => agent.get(path).set("Authorization", authHeader),
    post: (path: string) => agent.post(path).set("Authorization", authHeader),
    put: (path: string) => agent.put(path).set("Authorization", authHeader),
    patch: (path: string) => agent.patch(path).set("Authorization", authHeader),
    delete: (path: string) => agent.delete(path).set("Authorization", authHeader),
  };
}

/**
 * Faz requisição autenticada como admin
 */
export async function adminRequest(app: any) {
  const admin = await createTestAdmin();
  return {
    user: admin,
    request: authenticatedRequest(app, admin.accessToken),
  };
}

/**
 * Gera tokens para um usuário existente
 */
export async function generateTokensForUser(userId: number, email: string, roles: string[]) {
  const accessToken = await createAccessToken(userId, email, roles);
  const refreshToken = await createRefreshToken(userId, "test");
  return { accessToken, refreshToken };
}

/**
 * Verifica resposta de erro padrão
 */
export function expectErrorResponse(res: request.Response, expectedStatus: number, expectedCode?: string) {
  expect(res.status).toBe(expectedStatus);
  expect(res.body).toHaveProperty("error");
  if (expectedCode) {
    expect(res.body.error).toBe(expectedCode);
  }
}

/**
 * Verifica resposta de sucesso com paginação
 */
export function expectPaginatedResponse<T>(res: request.Response, expectedStatus: number = 200) {
  expect(res.status).toBe(expectedStatus);
  expect(res.body).toHaveProperty("data");
  expect(Array.isArray(res.body.data)).toBe(true);
  expect(res.body).toHaveProperty("pagination");
  expect(res.body.pagination).toHaveProperty("page");
  expect(res.body.pagination).toHaveProperty("limit");
  expect(res.body.pagination).toHaveProperty("total");
  expect(res.body.pagination).toHaveProperty("totalPages");
  expect(res.body.pagination).toHaveProperty("hasNext");
  expect(res.body.pagination).toHaveProperty("hasPrev");
}

/**
 * Aguarda um tempo (para testes de rate limiting)
 */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Limpa todos os dados de teste (usar com cuidado)
 */
export async function cleanupTestData() {
  // Tenta deletar cada tabela, ignora erros se tabela não existir
  const tables = [
    "refreshToken",
    "directMessageAttachment",
    "directMessage",
    "directConversationParticipant",
    "directConversation",
    "channelMessageAttachment",
    "channelMessage",
    "channelMember",
    "organizationChannel",
    "organizationTaskAssignee",
    "organizationTask",
    "organizationEventAttachment",
    "organizationEvent",
    "organizationJoinRequest",
    "organizationInvite",
    "organizationMember",
    "organizationRolePermission",
    "organizationRole",
    "organization",
    "projectVersion",
    "projectFile",
    "projectMember",
    "projectRolePermission",
    "projectRole",
    "project",
    "classSubject",
    "enrollment",
    "classStudent",
    "subject",
    "class",
    "userRole",
    "user",
  ];

  for (const table of tables) {
    try {
      // @ts-ignore - dynamic table access
      await prisma[table].deleteMany();
    } catch {
      // Ignora erro se tabela não existir
    }
  }
}

/**
 * ============================================================
 * TEST TRANSACTION HELPER — Isolamento via Savepoint/Rollback
 * ============================================================
 *
 * Para testes de integração que precisam de isolamento forte sem
 * o custo de TRUNCATE a cada teste.
 *
 * Uso:
 * ```typescript
 * import { testTransaction } from "./helpers";
 *
 * it("meu teste", async () => {
 *   await testTransaction(async (tx) => {
 *     // tx é um PrismaClient transacional
 *     const user = await tx.user.create({ ... });
 *     // ... operações do teste
 *     // No final, rollback automático
 *   });
 * });
 * ```
 *
 * ⚠️ LIMITAÇÃO: O Express app usa o `prisma` global, não o `tx`.
 * Para testes HTTP reais, use `withIsolatedData()` abaixo.
 */

export interface TestTransactionContext {
  tx: any; // Prisma.TransactionClient
  rollback: () => Promise<void>;
}

/**
 * Executa callback dentro de uma transação com rollback forçado.
 * Útil para testes unitários de services que aceitam PrismaClient como parâmetro.
 */
export async function testTransaction<T>(
  callback: (tx: any) => Promise<T>
): Promise<T> {
  return prisma.$transaction(async (tx) => {
    const result = await callback(tx);
    // Força rollback lançando erro (Prisma faz rollback automático)
    throw new Error("TEST_ROLLBACK");
  }).catch((err) => {
    if (err.message === "TEST_ROLLBACK") {
      return undefined as T;
    }
    throw err;
  });
}

/**
 * Wrapper para testes que precisam de dados isolados mas usam o app HTTP real.
 * Cria dados com identificadores únicos e limpa no final.
 *
 * Uso:
 * ```typescript
 * it("meu teste HTTP", async () => {
 *   await withIsolatedData(async (cleanup) => {
 *     const user = await createTestUser({ email: "unique@test.com" });
 *     const res = await authenticatedRequest(app, user.accessToken).get("/profile");
 *     expect(res.status).toBe(200);
 *     // cleanup() será chamado automaticamente no final
 *   });
 * });
 * ```
 */
export async function withIsolatedData<T>(
  callback: (cleanup: () => Promise<void>) => Promise<T>
): Promise<T> {
  const createdIds: { table: string; id: number | string }[] = [];
  const originalCreate = prisma.$extends({
    query: {
      $allModels: {
        async create({ model, operation, args, query }) {
          const result = await query(args);
          if (
            result &&
            typeof result === "object" &&
            "id" in result &&
            (typeof result.id === "number" || typeof result.id === "string")
          ) {
            createdIds.push({ table: model, id: result.id });
          }
          return result;
        },
      },
    },
  });

  const cleanup = async () => {
    // Deleta em ordem reversa para respeitar FKs
    for (const { table, id } of createdIds.reverse()) {
      try {
        // @ts-ignore
        await prisma[table].delete({ where: { id } });
      } catch {
        // Ignora erros (já deletado, FK, etc.)
      }
    }
    createdIds.length = 0;
  };

  try {
    return await callback(cleanup);
  } finally {
    await cleanup();
  }
}

/**
 * Helper para criar usuário com email único garantido (timestamp + random)
 * Evita colisões em testes paralelos.
 */
export function uniqueEmail(prefix = "test"): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;
}

/**
 * Helper para criar CPF único para testes
 */
export function uniqueCPF(): string {
  const base = generateTestCPF();
  return base.slice(0, -2) + Math.floor(Math.random() * 100).toString().padStart(2, "0");
}

/**
 * Tipagem para mock do Prisma em testes unitários de services
 */
export type MockPrismaClient = {
  user: any;
  organization: any;
  project: any;
  $transaction: any;
  // adicione outros models conforme necessário
};

/**
 * Cria mock tipado do Prisma para testes unitários
 */
export function createMockPrisma(): MockPrismaClient {
  return {
    user: {
      create: vi.fn(),
      findUnique: vi.fn(),
      findMany: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    organization: {
      create: vi.fn(),
      findUnique: vi.fn(),
      findMany: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    project: {
      create: vi.fn(),
      findUnique: vi.fn(),
      findMany: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    $transaction: vi.fn((cb) => cb({
      user: { create: vi.fn(), findUnique: vi.fn(), findMany: vi.fn(), update: vi.fn(), delete: vi.fn() },
      organization: { create: vi.fn(), findUnique: vi.fn(), findMany: vi.fn(), update: vi.fn(), delete: vi.fn() },
      project: { create: vi.fn(), findUnique: vi.fn(), findMany: vi.fn(), update: vi.fn(), delete: vi.fn() },
    })),
  } as MockPrismaClient;
}