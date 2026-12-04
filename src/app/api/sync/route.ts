import { NextResponse } from 'next/server';
import { getStorageMode, isCloudEnabled, cloudSet, resolveCloudConfig, listDetectedDbEnvKeys } from '@/lib/cloudStore';
import { getCurrentSessionUser, readLocalUsersSync, readUsers, writeUsers } from '@/lib/auth';
import { readDb, readLocalDbSync, replaceDb, syncLocalUploadsToCloud } from '@/lib/db';

export async function GET() {
  try {
    const user = await getCurrentSessionUser();
    if (!user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const cfg = resolveCloudConfig();
    const db = await readDb();
    const users = await readUsers();

    return NextResponse.json({
      success: true,
      mode: cfg.mode,
      matchedEnvKey: cfg.matchedEnvKey,
      detectedKeys: listDetectedDbEnvKeys(),
      cloudConnected: isCloudEnabled(),
      isVercel: Boolean(process.env.VERCEL),
      schoolsCount: db.schools.length,
      studentsCount: db.students.length,
      usersCount: users.length,
      lastSavedAt: db.lastSavedAt
    });
  } catch (error) {
    console.error('GET /api/sync error:', error);
    return NextResponse.json({ success: false, error: 'Failed to inspect sync status' }, { status: 500 });
  }
}

export async function POST() {
  try {
    const user = await getCurrentSessionUser();
    if (!user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    if (!isCloudEnabled()) {
      return NextResponse.json(
        {
          success: false,
          error:
            'No cloud database configured in .env.local / Vercel Environment Variables yet.'
        },
        { status: 400 }
      );
    }

    const localDb = readLocalDbSync();
    if (localDb.schools.length > 0) {
      await replaceDb(localDb);
    } else {
      await cloudSet('school_erp:db', JSON.stringify(await readDb()));
    }

    const localUsers = readLocalUsersSync();
    if (localUsers.length > 0) {
      const existingUsers = await readUsers();
      const merged = [...existingUsers];
      for (const lu of localUsers) {
        if (!merged.some(u => u.userId.toLowerCase() === lu.userId.toLowerCase())) {
          merged.push(lu);
        }
      }
      await writeUsers(merged);
    }

    const uploadedCount = await syncLocalUploadsToCloud();

    return NextResponse.json({
      success: true,
      schoolsSynced: localDb.schools.length,
      studentsSynced: localDb.students.length,
      photosSynced: uploadedCount
    });
  } catch (error) {
    console.error('POST /api/sync error:', error);
    return NextResponse.json({ success: false, error: 'Failed to sync local data to cloud' }, { status: 500 });
  }
}
