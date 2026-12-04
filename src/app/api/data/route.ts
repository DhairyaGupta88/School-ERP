import { NextResponse } from 'next/server';
import { readDb, writeDb, replaceDb, getEmptyDb } from '@/lib/db';
import { getCurrentSessionUser } from '@/lib/auth';

export async function GET() {
  try {
    const user = await getCurrentSessionUser();
    if (!user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }
    const data = await readDb();
    return NextResponse.json({ success: true, data });
  } catch (error) {
    console.error('GET /api/data error:', error);
    return NextResponse.json({ success: false, error: 'Failed to read local database' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await getCurrentSessionUser();
    if (!user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }
    const body = await req.json();
    if (body.action === 'clear_all') {
      const saved = await replaceDb(getEmptyDb());
      return NextResponse.json({ success: true, data: saved });
    }

    const saved = await writeDb(body.data || {});
    return NextResponse.json({ success: true, data: saved });
  } catch (error) {
    console.error('POST /api/data error:', error);
    return NextResponse.json({ success: false, error: 'Failed to save to local database' }, { status: 500 });
  }
}
