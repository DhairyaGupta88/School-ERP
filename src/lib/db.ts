import fs from 'fs';
import path from 'path';
import { LocalErpDatabase } from '@/types/erp';
import { cloudGet, cloudSet, isCloudEnabled } from '@/lib/cloudStore';

const DATA_DIR = process.env.VERCEL
  ? path.join('/tmp', 'school-erp-data')
  : path.join(process.cwd(), 'data');
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const DB_FILE = path.join(DATA_DIR, 'school.db.json');

const CLOUD_DB_KEY = 'school_erp:db';
const CLOUD_UPLOAD_PREFIX = 'school_erp:upload:';

export function getEmptyDb(): LocalErpDatabase {
  return {
    schools: [],
    activeSchoolId: null,
    classes: [],
    feeSettings: [],
    subjects: [],
    examResults: [],
    students: [],
    attendance: [],
    fees: [],
    transferCertificates: [],
    lastSavedAt: new Date().toISOString()
  };
}

function normalizeDb(parsed: Partial<LocalErpDatabase> | null | undefined): LocalErpDatabase {
  if (!parsed || !Array.isArray(parsed.schools)) {
    return getEmptyDb();
  }
  return {
    schools: parsed.schools || [],
    activeSchoolId: parsed.activeSchoolId ?? (parsed.schools[0]?.id || null),
    classes: parsed.classes || [],
    feeSettings: parsed.feeSettings || [],
    subjects: parsed.subjects || [],
    examResults: parsed.examResults || [],
    students: parsed.students || [],
    attendance: parsed.attendance || [],
    fees: parsed.fees || [],
    transferCertificates: parsed.transferCertificates || [],
    lastSavedAt: parsed.lastSavedAt || new Date().toISOString()
  };
}

export function ensureStorageDirs(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
}

export function getUploadsDir(): string {
  ensureStorageDirs();
  return UPLOADS_DIR;
}

export function readLocalDbSync(): LocalErpDatabase {
  try {
    ensureStorageDirs();
    if (!fs.existsSync(DB_FILE)) {
      return getEmptyDb();
    }
    const raw = fs.readFileSync(DB_FILE, 'utf-8');
    return normalizeDb(JSON.parse(raw));
  } catch {
    return getEmptyDb();
  }
}

function writeLocalDbMirror(db: LocalErpDatabase): void {
  try {
    if (process.env.VERCEL) return;
    ensureStorageDirs();
    fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), 'utf-8');
  } catch (err) {
    console.error('Local mirror write skipped:', err);
  }
}

export async function readDb(): Promise<LocalErpDatabase> {
  if (isCloudEnabled()) {
    try {
      const raw = await cloudGet(CLOUD_DB_KEY);
      if (raw) {
        return normalizeDb(JSON.parse(raw));
      }
      // First-time cloud seed: if local PC already has school data, push it automatically!
      const localDb = readLocalDbSync();
      if (localDb.schools.length > 0) {
        await cloudSet(CLOUD_DB_KEY, JSON.stringify(localDb));
        return localDb;
      }
      return getEmptyDb();
    } catch (err) {
      console.error('Cloud readDb failed, falling back to local:', err);
      return readLocalDbSync();
    }
  }

  ensureStorageDirs();
  if (!fs.existsSync(DB_FILE)) {
    const empty = getEmptyDb();
    fs.writeFileSync(DB_FILE, JSON.stringify(empty, null, 2), 'utf-8');
    return empty;
  }

  try {
    const raw = fs.readFileSync(DB_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed.schools)) {
      const empty = getEmptyDb();
      fs.writeFileSync(DB_FILE, JSON.stringify(empty, null, 2), 'utf-8');
      return empty;
    }
    return normalizeDb(parsed);
  } catch (err) {
    console.error('Error reading local database:', err);
    return getEmptyDb();
  }
}

export async function writeDb(partial: Partial<LocalErpDatabase>): Promise<LocalErpDatabase> {
  const current = await readDb();
  const updated: LocalErpDatabase = {
    ...current,
    ...partial,
    lastSavedAt: new Date().toISOString()
  };

  if (isCloudEnabled()) {
    await cloudSet(CLOUD_DB_KEY, JSON.stringify(updated));
    writeLocalDbMirror(updated);
    return updated;
  }

  ensureStorageDirs();
  fs.writeFileSync(DB_FILE, JSON.stringify(updated, null, 2), 'utf-8');
  return updated;
}

export async function replaceDb(fullDb: LocalErpDatabase): Promise<LocalErpDatabase> {
  const normalized = {
    ...normalizeDb(fullDb),
    lastSavedAt: new Date().toISOString()
  };

  if (isCloudEnabled()) {
    await cloudSet(CLOUD_DB_KEY, JSON.stringify(normalized));
    writeLocalDbMirror(normalized);
    return normalized;
  }

  ensureStorageDirs();
  fs.writeFileSync(DB_FILE, JSON.stringify(normalized, null, 2), 'utf-8');
  return normalized;
}

export async function saveUploadFile(filename: string, buffer: Buffer): Promise<void> {
  const safeName = path.basename(filename);

  if (isCloudEnabled()) {
    await cloudSet(`${CLOUD_UPLOAD_PREFIX}${safeName}`, buffer.toString('base64'));
  }

  try {
    ensureStorageDirs();
    fs.writeFileSync(path.join(UPLOADS_DIR, safeName), buffer);
  } catch (err) {
    if (!isCloudEnabled()) throw err;
  }
}

export async function readUploadFile(filename: string): Promise<Buffer | null> {
  const safeName = path.basename(filename);

  if (isCloudEnabled()) {
    try {
      const b64 = await cloudGet(`${CLOUD_UPLOAD_PREFIX}${safeName}`);
      if (b64) {
        return Buffer.from(b64, 'base64');
      }
    } catch (err) {
      console.error('Cloud readUploadFile error:', err);
    }
  }

  const localPath = path.join(getUploadsDir(), safeName);
  if (fs.existsSync(localPath)) {
    const buf = fs.readFileSync(localPath);
    if (isCloudEnabled()) {
      // Backfill local photo to cloud automatically
      cloudSet(`${CLOUD_UPLOAD_PREFIX}${safeName}`, buf.toString('base64')).catch(() => undefined);
    }
    return buf;
  }

  return null;
}

export async function syncLocalUploadsToCloud(): Promise<number> {
  if (!isCloudEnabled()) return 0;
  try {
    if (!fs.existsSync(UPLOADS_DIR)) return 0;
    const files = fs.readdirSync(UPLOADS_DIR);
    let count = 0;
    for (const file of files) {
      const fullPath = path.join(UPLOADS_DIR, file);
      if (fs.statSync(fullPath).isFile()) {
        const b64 = fs.readFileSync(fullPath).toString('base64');
        await cloudSet(`${CLOUD_UPLOAD_PREFIX}${path.basename(file)}`, b64);
        count++;
      }
    }
    return count;
  } catch {
    return 0;
  }
}
