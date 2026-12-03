import client, { Counter, Histogram, Gauge, Registry } from "prom-client";

/**
 * Métricas Prometheus para observabilidade
 * Exposição em /metrics para scraping pelo Prometheus
 */

// Cria registry customizado
export const metricsRegistry = new Registry();

// Adiciona métricas padrão do Node.js (memória, CPU, event loop, etc.)
client.collectDefaultMetrics({ register: metricsRegistry, prefix: "node_" });

// ============================================================
// MÉTRICAS DE HTTP
// ============================================================

export const httpRequestsTotal = new Counter({
  name: "http_requests_total",
  help: "Total number of HTTP requests",
  labelNames: ["method", "route", "status_code"],
  registers: [metricsRegistry],
});

export const httpRequestDuration = new Histogram({
  name: "http_request_duration_seconds",
  help: "Duration of HTTP requests in seconds",
  labelNames: ["method", "route", "status_code"],
  buckets: [0.01, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10],
  registers: [metricsRegistry],
});

export const httpRequestsInFlight = new Gauge({
  name: "http_requests_in_flight",
  help: "Number of HTTP requests currently being processed",
  labelNames: ["method", "route"],
  registers: [metricsRegistry],
});

// ============================================================
// MÉTRICAS DE AUTENTICAÇÃO
// ============================================================

export const authAttemptsTotal = new Counter({
  name: "auth_attempts_total",
  help: "Total number of authentication attempts",
  labelNames: ["type", "result"], // type: login, register, refresh; result: success, failure
  registers: [metricsRegistry],
});

export const activeSessions = new Gauge({
  name: "auth_active_sessions",
  help: "Number of active user sessions (valid refresh tokens)",
  registers: [metricsRegistry],
});

// ============================================================
// MÉTRICAS DE BANCO DE DADOS
// ============================================================

export const dbQueryDuration = new Histogram({
  name: "db_query_duration_seconds",
  help: "Duration of database queries in seconds",
  labelNames: ["operation", "model"],
  buckets: [0.001, 0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1],
  registers: [metricsRegistry],
});

export const dbQueriesTotal = new Counter({
  name: "db_queries_total",
  help: "Total number of database queries",
  labelNames: ["operation", "model", "result"], // result: success, error
  registers: [metricsRegistry],
});

export const dbConnectionPool = new Gauge({
  name: "db_connection_pool",
  help: "Database connection pool status",
  labelNames: ["state"], // state: active, idle, waiting
  registers: [metricsRegistry],
});

// ============================================================
// MÉTRICAS DE NEGÓCIO
// ============================================================

export const usersTotal = new Gauge({
  name: "business_users_total",
  help: "Total number of users",
  labelNames: ["status"], // status: active, inactive
  registers: [metricsRegistry],
});

export const organizationsTotal = new Gauge({
  name: "business_organizations_total",
  help: "Total number of organizations",
  labelNames: ["visibility"], // visibility: public, private
  registers: [metricsRegistry],
});

export const projectsTotal = new Gauge({
  name: "business_projects_total",
  help: "Total number of projects",
  labelNames: ["visibility"], // visibility: private, organization, public
  registers: [metricsRegistry],
});

export const messagesTotal = new Counter({
  name: "business_messages_total",
  help: "Total number of messages sent",
  labelNames: ["type"], // type: channel, direct
  registers: [metricsRegistry],
});

// ============================================================
// MÉTRICAS DE RATE LIMITING
// ============================================================

export const rateLimitHits = new Counter({
  name: "rate_limit_hits_total",
  help: "Total number of rate limit hits",
  labelNames: ["limiter", "result"], // limiter: global, auth, admin; result: allowed, limited
  registers: [metricsRegistry],
});

// ============================================================
// MIDDLEWARE PARA COLETAR MÉTRICAS HTTP
// ============================================================

import type { Request, Response, NextFunction } from "express";

/**
 * Middleware que coleta métricas de requests HTTP
 */
export function metricsMiddleware() {
  return (req: Request, res: Response, next: NextFunction) => {
    const start = process.hrtime.bigint();
    const route = req.route?.path ?? req.path;

    // Incrementa requests em voo
    httpRequestsInFlight.inc({ method: req.method, route });

    // Intercepta o final da response
    res.on("finish", () => {
      const durationSec = Number(process.hrtime.bigint() - start) / 1e9;

      httpRequestsInFlight.dec({ method: req.method, route });
      httpRequestsTotal.inc({ method: req.method, route, status_code: res.statusCode });
      httpRequestDuration.observe({ method: req.method, route, status_code: res.statusCode }, durationSec);
    });

    next();
  };
}

/**
 * Função para atualizar métricas de negócio (chamada periodicamente ou via job)
 */
export async function updateBusinessMetrics(prisma: any) {
  try {
    const [users, orgs, projects] = await Promise.all([
      prisma.user.groupBy({
        by: ["isActive"],
        _count: true,
      }),
      prisma.organization.groupBy({
        by: ["visibility"],
        _count: true,
      }),
      prisma.project.groupBy({
        by: ["visibility"],
        _count: true,
      }),
    ]);

    // Users
    for (const u of users) {
      usersTotal.set({ status: u.isActive ? "active" : "inactive" }, u._count);
    }

    // Organizations
    for (const o of orgs) {
      organizationsTotal.set({ visibility: o.visibility.toLowerCase() }, o._count);
    }

    // Projects
    for (const p of projects) {
      projectsTotal.set({ visibility: p.visibility.toLowerCase() }, p._count);
    }
  } catch (error) {
    // Silencioso - métricas não devem quebrar a aplicação
    console.error("Failed to update business metrics:", error);
  }
}

/**
 * Endpoint para exposição das métricas (formato Prometheus)
 */
export async function metricsEndpoint(req: Request, res: Response) {
  try {
    res.set("Content-Type", metricsRegistry.contentType);
    const metrics = await metricsRegistry.metrics();
    res.send(metrics);
  } catch (error) {
    res.status(500).send("Error generating metrics");
  }
}

export default metricsRegistry;