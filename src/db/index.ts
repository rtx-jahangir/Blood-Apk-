import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { PGlite } from '@electric-sql/pglite';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import { CORE_BOOTSTRAP_SQL, CORE_BOOTSTRAP_STATEMENTS } from './bootstrapSql.ts';
import {
  buildNeonPoolConfig,
  sanitizeDatabaseLogMessage,
  type ValidatedNeonConnectionInfo,
} from './neonConfig.ts';
import * as schema from './schema.ts';

if (typeof window !== 'undefined' || typeof document !== 'undefined') {
  throw new Error(
    'FATAL_SECURITY_VIOLATION: Database driver (src/db/index.ts) must never be imported in frontend code.'
  );
}

const ROOT_DIR = process.cwd();
const EMBEDDED_PG_DIR = path.join(ROOT_DIR, '.data', 'bloodsearch-main-pg');

export type BloodSearchDatabase = NodePgDatabase<typeof schema>;

let singletonPool: pg.Pool | null = null;
let singletonEmbeddedClient: PGlite | null = null;
let singletonDb: BloodSearchDatabase | null = null;
let singletonInfo: ValidatedNeonConnectionInfo | null = null;
let embeddedInitPromise: Promise<BloodSearchDatabase | null> | null = null;
let neonBootstrapPromise: Promise<boolean> | null = null;
let neonConnectionHealthy = false;
let overrideDbForTesting: BloodSearchDatabase | null = null;

/**
 * Injects an isolated PostgreSQL instance (e.g., PGlite Postgres 16 in integration tests)
 * so routes and repositories execute against real PostgreSQL SQL without mocking queries.
 */
export function setDatabaseOverrideForTesting(db: BloodSearchDatabase | null): void {
  overrideDbForTesting = db;
}

function isServerlessEnvironment(env: NodeJS.ProcessEnv): boolean {
  return Boolean(
    env.VERCEL ||
      env.VERCEL_ENV ||
      env.AWS_LAMBDA_FUNCTION_NAME ||
      env.BLOODSEARCH_SERVERLESS_MODE === 'true'
  );
}

const SCHEMA_EVOLUTION_ALTERS: readonly string[] = [
  `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "phone_hint" varchar(32)`,
  `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "blood_group" varchar(5)`,
  `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "district" varchar(80)`,
  `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "area" varchar(160)`,
  `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "preferred_language" varchar(8) DEFAULT 'bn' NOT NULL`,
  `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "family_circle_json" jsonb DEFAULT '[]'::jsonb`,
  `ALTER TABLE "donor_profiles" ADD COLUMN IF NOT EXISTS "avatar_url" text`,
  `ALTER TABLE "donor_profiles" ADD COLUMN IF NOT EXISTS "age" integer`,
  `ALTER TABLE "donor_profiles" ADD COLUMN IF NOT EXISTS "gender" varchar(20)`,
  `ALTER TABLE "donor_profiles" ADD COLUMN IF NOT EXISTS "weight_kg" integer`,
  `ALTER TABLE "donor_profiles" ADD COLUMN IF NOT EXISTS "upazila" varchar(100)`,
  `ALTER TABLE "donor_profiles" ADD COLUMN IF NOT EXISTS "masked_phone_hint" varchar(32)`,
  `ALTER TABLE "donor_profiles" ADD COLUMN IF NOT EXISTS "has_whatsapp" boolean DEFAULT false NOT NULL`,
  `ALTER TABLE "donor_profiles" ADD COLUMN IF NOT EXISTS "has_facebook" boolean DEFAULT false NOT NULL`,
  `ALTER TABLE "donor_profiles" ADD COLUMN IF NOT EXISTS "bio" text`,
  `ALTER TABLE "donor_profiles" ADD COLUMN IF NOT EXISTS "last_availability_confirmed_at" timestamp with time zone`,
  `ALTER TABLE "private_contacts" ADD COLUMN IF NOT EXISTS "whatsapp_number" varchar(24)`,
  `ALTER TABLE "private_contacts" ADD COLUMN IF NOT EXISTS "facebook_profile_url" text`,
  `ALTER TABLE "private_contacts" ADD COLUMN IF NOT EXISTS "exact_street_address" text`,
  `ALTER TABLE "private_contacts" ADD COLUMN IF NOT EXISTS "contact_visibility" varchar(28) DEFAULT 'REQUEST_ONLY' NOT NULL`,
  `ALTER TABLE "reports" ADD COLUMN IF NOT EXISTS "target_type" varchar(32) DEFAULT 'DONOR' NOT NULL`,
  `ALTER TABLE "reports" ADD COLUMN IF NOT EXISTS "related_request_id" uuid`,
];

