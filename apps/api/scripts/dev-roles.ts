/**
 * Cria as roles básicas (STUDENT, TEACHER, ADMIN) no banco local.
 *
 * O seed completo (`prisma/seed.ts`) cria também escola, cursos e usuários de
 * exemplo; ele falha no PGlite (P2011 em `user.upsert`). Para o fluxo de
 * autenticação só as roles são necessárias.
 *
 * Uso: npm run db:roles -w apps/api
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";
import { RoleCode } from "../generated/prisma/enums";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

const roles = [
  { code: RoleCode.STUDENT, description: "Aluno" },
  { code: RoleCode.TEACHER, description: "Professor", canCreateClassGroups: true, canCreateActivities: true },
  { code: RoleCode.ADMIN, description: "Administrador", canManageUsers: true, canCreateClassGroups: true, canCreateActivities: true },
];

for (const role of roles) {
  await prisma.role.upsert({
    where: { code: role.code },
    create: role,
    update: { description: role.description },
  });
  console.log(`Role ${role.code} garantida.`);
}

await prisma.$disconnect();
