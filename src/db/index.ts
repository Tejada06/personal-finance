import { Pool, neonConfig } from "@neondatabase/serverless";
import { drizzle, type NeonDatabase } from "drizzle-orm/neon-serverless";
import ws from "ws";
import * as schema from "./schema";

if (typeof WebSocket === "undefined") {
  neonConfig.webSocketConstructor = ws;
}

const globalForDb = globalThis as unknown as {
  pool?: Pool;
  db?: NeonDatabase<typeof schema>;
};

export function getDb(): NeonDatabase<typeof schema> {
  if (globalForDb.db) {
    return globalForDb.db;
  }

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error(
      "DATABASE_URL no está configurada. Agrégala en .env.local o en Vercel."
    );
  }

  const pool = globalForDb.pool ?? new Pool({ connectionString });
  const db = drizzle(pool, { schema });

  if (process.env.NODE_ENV !== "production") {
    globalForDb.pool = pool;
    globalForDb.db = db;
  }

  return db;
}

export type AppDatabase = NeonDatabase<typeof schema>;
