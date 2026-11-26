/**
 * Testes da Fase 2 - Organizações, Canais e Mensagens
 * Executa contra a API rodando em http://localhost:3333
 * Rode com: node tests/phase2.test.mjs
 */

import { randomUUID } from "crypto";

const BASE = "http://localhost:3333";

let accessToken = "";
let refreshToken = "";
let userId = 0;
let orgId = 0;
let channelId = 0;
let messageId = 0;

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
    email: `phase2_${randomUUID().slice(0, 8)}@guru.com`,
    password: "Senha@123",
    confirmPassword: "Senha@123",
    fullName: "Usuario Fase Dois",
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
  console.log("TESTES FASE 2 - ORGANIZAÇÕES, CANAIS, MENSAGENS");
  console.log("=".repeat(60));

  if (!(await setupAuth())) return;

  // ============================================================
  // ORGANIZAÇÕES
  // ============================================================
  console.log("\n--- ORGANIZAÇÕES ---");

  // 1. Criar organização
  console.log("\n[1] POST /organizations - Criar organização");
  let r = await request("/organizations", {
    method: "POST",
    body: JSON.stringify({
      name: "Org Teste Fase 2",
      description: "Descrição da org de teste",
      visibility: "PRIVATE",
      joinPolicy: "APPROVAL",
    }),
  });
  expectStatus("Criar org", r.status, 201, r.data);
  if (r.status === 201) orgId = r.data.id;

  // 2. Listar organizações (mine=true)
  console.log("\n[2] GET /organizations?mine=true - Listar minhas orgs");
  r = await request("/organizations?mine=true");
  expectStatus("Listar minhas orgs", r.status, 200, r.data);
  console.log(`  Total: ${r.data.pagination?.total ?? r.data.data?.length ?? 0}`);

  // 3. Listar organizações (pública)
  console.log("\n[3] GET /organizations - Listar todas (público)");
  r = await request("/organizations");
  expectStatus("Listar públicas", r.status, 200, r.data);

  // 4. GET /organizations/:id - detalhes
  console.log("\n[4] GET /organizations/:id - Detalhes da org");
  r = await request(`/organizations/${orgId}`);
  expectStatus("Detalhes org", r.status, 200, r.data);
  console.log(`  Name: ${r.data.name}, Visibility: ${r.data.visibility}`);

  // 5. PATCH /organizations/:id - atualizar (requer MANAGE_ORGANIZATION)
  console.log("\n[5] PATCH /organizations/:id - Atualizar org (owner tem permissão)");
  r = await request(`/organizations/${orgId}`, {
    method: "PATCH",
    body: JSON.stringify({ description: "Descrição atualizada pelo owner" }),
  });
  expectStatus("Atualizar org", r.status, 200, r.data);

  // 6. GET /organizations/:id/members - listar membros
  console.log("\n[6] GET /organizations/:id/members - Listar membros");
  r = await request(`/organizations/${orgId}/members`);
  expectStatus("Listar membros", r.status, 200, r.data);
  console.log(`  Membros: ${r.data.data?.length ?? 0}`);

  // 7. GET /organizations/:id/roles - listar cargos
  console.log("\n[7] GET /organizations/:id/roles - Listar cargos");
  r = await request(`/organizations/${orgId}/roles`);
  expectStatus("Listar cargos", r.status, 200, r.data);
  console.log(`  Cargos: ${r.data.data?.length ?? 0}`);

  // 8. POST /organizations/:id/roles - criar cargo (requer MANAGE_ROLES)
  console.log("\n[8] POST /organizations/:id/roles - Criar cargo customizado");
  r = await request(`/organizations/${orgId}/roles`, {
    method: "POST",
    body: JSON.stringify({
      name: "Moderador Teste",
      description: "Cargo de teste",
      permissions: ["MANAGE_CHANNELS", "SEND_MESSAGES", "ATTACH_FILES"],
    }),
  });
  expectStatus("Criar cargo", r.status, 201, r.data);
  let customRoleId = r.data?.id;

  // 9. POST /organizations/:id/invites - criar convite (requer INVITE_MEMBERS)
  console.log("\n[9] POST /organizations/:id/invites - Criar convite");
  r = await request(`/organizations/${orgId}/invites`, {
    method: "POST",
    body: JSON.stringify({ maxUses: 5, expiresAt: new Date(Date.now() + 86400000).toISOString() }),
  });
  expectStatus("Criar convite", r.status, 201, r.data);
  const inviteToken = r.data?.token;
  console.log(`  Token: ${inviteToken?.slice(0, 20)}...`);

  // 10. GET /organizations/invites/:token - validar convite (público)
  console.log("\n[10] GET /organizations/invites/:token - Validar convite (público)");
  r = await request(`/organizations/invites/${inviteToken}`);
  expectStatus("Validar convite", r.status, 200, r.data);
  console.log(`  Org: ${r.data.organization?.name}`);

  // 11. POST /organizations/invites/accept - aceitar convite (precisa de outro user)
  // Pulamos por precisar de 2º usuário

  // 12. GET /organizations/:id/invites - listar convites
  console.log("\n[12] GET /organizations/:id/invites - Listar convites");
  r = await request(`/organizations/${orgId}/invites`);
  expectStatus("Listar convites", r.status, 200, r.data);

  // ============================================================
  // CANAIS
  // ============================================================
  console.log("\n--- CANAIS ---");

  // 13. POST /organizations/:id/channels - criar canal (requer CREATE_CHANNELS)
  console.log("\n[13] POST /organizations/:id/channels - Criar canal");
  r = await request(`/organizations/${orgId}/channels`, {
    method: "POST",
    body: JSON.stringify({
      name: "geral-teste",
      description: "Canal de teste",
      isPrivate: false,
    }),
  });
  expectStatus("Criar canal", r.status, 201, r.data);
  if (r.status === 201) channelId = r.data.id;

  // 14. GET /organizations/:id/channels - listar canais
  console.log("\n[14] GET /organizations/:id/channels - Listar canais");
  r = await request(`/organizations/${orgId}/channels`);
  expectStatus("Listar canais", r.status, 200, r.data);
  console.log(`  Canais: ${r.data.data?.length ?? 0}`);

  // 15. GET /organizations/:id/channels/:channelId - detalhes do canal
  console.log("\n[15] GET /organizations/:id/channels/:channelId - Detalhes canal");
  r = await request(`/organizations/${orgId}/channels/${channelId}`);
  expectStatus("Detalhes canal", r.status, 200, r.data);

  // 16. PATCH /organizations/:id/channels/:channelId - atualizar canal (requer MANAGE_CHANNELS)
  console.log("\n[16] PATCH /organizations/:id/channels/:channelId - Atualizar canal");
  r = await request(`/organizations/${orgId}/channels/${channelId}`, {
    method: "PATCH",
    body: JSON.stringify({ description: "Canal atualizado" }),
  });
  expectStatus("Atualizar canal", r.status, 200, r.data);

  // 17. Criar canal privado para testar permissão VIEW_CHANNEL
  console.log("\n[17] POST /organizations/:id/channels - Criar canal PRIVADO");
  r = await request(`/organizations/${orgId}/channels`, {
    method: "POST",
    body: JSON.stringify({
      name: "privado-teste",
      description: "Canal privado",
      isPrivate: true,
    }),
  });
  expectStatus("Criar canal privado", r.status, 201, r.data);
  const privateChannelId = r.data?.id;

  // ============================================================
  // MENSAGENS
  // ============================================================
  console.log("\n--- MENSAGENS ---");

  // 18. POST /organizations/:id/channels/:channelId/messages - criar mensagem (requer SEND_MESSAGES)
  console.log("\n[18] POST /organizations/:id/channels/:channelId/messages - Criar mensagem");
  r = await request(`/organizations/${orgId}/channels/${channelId}/messages`, {
    method: "POST",
    body: JSON.stringify({ content: "Primeira mensagem de teste! 🎉" }),
  });
  expectStatus("Criar mensagem", r.status, 201, r.data);
  if (r.status === 201) messageId = r.data.id;

  // 19. GET /organizations/:id/channels/:channelId/messages - listar mensagens
  console.log("\n[19] GET /organizations/:id/channels/:channelId/messages - Listar mensagens");
  r = await request(`/organizations/${orgId}/channels/${channelId}/messages`);
  expectStatus("Listar mensagens", r.status, 200, r.data);
  console.log(`  Mensagens: ${r.data.data?.length ?? 0}`);
  console.log(`  Primeira: ${r.data.data?.[0]?.content}`);

  // 20. PATCH /organizations/:id/channels/:channelId/messages/:messageId - editar própria mensagem
  console.log("\n[20] PATCH /organizations/:id/channels/:channelId/messages/:messageId - Editar própria msg");
  r = await request(`/organizations/${orgId}/channels/${channelId}/messages/${messageId}`, {
    method: "PATCH",
    body: JSON.stringify({ content: "Mensagem editada pelo autor ✏️" }),
  });
  expectStatus("Editar própria msg", r.status, 200, r.data);

  // 21. POST /organizations/:id/channels/:channelId/messages - criar mensagem com menção
  console.log("\n[21] POST /.../messages - Mensagem com menção");
  r = await request(`/organizations/${orgId}/channels/${channelId}/messages`, {
    method: "POST",
    body: JSON.stringify({ content: "Teste de menção", mentionUserIds: [userId] }),
  });
  expectStatus("Criar msg com menção", r.status, 201, r.data);

  // 22. Testar presigned URL para anexo (requer SEND_MESSAGES + ATTACH_FILES)
  console.log("\n[22] POST /.../attachments/presign - Presigned URL para upload");
  r = await request(`/organizations/${orgId}/channels/${channelId}/messages/${messageId}/attachments/presign`, {
    method: "POST",
    body: JSON.stringify({
      originalName: "teste.pdf",
      mimeType: "application/pdf",
      sizeBytes: 1024,
    }),
  });
  expectStatus("Presigned URL", r.status, 201, r.data);
  if (r.status === 201) {
    console.log(`  Upload URL: ${r.data.uploadUrl?.slice(0, 50)}...`);
    console.log(`  Download URL: ${r.data.downloadUrl?.slice(0, 50)}...`);
    console.log(`  Key: ${r.data.key}`);
  }

  // 23. DELETE /organizations/:id/channels/:channelId/messages/:messageId - deletar própria mensagem
  console.log("\n[23] DELETE /.../messages/:messageId - Deletar própria mensagem");
  r = await request(`/organizations/${orgId}/channels/${channelId}/messages/${messageId}`, {
    method: "DELETE",
  });
  expectStatus("Deletar própria msg", r.status, 204, r.data);

  // ============================================================
  // TESTES DE PERMISSÃO / EDGE CASES
  // ============================================================
  console.log("\n--- TESTES DE PERMISSÃO E EDGE CASES ---");

  // 24. Tentar acessar canal privado (owner tem VIEW_CHANNEL)
  console.log("\n[24] GET /organizations/:id/channels/:privateChannelId - Canal privado (owner)");
  r = await request(`/organizations/${orgId}/channels/${privateChannelId}`);
  expectStatus("Acessar canal privado (owner)", r.status, 200, r.data);

  // 25. Tentar criar mensagem em canal privado (owner tem SEND_MESSAGES)
  console.log("\n[25] POST /.../channels/:privateChannelId/messages - Msg em canal privado");
  r = await request(`/organizations/${orgId}/channels/${privateChannelId}/messages`, {
    method: "POST",
    body: JSON.stringify({ content: "Msg no canal privado" }),
  });
  expectStatus("Msg em canal privado (owner)", r.status, 201, r.data);

  // 26. GET /organizations/recent - mensagens recentes (flat, cross-org)
  console.log("\n[26] GET /organizations/recent - Mensagens recentes (dashboard)");
  r = await request("/organizations/recent?limit=10");
  expectStatus("Mensagens recentes", r.status, 200, r.data);
  console.log(`  Mensagens: ${r.data.messages?.length ?? 0}`);

  // 27. DELETE /organizations/:id/channels/:channelId - arquivar canal (requer MANAGE_CHANNELS)
  console.log("\n[27] DELETE /organizations/:id/channels/:channelId - Arquivar canal");
  r = await request(`/organizations/${orgId}/channels/${channelId}`, {
    method: "DELETE",
  });
  expectStatus("Arquivar canal", r.status, 204, r.data);

  // 28. DELETE /organizations/:id - soft delete org (requer MANAGE_ORGANIZATION)
  console.log("\n[28] DELETE /organizations/:id - Soft delete org");
  r = await request(`/organizations/${orgId}`, {
    method: "DELETE",
  });
  expectStatus("Soft delete org", r.status, 204, r.data);

  // 29. Verificar se org foi desativada
  console.log("\n[29] GET /organizations/:id - Org deletada (deve retornar 404 ou isActive=false)");
  r = await request(`/organizations/${orgId}`);
  console.log(`  Status: ${r.status} (esperado 404 ou 200 com isActive=false)`);
  if (r.status === 200) console.log(`  isActive: ${r.data.isActive}`);

  console.log("\n" + "=".repeat(60));
  console.log("TESTES FASE 2 CONCLUÍDOS");
  console.log("=".repeat(60));
}

run().catch(console.error);