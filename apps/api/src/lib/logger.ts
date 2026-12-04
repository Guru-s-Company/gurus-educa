import pino from "pino";
import { env } from "./env";

/**
 * Logger estruturado com Pino
 * - JSON em produção para agregação (ELK, Datadog, etc.)
 * - Pretty print em desenvolvimento
 * - Silencioso em testes para não poluir output
 */

const isDevelopment = env.NODE_ENV !== "production";
const isTest = env.NODE_ENV === "test";

const loggerOptions: pino.LoggerOptions = {
  level: isTest ? "silent" : env.LOG_LEVEL ?? (isDevelopment ? "debug" : "info"),
  // Redact sensitive fields
  redact: {
    paths: [
      "*.password",
      "*.passwordHash",
      "*.token",
      "*.refreshToken",
      "*.accessToken",
      "*.authorization",
      "*.cookie",
      "*.cpf",
      "req.headers.authorization",
      "req.headers.cookie",
      "res.headers['set-cookie']",
    ],
    censor: "[REDACTED]",
  },
  // Base context added to all logs
  base: {
    service: "gurus-educa-api",
    version: env.APP_VERSION ?? "1.0.0",
    environment: env.NODE_ENV,
  },
};

// Adiciona transport apenas em desenvolvimento (não em teste)
if (isDevelopment && !isTest) {
  loggerOptions.transport = {
    target: "pino-pretty",
    options: {
      colorize: true,
      translateTime: "HH:MM:ss Z",
      ignore: "pid,hostname",
    },
  };
}

export const logger = pino(loggerOptions);

/**
 * Cria logger filho com contexto adicional
 */
export function createChildLogger(context: Record<string, unknown>) {
  return logger.child(context);
}

/**
 * Middleware para logging de requests HTTP
 */
export function requestLogger() {
  return (req: any, res: any, next: any) => {
    const start = Date.now();
    const requestId = req.headers["x-request-id"] ?? crypto.randomUUID();

    // Adiciona requestId ao request para uso posterior
    req.requestId = requestId;

    // Log da request
    const childLogger = logger.child({
      requestId,
      method: req.method,
      url: req.url,
      ip: req.ip,
      userAgent: req.headers["user-agent"],
    });

    childLogger.info({ req }, "Incoming request");

    // Intercepta o final da response
    res.on("finish", () => {
      const duration = Date.now() - start;
      const logLevel = res.statusCode >= 500 ? "error" : res.statusCode >= 400 ? "warn" : "info";

      childLogger[logLevel](
        {
          res: {
            statusCode: res.statusCode,
            contentLength: res.getHeader("content-length"),
          },
          durationMs: duration,
        },
        "Request completed",
      );
    });

    next();
  };
}

/**
 * Helper para log de erros com contexto
 */
export function logError(err: Error, context?: Record<string, unknown>) {
  logger.error(
    {
      err: {
        name: err.name,
        message: err.message,
        stack: err.stack,
      },
      ...context,
    },
    "Application error",
  );
}

export default logger;