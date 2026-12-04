import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { cookies } from 'next/headers';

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

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function getSigningSecret(): string {
  ensureDataDir();
  if (fs.existsSync(SECRET_FILE)) {
    const existing = fs.readFileSync(SECRET_FILE, 'utf-8').trim();
    if (existing.length >= 32) return existing;
  }
  const secret = crypto.randomBytes(48).toString('hex');
  fs.writeFileSync(SECRET_FILE, secret, 'utf-8');
  return secret;
}

export function readUsers(): ErpUser[] {
  ensureDataDir();
  if (!fs.existsSync(USERS_FILE)) {
    const init: UsersDbFile = { users: [] };
    fs.writeFileSync(USERS_FILE, JSON.stringify(init, null, 2), 'utf-8');
    return [];
  }
  try {
    const raw = fs.readFileSync(USERS_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed.users) ? parsed.users : [];
  } catch {
    return [];
  }
}

function writeUsers(users: ErpUser[]): void {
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

export function registerUserAccount(input: {
  userId: string;
  password: string;
  fullName: string;
  role?: string;
}): { ok: true; user: SafeErpUser } | { ok: false; error: string } {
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

  const users = readUsers();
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

  writeUsers([...users, newUser]);
  return { ok: true, user: toSafeUser(newUser) };
}

export function authenticateUser(
  userId: string,
  password: string
): { ok: true; user: SafeErpUser } | { ok: false; error: string } {
  const cleanUserId = userId.trim();
  if (!cleanUserId || !password) {
    return { ok: false, error: 'Please enter both User ID and Password.' };
  }

  const users = readUsers();
  const matched = users.find(u => u.userId.toLowerCase() === cleanUserId.toLowerCase());
  if (!matched || !verifyPassword(password, matched.passwordHash)) {
    return { ok: false, error: 'Invalid User ID or Password.' };
  }

  return { ok: true, user: toSafeUser(matched) };
}

export function createSessionToken(user: SafeErpUser): string {
  const payload = Buffer.from(
    JSON.stringify({
      uid: user.id,
      userId: user.userId,
      exp: Date.now() + SESSION_TTL_MS
    }),
    'utf-8'
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', getSigningSecret()).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifySessionToken(token?: string | null): SafeErpUser | null {
  if (!token || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return null;

  const expectedSig = crypto.createHmac('sha256', getSigningSecret()).update(payload).digest('base64url');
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
    const users = readUsers();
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
    return verifySessionToken(token);
  } catch {
    return null;
  }
}
