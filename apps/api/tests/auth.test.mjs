/**
 * Testes de autorização (auth) - cobre registro, login, refresh, logout, me, profile
 * Executa contra a API rodando em http://localhost:3333
 * Rode com: node tests/auth.test.mjs
 *
 * Contrato de sessão: o refresh token viaja em cookie HttpOnly.
 * O corpo da resposta devolve somente o access token.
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
let refreshCookie = "";
let userId = 0;
let failures = 0;

async function request(path, options = {}) {
  const headers = {
    "Content-Type": "application/json",
    ...options.headers,
  };

  if (refreshCookie && !options.noCookie) {
    headers.Cookie = refreshCookie;
  }

  const res = await fetch(`${BASE}${path}`, {
    ...options,
    headers,
  });

  const setCookie = res.headers.getSetCookie?.() ?? [];
  const text = await res.text();
  let data = {};
  try { data = JSON.parse(text); } catch {}

  return { status: res.status, data, headers: res.headers, setCookie, text };
}

/**
 * Extrai o par nome=valor do cookie de refresh token.
 */
function captureCookie(setCookie) {
  for (const entry of setCookie) {
    const [pair] = entry.split(";");
    if (pair.startsWith("refreshToken=")) {
      return pair;
    }
  }
  return "";
}

function authHeaders(token) {
  return { Authorization: `Bearer ${token}` };
}

