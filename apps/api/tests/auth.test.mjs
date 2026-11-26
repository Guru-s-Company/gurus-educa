/**
 * Testes de autorização (auth) - cobre registro, login, refresh, logout, me, profile
 * Executa contra a API rodando em http://localhost:3333
 * Rode com: node tests/auth.test.mjs
 */

import { randomUUID } from "crypto";

const BASE = "http://localhost:3333";
const TEST_USER = {
  email: `teste_${randomUUID().slice(0, 8)}@guru.com`,
  password: "Senha@123",
  confirmPassword: "Senha@123",
  fullName: "Usuario Teste",
  cpf: `${Math.floor(Math.random() * 90000000000) + 10000000000}`,
  phone: `119${Math.floor(Math.random() * 90000000) + 10000000}`,
  education: "graduacao",
};

let accessToken = "";
let refreshToken = "";
let userId = 0;

async function request(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
  });
  const text = await res.text();
  let data = {};
  try { data = JSON.parse(text); } catch {}
  return { status: res.status, data, headers: res.headers, text };
}

function authHeaders(token) {
  return { Authorization: `Bearer ${token}` };
}

async function run() {
  console.log("=".repeat(60));
  console.log("TESTES DE AUTORIZAÇÃO (AUTH)");
  console.log("=".repeat(60));
  console.log(`Usuário de teste: ${TEST_USER.email}\n`);

  // ---------- 1. REGISTER ----------
  console.log("[1] POST /auth/register - Registro válido");
  let r = await request("/auth/register", {
    method: "POST",
    body: JSON.stringify(TEST_USER),
  });
  console.log(`  Status: ${r.status} ${r.status === 201 ? "✅" : "❌"}`);
  console.log(`  Response:`, JSON.stringify(r.data, null, 2));
  if (r.status === 201) {
    accessToken = r.data.accessToken;
    refreshToken = r.data.refreshToken;
    userId = r.data.user.id;
  }

  // ---------- 2. REGISTER - email duplicado ----------
  console.log("\n[2] POST /auth/register - Email duplicado (deve falhar 409)");
  r = await request("/auth/register", {
    method: "POST",
    body: JSON.stringify(TEST_USER),
  });
  console.log(`  Status: ${r.status} ${r.status === 409 ? "✅" : "❌"}`);
  console.log(`  Code: ${r.data.error}`);

  // ---------- 3. REGISTER - CPF duplicado ----------
  console.log("\n[3] POST /auth/register - CPF duplicado (deve falhar 409)");
  r = await request("/auth/register", {
    method: "POST",
    body: JSON.stringify({ ...TEST_USER, email: `outro_${randomUUID().slice(0,8)}@guru.com`, confirmPassword: TEST_USER.confirmPassword }),
  });
  console.log(`  Status: ${r.status} ${r.status === 409 ? "✅" : "❌"}`);
  console.log(`  Code: ${r.data.error}`);

  // ---------- 4. REGISTER - validação senha fraca ----------
  console.log("\n[4] POST /auth/register - Senha fraca (deve falhar 400)");
  r = await request("/auth/register", {
    method: "POST",
    body: JSON.stringify({ ...TEST_USER, email: `fraca_${randomUUID().slice(0,8)}@guru.com`, password: "123", confirmPassword: "123" }),
  });
  console.log(`  Status: ${r.status} ${r.status === 400 ? "✅" : "❌"}`);
  console.log(`  Code: ${r.data.error}`);

  // ---------- 5. REGISTER - validação CPF inválido ----------
  console.log("\n[5] POST /auth/register - CPF inválido (deve falhar 400)");
  r = await request("/auth/register", {
    method: "POST",
    body: JSON.stringify({ ...TEST_USER, email: `cpf_${randomUUID().slice(0,8)}@guru.com`, cpf: "123", confirmPassword: TEST_USER.confirmPassword }),
  });
  console.log(`  Status: ${r.status} ${r.status === 400 ? "✅" : "❌"}`);
  console.log(`  Code: ${r.data.error}`);

  // ---------- 6. LOGIN - credenciais válidas ----------
  console.log("\n[6] POST /auth/login - Credenciais válidas");
  r = await request("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email: TEST_USER.email, password: TEST_USER.password }),
  });
  console.log(`  Status: ${r.status} ${r.status === 200 ? "✅" : "❌"}`);
  if (r.status === 200) {
    accessToken = r.data.accessToken;
    refreshToken = r.data.refreshToken;
    console.log(`  Novo accessToken recebido: ${accessToken.slice(0, 20)}...`);
  }

  // ---------- 7. LOGIN - senha errada ----------
  console.log("\n[7] POST /auth/login - Senha errada (deve falhar 401)");
  r = await request("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email: TEST_USER.email, password: "Errada@123" }),
  });
  console.log(`  Status: ${r.status} ${r.status === 401 ? "✅" : "❌"}`);
  console.log(`  Code: ${r.data.error}`);

  // ---------- 8. LOGIN - usuário inexistente ----------
  console.log("\n[8] POST /auth/login - Usuário inexistente (deve falhar 401)");
  r = await request("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email: "naoexiste@guru.com", password: "Senha@123" }),
  });
  console.log(`  Status: ${r.status} ${r.status === 401 ? "✅" : "❌"}`);
  console.log(`  Code: ${r.data.error}`);

  // ---------- 9. GET /auth/me - com token válido ----------
  console.log("\n[9] GET /auth/me - Token válido");
  r = await request("/auth/me", { headers: authHeaders(accessToken) });
  console.log(`  Status: ${r.status} ${r.status === 200 ? "✅" : "❌"}`);
  console.log(`  User: ${r.data.user?.email} | Roles: ${r.data.user?.roles?.join(", ")}`);

  // ---------- 10. GET /auth/me - sem token ----------
  console.log("\n[10] GET /auth/me - Sem token (deve falhar 401)");
  r = await request("/auth/me");
  console.log(`  Status: ${r.status} ${r.status === 401 ? "✅" : "❌"}`);
  console.log(`  Code: ${r.data.error}`);

  // ---------- 11. GET /auth/me - token inválido ----------
  console.log("\n[11] GET /auth/me - Token inválido (deve falhar 401)");
  r = await request("/auth/me", { headers: authHeaders("token.invalido.xyz") });
  console.log(`  Status: ${r.status} ${r.status === 401 ? "✅" : "❌"}`);
  console.log(`  Code: ${r.data.error}`);

  // ---------- 12. POST /auth/refresh - refresh válido ----------
  console.log("\n[12] POST /auth/refresh - Refresh token válido (rotação)");
  const oldRefresh = refreshToken;
  r = await request("/auth/refresh", {
    method: "POST",
    body: JSON.stringify({ refreshToken }),
  });
  console.log(`  Status: ${r.status} ${r.status === 200 ? "✅" : "❌"}`);
  if (r.status === 200) {
    accessToken = r.data.accessToken;
    refreshToken = r.data.refreshToken;
    console.log(`  Novo accessToken: ${accessToken.slice(0, 20)}...`);
    console.log(`  Novo refreshToken (diferente): ${refreshToken !== oldRefresh ? "✅" : "❌"}`);
  }

  // ---------- 13. POST /auth/refresh - refresh token revogado (replay attack) ----------
  console.log("\n[13] POST /auth/refresh - Refresh token JÁ USADO (deve falhar 401 - rotação)");
  r = await request("/auth/refresh", {
    method: "POST",
    body: JSON.stringify({ refreshToken: oldRefresh }),
  });
  console.log(`  Status: ${r.status} ${r.status === 401 ? "✅" : "❌"}`);
  console.log(`  Code: ${r.data.error}`);

  // ---------- 14. POST /auth/refresh - refresh token inválido ----------
  console.log("\n[14] POST /auth/refresh - Refresh token inválido (deve falhar 401)");
  r = await request("/auth/refresh", {
    method: "POST",
    body: JSON.stringify({ refreshToken: "invalido.xyz.abc" }),
  });
  console.log(`  Status: ${r.status} ${r.status === 401 ? "✅" : "❌"}`);
  console.log(`  Code: ${r.data.error}`);

  // ---------- 15. POST /auth/logout - logout válido ----------
  console.log("\n[15] POST /auth/logout - Logout válido");
  r = await request("/auth/logout", {
    method: "POST",
    headers: authHeaders(accessToken),
    body: JSON.stringify({ refreshToken }),
  });
  console.log(`  Status: ${r.status} ${r.status === 204 ? "✅" : "❌"}`);
  if (r.status !== 204) console.log(`  Response:`, r.text);

  // ---------- 16. POST /auth/logout - refresh token já revogado ----------
  console.log("\n[16] POST /auth/logout - Refresh token já revogado (idempotente)");
  r = await request("/auth/logout", {
    method: "POST",
    headers: authHeaders(accessToken),
    body: JSON.stringify({ refreshToken }),
  });
  console.log(`  Status: ${r.status} (${r.status === 204 || r.status === 401 ? "OK" : "?"})`);

  // ---------- 17. POST /auth/login - novo login após logout ----------
  console.log("\n[17] POST /auth/login - Novo login após logout");
  r = await request("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email: TEST_USER.email, password: TEST_USER.password }),
  });
  console.log(`  Status: ${r.status} ${r.status === 200 ? "✅" : "❌"}`);
  if (r.status === 200) {
    accessToken = r.data.accessToken;
    refreshToken = r.data.refreshToken;
  }

  // ---------- 18. PROFILE - GET /profile/me ----------
  console.log("\n[18] GET /profile/me - Perfil próprio");
  r = await request("/profile/me", { headers: authHeaders(accessToken) });
  console.log(`  Status: ${r.status} ${r.status === 200 ? "✅" : "❌"}`);
  console.log(`  Profile:`, JSON.stringify(r.data.profile, null, 2));

  // ---------- 19. PROFILE - PATCH /profile/me - atualização válida ----------
  console.log("\n[19] PATCH /profile/me - Atualizar perfil");
  const newPhone = `119${Math.floor(Math.random() * 90000000) + 10000000}`;
  r = await request("/profile/me", {
    method: "PATCH",
    headers: authHeaders(accessToken),
    body: JSON.stringify({ fullName: "Nome Atualizado Teste", phone: newPhone }),
  });
  console.log(`  Status: ${r.status} ${r.status === 200 ? "✅" : "❌"}`);
  if (r.status !== 200) console.log(`  Response:`, r.text);
  else console.log(`  Profile:`, JSON.stringify(r.data.profile, null, 2));

  // ---------- 20. PROFILE - PATCH /profile/me - validação nome inválido ----------
  console.log("\n[20] PATCH /profile/me - Nome inválido (deve falhar 400)");
  r = await request("/profile/me", {
    method: "PATCH",
    headers: authHeaders(accessToken),
    body: JSON.stringify({ fullName: "A" }),
  });
  console.log(`  Status: ${r.status} ${r.status === 400 ? "✅" : "❌"}`);

  // ---------- 21. PROFILE - PATCH /profile/me/password - mudança de senha ----------
  console.log("\n[21] PATCH /profile/me/password - Mudança de senha válida");
  r = await request("/profile/me/password", {
    method: "PATCH",
    headers: authHeaders(accessToken),
    body: JSON.stringify({
      currentPassword: TEST_USER.password,
      newPassword: "NovaSenha@456",
      confirmNewPassword: "NovaSenha@456",
    }),
  });
  console.log(`  Status: ${r.status} ${r.status === 204 ? "✅" : "❌"}`);
  if (r.status !== 204) console.log(`  Response:`, r.text);

  // ---------- 22. PROFILE - login com nova senha ----------
  console.log("\n[22] POST /auth/login - Login com nova senha");
  r = await request("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email: TEST_USER.email, password: "NovaSenha@456" }),
  });
  console.log(`  Status: ${r.status} ${r.status === 200 ? "✅" : "❌"}`);
  if (r.status === 200) {
    accessToken = r.data.accessToken;
    refreshToken = r.data.refreshToken;
  }

  // ---------- 23. PROFILE - PATCH /profile/me/password - senha atual errada ----------
  console.log("\n[23] PATCH /profile/me/password - Senha atual errada (deve falhar 403)");
  r = await request("/profile/me/password", {
    method: "PATCH",
    headers: authHeaders(accessToken),
    body: JSON.stringify({
      currentPassword: "SenhaErrada@123",
      newPassword: "OutraSenha@789",
      confirmNewPassword: "OutraSenha@789",
    }),
  });
  console.log(`  Status: ${r.status} ${r.status === 403 ? "✅" : "❌"}`);
  console.log(`  Code: ${r.data.error}`);

  // ---------- 24. PROFILE - GET /profile/users/:id - perfil público ----------
  console.log("\n[24] GET /profile/users/:id - Perfil público de outro usuário");
  r = await request(`/profile/users/${userId}`, { headers: authHeaders(accessToken) });
  console.log(`  Status: ${r.status} ${r.status === 200 ? "✅" : "❌"}`);
  console.log(`  Profile:`, JSON.stringify(r.data.profile, null, 2));

  // ---------- 25. PROFILE - DELETE /profile/me/account - desativar conta ----------
  console.log("\n[25] DELETE /profile/me/account - Desativar conta");
  r = await request("/profile/me/account", {
    method: "DELETE",
    headers: authHeaders(accessToken),
  });
  console.log(`  Status: ${r.status} ${r.status === 204 ? "✅" : "❌"}`);

  // ---------- 26. LOGIN após desativação ----------
  console.log("\n[26] POST /auth/login - Login após desativação (deve falhar 403)");
  r = await request("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email: TEST_USER.email, password: "NovaSenha@456" }),
  });
  console.log(`  Status: ${r.status} ${r.status === 403 ? "✅" : "❌"}`);
  console.log(`  Code: ${r.data.error}`);

  // ---------- 27. HEALTH CHECK ----------
  console.log("\n[27] GET /health - Health check");
  r = await request("/health");
  console.log(`  Status: ${r.status} ${r.status === 200 ? "✅" : "❌"}`);
  console.log(`  DB: ${r.data.db}`);

  console.log("\n" + "=".repeat(60));
  console.log("TESTES DE AUTH CONCLUÍDOS");
  console.log("=".repeat(60));
}

run().catch(console.error);