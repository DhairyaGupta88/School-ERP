import { NextResponse } from 'next/server';
import { authenticateUser, createSessionToken, SESSION_COOKIE_NAME } from '@/lib/auth';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const result = await authenticateUser(String(body.userId || ''), String(body.password || ''));
    if (!result.ok) {
      return NextResponse.json({ success: false, error: result.error }, { status: 401 });
    }

    const token = await createSessionToken(result.user);
    const res = NextResponse.json({ success: true, user: result.user });
    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 30 * 24 * 60 * 60
    });
    return res;
  } catch (error) {
    console.error('POST /api/auth/login error:', error);
    return NextResponse.json({ success: false, error: 'Failed to sign in.' }, { status: 500 });
  }
}
