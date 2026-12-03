/**
 * Testes da Fase 5 - Perfil, Avatar, Notificações, Privacidade, Exclusão de Conta
 * Executa contra a API rodando em http://localhost:3333
 * Rode com: node tests/phase5.test.mjs
 */

import { randomUUID } from "crypto";

const BASE = "http://localhost:3333";

let accessToken = "";
let refreshToken = "";
let userId = 0;
let registeredEmail = "";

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
  const testEmail = `phase5_${randomUUID().slice(0, 8)}@guru.com`;
  const testUser = {
    email: testEmail,
    password: "Senha@123",
    confirmPassword: "Senha@123",
    fullName: "Usuario Fase Cinco",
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
    registeredEmail = testEmail;  // Store the actual registered email
    console.log(`  Usuário criado/logado: ${userId} (${testEmail})`);
    return true;
  }
  console.log("  ❌ Falha no setup de auth");
  return false;
}

function getProfileData(responseData) {
  // API retorna { profile: {...} } ou { user: {...} } no login/register
  return responseData.profile ?? responseData.user ?? responseData;
}

function getPrefsData(responseData) {
  // API retorna { preferences: {...} }
  return responseData.preferences ?? responseData;
}

function getPrivacyData(responseData) {
  // API retorna { settings: {...} }
  return responseData.settings ?? responseData;
}

