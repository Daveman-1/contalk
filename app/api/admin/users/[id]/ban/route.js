import { NextResponse } from 'next/server';
import { getAdminSessionFromRequest } from '@/lib/adminAuth';
import { banUser } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function POST(request, { params }) {
  try {
    const admin = getAdminSessionFromRequest(request);
    if (!admin) {
      return NextResponse.json({ error: 'Admin session required' }, { status: 401 });
    }

    const { id } = params;
    const { reason } = await request.json().catch(() => ({}));

    const adminIdentifier = admin.username || admin.name || admin.id || 'admin';
    const record = await banUser(id, reason || 'Banned by administrator', adminIdentifier);

    const { logAdminAction } = await import('@/lib/db');
    await logAdminAction({
      adminUsername: adminIdentifier,
      action: 'BAN_USER',
      target: id,
      details: { reason: reason || 'Banned by administrator' },
    }).catch(() => {});

    return NextResponse.json({ ok: true, record });
  } catch (err) {
    console.error('[api/admin/users/ban]', err);
    return NextResponse.json({ error: 'Failed to ban user' }, { status: 500 });
  }
}
