import { beforeAll, afterAll, beforeEach, afterEach } from "vitest";
import { prisma } from "../src/lib/prisma";
import { RoleCode } from "../generated/prisma/enums";

/**
 * Setup global para testes
 * - Usa banco de dados de teste (SQLite em memória via PGlite ou PostgreSQL de teste)
 * - Limpa banco antes/depois de cada teste
 */

// Configura variáveis de ambiente para testes (antes de importar módulos que usam env)
process.env.NODE_ENV = "test";
process.env.DATABASE_URL = process.env.DATABASE_URL ?? "postgresql://test:test@localhost:5432/test";
process.env.JWT_ACCESS_SECRET = "test-access-secret-key-for-testing-only";
process.env.JWT_REFRESH_SECRET = "test-refresh-secret-key-for-testing-only";
process.env.COOKIE_SECRET = "test-cookie-secret-for-testing-only";

// Variáveis globais para testes
declare global {
  var testApp: any;
  var testPrisma: typeof prisma;
}

global.testPrisma = prisma;

beforeAll(async () => {
  // Verifica conexão com banco
  await prisma.$queryRaw`SELECT 1`;
  console.log("✓ Database connected for tests");

  // Garante que roles básicas existam
  for (const code of [RoleCode.STUDENT, RoleCode.TEACHER, RoleCode.ADMIN, RoleCode.SUPER_ADMIN]) {
    await prisma.role.upsert({
      where: { code },
      create: { code, description: code === RoleCode.STUDENT ? "Aluno" : code === RoleCode.TEACHER ? "Professor" : code === RoleCode.ADMIN ? "Administrador" : "Administração global (Guru's Company)" },
      update: {},
    });
  }
});

afterAll(async () => {
  await prisma.$disconnect();
});

async function safeDelete(modelName: string) {
  try {
    // @ts-ignore
    await prisma[modelName].deleteMany();
  } catch {
    // Ignora erro se tabela não existir
  }
}

async function truncateAll() {
  console.log("[setup] truncateAll: starting...");
  // Usa raw SQL para truncar todas as tabelas com cascade (ignora FKs)
  // Nomes das tabelas = nomes dos models Prisma (capitalizados por padrão)
  const tables = [
    "RefreshToken",
    "AdminAuditLog",
    "CommunityCallParticipant",
    "CommunityCall",
    "DirectMessageAttachment",
    "DirectMessage",
    "DirectConversationParticipant",
    "DirectConversation",
    "ChannelMessageAttachment",
    "ChannelMessage",
    "ChannelMember",
    "OrganizationChannel",
    "OrganizationTaskAssignee",
    "OrganizationTask",
    "OrganizationEventAttachment",
    "OrganizationEvent",
    "OrganizationJoinRequest",
    "OrganizationInvite",
    "OrganizationMember",
    "OrganizationRolePermission",
    "OrganizationRole",
    "Organization",
    "ProjectVersion",
    "ProjectFile",
    "ProjectMember",
    "ProjectRolePermission",
    "ProjectRole",
    "Project",
    "ClassSubject",
    "Enrollment",
    "ClassStudent",
    "Subject",
    "Class",
    "UserRole",
    "User",
    "Role",
  ];

  for (const table of tables) {
    try {
      await prisma.$executeRawUnsafe(`TRUNCATE TABLE "${table}" RESTART IDENTITY CASCADE;`);
    } catch {
      // Tabela pode não existir
    }
  }
  console.log("[setup] truncateAll: done");
}

beforeEach(async () => {
  await truncateAll();

  // Garante que roles básicas existam após truncate
  for (const code of [RoleCode.STUDENT, RoleCode.TEACHER, RoleCode.ADMIN, RoleCode.SUPER_ADMIN]) {
    await prisma.role.upsert({
      where: { code },
      create: { code, description: code === RoleCode.STUDENT ? "Aluno" : code === RoleCode.TEACHER ? "Professor" : code === RoleCode.ADMIN ? "Administrador" : "Administração global (Guru's Company)" },
      update: {},
    });
  }
});

afterEach(async () => {
  // Limpeza adicional se necessário
});

// Mock de console.error para não poluir output dos testes
const originalError = console.error;
beforeAll(() => {
  console.error = (...args) => {
    // Filtra erros esperados
    const msg = args.join(" ");
    if (msg.includes("UNAUTHORIZED") || msg.includes("NOT_FOUND") || msg.includes("FORBIDDEN")) {
      return;
    }
    originalError.apply(console, args);
  };
});

afterAll(() => {
  console.error = originalError;
});