export function resetNeonSchemaHealthFlag(): void {
  neonConnectionHealthy = false;
  neonBootstrapPromise = null;
}

async function ensureNeonPoolSchemaReady(pool: pg.Pool, info: ValidatedNeonConnectionInfo): Promise<boolean> {
  if (neonConnectionHealthy) return true;
  if (!neonBootstrapPromise) {
    neonBootstrapPromise = (async () => {
      try {
        const [tableRes, colRes] = await Promise.all([
          pool.query<{ cnt: number }>(
            `SELECT COUNT(*)::int AS cnt
             FROM information_schema.tables
             WHERE table_schema = 'public'
               AND table_name IN (
                 'users', 'auth_identities', 'login_sessions', 'donor_profiles',
                 'private_contacts', 'user_consents', 'audit_logs',
                 'contact_requests', 'direct_messages', 'reports'
               )`
          ),
          pool.query<{ cnt: number }>(
            `SELECT COUNT(*)::int AS cnt
             FROM information_schema.columns
             WHERE table_schema = 'public'
               AND (
                 (table_name = 'users' AND column_name IN ('phone_hint', 'blood_group', 'district', 'area', 'preferred_language', 'family_circle_json'))
                 OR (table_name = 'donor_profiles' AND column_name IN ('avatar_url', 'age', 'gender', 'weight_kg', 'upazila', 'masked_phone_hint', 'has_whatsapp', 'has_facebook', 'bio', 'last_availability_confirmed_at'))
                 OR (table_name = 'private_contacts' AND column_name IN ('whatsapp_number', 'facebook_profile_url', 'exact_street_address', 'contact_visibility'))
                 OR (table_name = 'reports' AND column_name IN ('target_type', 'related_request_id'))
               )`
          ),
        ]);

        const needsTables = Number(tableRes.rows[0]?.cnt) < 10;
        const needsCols = Number(colRes.rows[0]?.cnt) < 22;

        if (needsTables || needsCols) {
          const client = await pool.connect();
          try {
            if (needsTables) {
              for (const stmt of CORE_BOOTSTRAP_STATEMENTS) {
                await client.query(stmt);
              }
            }
            for (const alterStmt of SCHEMA_EVOLUTION_ALTERS) {
              await client.query(alterStmt);
            }
          } finally {
            client.release();
          }
        }
        neonConnectionHealthy = true;
        return true;
      } catch (err) {
        neonBootstrapPromise = null;
        const safeMsg = err instanceof Error ? sanitizeDatabaseLogMessage(err.message) : 'Unknown Neon init error';
        console.error(`[MainPostgres] Neon schema/connection verification failed (${info.redactedUrl}): ${safeMsg}`);
        return false;
      }
    })();
  }
  return neonBootstrapPromise;
}

/**
 * Ensures the server-side Neon PostgreSQL database is ready for `/api/v1/*` requests:
 *  - Primary: External Neon PostgreSQL over TLS (`DATABASE_URL`), with idempotent 28-table bootstrap.
 *  - Local Dev / CI Server Fallback (non-serverless Node hosts when `DATABASE_URL` is unset):
 *    Persistent server-isolated PostgreSQL 16 (`PGlite` at `.data/bloodsearch-main-pg`).
 *  - Serverless Fallback (when `DATABASE_URL` is unset): Cleanly returns `db: null` without WASM crashes.
 */
