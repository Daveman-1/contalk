import { NextResponse } from 'next/server';
import { getAdminSessionFromRequest, updateAdminPassword } from '@/lib/adminAuth';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  try {
    const admin = getAdminSessionFromRequest(request);
    if (!admin) {
      return NextResponse.json({ error: 'Admin session required' }, { status: 401 });
    }

    const { newPassword } = await request.json();
    if (!newPassword || newPassword.length < 5) {
      return NextResponse.json({ error: 'Password must be at least 5 characters' }, { status: 400 });
    }

    await updateAdminPassword(newPassword);
    return NextResponse.json({ ok: true, message: 'Admin password updated in database successfully' });
  } catch (err) {
    console.error('[api/admin/password POST]', err);
    return NextResponse.json({ error: err.message || 'Failed to update admin password' }, { status: 500 });
  }
}
