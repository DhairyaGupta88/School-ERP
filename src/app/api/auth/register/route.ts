import { NextResponse } from 'next/server';
import { registerUserAccount, createSessionToken, SESSION_COOKIE_NAME } from '@/lib/auth';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const password = String(body.password || '');
    const confirmPassword = body.confirmPassword !== undefined ? String(body.confirmPassword) : password;

    if (password !== confirmPassword) {
      return NextResponse.json({ success: false, error: 'Passwords do not match.' }, { status: 400 });
    }

    const result = await registerUserAccount({
      userId: String(body.userId || ''),
      password,
      fullName: String(body.fullName || ''),
      role: String(body.role || 'Admin')
    });

    if (!result.ok) {
      return NextResponse.json({ success: false, error: result.error }, { status: 400 });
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
    console.error('POST /api/auth/register error:', error);
    return NextResponse.json({ success: false, error: 'Failed to register account.' }, { status: 500 });
  }
}
