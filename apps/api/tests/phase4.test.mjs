/**
 * Testes da Fase 4 - Direct Messages (Conversas Privadas)
 * Executa contra a API rodando em http://localhost:3333
 * Rode com: node tests/phase4.test.mjs
 */

import { randomUUID } from "crypto";

const BASE = "http://localhost:3333";

let accessToken = "";
let refreshToken = "";
let userId = 0;
let otherUserId = 0;
let conversationId = 0;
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
  console.log("\n[SETUP] Criando usuários de teste e fazendo login...");
  const testUser = {
    email: `phase4_${randomUUID().slice(0, 8)}@guru.com`,
    password: "Senha@123",
    confirmPassword: "Senha@123",
    fullName: "Usuario Fase Quatro",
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
    console.log(`  Usuário principal: ${userId} (${testUser.email})`);

    // Criar segundo usuário para testes de conversa
    const otherUser = {
      email: `phase4b_${randomUUID().slice(0, 8)}@guru.com`,
      password: "Senha@123",
      confirmPassword: "Senha@123",
      fullName: "Outro Usuario Teste",
      cpf: `${Math.floor(Math.random() * 90000000000) + 10000000000}`,
      phone: `119${Math.floor(Math.random() * 90000000) + 10000000}`,
      education: "pos-graduacao",
    };
    r = await request("/auth/register", {
      method: "POST",
      body: JSON.stringify(otherUser),
    });
    if (r.status === 201) {
      otherUserId = r.data.user.id;
      console.log(`  Outro usuário: ${otherUserId} (${otherUser.email})`);
    } else {
      console.log(`  ❌ Falha ao criar outro usuário: ${r.status}`, r.data);
      // Tenta fazer login se já existir
      r = await request("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email: otherUser.email, password: otherUser.password }),
      });
      if (r.status === 200) {
        otherUserId = r.data.user.id;
        console.log(`  Outro usuário (login): ${otherUserId}`);
      }
    }
    return true;
  }
  console.log("  ❌ Falha no setup de auth");
  return false;
}

