# GURUS EDUCA - Contexto do Backend (API)

> **Documento de referência para IAs futuras** — Estado atual, arquitetura, padrões e roadmap.
> Última atualização: **2026-12-03** (commit `HEAD` — Fase 6 concluída + Chamadas/Realtime descobertas)

---

## 📍 Visão Geral do Projeto

| Aspecto | Detalhes |
|---------|----------|
| **Projeto** | `gurus-educa` — Plataforma educacional com gestão acadêmica, organizações, projetos e chat |
| **API** | Express + TypeScript (`apps/api/`) |
| **Banco** | PostgreSQL via Prisma ORM |
| **Auth** | JWT (access + refresh rotation), roles globais (STUDENT/TEACHER/ADMIN) |
| **Storage** | S3/R2 compatível (presigned URLs) |
| **Validação** | Zod v4 (schemas em `lib/validators/`) |
| **Porta** | `3333` (dev) |

---

## 🏗️ Arquitetura em Camadas

```
src/
├── lib/                    # Infraestrutura base (100% pronto)
│   ├── auth.ts             # JWT, refresh tokens, hash de senha
│   ├── errors.ts           # Hierarquia de erros (AppError, NotFound, Forbidden, Conflict, Validation)
│   ├── prisma.ts           # Cliente Prisma singleton
│   ├── storage.ts          # S3/R2 presigned URLs + validação de arquivos
│   ├── env.ts              # Validação de env vars (Zod) — pula em NODE_ENV=test
│   ├── logger.ts           # Pino logger estruturado + redação campos sensíveis
│   ├── metrics.ts          # Prometheus metrics (counters, histograms, gauges)
│   ├── openapi.ts          # OpenAPI 3.1 registry + spec generation (zod-to-openapi)
│   └── validators/         # Schemas Zod v4 por domínio (incl. admin.ts)
├── middlewares/            # Middlewares reutilizáveis
│   ├── auth.ts             # requireAuth, optionalAuth, requireRole
│   ├── permissions.ts      # Helpers + middlewares (Class, Org, Project)
│   ├── validate.ts         # validateBody/Params/Query → req.validated*
│   └── rateLimiter.ts      # 4 limiters: global(100/min), auth(10/min), admin(50/min), upload(20/min)
├── realtime/               # Comunicação em tempo real (NOVO)
│   └── callSignaling.ts    # Socket.IO signaling para chamadas voz/vídeo (invite/decline/end)
├── services/               # Lógica de negócio (1 por domínio)
├── controllers/            # HTTP handlers (delegam para services)
├── routes/                 # Definição de rotas + middlewares
│   ├── admin.ts            # Rotas /admin/* (requireAuth + requireRole("ADMIN"))
│   └── docs.ts             # Swagger UI (/docs), JSON (/docs/json), YAML (/docs.yaml)
└── server.ts               # App Express + error handler + health + /metrics + admin + docs + Socket.IO
```

---

## ✅ Estado Atual por Fase

| Fase | Domínio | Status | Cobertura |
|------|---------|--------|-----------|
| **Infra** | Auth, Errors, Prisma, Storage, Validation, Permissions | ✅ **100%** | Base completa |
| **1** | Core Acadêmico (Classes, Subjects, Contents, Activities, Submissions, Attendance, Profile) | ✅ **100%** | 7 domínios |
| **2** | Organizations, Channels, Messages | ✅ **100%** | Testes de integração (`npm run test:phase2`) |
| **3** | Projects, Members, Versions, Files, Tasks, Contributions, Likes | ✅ **100%** | API implementada |
| **4** | Direct Messages (DMs) | ✅ **100%** | Service, Controller, Routes, Validators, Middlewares |
| **5** | Profile Avançado (avatar, notifications, delete account, settings) | ✅ **100%** | Service, Controller, Routes, Validators |
| **6** | Admin (users, orgs, projects, analytics) + **Qualidade** (Rate limiting, OpenAPI/Swagger, Testes, Observabilidade) | ✅ **100%** | 35 testes integração, Swagger, Pino, Prometheus |
| **QA** | Testes automatizados | ✅ **~85%** | Auth + Phase 2 + **Phase 6 (35 testes)** cobertos |
| **Docs** | OpenAPI/Swagger | ✅ **100%** | Swagger UI `/docs`, JSON `/docs/json`, YAML `/docs.yaml` |
| **Ops** | Rate limiting, observabilidade | ✅ **100%** | 4 limiters, Pino logs, Prometheus `/metrics` |

