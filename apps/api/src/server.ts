import "dotenv/config";
import { createServer } from "node:http";
import { pathToFileURL } from "node:url";
import express, { type Request, type Response, type NextFunction } from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { prisma } from "./lib/prisma";
import authRoutes from "./routes/auth";
import profileRoutes from "./routes/profile";
import classRoutes from "./routes/classes";
import subjectRoutes from "./routes/subjects";
import contentRoutes from "./routes/contents";
import activityRoutes from "./routes/activities";
import submissionRoutes from "./routes/submissions";
import attendanceRoutes from "./routes/attendance";
import organizationRoutes from "./routes/organizations";
import projectRoutes from "./routes/projects";
import directRoutes from "./routes/directs";
import adminRoutes from "./routes/admin";
import docsRoutes from "./routes/docs";
import { AuthError } from "./services/auth.service";
import { AppError, isAppError } from "./lib/errors";
import { requireAuth } from "./middlewares/auth";
import { globalRateLimiter, authRateLimiter, adminRateLimiter } from "./middlewares/rateLimiter";
import { logger, requestLogger } from "./lib/logger";
import { metricsMiddleware, metricsEndpoint } from "./lib/metrics";
import { attachCallSignaling } from "./realtime/callSignaling";

export const app = express();

/**
 * Origens permitidas, configuradas por ambiente.
 * Exemplo: CORS_ORIGINS="http://localhost:5173,https://gurus-educa.pages.dev"
 */
const allowedOrigins = (process.env.CORS_ORIGINS ?? "http://localhost:5173")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

// CORS com origens configuráveis e credenciais (necessário para o cookie de sessão).
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
        return;
      }
      callback(new Error("Origem não permitida pelo CORS"));
    },
    credentials: true,
  }),
);

// Leitura dos cookies (refresh token HttpOnly).
app.use(cookieParser());
app.use(express.json());

// Structured logging com Pino
app.use(requestLogger());

// Métricas Prometheus
app.use(metricsMiddleware());

// Rate limiting global (pula em testes para evitar timeout)
if (process.env.NODE_ENV !== "test") {
  app.use(globalRateLimiter);
}

// Request logging (desenvolvimento) - fallback para console se não usar Pino
if (process.env.NODE_ENV !== "production") {
  app.use((req, _res, next) => {
    console.log(`${new Date().toISOString()} ${req.method} ${req.path}`);
    next();
  });
}

// Health check (público)
app.get("/health", async (_req, res) => {
  await prisma.$queryRaw`SELECT 1`;
  res.json({ status: "ok", db: "up" });
});

// Métricas Prometheus (público para scraping)
app.get("/metrics", metricsEndpoint);

// Rotas de autenticação (rate limiting estrito)
app.use("/auth", authRateLimiter, authRoutes);

// Rotas de perfil
app.use("/profile", profileRoutes);

// ============================================================
// FASE 1: GESTÃO ACADÊMICA
// ============================================================

// Turmas
app.use("/classes", classRoutes);

// Matérias (catálogo + associação turma-matéria)
app.use("/subjects", subjectRoutes);

// Conteúdos educacionais
app.use("/contents", contentRoutes);

// Atividades
app.use("/activities", activityRoutes);

// Entregas
app.use("/submissions", submissionRoutes);

// Presença
app.use("/attendance", attendanceRoutes);

// ============================================================
// FASE 2: ORGANIZAÇÕES, CANAIS E MENSAGENS
// ============================================================
// Todas as rotas de channels e messages estão aninhadas em /organizations/:id/...
// Exceto /messages/recent que é flat (agrega múltiplas orgs)
app.use("/organizations", organizationRoutes);

// ============================================================
// FASE 3: PROJETOS E PORTFÓLIO
// ============================================================
app.use("/projects", projectRoutes);

// ============================================================
// FASE 4: DIRECT MESSAGES
// ============================================================
app.use("/conversations", directRoutes);

// ============================================================
// FASE 6: ADMIN
// ============================================================
app.use("/admin", adminRateLimiter, adminRoutes);

// ============================================================
// DOCUMENTAÇÃO (Swagger UI)
// ============================================================
app.use("/docs", docsRoutes);

// Exemplo de rota protegida (para teste)
app.get("/auth/protected", requireAuth, (req: Request, res: Response) => {
  res.json({ message: "Rota protegida funcionando!", user: req.user });
});

// Global error handler
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error("Error:", err);

  // Erros de domínio da aplicação (AppError e subclasses)
  if (isAppError(err)) {
    res.status(err.statusCode).json({
      error: err.code,
      message: err.message,
      details: err.details,
    });
    return;
  }

  // Erros de autenticação legados
  if (err instanceof AuthError) {
    res.status(err.statusCode).json({
      error: err.code,
      message: err.message,
    });
    return;
  }

  // Erros de validação Zod (fallback)
  if (err.name === "ZodError") {
    res.status(400).json({
      error: "VALIDATION_ERROR",
      message: "Dados de entrada inválidos",
    });
    return;
  }

  // Erros de Prisma (unique constraint, etc.)
  if (err.name === "PrismaClientKnownRequestError") {
    const prismaErr = err as any;
    if (prismaErr.code === "P2002") {
      const field = prismaErr.meta?.target?.[0] ?? "campo";
      res.status(409).json({
        error: "CONFLICT",
        message: `${field} já cadastrado`,
      });
      return;
    }
  }

  // Erro genérico
  res.status(500).json({
    error: "INTERNAL_ERROR",
    message: process.env.NODE_ENV === "production"
      ? "Erro interno do servidor"
      : err.message,
  });
});

// 404 handler
app.use((_req, res) => {
  res.status(404).json({ error: "NOT_FOUND", message: "Rota não encontrada" });
});

const port = Number(process.env.PORT ?? 3333);
const httpServer = createServer(app);

if (process.env.NODE_ENV !== "test") {
  attachCallSignaling(httpServer);
}

// Só inicia o servidor se não estiver em ambiente de teste
if (
  process.env.NODE_ENV !== "test" &&
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  httpServer.listen(port, () => {
    console.log(`API rodando em http://localhost:${port}`);
    console.log(`Health check: http://localhost:${port}/health`);
    console.log(`Auth routes: http://localhost:${port}/auth/*`);
    console.log(`Profile routes: http://localhost:${port}/profile/*`);
    console.log(`Classes routes: http://localhost:${port}/classes/*`);
    console.log(`Subjects routes: http://localhost:${port}/subjects/*`);
    console.log(`Contents routes: http://localhost:${port}/contents/*`);
    console.log(`Activities routes: http://localhost:${port}/activities/*`);
    console.log(`Submissions routes: http://localhost:${port}/submissions/*`);
    console.log(`Attendance routes: http://localhost:${port}/attendance/*`);
    console.log(`Organizations routes: http://localhost:${port}/organizations/*`);
    console.log(`Projects routes: http://localhost:${port}/projects/*`);
    console.log(`Direct Messages routes: http://localhost:${port}/conversations/*`);
    console.log(`Admin routes: http://localhost:${port}/admin/*`);
    console.log(`Documentation (Swagger UI): http://localhost:${port}/docs`);
    console.log(`OpenAPI JSON: http://localhost:${port}/docs/json`);
    console.log(`OpenAPI YAML: http://localhost:${port}/docs.yaml`);
    console.log(`Metrics (Prometheus): http://localhost:${port}/metrics`);
  });
}