export async function ensureMainPostgresReady(
  env: NodeJS.ProcessEnv = process.env
): Promise<{
  db: BloodSearchDatabase | null;
  pool: pg.Pool | null;
  info: ValidatedNeonConnectionInfo;
}> {
  if (overrideDbForTesting) {
    return getNeonDatabase(env);
  }

  let current: {
    db: BloodSearchDatabase | null;
    pool: pg.Pool | null;
    info: ValidatedNeonConnectionInfo;
  };

  try {
    current = getNeonDatabase(env);
  } catch (err) {
    if (env !== process.env) {
      throw err;
    }
    const safeMsg = err instanceof Error ? sanitizeDatabaseLogMessage(err.message) : 'Invalid DATABASE_URL';
    console.error(`[MainPostgres] DATABASE_URL configuration warning: ${safeMsg}`);
    current = {
      db: null,
      pool: null,
      info: {
        configured: false,
        connectionString: '',
        redactedUrl: '[INVALID_OR_REDACTED_DATABASE_URI]',
        host: '',
        database: '',
        isNeonHost: false,
        isPooledEndpoint: false,
        sslMode: 'unconfigured',
        environment: env.NODE_ENV === 'production' ? 'production' : 'development',
        cutoverMode: 'NEON_PRIMARY',
        warnings: [safeMsg],
      },
    };
  }

  if (current.db && current.pool) {
    const ready = await ensureNeonPoolSchemaReady(current.pool, current.info);
    if (ready) {
      return current;
    }
    if (env === process.env && singletonPool === current.pool) {
      const failedPool = singletonPool;
      singletonPool = null;
      singletonDb = null;
      singletonInfo = null;
      failedPool.end().catch(() => {});
    } else if (env !== process.env) {
      current.pool.end().catch(() => {});
    }
    if (isServerlessEnvironment(env)) {
      return {
        db: null,
        pool: null,
        info: {
          ...current.info,
          configured: false,
          warnings: [...current.info.warnings, 'Neon PostgreSQL endpoint was unreachable during cold start.'],
        },
      };
    }
  } else if (current.db) {
    return current;
  }

  if (
    process.env.BLOODSEARCH_SERVERLESS_MODE === 'true' ||
    env !== process.env ||
    env.BLOODSEARCH_DISABLE_EMBEDDED_PG === 'true' ||
    env.NODE_ENV === 'test' ||
    Boolean(env.NODE_TEST_CONTEXT) ||
    isServerlessEnvironment(env)
  ) {
    return current;
  }

  if (!embeddedInitPromise) {
    embeddedInitPromise = (async () => {
      try {
        const pglitePkg = ['@electric-sql', 'pglite'].join('/');
        const drizzlePglitePkg = ['drizzle-orm', 'pglite'].join('/');
        const [{ PGlite: PGliteRuntime }, { drizzle: drizzlePgliteRuntime }] = await Promise.all([
          import(pglitePkg),
          import(drizzlePglitePkg),
        ]);
        let client: PGlite;
        try {
          fs.mkdirSync(EMBEDDED_PG_DIR, { recursive: true, mode: 0o777 });
          const stalePidPath = path.join(EMBEDDED_PG_DIR, 'postmaster.pid');
          if (fs.existsSync(stalePidPath)) {
            try {
              fs.unlinkSync(stalePidPath);
            } catch {}
          }
          client = new PGliteRuntime(EMBEDDED_PG_DIR);
          await client.waitReady;
        } catch (dirErr) {
          console.warn('[MainPostgres] Primary disk storage unavailable, falling back to tmpdir:', dirErr);
          const tmpPgDir = path.join(os.tmpdir(), 'bloodsearch-main-pg');
          fs.mkdirSync(tmpPgDir, { recursive: true });
          client = new PGliteRuntime(tmpPgDir);
          await client.waitReady;
        }

        const [tableRes, colRes] = await Promise.all([
          client.query<{ cnt: number }>(
            `SELECT COUNT(*)::int AS cnt
             FROM information_schema.tables
             WHERE table_schema = 'public'
               AND table_name IN (
                 'users', 'auth_identities', 'login_sessions', 'donor_profiles',
                 'private_contacts', 'user_consents', 'audit_logs',
                 'contact_requests', 'direct_messages', 'reports'
               )`
          ),
          client.query<{ cnt: number }>(
            `SELECT COUNT(*)::int AS cnt
             FROM information_schema.columns
             WHERE table_schema = 'public'
               AND (
                 (table_name = 'users' AND column_name IN ('phone_hint', 'blood_group', 'district', 'area', 'preferred_language', 'family_circle_json'))
                 OR (table_name = 'donor_profiles' AND column_name IN ('avatar_url', 'age', 'gender', 'weight_kg', 'upazila', 'masked_phone_hint', 'has_whatsapp', 'has_facebook', 'bio', 'last_availability_confirmed_at'))
                 OR (table_name = 'private_contacts' AND column_name IN ('whatsapp_number', 'facebook_profile_url', 'exact_street_address', 'contact_visibility'))
                 OR (table_name = 'reports' AND column_name IN ('target_type', 'related_request_id'))
               )`
          ),
        ]);
        const needsTables = Number(tableRes.rows[0]?.cnt) < 10;
        const needsCols = Number(colRes.rows[0]?.cnt) < 22;
        if (needsTables) {
          await client.exec(CORE_BOOTSTRAP_SQL);
        }
        if (needsTables || needsCols) {
          for (const alterStmt of SCHEMA_EVOLUTION_ALTERS) {
            await client.query(alterStmt);
          }
        }

        singletonEmbeddedClient = client;
        singletonDb = drizzlePgliteRuntime(client, { schema }) as unknown as BloodSearchDatabase;
        singletonInfo = {
          ...current.info,
          configured: true,
          host: 'server-isolated-postgres16',
          database: 'bloodsearch_main',
          sslMode: 'server-local-isolated',
          isPooledEndpoint: true,
          cutoverMode: 'NEON_PRIMARY',
          redactedUrl: 'postgres://[SERVER_ISOLATED_PG16]/bloodsearch_main',
        };
        return singletonDb;
      } catch (err) {
        embeddedInitPromise = null;
        const msg = err instanceof Error ? sanitizeDatabaseLogMessage(err.message) : 'Embedded PG init error';
        console.error(`[MainPostgres] Embedded PostgreSQL fallback error: ${msg}`);
        return null;
      }
    })();
  }

  const fallbackDb = await embeddedInitPromise;
  return {
    db: fallbackDb,
    pool: null,
    info: fallbackDb && singletonInfo ? singletonInfo : current.info,
  };
}

