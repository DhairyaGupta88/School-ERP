import { Pool } from 'pg';

export type StorageMode = 'postgres' | 'redis' | 'local';

const REDIS_URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || '';
const REDIS_TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || '';
const POSTGRES_URL =
  process.env.POSTGRES_URL ||
  process.env.DATABASE_URL ||
  process.env.POSTGRES_PRISMA_URL ||
  '';

declare global {
  var __schoolErpPgPool: Pool | undefined;
  var __schoolErpPgInitPromise: Promise<void> | undefined;
}

export function getStorageMode(): StorageMode {
  if (POSTGRES_URL) return 'postgres';
  if (REDIS_URL && REDIS_TOKEN) return 'redis';
  return 'local';
}

export function isCloudEnabled(): boolean {
  return getStorageMode() !== 'local';
}

function getPgPool(): Pool {
  if (!globalThis.__schoolErpPgPool) {
    const isLocalPg =
      POSTGRES_URL.includes('localhost') || POSTGRES_URL.includes('127.0.0.1');
    globalThis.__schoolErpPgPool = new Pool({
      connectionString: POSTGRES_URL,
      max: 3,
      ssl: isLocalPg ? false : { rejectUnauthorized: false }
    });
  }
  return globalThis.__schoolErpPgPool;
}

async function ensurePgTable(): Promise<Pool> {
  const pool = getPgPool();
  if (!globalThis.__schoolErpPgInitPromise) {
    globalThis.__schoolErpPgInitPromise = pool
      .query(
        `CREATE TABLE IF NOT EXISTS school_erp_kv (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );`
      )
      .then(() => undefined)
      .catch(err => {
        globalThis.__schoolErpPgInitPromise = undefined;
        throw err;
      });
  }
  await globalThis.__schoolErpPgInitPromise;
  return pool;
}

async function redisCommand(cmd: (string | number)[]): Promise<unknown> {
  const res = await fetch(REDIS_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${REDIS_TOKEN}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(cmd),
    cache: 'no-store'
  });
  if (!res.ok) {
    throw new Error(`Redis REST error: ${res.status}`);
  }
  const json = (await res.json()) as { result?: unknown; error?: string };
  if (json.error) {
    throw new Error(json.error);
  }
  return json.result ?? null;
}

export async function cloudGet(key: string): Promise<string | null> {
  const mode = getStorageMode();
  if (mode === 'postgres') {
    const pool = await ensurePgTable();
    const result = await pool.query<{ value: string }>(
      'SELECT value FROM school_erp_kv WHERE key = $1 LIMIT 1',
      [key]
    );
    return result.rows[0]?.value ?? null;
  }

  if (mode === 'redis') {
    const res = await redisCommand(['GET', key]);
    return typeof res === 'string' ? res : null;
  }

  return null;
}

export async function cloudSet(key: string, value: string): Promise<void> {
  const mode = getStorageMode();
  if (mode === 'postgres') {
    const pool = await ensurePgTable();
    await pool.query(
      `INSERT INTO school_erp_kv (key, value, updated_at)
       VALUES ($1, $2, NOW())
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
      [key, value]
    );
    return;
  }

  if (mode === 'redis') {
    await redisCommand(['SET', key, value]);
  }
}
