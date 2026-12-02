import { OpenAPIRegistry, OpenApiGeneratorV31, extendZodWithOpenApi } from "@asteasolutions/zod-to-openapi";
import { z } from "zod/v4";

/**
 * Registro OpenAPI para documentação automática
 * Usa @asteasolutions/zod-to-openapi (compatível com Zod v4)
 */

// Extende Zod com OpenAPI metadata
extendZodWithOpenApi(z);

// Cria registry
export const registry = new OpenAPIRegistry();

// ============================================================
// COMPONENTES COMUNS (schemas reutilizáveis)
// ============================================================

// Erros padrão
const errorResponseSchema = z.object({
  error: z.string(),
  message: z.string(),
  details: z.unknown().optional(),
});

registry.register("ErrorResponse", errorResponseSchema);

const validationErrorResponseSchema = z.object({
  error: z.literal("VALIDATION_ERROR"),
  message: z.string(),
  details: z.array(z.object({
    path: z.array(z.union([z.string(), z.number()])),
    message: z.string(),
  })).optional(),
});

registry.register("ValidationErrorResponse", validationErrorResponseSchema);

// Paginação
const paginationMetaSchema = z.object({
  page: z.number().int().positive(),
  limit: z.number().int().positive(),
  total: z.number().int().nonnegative(),
  totalPages: z.number().int().nonnegative(),
  hasNext: z.boolean(),
  hasPrev: z.boolean(),
});

registry.register("PaginationMeta", paginationMetaSchema);

const paginatedResponseSchema = z.object({
  data: z.array(z.unknown()),
  pagination: paginationMetaSchema,
});

registry.register("PaginatedResponse", paginatedResponseSchema);

// User básico
const userSchema = z.object({
  id: z.number().int().positive(),
  name: z.string(),
  email: z.string().email(),
  phone: z.string(),
  education: z.enum(["ENSINO_FUNDAMENTAL", "ENSINO_MEDIO", "GRADUACAO", "POS_GRADUACAO"]).nullable(),
  avatar: z.string().url().nullable(),
  isActive: z.boolean(),
  roles: z.array(z.string()),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

registry.register("User", userSchema);

// Organization básico
const organizationSchema = z.object({
  id: z.number().int().positive(),
  name: z.string(),
  description: z.string().nullable(),
  visibility: z.enum(["PUBLIC", "PRIVATE"]),
  joinPolicy: z.enum(["OPEN", "APPROVAL", "INVITE_ONLY"]),
  ownerId: z.number().int().positive(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
  deletedAt: z.string().datetime().nullable(),
});

registry.register("Organization", organizationSchema);

// Project básico
const projectSchema = z.object({
  id: z.number().int().positive(),
  name: z.string(),
  description: z.string().nullable(),
  visibility: z.enum(["PRIVATE", "ORGANIZATION", "PUBLIC"]),
  allowContributionRequests: z.boolean(),
  ownerUserId: z.number().int().positive().nullable(),
  organizationId: z.number().int().positive().nullable(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
  deletedAt: z.string().datetime().nullable(),
});

registry.register("Project", projectSchema);

// ============================================================
// SECURITY SCHEMES
// ============================================================

registry.registerComponent("securitySchemes", "BearerAuth", {
  type: "http",
  scheme: "bearer",
  bearerFormat: "JWT",
  description: "JWT Access Token no header Authorization: Bearer <token>",
});

registry.registerComponent("securitySchemes", "CookieAuth", {
  type: "apiKey",
  in: "cookie",
  name: "refreshToken",
  description: "Refresh token HttpOnly cookie",
});

// ============================================================
// FUNÇÃO PARA GERAR ESPECIFICAÇÃO COMPLETA
// ============================================================

/**
 * Gera a especificação OpenAPI 3.1 completa
 */
export function generateOpenAPISpec() {
  const generator = new OpenApiGeneratorV31(registry.definitions);
  return generator.generateDocument({
    openapi: "3.1.0",
    info: {
      title: "Guru's Educa API",
      version: "1.0.0",
      description: `
API do Guru's Educa - Plataforma educacional colaborativa.

## Autenticação
- **Bearer Token**: JWT Access Token no header \`Authorization: Bearer <token>\`
- **Refresh Token**: Cookie HttpOnly \`refreshToken\` para renovação

## Roles Globais
- \`STUDENT\` - Estudante
- \`TEACHER\` - Professor
- \`ADMIN\` - Administrador da plataforma

## Permissões Contextuais
- Organizações: \`OWNER\`, \`ADMIN\`, \`MODERATOR\`, \`MEMBER\`
- Projetos: \`OWNER\`, \`ADMIN\`, \`EDITOR\`, \`VIEWER\`

## Rate Limiting
- Global: 100 req/min por IP
- Auth: 10 req/min por IP
- Admin: 50 req/min por usuário

## Códigos de Erro
- \`UNAUTHORIZED\` (401) - Token inválido/ausente
- \`FORBIDDEN\` (403) - Permissão insuficiente
- \`NOT_FOUND\` (404) - Recurso não encontrado
- \`CONFLICT\` (409) - Conflito (ex: email duplicado)
- \`VALIDATION_ERROR\` (400) - Dados inválidos
- \`TOO_MANY_REQUESTS\` (429) - Rate limit excedido
- \`INTERNAL_ERROR\` (500) - Erro interno
      `,
      contact: {
        name: "Guru's Educa Team",
        email: "suporte@guruseduca.com.br",
      },
      license: {
        name: "Proprietary",
      },
    },
    servers: [
      {
        url: "http://localhost:3333",
        description: "Desenvolvimento local",
      },
      {
        url: "https://api.guruseduca.com.br",
        description: "Produção",
      },
    ],
    tags: [
      { name: "Auth", description: "Autenticação e registro" },
      { name: "Profile", description: "Perfil do usuário autenticado" },
      { name: "Classes", description: "Turmas (Fase 1)" },
      { name: "Subjects", description: "Matérias (Fase 1)" },
      { name: "Contents", description: "Conteúdos educacionais (Fase 1)" },
      { name: "Activities", description: "Atividades (Fase 1)" },
      { name: "Submissions", description: "Entregas (Fase 1)" },
      { name: "Attendance", description: "Presença (Fase 1)" },
      { name: "Organizations", description: "Organizações (Fase 2)" },
      { name: "Channels", description: "Canais (Fase 2)" },
      { name: "Messages", description: "Mensagens (Fase 2)" },
      { name: "Projects", description: "Projetos e portfólio (Fase 3)" },
      { name: "Direct Messages", description: "Conversas diretas (Fase 4)" },
      { name: "Admin", description: "Painel administrativo (Fase 6)" },
    ],
  });
}