> **Total Backend: ~100% completo** (Fases 1-6 + Infra + Qualidade). O schema Prisma está **100% modelado** (50+ tabelas, enums, relações).

---

## 🔐 Sistema de Permissões

### Roles Globais (User → Role)
- `STUDENT` — Aluno
- `TEACHER` — Professor (pode criar turmas, conteúdos, atividades)
- `ADMIN` — Acesso total (dashboard administrativo)
- `SUPER_ADMIN` — Conta mestra Guru's Company: acesso administrativo global irrestrito (bypass de permissões contextuais)

### Permissões de Organização (`OrganizationPermissionCode`)
| Código | Descrição |
|--------|-----------|
| `MANAGE_ORGANIZATION` | Editar/excluir org, transferir ownership |
| `MANAGE_MEMBERS` | Adicionar/remover membros, aprovar requests |
| `INVITE_MEMBERS` | Criar/listar/revogar convites |
| `MANAGE_ROLES` | CRUD de cargos e permissões |
| `CREATE_CHANNELS` | Criar canais |
| `MANAGE_CHANNELS` | Editar/arquivar canais, permissões por canal |
| `SEND_MESSAGES` | Enviar mensagens |
| `ATTACH_FILES` | Anexar arquivos |
| `MANAGE_MESSAGES` | Editar/deletar mensagens alheias |
| `CREATE_PROJECTS` | Criar projetos na org |
| `MANAGE_PROJECTS` | Gerenciar projetos da org |
| `MANAGE_TASKS` | Gerenciar tarefas da org |

### Permissões de Canal (`ChannelPermissionCode`)
`VIEW_CHANNEL`, `SEND_MESSAGES`, `ATTACH_FILES`, `MANAGE_CHANNEL`

### Permissões de Projeto (`ProjectPermissionCode`)
`MANAGE_PROJECT`, `MANAGE_MEMBERS`, `INVITE_COLLABORATORS`, `EDIT_DESCRIPTION`, `UPLOAD_FILES`, `DELETE_FILES`, `MANAGE_VERSIONS`, `MANAGE_TASKS`, `REVIEW_CONTRIBUTIONS`, `PUBLISH_PROJECT`, `VIEW_HISTORY`

### Helpers de Permissão (anexados via `attachPermissionHelpers`)
```typescript
req.canManageClass(classId)        // Professor da turma ou ADMIN
req.isClassTeacher(classId)        // Professor responsável
req.isEnrolledInClass(classId)     // Matriculado (ACTIVE)
req.canManageOrganization(orgId)   // Owner ou MANAGE_ORGANIZATION
req.isOrgMember(orgId)             // Membro ativo
req.canManageProject(projectId)    // Owner ou permissão na org
req.isProjectMember(projectId)     // Membro ativo do projeto
```

### Middlewares Prontos
- `requireAuth` — JWT válido
- `requireRole("TEACHER", "ADMIN")` — Role global
- `requireClassManagement` / `requireClassTeacher` / `requireEnrollment`
- `requireOrganizationManagement` / `requireOrgMembership`
- `requireOrgPermission("PERMISSION_CODE")` — Permissão específica na org
- `requireProjectManagement` / `requireProjectMembership`
- `requireProjectPermission("PERMISSION_CODE")`

### Sessão e Refresh Token (contrato atual)

