import type { CookieOptions, Response } from "express";

/**
 * Nome do cookie que carrega o refresh token.
 * O token vive apenas no cookie HttpOnly: o JavaScript da aplicação nunca o lê.
 */
export const REFRESH_TOKEN_COOKIE = "refreshToken";

/**
 * Validade do refresh token: 7 dias (deve acompanhar a expiração do JWT).
 */
export const REFRESH_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;

type SameSite = "lax" | "strict" | "none";

/**
 * Opções do cookie de refresh token.
 * - httpOnly: impede leitura via document.cookie.
 * - secure: obrigatório em produção (HTTPS).
 * - sameSite: configurável por ambiente (COOKIE_SAMESITE) para origens diferentes.
 * - path: restrito a /auth, limitando o envio do token a rotas de sessão.
 */
function buildCookieOptions(): CookieOptions {
  const sameSite = (process.env.COOKIE_SAMESITE ?? "lax") as SameSite;

  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite,
    path: "/auth",
    maxAge: REFRESH_TOKEN_TTL_MS,
  };
}

/**
 * Grava o refresh token no cookie HttpOnly da resposta.
 */
export function setRefreshTokenCookie(res: Response, token: string): void {
  res.cookie(REFRESH_TOKEN_COOKIE, token, buildCookieOptions());
}

/**
 * Remove o cookie de refresh token da resposta.
 */
export function clearRefreshTokenCookie(res: Response): void {
  const { maxAge, ...options } = buildCookieOptions();
  res.clearCookie(REFRESH_TOKEN_COOKIE, options);
}

/**
 * Lê o refresh token enviado pelo cliente.
 */
export function readRefreshToken(cookies: unknown): string | undefined {
  if (!cookies || typeof cookies !== "object") return undefined;

  const value = (cookies as Record<string, unknown>)[REFRESH_TOKEN_COOKIE];
  return typeof value === "string" && value.length > 0 ? value : undefined;
}
