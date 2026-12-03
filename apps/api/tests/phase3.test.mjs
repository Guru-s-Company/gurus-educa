/**
 * Testes da Fase 3 - Projetos e Portfólio
 * Executa contra a API rodando em http://localhost:3333
 * Rode com: node tests/phase3.test.mjs
 */

import { randomUUID } from "crypto";

const BASE = "http://localhost:3333";

let accessToken = "";
let refreshToken = "";
let userId = 0;
let projectId = 0;
let memberId = 0;
let versionId = 0;
let taskId = 0;
let contributionId = 0;

async function request(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
      ...(accessToken && !options.headers?.Authorization ? { Authorization: `Bearer ${accessToken}` } : {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data, headers: res.headers };
}

function expectStatus(testName, status, expected, responseData) {
  const pass = status === expected;
  console.log(`  ${testName}: ${pass ? "✅" : "❌"} (status ${status}, esperado ${expected})`);
  if (!pass && responseData) console.log(`    Response:`, JSON.stringify(responseData, null, 2));
  return pass;
}

async function setupAuth() {
  console.log("\n[SETUP] Criando usuário de teste e fazendo login...");
  const testUser = {
    email: `phase3_${randomUUID().slice(0, 8)}@guru.com`,
    password: "Senha@123",
    confirmPassword: "Senha@123",
    fullName: "Usuario Fase Tres",
    cpf: `${Math.floor(Math.random() * 90000000000) + 10000000000}`,
    phone: `119${Math.floor(Math.random() * 90000000) + 10000000}`,
    education: "graduacao",
  };

  let r = await request("/auth/register", {
    method: "POST",
    body: JSON.stringify(testUser),
  });
  if (r.status !== 201) {
    r = await request("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email: testUser.email, password: testUser.password }),
    });
  }
  if (r.status === 200 || r.status === 201) {
    accessToken = r.data.accessToken;
    refreshToken = r.data.refreshToken;
    userId = r.data.user.id;
    console.log(`  Usuário criado/logado: ${userId} (${testUser.email})`);
    return true;
  }
  console.log("  ❌ Falha no setup de auth");
  return false;
}