- Access token: JWT HS256 de curta duração (15 min), devolvido no corpo da resposta de `register`, `login` e `refresh`.
- Refresh token: entregue **somente** em cookie `HttpOnly` (`refreshToken`, `Path=/auth`, `SameSite=lax` por padrão, `Secure` em produção). Nunca retorna no corpo da resposta.
- Persistência: apenas o hash SHA-256 do refresh token é gravado em `RefreshToken`.
- Rotação: `POST /auth/refresh` revoga o token recebido e emite um novo par; reuso de token revogado é rejeitado.
- `POST /auth/logout` revoga o token e limpa o cookie.
- `GET /auth/me` exige `Authorization: Bearer <accessToken>` e devolve o usuário com `id`, `name`, `email`, `education` e `roles`.
- CORS usa `CORS_ORIGINS` (lista separada por vírgula) com `credentials: true`; o frontend precisa enviar `credentials: "include"`.
- `JWT_SECRET` e `JWT_REFRESH_SECRET` são obrigatórios em produção — não há fallback silencioso.
- `src/lib/auth-cookie.ts` centraliza a leitura/escrita do cookie; `src/lib/education.ts` centraliza o mapeamento de escolaridade para o enum `EducationLevel` do Prisma.

---

## 📦 Padrão de Implementação (Template)

Cada domínio segue **exatamente** esta estrutura:

```
lib/validators/<domain>.ts      → Schemas Zod + tipos TypeScript
services/<domain>.service.ts    → Lógica de negócio + transações Prisma
controllers/<domain>.controller.ts → Handlers Express (try/catch + next(err))
routes/<domain>.ts              → Router + middlewares + validação
```

### Exemplo: Organization Service (método padrão)
```typescript
async createOrganization(userId: number, data: CreateOrganizationInput) {
  return prisma.$transaction(async (tx) => {
    const organization = await tx.organization.create({ data: {...} });
    // Cria roles padrão + permissões
    // Adiciona owner como membro
    // Cria canal "geral"
    // Log de auditoria
    return organization;
  });
}
```

### Regras de Ouro
1. **Sempre use transações** para operações multi-tabela
2. **Valide permissões no service** (não só no middleware) — defesa em profundidade
3. **Retorne DTOs formatados** (não modelos Prisma crus)
4. **Erros tipados**: `NotFoundError`, `ForbiddenError`, `ConflictError`, `ValidationError`
5. **Paginação padronizada** via `buildPaginatedResponse` + `paginationSchema`
6. **Soft delete** onde aplicável (`deletedAt`)

---

## 🗂️ Domínios Implementados (Fases 1-2)