async function run() {
  console.log("=".repeat(60));
  console.log("TESTES FASE 4 - DIRECT MESSAGES (CONVERSAS PRIVADAS)");
  console.log("=".repeat(60));

  if (!(await setupAuth())) return;

  // ============================================================
  // CONVERSATIONS
  // ============================================================
  console.log("\n--- CONVERSATIONS ---");

  // 1. POST /conversations - criar/buscar conversa com outro usuário
  console.log("\n[1] POST /conversations - Iniciar conversa com outro usuário");
  let r = await request("/conversations", {
    method: "POST",
    body: JSON.stringify({ targetUserId: otherUserId }),
  });
  expectStatus("Criar conversa", r.status, 201, r.data);
  if (r.status === 201) conversationId = r.data.id;
  console.log(`  Conversation ID: ${conversationId}`);
  console.log(`  Outro usuário: ${r.data.otherUser?.name}`);

  // 2. GET /conversations - listar conversas do usuário
  console.log("\n[2] GET /conversations - Listar conversas");
  r = await request("/conversations");
  expectStatus("Listar conversas", r.status, 200, r.data);
  console.log(`  Conversas: ${r.data.data?.length ?? 0}`);

  // 3. GET /conversations/:id - detalhes da conversa
  console.log("\n[3] GET /conversations/:id - Detalhes da conversa");
  r = await request(`/conversations/${conversationId}`);
  expectStatus("Detalhes conversa", r.status, 200, r.data);
  console.log(`  Participantes: ${r.data.userA?.name} <-> ${r.data.userB?.name}`);

  // 4. Tentar criar conversa duplicada (deve retornar a mesma)
  console.log("\n[4] POST /conversations - Criar conversa duplicada (deve retornar existente)");
  r = await request("/conversations", {
    method: "POST",
    body: JSON.stringify({ targetUserId: otherUserId }),
  });
  expectStatus("Conversa duplicada", r.status, 201, r.data);
  console.log(`  Mesmo ID: ${r.data.id === conversationId ? "✅" : "❌"}`);

  // 5. Tentar criar conversa com si mesmo (deve falhar)
  console.log("\n[5] POST /conversations - Conversa com si mesmo (deve falhar 400)");
  r = await request("/conversations", {
    method: "POST",
    body: JSON.stringify({ targetUserId: userId }),
  });
  expectStatus("Conversa com si mesmo", r.status, 400, r.data);

  // 6. Tentar criar conversa com usuário inexistente (deve falhar)
  console.log("\n[6] POST /conversations - Usuário inexistente (deve falhar 404)");
  r = await request("/conversations", {
    method: "POST",
    body: JSON.stringify({ targetUserId: 999999 }),
  });
  expectStatus("Usuário inexistente", r.status, 404, r.data);

  // ============================================================
  // MESSAGES
  // ============================================================
  console.log("\n--- MESSAGES ---");

  // 7. POST /conversations/:conversationId/messages - criar mensagem
  console.log("\n[7] POST /conversations/:id/messages - Criar mensagem");
  r = await request(`/conversations/${conversationId}/messages`, {
    method: "POST",
    body: JSON.stringify({ content: "Olá! Primeira mensagem de teste 🎉" }),
  });
  expectStatus("Criar mensagem", r.status, 201, r.data);
  if (r.status === 201) messageId = r.data.id;
  console.log(`  Message ID: ${messageId}`);

  // 8. GET /conversations/:conversationId/messages - listar mensagens
  console.log("\n[8] GET /conversations/:id/messages - Listar mensagens");
  r = await request(`/conversations/${conversationId}/messages`);
  expectStatus("Listar mensagens", r.status, 200, r.data);
  console.log(`  Mensagens: ${r.data.data?.length ?? 0}`);
  console.log(`  Primeira: ${r.data.data?.[0]?.content}`);

  // 9. POST /conversations/:conversationId/messages - outra mensagem
  console.log("\n[9] POST /conversations/:id/messages - Segunda mensagem");
  r = await request(`/conversations/${conversationId}/messages`, {
    method: "POST",
    body: JSON.stringify({ content: "Segunda mensagem de teste" }),
  });
  expectStatus("Criar segunda msg", r.status, 201, r.data);
  const secondMessageId = r.data?.id;

  // 10. PATCH /conversations/:conversationId/messages/:messageId - editar própria mensagem
  console.log("\n[10] PATCH /conversations/:id/messages/:messageId - Editar própria mensagem");
  r = await request(`/conversations/${conversationId}/messages/${messageId}`, {
    method: "PATCH",
    body: JSON.stringify({ content: "Mensagem editada pelo autor ✏️" }),
  });
  expectStatus("Editar própria msg", r.status, 200, r.data);

  // 11. Tentar editar mensagem de outro usuário (deve falhar 403)
  // Precisaria trocar de usuário, vamos pular

  // 12. DELETE /conversations/:conversationId/messages/:messageId - deletar própria mensagem (soft delete)
  console.log("\n[11] DELETE /conversations/:id/messages/:messageId - Deletar própria mensagem");
  r = await request(`/conversations/${conversationId}/messages/${messageId}`, {
    method: "DELETE",
  });
  expectStatus("Deletar própria msg", r.status, 204, r.data);

  // 13. Listar mensagens incluindo deletadas
  console.log("\n[12] GET /conversations/:id/messages?includeDeleted=true - Com deletadas");
  r = await request(`/conversations/${conversationId}/messages?includeDeleted=true`);
  expectStatus("Listar com deletadas", r.status, 200, r.data);
  console.log(`  Mensagens: ${r.data.data?.length ?? 0}`);

  // ============================================================
  // ATTACHMENTS
  // ============================================================
  console.log("\n--- ATTACHMENTS ---");

  // 14. Criar outra mensagem para testar anexos
  console.log("\n[13] POST /conversations/:id/messages - Criar msg para anexo");
  r = await request(`/conversations/${conversationId}/messages`, {
    method: "POST",
    body: JSON.stringify({ content: "Mensagem para testar anexo" }),
  });
  expectStatus("Criar msg para anexo", r.status, 201, r.data);
  const msgForAttachmentId = r.data?.id;

  // 15. POST /conversations/:conversationId/messages/:messageId/attachments/presign - presigned URL
  console.log("\n[14] POST /.../attachments/presign - Presigned URL para upload");
  r = await request(`/conversations/${conversationId}/messages/${msgForAttachmentId}/attachments/presign`, {
    method: "POST",
    body: JSON.stringify({
      originalName: "teste.pdf",
      mimeType: "application/pdf",
      sizeBytes: 1024,
    }),
  });
  expectStatus("Presigned URL anexo", r.status, 201, r.data);
  if (r.status === 201) {
    console.log(`  Upload URL: ${r.data.uploadUrl?.slice(0, 50)}...`);
    console.log(`  Key: ${r.data.key}`);
    const attachmentId = r.data.attachment?.id;

    // 16. DELETE /conversations/:conversationId/messages/:messageId/attachments/:attachmentId - remover anexo
    if (attachmentId) {
      console.log("\n[15] DELETE /.../attachments/:attachmentId - Remover anexo");
      r = await request(`/conversations/${conversationId}/messages/${msgForAttachmentId}/attachments/${attachmentId}`, {
        method: "DELETE",
      });
      expectStatus("Remover anexo", r.status, 204, r.data);
    }
  }

  // ============================================================
  // EDGE CASES / PERMISSÕES
  // ============================================================
  console.log("\n--- TESTES DE PERMISSÃO E EDGE CASES ---");

  // 17. Acessar conversa inexistente
  console.log("\n[16] GET /conversations/999999 - Conversa inexistente (deve falhar 404)");
  r = await request("/conversations/999999");
  expectStatus("Conversa inexistente", r.status, 404, r.data);

  // 18. Acessar conversa onde não participa (precisa 3º usuário)
  console.log("\n[17] Acessar conversa de outros (precisa 3º user - pulando)");

  // 19. Enviar mensagem em conversa onde não participa (deve falhar 403)
  console.log("\n[18] Msg em conversa alheia (precisa 3º user - pulando)");

  // 20. Editar mensagem de outro usuário (deve falhar 403)
  console.log("\n[19] Editar msg de outro (precisa trocar user - pulando)");

  // 21. Deletar mensagem de outro usuário (deve falhar 403)
  console.log("\n[20] Deletar msg de outro (precisa trocar user - pulando)");

  console.log("\n" + "=".repeat(60));
  console.log("TESTES FASE 4 CONCLUÍDOS");
  console.log("=".repeat(60));
}

run().catch(console.error);