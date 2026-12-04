import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { cookies } from 'next/headers';
import { cloudGet, cloudSet, isCloudEnabled } from '@/lib/cloudStore';

export interface ErpUser {
  id: string;
  userId: string;
  fullName: string;
  role: string;
  passwordHash: string;
  createdAt: string;
}

export interface SafeErpUser {
  id: string;
  userId: string;
  fullName: string;
  role: string;
  createdAt: string;
}

interface UsersDbFile {
  users: ErpUser[];
}

const DATA_DIR = process.env.VERCEL
  ? path.join('/tmp', 'school-erp-data')
  : path.join(process.cwd(), 'data');
const USERS_FILE = path.join(DATA_DIR, 'users.db.json');
const SECRET_FILE = path.join(DATA_DIR, 'auth.secret');
export const SESSION_COOKIE_NAME = 'school_erp_session';
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

const CLOUD_USERS_KEY = 'school_erp:users';
const CLOUD_SECRET_KEY = 'school_erp:auth_secret';

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export function readLocalUsersSync(): ErpUser[] {
  try {
    ensureDataDir();
    if (!fs.existsSync(USERS_FILE)) return [];
    const raw = fs.readFileSync(USERS_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed.users) ? parsed.users : [];
  } catch {
    return [];
  }
}

function readLocalSecretSync(): string {
  try {
    ensureDataDir();
    if (fs.existsSync(SECRET_FILE)) {
      const existing = fs.readFileSync(SECRET_FILE, 'utf-8').trim();
      if (existing.length >= 32) return existing;
    }
  } catch {
    // ignore
  }
  return '';
}

async function getSigningSecret(): Promise<string> {
  if (process.env.AUTH_SECRET && process.env.AUTH_SECRET.trim().length >= 32) {
    return process.env.AUTH_SECRET.trim();
  }

  if (isCloudEnabled()) {
    try {
      const fromCloud = await cloudGet(CLOUD_SECRET_KEY);
      if (fromCloud && fromCloud.length >= 32) {
        return fromCloud;
      }
      const localSecret = readLocalSecretSync() || crypto.randomBytes(48).toString('hex');
      await cloudSet(CLOUD_SECRET_KEY, localSecret);
      try {
        if (!process.env.VERCEL) {
          ensureDataDir();
          fs.writeFileSync(SECRET_FILE, localSecret, 'utf-8');
        }
      } catch {
        // ignore local mirror error
      }
      return localSecret;
    } catch {
      // fall through to local
    }
  }

  const localExisting = readLocalSecretSync();
  if (localExisting) return localExisting;

  ensureDataDir();
  const secret = crypto.randomBytes(48).toString('hex');
  fs.writeFileSync(SECRET_FILE, secret, 'utf-8');
  return secret;
}

export async function readUsers(): Promise<ErpUser[]> {
  if (isCloudEnabled()) {
    try {
      const raw = await cloudGet(CLOUD_USERS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.users)) return parsed.users;
      }
      const localUsers = readLocalUsersSync();
      if (localUsers.length > 0) {
        await cloudSet(CLOUD_USERS_KEY, JSON.stringify({ users: localUsers }));
        return localUsers;
      }
      return [];
    } catch (err) {
      console.error('Cloud readUsers failed, using local:', err);
      return readLocalUsersSync();
    }
  }

  ensureDataDir();
  if (!fs.existsSync(USERS_FILE)) {
    const init: UsersDbFile = { users: [] };
    fs.writeFileSync(USERS_FILE, JSON.stringify(init, null, 2), 'utf-8');
    return [];
  }
  return readLocalUsersSync();
}

export async function writeUsers(users: ErpUser[]): Promise<void> {
  if (isCloudEnabled()) {
    await cloudSet(CLOUD_USERS_KEY, JSON.stringify({ users }));
    try {
      if (!process.env.VERCEL) {
        ensureDataDir();
        fs.writeFileSync(USERS_FILE, JSON.stringify({ users }, null, 2), 'utf-8');
      }
    } catch {
      // ignore local mirror error
    }
    return;
  }

  ensureDataDir();
  fs.writeFileSync(USERS_FILE, JSON.stringify({ users }, null, 2), 'utf-8');
}

export function toSafeUser(user: ErpUser): SafeErpUser {
  return {
    id: user.id,
    userId: user.userId,
    fullName: user.fullName,
    role: user.role,
    createdAt: user.createdAt
  };
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

export async function registerUserAccount(input: {
  userId: string;
  password: string;
  fullName: string;
  role?: string;
}): Promise<{ ok: true; user: SafeErpUser } | { ok: false; error: string }> {
  const cleanUserId = input.userId.trim();
  const cleanName = input.fullName.trim() || cleanUserId;
  const cleanRole = (input.role || 'Admin').trim();

  if (cleanUserId.length < 3) {
    return { ok: false, error: 'User ID must be at least 3 characters.' };
  }
  if (!/^[a-zA-Z0-9._@-]+$/.test(cleanUserId)) {
    return { ok: false, error: 'User ID can only contain letters, numbers, dots, underscores, @, or hyphens.' };
  }
  if (!input.password || input.password.length < 4) {
    return { ok: false, error: 'Password must be at least 4 characters.' };
  }

  const users = await readUsers();
  const exists = users.some(u => u.userId.toLowerCase() === cleanUserId.toLowerCase());
  if (exists) {
    return { ok: false, error: 'This User ID is already registered. Please choose another or Sign In.' };
  }

  const newUser: ErpUser = {
    id: `usr-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    userId: cleanUserId,
    fullName: cleanName,
    role: cleanRole,
    passwordHash: hashPassword(input.password),
    createdAt: new Date().toISOString()
  };

  await writeUsers([...users, newUser]);
  return { ok: true, user: toSafeUser(newUser) };
}

export async function authenticateUser(
  userId: string,
  password: string
): Promise<{ ok: true; user: SafeErpUser } | { ok: false; error: string }> {
  const cleanUserId = userId.trim();
  if (!cleanUserId || !password) {
    return { ok: false, error: 'Please enter both User ID and Password.' };
  }

  const users = await readUsers();
  const matched = users.find(u => u.userId.toLowerCase() === cleanUserId.toLowerCase());
  if (!matched || !verifyPassword(password, matched.passwordHash)) {
    return { ok: false, error: 'Invalid User ID or Password.' };
  }

  return { ok: true, user: toSafeUser(matched) };
}

export async function createSessionToken(user: SafeErpUser): Promise<string> {
  const secret = await getSigningSecret();
  const payload = Buffer.from(
    JSON.stringify({
      uid: user.id,
      userId: user.userId,
      exp: Date.now() + SESSION_TTL_MS
    }),
    'utf-8'
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export async function verifySessionToken(token?: string | null): Promise<SafeErpUser | null> {
  if (!token || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return null;

  const secret = await getSigningSecret();
  const expectedSig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8'));
    if (!decoded.uid || !decoded.exp || Date.now() > decoded.exp) {
      return null;
    }
    const users = await readUsers();
    const found = users.find(u => u.id === decoded.uid);
    return found ? toSafeUser(found) : null;
  } catch {
    return null;
  }
}

export async function getCurrentSessionUser(): Promise<SafeErpUser | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    return await verifySessionToken(token);
  } catch {
    return null;
  }
}
