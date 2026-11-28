/**
 * @file Validação dos formulários de autenticação.
 * A validação do frontend serve para dar feedback rápido; a API continua
 * sendo a autoridade final e devolve os erros por campo.
 */

/**
 * Requisitos de senha. Espelham o contrato de `registerSchema` na API.
 */
export const PASSWORD_RULES = [
  { id: "length", label: "Pelo menos 8 caracteres", test: (value) => value.length >= 8 },
  { id: "upper", label: "Uma letra maiúscula", test: (value) => /[A-Z]/.test(value) },
  { id: "lower", label: "Uma letra minúscula", test: (value) => /[a-z]/.test(value) },
  { id: "number", label: "Um número", test: (value) => /[0-9]/.test(value) },
  { id: "special", label: "Um caractere especial", test: (value) => /[^A-Za-z0-9]/.test(value) },
];

/**
 * Mantém apenas dígitos.
 * @param {string} value
 * @returns {string}
 */
export function onlyDigits(value) {
  return (value || "").replace(/\D/g, "");
}

/**
 * Formata o CPF como 000.000.000-00 enquanto o usuário digita.
 * @param {string} value
 * @returns {string}
 */
export function formatCpf(value) {
  const digits = onlyDigits(value).slice(0, 11);

  if (digits.length <= 3) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 3)}.${digits.slice(3)}`;
  if (digits.length <= 9) return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`;

  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
}

/**
 * Formata o celular como (00) 00000-9999 / (00) 0000-9999.
 * @param {string} value
 * @returns {string}
 */
export function formatPhone(value) {
  const digits = onlyDigits(value).slice(0, 11);

  if (digits.length <= 2) return digits.length ? `(${digits}` : "";
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;

  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

/**
 * @param {string} value
 * @returns {string|null} Mensagem de erro ou null quando válido.
 */
export function validateEmail(value) {
  if (!value || !value.trim()) return "Email é obrigatório";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim())) return "Email inválido";
  return null;
}

/**
 * @param {string} value
 * @returns {string|null} Mensagem de erro ou null quando válida.
 */
export function validatePassword(value) {
  if (!value) return "Senha é obrigatória";
  if (value.length > 128) return "Senha deve ter no máximo 128 caracteres";

  const failed = PASSWORD_RULES.filter((rule) => !rule.test(value));
  if (failed.length > 0) {
    return "Senha deve atender a todos os requisitos";
  }

  return null;
}

/**
 * @param {string} value
 * @param {string} otherValue
 * @returns {string|null}
 */
export function validatePasswordConfirmation(value, otherValue) {
  if (!value) return "Confirme sua senha";
  if (value !== otherValue) return "Senhas não coincidem";
  return null;
}

/**
 * @param {string} value
 * @returns {string|null}
 */
export function validateFullName(value) {
  const name = (value || "").trim();

  if (!name) return "Nome completo é obrigatório";
  if (name.length < 2) return "Nome deve ter pelo menos 2 caracteres";
  if (name.length > 120) return "Nome deve ter no máximo 120 caracteres";
  if (!/^[\p{L}\s'-]+$/u.test(name)) return "Nome contém caracteres inválidos";

  return null;
}

/**
 * @param {string} value
 * @returns {string|null}
 */
export function validateCpf(value) {
  const digits = onlyDigits(value);

  if (!digits) return "CPF é obrigatório";
  if (digits.length !== 11) return "CPF deve conter 11 dígitos";

  return null;
}

/**
 * @param {string} value
 * @returns {string|null}
 */
export function validatePhone(value) {
  const digits = onlyDigits(value);

  if (!digits) return "Celular é obrigatório";
  if (digits.length < 10 || digits.length > 11) {
    return "Celular deve conter DDD + número (10 ou 11 dígitos)";
  }

  return null;
}

/**
 * Valida a primeira etapa do cadastro (credenciais).
 * @param {{email: string, password: string, confirmPassword: string}} values
 * @returns {Object} Objeto com mensagens por campo.
 */
export function validateCredentialsStep(values) {
  const errors = {};

  const emailError = validateEmail(values.email);
  if (emailError) errors.email = emailError;

  const passwordError = validatePassword(values.password);
  if (passwordError) errors.password = passwordError;

  const confirmationError = validatePasswordConfirmation(values.confirmPassword, values.password);
  if (confirmationError) errors.confirmPassword = confirmationError;

  return errors;
}

/**
 * Valida a segunda etapa do cadastro (informações pessoais).
 * @param {{fullName: string, cpf: string, phone: string, education: string}} values
 * @returns {Object} Objeto com mensagens por campo.
 */
export function validatePersonalStep(values) {
  const errors = {};

  const nameError = validateFullName(values.fullName);
  if (nameError) errors.fullName = nameError;

  const cpfError = validateCpf(values.cpf);
  if (cpfError) errors.cpf = cpfError;

  const phoneError = validatePhone(values.phone);
  if (phoneError) errors.phone = phoneError;

  if (!values.education) errors.education = "Selecione sua escolaridade";

  return errors;
}

/**
 * Valida o formulário de login.
 * @param {{email: string, password: string}} values
 * @returns {Object} Objeto com mensagens por campo.
 */
export function validateLoginForm(values) {
  const errors = {};

  const emailError = validateEmail(values.email);
  if (emailError) errors.email = emailError;

  if (!values.password) errors.password = "Senha é obrigatória";

  return errors;
}

/**
 * Converte os detalhes de validação devolvidos pela API em erros por campo.
 * @param {unknown} details
 * @returns {Object}
 */
export function mapApiFieldErrors(details) {
  if (!Array.isArray(details)) return {};

  return details.reduce((errors, detail) => {
    const path = detail?.path;
    const message = detail?.message;

    if (typeof path === "string" && message) {
      errors[path] = message;
    }

    return errors;
  }, {});
}