### Fase 1 — Core Acadêmico
| Domínio | Rotas Principais | Service |
|---------|------------------|---------|
| **Auth** | `POST /auth/register`, `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `GET /auth/me` | `auth.service.ts` |
| **Profile** | `GET/PATCH /profile`, `GET /profile/:id` | `profile.service.ts` |
| **Classes** | `CRUD /classes`, `/classes/:id/enroll`, `/classes/:id/students`, `/classes/:id/subjects` | `class.service.ts` |
| **Subjects** | `CRUD /subjects`, `POST /classes/:id/subjects` | `subject.service.ts` |
| **Contents** | `CRUD /contents`, presigned URLs para anexos | `content.service.ts` |
| **Activities** | `CRUD /activities`, publish/unpublish | `activity.service.ts` |
| **Submissions** | `CRUD /submissions`, grade, feedback, group support | `submission.service.ts` |
| **Attendance** | `CRUD /attendance`, bulk por sessão | `attendance.service.ts` |

### Fase 2 — Organizações, Canais e Mensagens
| Domínio | Rotas Principais | Service |
|---------|------------------|---------|
| **Organizations** | `CRUD /organizations`, `/organizations/:id/join`, `/organizations/:id/leave` | `organization.service.ts` |
| **Members** | `GET /organizations/:id/members`, `PATCH/DELETE /organizations/:id/members/:memberId` | (no organization.service) |
| **Roles** | `CRUD /organizations/:id/roles` + permissões | (no organization.service) |
| **Invites** | `POST/GET/DELETE /organizations/:id/invites`, `GET /organizations/invites/:token`, `POST /organizations/invites/accept` | (no organization.service) |
| **Join Requests** | `GET/POST /organizations/:id/join-requests/:requestId` | (no organization.service) |
| **Channels** | `CRUD /organizations/:id/channels`, `GET /organizations/:id/channels/:channelId` | `channel.service.ts` |
| **Messages** | `CRUD /organizations/:id/channels/:channelId/messages`, mentions, attachments (presigned) | `message.service.ts` |
| **Recent** | `GET /organizations/recent` (dashboard cross-org) | `messageService.recentMessages()` |

### Fase 3 — Projetos e Portfólio
| Domínio | Rotas Principais | Service |
|---------|------------------|---------|
| **Projects** | CRUD `/projects`, busca, visibilidade e transferência de propriedade | `project.service.ts` |
| **Members/Roles** | `/projects/:id/members`, cargos e permissões por membro | `project.service.ts` |
| **Versions/Files** | `/projects/:id/versions`, arquivos com presigned upload/download e histórico por caminho lógico | `project.service.ts` |
| **Tasks** | `/projects/:id/tasks`, responsáveis e fluxo de status | `project.service.ts` |
| **Contributions** | solicitações, revisão, anexos e associação como membro após aceite | `project.service.ts` |
| **Interactions/History** | likes, favoritos e eventos de auditoria | `project.service.ts` |

### Fase 4 — Direct Messages (DMs)
| Domínio | Rotas Principais | Service |
|---------|------------------|---------|
| **Conversations** | `POST /conversations`, `GET /conversations`, `GET /conversations/:id` | `direct.service.ts` |
| **Messages** | `GET/POST /conversations/:id/messages`, `PATCH/DELETE /conversations/:id/messages/:messageId` | `direct.service.ts` |
| **Attachments** | `POST /conversations/:id/messages/:messageId/attachments/presign`, `DELETE /conversations/:id/messages/:messageId/attachments/:attachmentId` | `direct.service.ts` |
| **Features** | Normalização userA/userB, soft delete, presigned URLs, paginação cursor-based | `direct.service.ts` |

### Fase 5 — Profile Avançado
| Domínio | Rotas Principais | Service |
|---------|------------------|---------|
| **Avatar** | `POST /profile/me/avatar/presign`, `POST /profile/me/avatar`, `DELETE /profile/me/avatar` | `profile.service.ts` |
| **Notifications** | `GET/PATCH /profile/me/notifications` | `profile.service.ts` |
| **Privacy** | `GET/PATCH /profile/me/privacy` | `profile.service.ts` |
| **Account Deletion** | `DELETE /profile/me/account` (hard delete com cascade) | `profile.service.ts` |
| **Profile Básico** | `GET /profile/me`, `GET /profile/users/:id`, `PATCH /profile/me`, `PATCH /profile/me/password` | `profile.service.ts` |
| **Features** | Avatar (presigned URL, 5MB max), timezone/language, notification prefs (email + push), privacy settings, hard delete com validação de ownership | `profile.service.ts` |

### Fase 6 — Admin + Qualidade (Backend Only)
| Domínio | Rotas Principais | Service / Controller / Routes |
|---------|------------------|-------------------------------|
| **Users** | `GET /admin/users` (filtros: search, role, isActive, paginação, ordenação)<br>`GET /admin/users/:id` (com memberships)<br>`PATCH /admin/users/:id` (update, no self-modify)<br>`PATCH /admin/users/:id/roles` (roles globais, validação, no self-modify)<br>`PATCH /admin/users/:id/active` (activate/deactivate + revoga refresh tokens) | `admin.service.ts`<br>`admin.controller.ts`<br>`admin.ts` |
| **Organizations** | `GET /admin/organizations` (filtros: visibility, search)<br>`PATCH /admin/organizations/:id` (update, soft delete via isActive, bypass perms) | `admin.service.ts`<br>`admin.controller.ts`<br>`admin.ts` |
| **Projects** | `GET /admin/projects` (filtros: visibility)<br>`PATCH /admin/projects/:id` (update, soft delete via isActive, bypass perms) | `admin.service.ts`<br>`admin.controller.ts`<br>`admin.ts` |
| **Stats/Analytics** | `GET /admin/stats` (users/orgs/projects/activity + byRole + period filter: 7d/30d/90d) | `admin.service.ts`<br>`admin.controller.ts`<br>`admin.ts` |
| **Rate Limiting** | 4 limiters: global(100/min), auth(10/min), admin(50/min), upload(20/min) — `ipKeyGenerator` IPv6 | `middlewares/rateLimiter.ts` |
| **OpenAPI/Swagger** | Swagger UI `/docs`, JSON `/docs/json`, YAML `/docs.yaml` — auto-gerado via `@asteasolutions/zod-to-openapi` | `lib/openapi.ts`<br>`routes/docs.ts` |
| **Observabilidade** | Pino logger (JSON, redação sensível: password, token, secret, auth, cookie, cpf, phone)<br>Prometheus `/metrics`: http_requests_total, http_request_duration, auth_attempts, business_*_total, rate_limit_hits | `lib/logger.ts`<br>`lib/metrics.ts` |
| **Testes** | 35 testes integração Vitest + Supertest (users, orgs, projects, stats) | `tests/admin.test.ts`<br>`tests/helpers.ts`<br>`tests/setup.ts` |
| **Realtime/Chamadas (Descoberto)** | Socket.IO signaling em `src/realtime/callSignaling.ts`<br>Eventos: `calls:invite`, `calls:decline`, `calls:end` (client→server)<br>`calls:incoming`, `calls:declined`, `calls:ended` (server→client)<br>Auth via JWT no handshake, salas `user:{userId}` | `realtime/callSignaling.ts`<br>`server.ts` (attachCallSignaling) |

---

**Arquitetura Admin (padrão Fase 6):**
```
src/
├── lib/validators/admin.ts      → Schemas Zod v4 (list, detail, update, roles, active, stats)
├── services/admin.service.ts    → AdminService (10 métodos, transações, validações)
├── controllers/admin.controller.ts → Handlers (req.validated* do middleware)
├── routes/admin.ts              → /admin/* + requireAuth + requireRole("ADMIN")
├── middlewares/rateLimiter.ts   → 4 limiters com ipKeyGenerator wrapper
├── lib/env.ts                   → Validação env vars (pula em test)
├── lib/logger.ts                → Pino + redação + transport condicional (dev only)
├── lib/metrics.ts               → Prometheus registry + métricas custom
├── lib/openapi.ts               → OpenAPIRegistry + generateOpenAPISpec
├── routes/docs.ts               → Swagger UI + JSON + YAML endpoints
├── realtime/                    # NOVO: Comunicação em tempo real
│   └── callSignaling.ts         → Socket.IO signaling (invite/decline/end calls)
└── tests/
    ├── setup.ts                 → TRUNCATE CASCADE (table names capitalized)
    ├── helpers.ts               → createTestUser/Admin/Org, authRequest, adminRequest
    ├── admin.test.ts            → 35 testes integração
    ├── supertest-wrapper.mjs    → ESM wrapper para Express 5
    └── vitest.config.ts         → Config globals, setupFiles, pool threads
```

## 🗄️ Schema Prisma — Modelos Principais (Fase 3+)

> **Todos já modelados** — basta implementar services/controllers/routes seguindo o padrão.

### Projects (`Project`, `ProjectRole`, `ProjectMember`, `ProjectVersion`, `ProjectFile`, `ProjectContributionRequest`, `ProjectTask`, `ProjectLike`, `ProjectFavorite`, `ProjectEvent`)

### Direct Messages (`DirectConversation`, `DirectMessage`, `DirectMessageAttachment`)

### Organization Extras (`OrganizationTask`, `OrganizationTaskAssignee`, `OrganizationEvent`)

### Admin & Auditoria (`AdminAuditLog`) — Fase 6
- `AdminAuditLog`: trilha de auditoria de operações administrativas (ação, tipo entidade, ID, metadata, timestamp)

### Chamadas/Realtime (`CommunityCall`, `CommunityCallParticipant`) — Descoberto
- `CommunityCall`: chamada de áudio/vídeo em comunidade (organizationId, channelId?, title, callType, status, startedAt, endedAt, durationSeconds, recordingUrl, hostUserId)
- `CommunityCallParticipant`: participantes da chamada (callId, userId, joinedAt, leftAt)

### Enums Chave
```prisma
enum RoleCode { STUDENT, TEACHER, ADMIN, SUPER_ADMIN }
enum ProjectVisibility { PRIVATE, ORGANIZATION, PUBLIC }
enum ProjectMemberStatus { ACTIVE, LEFT, REMOVED }
enum ProjectContributionStatus { PENDING, ACCEPTED, REJECTED, WITHDRAWN }
enum WorkItemStatus { TODO, IN_PROGRESS, DONE, CANCELLED }
```

---

## 🚀 Roadmap Atualizado

### Sprint 1 (2-3 sem) — **Fase 3: Projects & Portfólio** ✅
| Item | Descrição | Esforço |
|------|-----------|---------|
| `ProjectService` | CRUD projeto (pessoal/org), visibility, ownership transfer | ✅ |
| `ProjectMemberService` | Members, roles, permissions | ✅ |
| `ProjectVersionService` | Lotes de versão e histórico de arquivos | ✅ |
| `ProjectFileService` | Upload/download, presigned, logicalPath, isCurrent | ✅ |
| `ProjectTaskService` | Tasks + assignees, status workflow | ✅ |
| `ContributionService` | Requests, review, attachments | ✅ |
| `InteractionService` | Likes, favorites, events/log | ✅ |

**Entregável**: API completa disponível em `/projects`, com versionamento por lotes e arquivos atuais sinalizados por `isCurrent`.

---

### Sprint 2 (1-2 sem) — **Fase 4: Direct Messages** ✅
| Item | Descrição | Esforço | Status |
|------|-----------|---------|--------|
| `DirectConversationService` | Get/create conversation (normaliza userA/userB) | S | ✅ |
| `DirectMessageService` | CRUD messages, mentions, attachments | M | ✅ |
| `DMController + Routes` | `/conversations`, `/conversations/:id/messages` | S | ✅ |
| Middlewares de permissão | `requireConversationParticipation`, `requireMessageAuthorship` | S | ✅ |

**Entregável**: Chat 1:1 entre quaisquer usuários com anexos (presigned URLs), soft delete, paginação.

---

### Sprint 3 (1 sem) — **Fase 5: Profile Avançado** ✅
| Item | Descrição | Status |
|------|-----------|--------|
| Avatar upload | Presigned URL + storage prefix `avatars/` (5MB max) | ✅ |
| Notifications | Preferences (email + push) — `GET/PATCH /profile/me/notifications` | ✅ |
| Delete account | Hard delete com cascade + validação de ownership | ✅ |
| Settings | Timezone, language — `PATCH /profile/me` | ✅ |
| Privacy | Configurações de visibilidade — `GET/PATCH /profile/me/privacy` | ✅ |

**Entregável**: Profile completo em `/profile/me/*` com avatar, notificações, privacidade, timezone/language, exclusão definitiva.

---

### Sprint 4 (1 sem) — **Fase 6: Admin + Qualidade** ✅
| Item | Descrição | Status |
|------|-----------|--------|
| Admin Routes | `/admin/users`, `/admin/organizations`, `/admin/projects`, `/admin/stats` | ✅ |
| Rate Limiting | 4 limiters: global(100/min), auth(10/min), admin(50/min), upload(20/min) | ✅ |
| OpenAPI/Swagger | `@asteasolutions/zod-to-openapi` + Swagger UI `/docs` | ✅ |
| Testes | 35 testes integração Vitest + Supertest (admin endpoints) | ✅ |
| Observabilidade | Pino logger (redação sensível), Prometheus `/metrics` | ✅ |
| Validação Env | Zod validation com skip em NODE_ENV=test | ✅ |

**Entregável**: Admin API completa + observabilidade + documentação + testes. Frontend do dashboard é responsabilidade separada.

---

### Sprint 5 (2-3 sem) — **Fase 7: Voice/Video Calls (LiveKit + Socket.IO)** 🔄 *Descoberto/Parcial*
| Item | Descrição | Esforço | Status |
|------|-----------|---------|--------|
| Models Prisma | `CommunityCall`, `CommunityCallParticipant` | S | ✅ Modelado |
| Socket.IO Signaling | `src/realtime/callSignaling.ts` (invite/decline/end) | S | ✅ Implementado |
| LiveKit Integration | `lib/livekit.ts` + `services/livekit-token.service.ts` | M | ⏳ Pendente |
| Call REST API | CRUD calls, join/leave, token endpoint | M | ⏳ Pendente |
| Call Service | Permissões (START_CALLS, JOIN_CALLS, MANAGE_CALLS) | M | ⏳ Pendente |
| Realtime Service | Socket.IO namespace `/calls`, broadcast eventos | M | ⏳ Pendente |
| Channel Permissions | Novos `ChannelPermissionCode`: START_CALLS, JOIN_CALLS, MANAGE_CALLS | S | ⏳ Pendente |
| Seed Permissions | Atribuir permissões de call às roles padrão | S | ⏳ Pendente |

**Entregável**: Chamadas de áudio/vídeo em canais de organização com LiveKit (SFU) + Socket.IO (sinalização), permissões granulares por canal.

> **Nota**: O backend já tem os models e a infraestrutura Socket.IO básica. Falta: integração LiveKit (tokens), endpoints REST, service com permissões, e seed de permissões.

---

## 🧪 Como Testar Localmente

```bash
# 1. Subir infra
docker compose up -d postgres redis minio

# 2. Configurar .env (ver .env.example)
cp apps/api/.env.example apps/api/.env

# 3. Migrar banco
cd apps/api && npx prisma migrate dev

# 4. Seed (opcional)
npx tsx prisma/seed.ts

# 5. Rodar API
npm run dev
# → http://localhost:3333/health

# 6. Documentação Swagger
# → http://localhost:3333/docs

# 7. Métricas Prometheus
# → http://localhost:3333/metrics

# 8. Testes (Phase 6 Admin)
cd apps/api && npm test
# 35 testes passando
```

---

## 📝 Convenções de Código

| Convenção | Regra |
|-----------|-------|
| **Naming** | camelCase (vars), PascalCase (types/classes), UPPER_SNAKE (enums/consts) |
| **Imports** | Absolute paths (`@/lib/prisma`) — configurado no `tsconfig.json` |
| **Async** | Sempre `async/await` + `try/catch` no controller → `next(err)` |
| **Validação** | Zod schemas em `lib/validators/`; `validateBody/Params/Query` nos middlewares |
| **Erros** | Lançar `AppError` subclasses; handler global em `server.ts` |
| **Prisma** | `include`/`select` explícitos; evitar `findMany` sem `where` |
| **Transações** | `prisma.$transaction([...])` para multi-write atômico |
| **Storage** | Sempre `generateStorageKey(prefix, userId, fileName)` + presigned URLs |

---

## 🔗 Referências Rápidas

| Arquivo | Descrição |
|---------|-----------|
| `apps/api/prisma/schema.prisma` | Schema completo (50+ models) |
| `apps/api/src/lib/validators/common.ts` | Paginação, IDs, busca, resposta padronizada |
| `apps/api/src/lib/validators/admin.ts` | Schemas Zod admin (users, orgs, projects, stats) |
| `apps/api/src/middlewares/permissions.ts` | Helpers + middlewares permissão (Class, Org, Project) |
| `apps/api/src/middlewares/rateLimiter.ts` | 4 limiters (global, auth, admin, upload) |
| `apps/api/src/lib/storage.ts` | S3/R2 helpers (prefixos, presigned, validação) |
| `apps/api/src/lib/errors.ts` | Hierarquia de erros |
| `apps/api/src/lib/env.ts` | Validação env vars (Zod, skip test) |
| `apps/api/src/lib/logger.ts` | Pino logger + redação sensível |
| `apps/api/src/lib/metrics.ts` | Prometheus metrics registry |
| `apps/api/src/lib/openapi.ts` | OpenAPI 3.1 registry + spec generation |
| `apps/api/src/routes/admin.ts` | Rotas admin (/admin/*) |
| `apps/api/src/routes/docs.ts` | Swagger UI + JSON + YAML endpoints |
| `apps/api/src/server.ts` | App bootstrap + rotas registradas + Socket.IO |
| `apps/api/src/realtime/callSignaling.ts` | Socket.IO signaling para chamadas voz/vídeo |
| `apps/api/src/routes/projects.ts` | Rotas da Fase 3 |
| `apps/api/tests/admin.test.ts` | 35 testes integração admin |
| `apps/api/tests/helpers.ts` | Helpers testes (createTestUser/Admin/Org, authRequest) |
| `apps/api/tests/setup.ts` | Setup global Vitest (TRUNCATE CASCADE) |

---

## ❓ Decisões de Arquitetura (ADRs Implícitos)

1. **RBAC híbrido**: Roles globais (user) + Roles contextuais (org/project) com permissões granulares
2. **Soft delete** via `deletedAt` em orgs, projetos, canais, mensagens
3. **Presigned URLs** para todos uploads (serverless-friendly, sem proxy de arquivos)
4. **Canal "geral" auto-criado** em toda organização
5. **Auditoria via Events**: `OrganizationEvent`, `ProjectEvent` (JSON details)
6. **Versões de projeto** = snapshot de arquivos (`isCurrent` flag + `ProjectVersion`)
7. **DMs normalizados**: `userAId < userBId` sempre (única conversação por par)

---

## 🎯 Próximos Passos Imediatos

> Para a IA que assumir o desenvolvimento:

**Fase 6 CONCLUÍDA** — Admin backend + Qualidade (rate limiting, OpenAPI/Swagger, testes, observabilidade) ✅

**Descoberto**: Infraestrutura de chamadas (CommunityCall, CommunityCallParticipant, Socket.IO signaling) já modelada e parcialmente implementada.

1. **Testes pendentes**: Adicionar testes de integração para Fase 3 (Projects), Fase 4 (DMs) e Fase 5 (Profile) — hoje cobertos: Auth, Fase 2, **Fase 6 (35 testes)**
2. **Roadmap futuro** (pós-Fase 6):
   - **Fase 7: Voice/Video Calls** — LiveKit + Socket.IO (models + signaling prontos, falta REST API + LiveKit tokens + permissões) — ver plano separado
   - Notificações push/email (webhook workers)
   - Analytics avançados / relatórios
   - Multi-tenancy avançado (white-label)
3. Siga os padrões de validação, services, controllers e routes já aplicados nas fases anteriores
4. Execute `npm run typecheck --workspace=api` e os testes da API após mudanças

---

> **Nota**: Este documento deve ser atualizado a cada fase concluída. A IA que o ler tem contexto total para continuar sem retrabalho.