function check(label, condition, extra = "") {
  if (condition) {
    console.log(`  ✅ ${label}${extra ? ` — ${extra}` : ""}`);
  } else {
    failures += 1;
    console.log(`  ❌ ${label}${extra ? ` — ${extra}` : ""}`);
  }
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
  console.log(`  Status: ${r.status}`);
  check("registro aceito", r.status === 201, `status ${r.status}`);
  check("access token no corpo", typeof r.data.accessToken === "string");
  check("refresh token fora do corpo", r.data.refreshToken === undefined);
  check("papel STUDENT atribuído", r.data.user?.roles?.includes("STUDENT"), r.data.user?.roles?.join(", "));
  refreshCookie = captureCookie(r.setCookie);
  check("cookie HttpOnly de refresh emitido", refreshCookie.length > 0);
  check(
    "cookie marcado como HttpOnly",
    r.setCookie.some((entry) => entry.includes("HttpOnly")),
  );
  if (r.status === 201) {
    accessToken = r.data.accessToken;
    userId = r.data.user.id;
  }

  // ---------- 2. REGISTER - email duplicado ----------
  console.log("\n[2] POST /auth/register - Email duplicado (deve falhar 409)");
  r = await request("/auth/register", {
    method: "POST",
    body: JSON.stringify(TEST_USER),
  });
  check("status 409", r.status === 409, `status ${r.status}`);
  check("código EMAIL_EXISTS", r.data.error === "EMAIL_EXISTS", r.data.error);

  // ---------- 3. REGISTER - CPF duplicado ----------
  console.log("\n[3] POST /auth/register - CPF duplicado (deve falhar 409)");
  r = await request("/auth/register", {
    method: "POST",
    body: JSON.stringify({ ...TEST_USER, email: `outro_${randomUUID().slice(0, 8)}@guru.com` }),
  });
  check("status 409", r.status === 409, `status ${r.status}`);
  check("código CPF_EXISTS", r.data.error === "CPF_EXISTS", r.data.error);

  // ---------- 4. REGISTER - senha fraca ----------
  console.log("\n[4] POST /auth/register - Senha fraca (deve falhar 400)");
  r = await request("/auth/register", {
    method: "POST",
    body: JSON.stringify({ ...TEST_USER, email: `fraca_${randomUUID().slice(0, 8)}@guru.com`, password: "123", confirmPassword: "123" }),
  });
  check("status 400", r.status === 400, `status ${r.status}`);
  check("código VALIDATION_ERROR", r.data.error === "VALIDATION_ERROR", r.data.error);

  // ---------- 5. REGISTER - senhas diferentes ----------
  console.log("\n[5] POST /auth/register - Senhas diferentes (deve falhar 400)");
  r = await request("/auth/register", {
    method: "POST",
    body: JSON.stringify({ ...TEST_USER, email: `diff_${randomUUID().slice(0, 8)}@guru.com`, confirmPassword: "Outra@123" }),
  });
  check("status 400", r.status === 400, `status ${r.status}`);
  check(
    "erro apontado para confirmPassword",
    r.data.details?.some((detail) => detail.path === "confirmPassword"),
    JSON.stringify(r.data.details),
  );

  // ---------- 6. REGISTER - CPF inválido ----------
  console.log("\n[6] POST /auth/register - CPF inválido (deve falhar 400)");
  r = await request("/auth/register", {
    method: "POST",
    body: JSON.stringify({ ...TEST_USER, email: `cpf_${randomUUID().slice(0, 8)}@guru.com`, cpf: "123" }),
  });
  check("status 400", r.status === 400, `status ${r.status}`);

  // ---------- 7. REGISTER - email inválido ----------
  console.log("\n[7] POST /auth/register - Email inválido (deve falhar 400)");
  r = await request("/auth/register", {
    method: "POST",
    body: JSON.stringify({ ...TEST_USER, email: "email-invalido" }),
  });
  check("status 400", r.status === 400, `status ${r.status}`);

  // ---------- 8. REGISTER - campos obrigatórios ----------
  console.log("\n[8] POST /auth/register - Campos obrigatórios (deve falhar 400)");
  r = await request("/auth/register", {
    method: "POST",
    body: JSON.stringify({ email: `vazio_${randomUUID().slice(0, 8)}@guru.com` }),
  });
  check("status 400", r.status === 400, `status ${r.status}`);
  check(
    "erros por campo listados",
    Array.isArray(r.data.details) && r.data.details.length > 0,
    `${r.data.details?.length} campos`,
  );

  // ---------- 9. LOGIN - credenciais válidas ----------
  console.log("\n[9] POST /auth/login - Credenciais válidas");
  const oldCookie = refreshCookie;
  r = await request("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email: TEST_USER.email, password: TEST_USER.password }),
    noCookie: true,
  });
  check("status 200", r.status === 200, `status ${r.status}`);
  check("access token no corpo", typeof r.data.accessToken === "string");
  check("refresh token fora do corpo", r.data.refreshToken === undefined);
  if (r.status === 200) {
    accessToken = r.data.accessToken;
    refreshCookie = captureCookie(r.setCookie);
    check("cookie de refresh renovado", refreshCookie.length > 0 && refreshCookie !== oldCookie);
  }

  // ---------- 10. LOGIN - senha errada ----------
  console.log("\n[10] POST /auth/login - Senha errada (deve falhar 401)");
  r = await request("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email: TEST_USER.email, password: "Errada@123" }),
    noCookie: true,
  });
  check("status 401", r.status === 401, `status ${r.status}`);
  check("código INVALID_CREDENTIALS", r.data.error === "INVALID_CREDENTIALS", r.data.error);

  // ---------- 11. LOGIN - usuário inexistente ----------
  console.log("\n[11] POST /auth/login - Usuário inexistente (deve falhar 401)");
  r = await request("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email: "naoexiste@guru.com", password: "Senha@123" }),
    noCookie: true,
  });
  check("status 401", r.status === 401, `status ${r.status}`);
  check(
    "mensagem não revela se o email existe",
    r.data.message === "Email ou senha inválidos",
    r.data.message,
  );

  // ---------- 12. GET /auth/me - token válido ----------
  console.log("\n[12] GET /auth/me - Token válido");
  r = await request("/auth/me", { headers: authHeaders(accessToken), noCookie: true });
  check("status 200", r.status === 200, `status ${r.status}`);
  check("email conferido", r.data.user?.email === TEST_USER.email, r.data.user?.email);
  check("papel STUDENT presente", r.data.user?.roles?.includes("STUDENT"), r.data.user?.roles?.join(", "));

  // ---------- 13. GET /auth/me - sem token ----------
  console.log("\n[13] GET /auth/me - Sem token (deve falhar 401)");
  r = await request("/auth/me", { noCookie: true });
  check("status 401", r.status === 401, `status ${r.status}`);

  // ---------- 14. GET /auth/me - token inválido ----------
  console.log("\n[14] GET /auth/me - Token inválido (deve falhar 401)");
  r = await request("/auth/me", { headers: authHeaders("token.invalido.xyz"), noCookie: true });
  check("status 401", r.status === 401, `status ${r.status}`);

  // ---------- 15. POST /auth/refresh - cookie válido ----------
  console.log("\n[15] POST /auth/refresh - Cookie de refresh válido (rotação)");
  const replayCookie = refreshCookie;
  r = await request("/auth/refresh", { method: "POST" });
  check("status 200", r.status === 200, `status ${r.status}`);
  check("access token no corpo", typeof r.data.accessToken === "string");
  check("refresh token fora do corpo", r.data.refreshToken === undefined);
  const rotatedCookie = captureCookie(r.setCookie);
  check("cookie rotacionado", rotatedCookie.length > 0 && rotatedCookie !== replayCookie);
  if (r.status === 200) {
    accessToken = r.data.accessToken;
    refreshCookie = rotatedCookie;
  }

  // ---------- 16. POST /auth/refresh - reuso de token revogado ----------
  console.log("\n[16] POST /auth/refresh - Cookie JÁ USADO (deve falhar 401)");
  r = await request("/auth/refresh", { method: "POST", headers: { Cookie: replayCookie }, noCookie: true });
  check("status 401", r.status === 401, `status ${r.status}`);

  // ---------- 17. POST /auth/refresh - sem cookie ----------
  console.log("\n[17] POST /auth/refresh - Sem cookie (deve falhar 401)");
  r = await request("/auth/refresh", { method: "POST", noCookie: true });
  check("status 401", r.status === 401, `status ${r.status}`);

  // ---------- 18. POST /auth/refresh - cookie inválido ----------
  console.log("\n[18] POST /auth/refresh - Cookie inválido (deve falhar 401)");
  r = await request("/auth/refresh", {
    method: "POST",
    headers: { Cookie: "refreshToken=invalido.xyz.abc" },
    noCookie: true,
  });
  check("status 401", r.status === 401, `status ${r.status}`);

  // ---------- 19. POST /auth/logout ----------
  console.log("\n[19] POST /auth/logout - Logout válido");
  r = await request("/auth/logout", {
    method: "POST",
    headers: authHeaders(accessToken),
  });
  check("status 204", r.status === 204, `status ${r.status}`);
  check(
    "cookie removido",
    r.setCookie.some((entry) => entry.startsWith("refreshToken=;")),
    JSON.stringify(r.setCookie),
  );

  // ---------- 20. POST /auth/logout - cookie já revogado ----------
  console.log("\n[20] POST /auth/logout - Cookie já revogado (idempotente)");
  r = await request("/auth/logout", {
    method: "POST",
    headers: authHeaders(accessToken),
  });
  check("status 204", r.status === 204, `status ${r.status}`);

  // ---------- 21. LOGIN após logout ----------
  console.log("\n[21] POST /auth/login - Novo login após logout");
  r = await request("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email: TEST_USER.email, password: TEST_USER.password }),
    noCookie: true,
  });
  check("status 200", r.status === 200, `status ${r.status}`);
  if (r.status === 200) {
    accessToken = r.data.accessToken;
    refreshCookie = captureCookie(r.setCookie);
  }

  // ---------- 22. PROFILE - escolaridade persistida ----------
  console.log("\n[22] GET /profile/me - Escolaridade persistida");
  r = await request("/profile/me", { headers: authHeaders(accessToken), noCookie: true });
  check("status 200", r.status === 200, `status ${r.status}`);
  check(
    "escolaridade salva como GRADUACAO",
    r.data.profile?.education === "GRADUACAO",
    String(r.data.profile?.education),
  );
  check("papel STUDENT persistido", r.data.profile?.roles?.includes("STUDENT"), r.data.profile?.roles?.join(", "));
  check("senha não exposta no perfil", r.data.profile?.passwordHash === undefined);

  // ---------- 23. PROFILE - atualização válida ----------
  console.log("\n[23] PATCH /profile/me - Atualizar perfil");
  const newPhone = `119${Math.floor(Math.random() * 90000000) + 10000000}`;
  r = await request("/profile/me", {
    method: "PATCH",
    headers: authHeaders(accessToken),
    body: JSON.stringify({ fullName: "Nome Atualizado Teste", phone: newPhone }),
    noCookie: true,
  });
  check("status 200", r.status === 200, `status ${r.status}`);

  // ---------- 24. PROFILE - nome inválido ----------
  console.log("\n[24] PATCH /profile/me - Nome inválido (deve falhar 400)");
  r = await request("/profile/me", {
    method: "PATCH",
    headers: authHeaders(accessToken),
    body: JSON.stringify({ fullName: "A" }),
    noCookie: true,
  });
  check("status 400", r.status === 400, `status ${r.status}`);

  // ---------- 25. PROFILE - troca de senha ----------
  console.log("\n[25] PATCH /profile/me/password - Mudança de senha válida");
  r = await request("/profile/me/password", {
    method: "PATCH",
    headers: authHeaders(accessToken),
    body: JSON.stringify({
      currentPassword: TEST_USER.password,
      newPassword: "NovaSenha@456",
      confirmNewPassword: "NovaSenha@456",
    }),
    noCookie: true,
  });
  check("status 204", r.status === 204, `status ${r.status}`);

  // ---------- 26. LOGIN com nova senha ----------
  console.log("\n[26] POST /auth/login - Login com nova senha");
  r = await request("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email: TEST_USER.email, password: "NovaSenha@456" }),
    noCookie: true,
  });
  check("status 200", r.status === 200, `status ${r.status}`);
  if (r.status === 200) {
    accessToken = r.data.accessToken;
    refreshCookie = captureCookie(r.setCookie);
  }

  // ---------- 27. Senha antiga inválida após troca ----------
  console.log("\n[27] POST /auth/login - Senha antiga (deve falhar 401)");
  r = await request("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email: TEST_USER.email, password: TEST_USER.password }),
    noCookie: true,
  });
  check("status 401", r.status === 401, `status ${r.status}`);

  // ---------- 28. DELETE /profile/me/account/deactivate - Desativar conta (soft delete) ----------
  console.log("\n[28] DELETE /profile/me/account/deactivate - Desativar conta (soft delete)");
  r = await request("/profile/me/account/deactivate", {
    method: "DELETE",
    headers: authHeaders(accessToken),
    noCookie: true,
  });
  check("status 204", r.status === 204, `status ${r.status}`);

  console.log("\n[29] POST /auth/login - Login após desativação (deve falhar 403)");
  r = await request("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email: TEST_USER.email, password: "NovaSenha@456" }),
    noCookie: true,
  });
  check("status 403", r.status === 403, `status ${r.status}`);
  check("código USER_INACTIVE", r.data.error === "USER_INACTIVE", r.data.error);

  // ---------- 30. HEALTH CHECK ----------
  console.log("\n[30] GET /health - Health check");
  r = await request("/health", { noCookie: true });
  check("status 200", r.status === 200, `status ${r.status}`);
  check("banco acessível", r.data.db === "up", r.data.db);

  console.log("\n" + "=".repeat(60));
  console.log(failures === 0 ? "TODOS OS TESTES DE AUTH PASSARAM" : `${failures} VERIFICAÇÃO(ÕES) FALHARAM`);
  console.log("=".repeat(60));

  if (failures > 0) {
    process.exitCode = 1;
  }
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