async function run() {
  console.log("=".repeat(60));
  console.log("TESTES FASE 3 - PROJETOS E PORTFÓLIO");
  console.log("=".repeat(60));

  if (!(await setupAuth())) return;

  // ============================================================
  // PROJECT CRUD
  // ============================================================
  console.log("\n--- PROJECT CRUD ---");

  // 1. Criar projeto privado
  console.log("\n[1] POST /projects - Criar projeto privado");
  let r = await request("/projects", {
    method: "POST",
    body: JSON.stringify({
      name: "Projeto Teste Fase 3",
      description: "Descrição do projeto de teste",
      visibility: "PRIVATE",
    }),
  });
  expectStatus("Criar projeto privado", r.status, 201, r.data);
  if (r.status === 201) projectId = r.data.id;

  // 2. Criar projeto público
  console.log("\n[2] POST /projects - Criar projeto público");
  r = await request("/projects", {
    method: "POST",
    body: JSON.stringify({
      name: "Projeto Público Teste",
      visibility: "PUBLIC",
    }),
  });
  expectStatus("Criar projeto público", r.status, 201, r.data);
  const publicProjectId = r.data?.id;

  // 3. Listar meus projetos (mine=true)
  console.log("\n[3] GET /projects?mine=true - Listar meus projetos");
  r = await request("/projects?mine=true");
  expectStatus("Listar meus projetos", r.status, 200, r.data);
  console.log(`  Total: ${r.data.pagination?.total ?? r.data.data?.length ?? 0}`);

  // 4. Listar projetos públicos
  console.log("\n[4] GET /projects?visibility=PUBLIC - Listar projetos públicos");
  r = await request("/projects?visibility=PUBLIC");
  expectStatus("Listar projetos públicos", r.status, 200, r.data);

  // 5. GET /projects/:id - detalhes do projeto
  console.log("\n[5] GET /projects/:id - Detalhes do projeto");
  r = await request(`/projects/${projectId}`);
  expectStatus("Detalhes projeto", r.status, 200, r.data);
  console.log(`  Name: ${r.data.name}, Visibility: ${r.data.visibility}`);

  // 6. PATCH /projects/:id - atualizar projeto (requer MANAGE_PROJECT)
  console.log("\n[6] PATCH /projects/:id - Atualizar projeto (owner)");
  r = await request(`/projects/${projectId}`, {
    method: "PATCH",
    body: JSON.stringify({ description: "Descrição atualizada pelo owner" }),
  });
  expectStatus("Atualizar projeto", r.status, 200, r.data);

  // 7. POST /projects/:id/transfer - transferir propriedade
  // Precisa de outro usuário, vamos pular por enquanto

  // ============================================================
  // FAVORITES
  // ============================================================
  console.log("\n--- FAVORITES ---");

  // 8. PUT /projects/:id/favorite - favoritar projeto
  console.log("\n[7] PUT /projects/:id/favorite - Favoritar projeto");
  r = await request(`/projects/${projectId}/favorite`, {
    method: "PUT",
  });
  expectStatus("Favoritar projeto", r.status, 200, r.data);

  // 9. GET /projects/favorites - listar favoritos
  console.log("\n[8] GET /projects/favorites - Listar favoritos");
  r = await request("/projects/favorites");
  expectStatus("Listar favoritos", r.status, 200, r.data);
  console.log(`  Favoritos: ${r.data.data?.length ?? 0}`);

  // 10. DELETE /projects/:id/favorite - desfavoritar
  console.log("\n[9] DELETE /projects/:id/favorite - Desfavoritar projeto");
  r = await request(`/projects/${projectId}/favorite`, {
    method: "DELETE",
  });
  expectStatus("Desfavoritar projeto", r.status, 200, r.data);

  // ============================================================
  // LIKES
  // ============================================================
  console.log("\n--- LIKES ---");

  // 11. PUT /projects/:id/like - curtir projeto
  console.log("\n[10] PUT /projects/:id/like - Curtir projeto");
  r = await request(`/projects/${projectId}/like`, {
    method: "PUT",
  });
  expectStatus("Curtir projeto", r.status, 200, r.data);

  // 12. DELETE /projects/:id/like - descurtir projeto
  console.log("\n[11] DELETE /projects/:id/like - Descurtir projeto");
  r = await request(`/projects/${projectId}/like`, {
    method: "DELETE",
  });
  expectStatus("Descurtir projeto", r.status, 200, r.data);

  // ============================================================
  // MEMBERS
  // ============================================================
  console.log("\n--- MEMBERS ---");

  // 13. GET /projects/:id/members - listar membros
  console.log("\n[12] GET /projects/:id/members - Listar membros");
  r = await request(`/projects/${projectId}/members`);
  expectStatus("Listar membros", r.status, 200, r.data);
  console.log(`  Membros: ${r.data.data?.length ?? 0}`);

  // 14. GET /projects/:id/roles - listar cargos
  console.log("\n[13] GET /projects/:id/roles - Listar cargos");
  r = await request(`/projects/${projectId}/roles`);
  expectStatus("Listar cargos", r.status, 200, r.data);
  console.log(`  Cargos: ${r.data.data?.length ?? 0}`);

  // ============================================================
  // VERSIONS
  // ============================================================
  console.log("\n--- VERSIONS ---");

  // 15. POST /projects/:id/versions - criar versão (requer MANAGE_VERSIONS)
  console.log("\n[14] POST /projects/:id/versions - Criar versão");
  r = await request(`/projects/${projectId}/versions`, {
    method: "POST",
    body: JSON.stringify({ description: "Versão 1.0 - Release inicial" }),
  });
  expectStatus("Criar versão", r.status, 201, r.data);
  if (r.status === 201) versionId = r.data.id;

  // 16. GET /projects/:id/versions - listar versões
  console.log("\n[15] GET /projects/:id/versions - Listar versões");
  r = await request(`/projects/${projectId}/versions`);
  expectStatus("Listar versões", r.status, 200, r.data);
  console.log(`  Versões: ${r.data.data?.length ?? 0}`);

  // ============================================================
  // TASKS
  // ============================================================
  console.log("\n--- TASKS ---");

  // 17. POST /projects/:id/tasks - criar tarefa (requer MANAGE_TASKS)
  console.log("\n[16] POST /projects/:id/tasks - Criar tarefa");
  r = await request(`/projects/${projectId}/tasks`, {
    method: "POST",
    body: JSON.stringify({ title: "Tarefa de Teste", description: "Descrição da tarefa" }),
  });
  expectStatus("Criar tarefa", r.status, 201, r.data);
  if (r.status === 201) taskId = r.data.id;

  // 18. GET /projects/:id/tasks - listar tarefas
  console.log("\n[17] GET /projects/:id/tasks - Listar tarefas");
  r = await request(`/projects/${projectId}/tasks`);
  expectStatus("Listar tarefas", r.status, 200, r.data);
  console.log(`  Tarefas: ${r.data.data?.length ?? 0}`);

  // ============================================================
  // CONTRIBUTIONS
  // ============================================================
  console.log("\n--- CONTRIBUTIONS ---");

  // 19. POST /projects/:id/contributions - criar solicitação de contribuição
  // Nota: owner não pode criar contribuição para próprio projeto
  // Precisaria de outro usuário. Vamos testar com projeto público onde owner não é membro
  console.log("\n[18] POST /projects/:id/contributions - Criar solicitação de contribuição (precisa de outro user)");
  // Pulamos por precisar de 2º usuário

  // 20. GET /projects/:id/contributions - listar solicitações (requer REVIEW_CONTRIBUTIONS)
  console.log("\n[19] GET /projects/:id/contributions - Listar solicitações (owner tem permissão)");
  r = await request(`/projects/${projectId}/contributions`);
  expectStatus("Listar solicitações", r.status, 200, r.data);
  console.log(`  Solicitações: ${r.data.data?.length ?? 0}`);

  // 21. GET /projects/:id/contributions/mine - minhas solicitações
  console.log("\n[20] GET /projects/:id/contributions/mine - Minhas solicitações");
  r = await request(`/projects/${projectId}/contributions/mine`);
  expectStatus("Minhas solicitações", r.status, 200, r.data);

  // ============================================================
  // HISTORY
  // ============================================================
  console.log("\n--- HISTORY ---");

  // 22. GET /projects/:id/history - histórico (requer VIEW_HISTORY)
  console.log("\n[21] GET /projects/:id/history - Histórico do projeto");
  r = await request(`/projects/${projectId}/history`);
  expectStatus("Histórico", r.status, 200, r.data);
  console.log(`  Eventos: ${r.data.data?.length ?? 0}`);

  // ============================================================
  // FILES (presigned URLs)
  // ============================================================
  console.log("\n--- FILES ---");

  // 23. POST /projects/:id/files/presign - presigned URL para upload (requer UPLOAD_FILES)
  console.log("\n[22] POST /projects/:id/files/presign - Presigned URL para upload");
  r = await request(`/projects/${projectId}/files/presign`, {
    method: "POST",
    body: JSON.stringify({
      versionId: versionId || 1,
      originalName: "teste.pdf",
      mimeType: "application/pdf",
      sizeBytes: 1024,
      logicalPath: "documents/teste.pdf",
    }),
  });
  expectStatus("Presigned URL", r.status, 201, r.data);
  if (r.status === 201) {
    console.log(`  Upload URL: ${r.data.uploadUrl?.slice(0, 50)}...`);
    console.log(`  Key: ${r.data.key}`);
  }

  // 24. GET /projects/:id/files - listar arquivos
  console.log("\n[23] GET /projects/:id/files - Listar arquivos");
  r = await request(`/projects/${projectId}/files`);
  expectStatus("Listar arquivos", r.status, 200, r.data);
  console.log(`  Arquivos: ${r.data.data?.length ?? 0}`);

  // ============================================================
  // EDGE CASES / PERMISSÕES
  // ============================================================
  console.log("\n--- TESTES DE PERMISSÃO E EDGE CASES ---");

  // 25. Tentar acessar projeto inexistente
  console.log("\n[24] GET /projects/999999 - Projeto inexistente (deve falhar 403/404)");
  r = await request("/projects/999999");
  console.log(`  Status: ${r.status} (esperado 403 ou 404)`);

  // 26. Tentar atualizar projeto sem permissão (precisa outro usuário)
  console.log("\n[25] PATCH /projects/:id - Sem permissão (precisa de outro user)");
  // Pulamos por precisar de 2º usuário

  // 27. DELETE /projects/:id - soft delete (requer MANAGE_PROJECT)
  console.log("\n[26] DELETE /projects/:id - Soft delete projeto");
  r = await request(`/projects/${projectId}`, {
    method: "DELETE",
  });
  expectStatus("Soft delete projeto", r.status, 204, r.data);

  // 28. Verificar se projeto foi desativado
  console.log("\n[27] GET /projects/:id - Projeto deletado (deve retornar 404 ou isActive=false)");
  r = await request(`/projects/${projectId}`);
  console.log(`  Status: ${r.status} (esperado 404 ou 200 com deletedAt)`);
  if (r.status === 200) console.log(`  deletedAt: ${r.data.deletedAt}`);

  console.log("\n" + "=".repeat(60));
  console.log("TESTES FASE 3 CONCLUÍDOS");
  console.log("=".repeat(60));
}

run().catch(console.error);