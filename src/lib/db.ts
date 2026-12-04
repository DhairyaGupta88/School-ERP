import fs from 'fs';
import path from 'path';
import { LocalErpDatabase } from '@/types/erp';

const DATA_DIR = process.env.VERCEL
  ? path.join('/tmp', 'school-erp-data')
  : path.join(process.cwd(), 'data');
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const DB_FILE = path.join(DATA_DIR, 'school.db.json');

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

export function readDb(): LocalErpDatabase {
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
  } catch (err) {
    console.error('Error reading local database:', err);
    return getEmptyDb();
  }
}

export function writeDb(partial: Partial<LocalErpDatabase>): LocalErpDatabase {
  ensureStorageDirs();
  const current = readDb();
  const updated: LocalErpDatabase = {
    ...current,
    ...partial,
    lastSavedAt: new Date().toISOString()
  };

  fs.writeFileSync(DB_FILE, JSON.stringify(updated, null, 2), 'utf-8');
  return updated;
}
