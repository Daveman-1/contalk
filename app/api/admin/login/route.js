import { NextResponse } from 'next/server';
import { signAdminToken, attachAdminCookie, verifyAdminCredentials } from '@/lib/adminAuth';
import { logAdminAction } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  try {
    const { username, password } = await request.json();

    if (!password) {
      return NextResponse.json({ error: 'Password is required' }, { status: 400 });
    }

    const adminUser = await verifyAdminCredentials(username || 'admin', password);
    if (!adminUser) {
      return NextResponse.json({ error: 'Invalid admin username or password' }, { status: 401 });
    }

    const token = signAdminToken({
      id: adminUser.id,
      name: adminUser.username,
      username: adminUser.username,
      role: adminUser.role,
    });

    await logAdminAction({
      adminUsername: adminUser.username,
      action: 'LOGIN',
      details: { role: adminUser.role },
    }).catch(() => {});

    const res = NextResponse.json({ ok: true, admin: { username: adminUser.username, role: adminUser.role } });
    attachAdminCookie(res, token);
    return res;
  } catch (err) {
    console.error('[api/admin/login]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
