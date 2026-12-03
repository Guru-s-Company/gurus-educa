import type { Request } from "express";
import rateLimit from "express-rate-limit";
import { ipKeyGenerator } from "express-rate-limit";

const isTestOrDev = process.env.NODE_ENV !== "production";

/**
 * Wrapper para ipKeyGenerator que extrai o IP do Request
 * O ipKeyGenerator espera um IP string, mas o keyGenerator do express-rate-limit recebe Request
 */
function ipKeyGeneratorWrapper(req: Request): string {
  return ipKeyGenerator(req.ip ?? "unknown");
}

/**
 * Rate limiter global padrão
 * 100 requests por minuto por IP (produção)
 * Em desenvolvimento/teste: limite maior para permitir testes de integração
 */
export const globalRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: isTestOrDev ? 1000 : 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: "TOO_MANY_REQUESTS",
    message: "Muitas requisições. Tente novamente mais tarde.",
  },
  skip: (req) => req.path === "/health" || process.env.NODE_ENV === "test",
  keyGenerator: ipKeyGeneratorWrapper,
});

/**
 * Rate limiter estrito para autenticação
 * 10 requests por minuto por IP (produção)
 * Em desenvolvimento/teste: limite maior para permitir testes de integração
 */
export const authRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: isTestOrDev ? 200 : 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: "TOO_MANY_REQUESTS",
    message: "Muitas tentativas de login. Tente novamente em 1 minuto.",
  },
  keyGenerator: ipKeyGeneratorWrapper,
  // Skip em testes automatizados
  skip: (req) => process.env.NODE_ENV === "test",
});

/**
 * Rate limiter para endpoints de admin
 * 50 requests por minuto por usuário autenticado (produção)
 * Em desenvolvimento/teste: limite maior
 */
export const adminRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: isTestOrDev ? 500 : 50,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: "TOO_MANY_REQUESTS",
    message: "Muitas requisições admin. Tente novamente mais tarde.",
  },
  keyGenerator: (req) => req.user?.sub ?? ipKeyGeneratorWrapper(req),
  skip: (req) => process.env.NODE_ENV === "test",
});

/**
 * Rate limiter para upload de arquivos
 * 20 requests por minuto
 */
export const uploadRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: "TOO_MANY_REQUESTS",
    message: "Muitos uploads. Tente novamente mais tarde.",
  },
  keyGenerator: ipKeyGeneratorWrapper,
});

/**
 * Rate limiter personalizado por IP + rota
 */
export function createRateLimiter(options: {
  windowMs: number;
  limit: number;
  message?: { error: string; message: string };
  keyGenerator?: (req: Request) => string;
}) {
  return rateLimit({
    windowMs: options.windowMs,
    limit: options.limit,
    standardHeaders: true,
    legacyHeaders: false,
    message: options.message ?? {
      error: "TOO_MANY_REQUESTS",
      message: "Muitas requisições. Tente novamente mais tarde.",
    },
    keyGenerator: options.keyGenerator ?? ipKeyGeneratorWrapper,
  });
}