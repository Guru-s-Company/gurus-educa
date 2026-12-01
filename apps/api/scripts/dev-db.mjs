/**
 * Banco local de desenvolvimento (PGlite exposto por TCP).
 *
 * Sobe um PostgreSQL em memória/disco via PGlite e o expõe na porta 5432
 * para que a API e o Prisma se conectem como em um Postgres comum.
 * Usado quando não há um PostgreSQL instalado na máquina.
 *
 * Uso: npm run db:local -w apps/api
 */
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";

const port = Number(process.env.DEV_DB_PORT ?? 5432);
const host = process.env.DEV_DB_HOST ?? "127.0.0.1";
const dataDir = process.env.DEV_DB_DIR ?? new URL("../.pgdata", import.meta.url).pathname;

const db = await PGlite.create({ dataDir });
const server = new PGLiteSocketServer({ db, port, host, maxConnections: 10 });

await server.start();

console.log(`Banco local pronto em ${host}:${port} (dados em ${dataDir})`);
console.log("Encerrar com Ctrl+C.");

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, async () => {
    await server.stop();
    await db.close();
    process.exit(0);
  });
}