async function run() {
  console.log("=".repeat(60));
  console.log("TESTES FASE 5 - PERFIL, AVATAR, NOTIFICAÇÕES, PRIVACIDADE");
  console.log("=".repeat(60));

  if (!(await setupAuth())) return;

  // ============================================================
  // PROFILE BÁSICO
  // ============================================================
  console.log("\n--- PERFIL BÁSICO ---");

  // 1. GET /profile/me - perfil do usuário autenticado
  console.log("\n[1] GET /profile/me - Meu perfil");
  let r = await request("/profile/me");
  expectStatus("Meu perfil", r.status, 200, r.data);
  const profile = getProfileData(r.data);
  console.log(`  Name: ${profile.name}, Email: ${profile.email}`);
  console.log(`  Education: ${profile.education}, Roles: ${profile.roles?.join(", ")}`);
  console.log(`  Phone: ${profile.phone}, Timezone: ${profile.timezone}`);
  console.log(`  PasswordHash exposto: ${profile.passwordHash !== undefined ? "❌ SIM" : "✅ NÃO"}`);

  // 2. PATCH /profile/me - atualizar perfil básico
  console.log("\n[2] PATCH /profile/me - Atualizar perfil básico");
  const newPhone = `119${Math.floor(Math.random() * 90000000) + 10000000}`;
  r = await request("/profile/me", {
    method: "PATCH",
    body: JSON.stringify({ fullName: "Nome Atualizado Teste", phone: newPhone }),
  });
  expectStatus("Atualizar perfil", r.status, 200, r.data);
  const updatedProfile = getProfileData(r.data);
  console.log(`  Novo nome: ${updatedProfile.name}, Novo phone: ${updatedProfile.phone}`);

  // 3. PATCH /profile/me - atualizar escolaridade
  console.log("\n[3] PATCH /profile/me - Atualizar escolaridade");
  r = await request("/profile/me", {
    method: "PATCH",
    body: JSON.stringify({ education: "pos-graduacao" }),
  });
  expectStatus("Atualizar escolaridade", r.status, 200, r.data);
  console.log(`  Escolaridade: ${getProfileData(r.data).education}`);

  // 4. PATCH /profile/me - atualizar timezone e language
  console.log("\n[4] PATCH /profile/me - Atualizar timezone e language");
  r = await request("/profile/me", {
    method: "PATCH",
    body: JSON.stringify({ timezone: "America/Sao_Paulo", language: "pt-BR" }),
  });
  expectStatus("Atualizar timezone/language", r.status, 200, r.data);
  const tzProfile = getProfileData(r.data);
  console.log(`  Timezone: ${tzProfile.timezone}, Language: ${tzProfile.language}`);

  // 5. Validação: nome muito curto
  console.log("\n[5] PATCH /profile/me - Nome muito curto (deve falhar 400)");
  r = await request("/profile/me", {
    method: "PATCH",
    body: JSON.stringify({ fullName: "A" }),
  });
  expectStatus("Nome inválido", r.status, 400, r.data);

  // 6. Validação: telefone inválido
  console.log("\n[6] PATCH /profile/me - Telefone inválido (deve falhar 400)");
  r = await request("/profile/me", {
    method: "PATCH",
    body: JSON.stringify({ phone: "123" }),
  });
  expectStatus("Telefone inválido", r.status, 400, r.data);

  // ============================================================
  // ALTERAÇÃO DE SENHA
  // ============================================================
  console.log("\n--- ALTERAÇÃO DE SENHA ---");

  // 7. PATCH /profile/me/password - mudança de senha válida (retorna 204)
  console.log("\n[7] PATCH /profile/me/password - Mudança de senha válida");
  r = await request("/profile/me/password", {
    method: "PATCH",
    body: JSON.stringify({
      currentPassword: "Senha@123",
      newPassword: "NovaSenha@456",
      confirmNewPassword: "NovaSenha@456",
    }),
  });
  expectStatus("Mudar senha", r.status, 204, r.data);

  // 8. Login com nova senha
  console.log("\n[8] POST /auth/login - Login com nova senha");
  r = await request("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email: registeredEmail, password: "NovaSenha@456" }),
  });
  expectStatus("Login nova senha", r.status, 200, r.data);
  if (r.status === 200) {
    accessToken = r.data.accessToken;
    refreshToken = r.data.refreshToken;
  }

  // 9. Senha antiga deve falhar
  console.log("\n[9] POST /auth/login - Senha antiga (deve falhar 401)");
  r = await request("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email: `phase5_${userId}@guru.com`, password: "Senha@123" }),
  });
  expectStatus("Senha antiga inválida", r.status, 401, r.data);

  // 10. Validação: senha atual incorreta (retorna 403)
  console.log("\n[10] PATCH /profile/me/password - Senha atual incorreta (deve falhar 403)");
  r = await request("/profile/me/password", {
    method: "PATCH",
    body: JSON.stringify({
      currentPassword: "SenhaErrada@123",
      newPassword: "OutraSenha@789",
      confirmNewPassword: "OutraSenha@789",
    }),
  });
  expectStatus("Senha atual incorreta", r.status, 403, r.data);

  // 11. Validação: senhas não coincidem
  console.log("\n[11] PATCH /profile/me/password - Senhas não coincidem (deve falhar 400)");
  r = await request("/profile/me/password", {
    method: "PATCH",
    body: JSON.stringify({
      currentPassword: "NovaSenha@456",
      newPassword: "Senha@123",
      confirmNewPassword: "Diferente@456",
    }),
  });
  expectStatus("Senhas não coincidem", r.status, 400, r.data);

  // 12. Validação: nova senha fraca
  console.log("\n[12] PATCH /profile/me/password - Nova senha fraca (deve falhar 400)");
  r = await request("/profile/me/password", {
    method: "PATCH",
    body: JSON.stringify({
      currentPassword: "NovaSenha@456",
      newPassword: "123",
      confirmNewPassword: "123",
    }),
  });
  expectStatus("Nova senha fraca", r.status, 400, r.data);

  // ============================================================
  // AVATAR
  // ============================================================
  console.log("\n--- AVATAR ---");

  // 13. POST /profile/me/avatar/presign - presigned URL para upload
  console.log("\n[13] POST /profile/me/avatar/presign - Presigned URL para avatar");
  r = await request("/profile/me/avatar/presign", {
    method: "POST",
    body: JSON.stringify({
      originalName: "avatar.jpg",
      mimeType: "image/jpeg",
      sizeBytes: 1024 * 500, // 500KB
    }),
  });
  expectStatus("Presigned URL avatar", r.status, 201, r.data);
  if (r.status === 201) {
    console.log(`  Upload URL: ${r.data.uploadUrl?.slice(0, 50)}...`);
    console.log(`  Key: ${r.data.key}`);
  }

  // 14. Validação: arquivo muito grande (>5MB)
  console.log("\n[14] POST /profile/me/avatar/presign - Arquivo > 5MB (deve falhar 400)");
  r = await request("/profile/me/avatar/presign", {
    method: "POST",
    body: JSON.stringify({
      originalName: "avatar.jpg",
      mimeType: "image/jpeg",
      sizeBytes: 10 * 1024 * 1024, // 10MB
    }),
  });
  expectStatus("Arquivo muito grande", r.status, 400, r.data);

  // 15. Validação: tipo MIME inválido
  console.log("\n[15] POST /profile/me/avatar/presign - Tipo MIME inválido (deve falhar 400)");
  r = await request("/profile/me/avatar/presign", {
    method: "POST",
    body: JSON.stringify({
      originalName: "avatar.exe",
      mimeType: "application/x-executable",
      sizeBytes: 1024,
    }),
  });
  expectStatus("MIME inválido", r.status, 400, r.data);

  // 16. POST /profile/me/avatar - confirmar upload
  console.log("\n[16] POST /profile/me/avatar - Confirmar upload do avatar");
  r = await request("/profile/me/avatar", {
    method: "POST",
    body: JSON.stringify({ storageKey: "avatars/test-key.jpg" }),
  });
  console.log(`  Status: ${r.status} (200 se sucesso, 404 se S3 não configurado)`);

  // 17. DELETE /profile/me/avatar - remover avatar
  console.log("\n[17] DELETE /profile/me/avatar - Remover avatar");
  r = await request("/profile/me/avatar", {
    method: "DELETE",
  });
  expectStatus("Remover avatar", r.status, 200, r.data);

  // ============================================================
  // NOTIFICATION PREFERENCES
  // ============================================================
  console.log("\n--- PREFERÊNCIAS DE NOTIFICAÇÃO ---");

  // 18. GET /profile/me/notifications - obter preferências (defaults)
  console.log("\n[18] GET /profile/me/notifications - Preferências (defaults)");
  r = await request("/profile/me/notifications");
  expectStatus("Obter preferências", r.status, 200, r.data);
  const prefs = getPrefsData(r.data);
  console.log(`  emailOnMessage: ${prefs.emailOnMessage}`);
  console.log(`  pushOnMessage: ${prefs.pushOnMessage}`);

  // 19. PATCH /profile/me/notifications - atualizar preferências de email
  console.log("\n[19] PATCH /profile/me/notifications - Atualizar preferências email");
  r = await request("/profile/me/notifications", {
    method: "PATCH",
    body: JSON.stringify({ emailOnMessage: false, emailOnMention: true }),
  });
  expectStatus("Atualizar preferências email", r.status, 200, r.data);
  const updatedPrefs = getPrefsData(r.data);
  console.log(`  emailOnMessage: ${updatedPrefs.emailOnMessage}, emailOnMention: ${updatedPrefs.emailOnMention}`);

  // 20. PATCH /profile/me/notifications - atualizar preferências de push
  console.log("\n[20] PATCH /profile/me/notifications - Atualizar preferências push");
  r = await request("/profile/me/notifications", {
    method: "PATCH",
    body: JSON.stringify({ pushOnMessage: false, pushOnGrade: true }),
  });
  expectStatus("Atualizar preferências push", r.status, 200, r.data);
  const pushPrefs = getPrefsData(r.data);
  console.log(`  pushOnMessage: ${pushPrefs.pushOnMessage}, pushOnGrade: ${pushPrefs.pushOnGrade}`);

  // 21. PATCH /profile/me/notifications - atualização parcial
  console.log("\n[21] PATCH /profile/me/notifications - Atualização parcial");
  r = await request("/profile/me/notifications", {
    method: "PATCH",
    body: JSON.stringify({ emailWeeklyDigest: true }),
  });
  expectStatus("Atualização parcial", r.status, 200, r.data);
  console.log(`  emailWeeklyDigest: ${getPrefsData(r.data).emailWeeklyDigest}`);

  // ============================================================
  // PRIVACY SETTINGS
  // ============================================================
  console.log("\n--- CONFIGURAÇÕES DE PRIVACIDADE ---");

  // 22. GET /profile/me/privacy - obter configurações (defaults)
  console.log("\n[22] GET /profile/me/privacy - Privacidade (defaults)");
  r = await request("/profile/me/privacy");
  expectStatus("Obter privacidade", r.status, 200, r.data);
  const privacy = getPrivacyData(r.data);
  console.log(`  profileVisibility: ${privacy.profileVisibility}`);
  console.log(`  allowDirectMessages: ${privacy.allowDirectMessages}`);
  console.log(`  showInDirectory: ${privacy.showInDirectory}`);

  // 23. PATCH /profile/me/privacy - atualizar visibilidade do perfil
  console.log("\n[23] PATCH /profile/me/privacy - Atualizar visibilidade");
  r = await request("/profile/me/privacy", {
    method: "PATCH",
    body: JSON.stringify({ profileVisibility: "organization", showEmail: true }),
  });
  expectStatus("Atualizar visibilidade", r.status, 200, r.data);
  const updatedPrivacy = getPrivacyData(r.data);
  console.log(`  profileVisibility: ${updatedPrivacy.profileVisibility}, showEmail: ${updatedPrivacy.showEmail}`);

  // 24. PATCH /profile/me/privacy - atualizar configurações de DM
  console.log("\n[24] PATCH /profile/me/privacy - Atualizar DM settings");
  r = await request("/profile/me/privacy", {
    method: "PATCH",
    body: JSON.stringify({ allowDirectMessages: "none" }),
  });
  expectStatus("Atualizar DM settings", r.status, 200, r.data);
  console.log(`  allowDirectMessages: ${getPrivacyData(r.data).allowDirectMessages}`);

  // 25. PATCH /profile/me/privacy - atualização parcial
  console.log("\n[25] PATCH /profile/me/privacy - Atualização parcial");
  r = await request("/profile/me/privacy", {
    method: "PATCH",
    body: JSON.stringify({ showOnlineStatus: false }),
  });
  expectStatus("Atualização parcial privacidade", r.status, 200, r.data);
  console.log(`  showOnlineStatus: ${getPrivacyData(r.data).showOnlineStatus}`);

  // ============================================================
  // EXCLUSÃO DE CONTA
  // ============================================================
  console.log("\n--- EXCLUSÃO DE CONTA ---");

  // 26. DELETE /profile/me/account/deactivate - desativar conta (soft delete) - retorna 204
  console.log("\n[26] DELETE /profile/me/account/deactivate - Desativar conta (soft delete)");
  r = await request("/profile/me/account/deactivate", {
    method: "DELETE",
  });
  expectStatus("Desativar conta", r.status, 204, r.data);

  // 27. Login após desativação deve falhar com 403 USER_INACTIVE
  console.log("\n[27] POST /auth/login - Login após desativação (deve falhar 403 USER_INACTIVE)");
  r = await request("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email: registeredEmail, password: "NovaSenha@456" }),
  });
  expectStatus("Login após desativação", r.status, 403, r.data);
  console.log(`  Error: ${r.data.error}`);

  // 28. DELETE /profile/me/account - exclusão definitiva (precisa reativar primeiro)
  console.log("\n[28] DELETE /profile/me/account - Exclusão definitiva (precisa usuário ativo)");
  console.log("  Pulando - conta atual está desativada");

  console.log("\n" + "=".repeat(60));
  console.log("TESTES FASE 5 CONCLUÍDOS");
  console.log("=".repeat(60));
}

run().catch(console.error);