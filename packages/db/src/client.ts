import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';

let _client: PostgresJsDatabase<typeof schema> | null = null;
let _sql: ReturnType<typeof postgres> | null = null;

function getConnectionString(): string {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      'DATABASE_URL is not set. Copy .env.example to .env and configure it before running.',
    );
  }
  return url;
}

/**
 * Singleton Drizzle client. Uses postgres-js, which works against both local Postgres
 * and Neon (over the standard wire protocol). For Neon over HTTP, swap to
 * `drizzle-orm/neon-http`; the rest of the codebase is driver-agnostic.
 */
export function db(): PostgresJsDatabase<typeof schema> {
  if (!_client) {
    _sql = postgres(getConnectionString(), {
      max: 5,
      idle_timeout: 20,
      // Required for some serverless deployments and Neon.
      ssl: process.env.DATABASE_URL?.includes('sslmode=require') ? 'require' : undefined,
    });
    _client = drizzle(_sql, { schema });
  }
  return _client;
}

/** Raw postgres-js client — used by SSE for LISTEN/NOTIFY. */
export function rawSql(): ReturnType<typeof postgres> {
  if (!_sql) {
    db(); // initialize
  }
  return _sql!;
}

export * as schema from './schema';
