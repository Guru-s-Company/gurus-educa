/**
 * Validação e tipagem de variáveis de ambiente
 * Centraliza todas as configs do projeto
 */

const requiredEnvVars = [
  "DATABASE_URL",
  "JWT_ACCESS_SECRET",
  "JWT_REFRESH_SECRET",
  "COOKIE_SECRET",
] as const;

const optionalEnvVars = [
  "NODE_ENV",
  "PORT",
  "CORS_ORIGINS",
  "LOG_LEVEL",
  "APP_VERSION",
  "LIVEKIT_URL",
  "LIVEKIT_API_KEY",
  "LIVEKIT_API_SECRET",
  "LIVEKIT_WEBHOOK_SECRET",
  "SOCKET_IO_PATH",
  "REDIS_URL",
] as const;

type RequiredEnvVar = (typeof requiredEnvVars)[number];
type OptionalEnvVar = (typeof optionalEnvVars)[number];

/**
 * Valida se todas as variáveis obrigatórias estão definidas
 * Pula validação em ambiente de teste (variáveis são definidas no setup)
 */
function validateEnv(): void {
  // Em teste, não valida - as variáveis são mockadas no setup
  if (process.env.NODE_ENV === "test") {
    return;
  }

  const missing = requiredEnvVars.filter((key) => !process.env[key]);
  if (missing.length > 0) {
    throw new Error(`Variáveis de ambiente obrigatórias ausentes: ${missing.join(", ")}`);
  }
}

// Valida no carregamento
validateEnv();

/**
 * Objeto tipado com todas as variáveis de ambiente
 */
export const env = {
  // Obrigatórias
  DATABASE_URL: process.env.DATABASE_URL!,
  JWT_ACCESS_SECRET: process.env.JWT_ACCESS_SECRET!,
  JWT_REFRESH_SECRET: process.env.JWT_REFRESH_SECRET!,
  COOKIE_SECRET: process.env.COOKIE_SECRET!,

  // Opcionais com defaults
  NODE_ENV: (process.env.NODE_ENV as "development" | "production" | "test") ?? "development",
  PORT: Number(process.env.PORT ?? 3333),
  CORS_ORIGINS: process.env.CORS_ORIGINS ?? "http://localhost:5173",
  LOG_LEVEL: process.env.LOG_LEVEL ?? "info",
  APP_VERSION: process.env.APP_VERSION ?? "1.0.0",

  // LiveKit
  LIVEKIT_URL: process.env.LIVEKIT_URL,
  LIVEKIT_API_KEY: process.env.LIVEKIT_API_KEY,
  LIVEKIT_API_SECRET: process.env.LIVEKIT_API_SECRET,
  LIVEKIT_WEBHOOK_SECRET: process.env.LIVEKIT_WEBHOOK_SECRET,

  // Socket.IO
  SOCKET_IO_PATH: process.env.SOCKET_IO_PATH ?? "/socket.io",
  REDIS_URL: process.env.REDIS_URL,

  // Helpers
  isDevelopment: process.env.NODE_ENV !== "production",
  isTest: process.env.NODE_ENV === "test",
} as const;

export type Env = typeof env;