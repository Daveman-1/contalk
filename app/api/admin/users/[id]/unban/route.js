import { NextResponse } from 'next/server';
import { getAdminSessionFromRequest } from '@/lib/adminAuth';
import { unbanUser } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function POST(request, { params }) {
  try {
    const admin = getAdminSessionFromRequest(request);
    if (!admin) {
      return NextResponse.json({ error: 'Admin session required' }, { status: 401 });
    }

    const { id } = params;
    await unbanUser(id);

    const adminIdentifier = admin.username || admin.name || admin.id || 'admin';
    const { logAdminAction } = await import('@/lib/db');
    await logAdminAction({
      adminUsername: adminIdentifier,
      action: 'UNBAN_USER',
      target: id,
    }).catch(() => {});

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('[api/admin/users/unban]', err);
    return NextResponse.json({ error: 'Failed to unban user' }, { status: 500 });
  }
}