/**
 * Lazily initializes and returns the singleton Neon PostgreSQL Drizzle instance.
 * Never opens eager background connections at import time and never logs raw credentials.
 */
export function getNeonDatabase(env: NodeJS.ProcessEnv = process.env): {
  db: BloodSearchDatabase | null;
  pool: pg.Pool | null;
  info: ValidatedNeonConnectionInfo;
} {
  if (overrideDbForTesting) {
    const { info } = buildNeonPoolConfig(env);
    return {
      db: overrideDbForTesting,
      pool: null,
      info: {
        ...info,
        configured: true,
        host: 'pglite-embedded-postgres16',
        database: 'bloodsearch_test',
        sslMode: 'local-memory',
        cutoverMode: 'NEON_PRIMARY',
      },
    };
  }

  if (env !== process.env) {
    const { info, poolConfig } = buildNeonPoolConfig(env);
    if (!poolConfig) {
      return { db: null, pool: null, info };
    }
    const isolatedPool = new pg.Pool(poolConfig);
    isolatedPool.on('error', (err) => {
      const safeMsg = err?.message ? sanitizeDatabaseLogMessage(err.message) : 'Unknown pool error';
      console.error(`[NeonPool] Isolated client error (${info.redactedUrl}): ${safeMsg}`);
    });
    return {
      db: drizzle(isolatedPool, { schema }),
      pool: isolatedPool,
      info,
    };
  }

  if (singletonDb && singletonInfo) {
    return { db: singletonDb, pool: singletonPool, info: singletonInfo };
  }

  const { info, poolConfig } = buildNeonPoolConfig(env);
  if (!poolConfig) {
    return { db: null, pool: null, info };
  }

  singletonInfo = info;
  const pool = new pg.Pool(poolConfig);
  pool.on('error', (err) => {
    const safeMsg = err?.message ? sanitizeDatabaseLogMessage(err.message) : 'Unknown pool error';
    console.error(`[NeonPool] Idle client error (${info.redactedUrl}): ${safeMsg}`);
  });

  singletonPool = pool;
  singletonDb = drizzle(pool, { schema });

  return { db: singletonDb, pool: singletonPool, info };
}

export async function closeNeonDatabase(): Promise<void> {
  if (singletonPool) {
    await singletonPool.end();
    singletonPool = null;
  }
  if (singletonEmbeddedClient) {
    await singletonEmbeddedClient.close();
    singletonEmbeddedClient = null;
  }
  singletonDb = null;
  singletonInfo = null;
  embeddedInitPromise = null;
  neonBootstrapPromise = null;
  neonConnectionHealthy = false;
}

export { schema };
