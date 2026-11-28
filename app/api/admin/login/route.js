import { NextResponse } from 'next/server';
import { signAdminToken, attachAdminCookie, verifyAdminPassword } from '@/lib/adminAuth';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  try {
    const { password } = await request.json();

    if (!password) {
      return NextResponse.json({ error: 'Password is required' }, { status: 400 });
    }

    const ok = await verifyAdminPassword(password);
    if (!ok) {
      return NextResponse.json({ error: 'Invalid admin password' }, { status: 401 });
    }

    const token = signAdminToken({ id: 'admin', name: 'Admin' });

    const res = NextResponse.json({ ok: true });
    attachAdminCookie(res, token);
    return res;
  } catch (err) {
    console.error('[api/admin/login]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
