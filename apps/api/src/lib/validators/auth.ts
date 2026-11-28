import { z } from "zod/v4";
import { EDUCATION_VALUES } from "../education";

/**
 * Normaliza documentos removendo tudo que não for dígito.
 */
const onlyDigits = (value: string): string => value.replace(/\D/g, "");

/**
 * Schema para registro de usuário.
 * Valida: email único, senha forte, CPF, telefone, nome e escolaridade.
 * Normaliza email e documentos antes das validações de formato.
 */
export const registerSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email("Email inválido")),
  password: z
    .string("Senha é obrigatória")
    .min(8, "Senha deve ter pelo menos 8 caracteres")
    .max(128, "Senha deve ter no máximo 128 caracteres")
    .regex(/[A-Z]/, "Senha deve conter pelo menos uma letra maiúscula")
    .regex(/[a-z]/, "Senha deve conter pelo menos uma letra minúscula")
    .regex(/[0-9]/, "Senha deve conter pelo menos um número")
    .regex(/[^A-Za-z0-9]/, "Senha deve conter pelo menos um caractere especial"),
  confirmPassword: z.string("Confirmação de senha é obrigatória"),
  fullName: z
    .string("Nome completo é obrigatório")
    .trim()
    .min(2, "Nome deve ter pelo menos 2 caracteres")
    .max(120, "Nome deve ter no máximo 120 caracteres")
    .regex(/^[\p{L}\s'-]+$/u, "Nome contém caracteres inválidos"),
  cpf: z
    .string("CPF é obrigatório")
    .transform(onlyDigits)
    .pipe(z.string().regex(/^\d{11}$/, "CPF deve conter 11 dígitos")),
  phone: z
    .string("Telefone é obrigatório")
    .transform(onlyDigits)
    .pipe(
      z
        .string()
        .regex(/^\d{10,11}$/, "Telefone deve conter DDD + número (10 ou 11 dígitos)"),
    ),
  education: z.enum(EDUCATION_VALUES, "Escolaridade inválida"),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Senhas não coincidem",
  path: ["confirmPassword"],
});

/**
 * Schema para login.
 */
export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email("Email inválido")),
  password: z.string("Senha é obrigatória").min(1, "Senha é obrigatória"),
});

/**
 * Schema para refresh token.
 * O token chega pelo cookie HttpOnly, não pelo corpo da requisição.
 */
export const refreshSchema = z.object({});

/**
 * Schema para logout.
 * O token chega pelo cookie HttpOnly, não pelo corpo da requisição.
 */
export const logoutSchema = z.object({});

// Tipos inferidos dos schemas
export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type RefreshInput = z.infer<typeof refreshSchema>;
export type LogoutInput = z.infer<typeof logoutSchema>;
