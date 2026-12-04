import { Pool } from 'pg';

export type StorageMode = 'postgres' | 'redis' | 'local';

declare global {
  var __schoolErpPgPool: Pool | undefined;
  var __schoolErpPgUrl: string | undefined;
  var __schoolErpPgInitPromise: Promise<void> | undefined;
}

export function resolveCloudConfig(): {
  mode: StorageMode;
  postgresUrl: string;
  redisUrl: string;
  redisToken: string;
  matchedEnvKey: string | null;
} {
  const exactPgKeys = [
    'POSTGRES_URL',
    'DATABASE_URL',
    'POSTGRES_PRISMA_URL',
    'DATABASE_URL_UNPOOLED',
    'POSTGRES_URL_NON_POOLING',
    'POSTGRES_URL_NO_SSL'
  ];

  for (const key of exactPgKeys) {
    const val = process.env[key];
    if (val && /^postgres(ql)?:\/\//i.test(val)) {
      return { mode: 'postgres', postgresUrl: val, redisUrl: '', redisToken: '', matchedEnvKey: key };
    }
  }

  for (const [key, val] of Object.entries(process.env)) {
    if (
      val &&
      /(_DATABASE_URL|_POSTGRES_URL|_POSTGRES_PRISMA_URL|_DATABASE_URL_UNPOOLED|_URL)$/i.test(key) &&
      /^postgres(ql)?:\/\//i.test(val)
    ) {
      return { mode: 'postgres', postgresUrl: val, redisUrl: '', redisToken: '', matchedEnvKey: key };
    }
  }

  if (process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN) {
    return {
      mode: 'redis',
      postgresUrl: '',
      redisUrl: process.env.KV_REST_API_URL,
      redisToken: process.env.KV_REST_API_TOKEN,
      matchedEnvKey: 'KV_REST_API_URL'
    };
  }

  if (process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN) {
    return {
      mode: 'redis',
      postgresUrl: '',
      redisUrl: process.env.UPSTASH_REDIS_REST_URL,
      redisToken: process.env.UPSTASH_REDIS_REST_TOKEN,
      matchedEnvKey: 'UPSTASH_REDIS_REST_URL'
    };
  }

  for (const [key, val] of Object.entries(process.env)) {
    if (val && key.endsWith('_KV_REST_API_URL')) {
      const prefix = key.slice(0, -'_KV_REST_API_URL'.length);
      const token = process.env[`${prefix}_KV_REST_API_TOKEN`];
      if (token) {
        return {
          mode: 'redis',
          postgresUrl: '',
          redisUrl: val,
          redisToken: token,
          matchedEnvKey: key
        };
      }
    }
    if (val && key.endsWith('_UPSTASH_REDIS_REST_URL')) {
      const prefix = key.slice(0, -'_UPSTASH_REDIS_REST_URL'.length);
      const token = process.env[`${prefix}_UPSTASH_REDIS_REST_TOKEN`];
      if (token) {
        return {
          mode: 'redis',
          postgresUrl: '',
          redisUrl: val,
          redisToken: token,
          matchedEnvKey: key
        };
      }
    }
  }

  return { mode: 'local', postgresUrl: '', redisUrl: '', redisToken: '', matchedEnvKey: null };
}

export function getStorageMode(): StorageMode {
  return resolveCloudConfig().mode;
}

export function isCloudEnabled(): boolean {
  return getStorageMode() !== 'local';
}

export function listDetectedDbEnvKeys(): string[] {
  return Object.keys(process.env).filter(k =>
    /(POSTGRES|DATABASE|UPSTASH|KV_REST|REDIS|NEON)/i.test(k)
  );
}

function getPgPool(postgresUrl: string): Pool {
  if (!globalThis.__schoolErpPgPool || globalThis.__schoolErpPgUrl !== postgresUrl) {
    const isLocalPg =
      postgresUrl.includes('localhost') || postgresUrl.includes('127.0.0.1');
    globalThis.__schoolErpPgUrl = postgresUrl;
    globalThis.__schoolErpPgInitPromise = undefined;
    globalThis.__schoolErpPgPool = new Pool({
      connectionString: postgresUrl,
      max: 3,
      ssl: isLocalPg ? false : { rejectUnauthorized: false }
    });
  }
  return globalThis.__schoolErpPgPool;
}

async function ensurePgTable(postgresUrl: string): Promise<Pool> {
  const pool = getPgPool(postgresUrl);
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

async function redisCommand(
  redisUrl: string,
  redisToken: string,
  cmd: (string | number)[]
): Promise<unknown> {
  const res = await fetch(redisUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${redisToken}`,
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
  const cfg = resolveCloudConfig();
  if (cfg.mode === 'postgres') {
    const pool = await ensurePgTable(cfg.postgresUrl);
    const result = await pool.query<{ value: string }>(
      'SELECT value FROM school_erp_kv WHERE key = $1 LIMIT 1',
      [key]
    );
    return result.rows[0]?.value ?? null;
  }

  if (cfg.mode === 'redis') {
    const res = await redisCommand(cfg.redisUrl, cfg.redisToken, ['GET', key]);
    return typeof res === 'string' ? res : null;
  }

  return null;
}

export async function cloudSet(key: string, value: string): Promise<void> {
  const cfg = resolveCloudConfig();
  if (cfg.mode === 'postgres') {
    const pool = await ensurePgTable(cfg.postgresUrl);
    await pool.query(
      `INSERT INTO school_erp_kv (key, value, updated_at)
       VALUES ($1, $2, NOW())
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
      [key, value]
    );
    return;
  }

  if (cfg.mode === 'redis') {
    await redisCommand(cfg.redisUrl, cfg.redisToken, ['SET', key, value]);
  }
}
