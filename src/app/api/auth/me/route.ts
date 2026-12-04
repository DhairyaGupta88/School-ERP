import { NextResponse } from 'next/server';
import { getCurrentSessionUser, readUsers } from '@/lib/auth';

export async function GET() {
  try {
    const user = await getCurrentSessionUser();
    const usersCount = (await readUsers()).length;
    return NextResponse.json({
      success: true,
      authenticated: Boolean(user),
      user,
      hasAnyAccount: usersCount > 0
    });
  } catch (error) {
    console.error('GET /api/auth/me error:', error);
    return NextResponse.json({ success: false, authenticated: false, hasAnyAccount: false }, { status: 500 });
  }
}
