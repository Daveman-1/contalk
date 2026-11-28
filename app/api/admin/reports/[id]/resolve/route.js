import { NextResponse } from 'next/server';
import { getAdminSessionFromRequest } from '@/lib/adminAuth';
import { resolveReport } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function POST(request, { params }) {
  try {
    const admin = getAdminSessionFromRequest(request);
    if (!admin) {
      return NextResponse.json({ error: 'Admin session required' }, { status: 401 });
    }

    const { id } = params;
    const { removed } = await resolveReport(id);

    const adminIdentifier = admin.username || admin.name || admin.id || 'admin';
    const { logAdminAction } = await import('@/lib/db');
    await logAdminAction({
      adminUsername: adminIdentifier,
      action: 'RESOLVE_REPORT',
      target: id,
    }).catch(() => {});

    return NextResponse.json({ ok: true, removed });
  } catch (err) {
    console.error('[api/admin/reports/resolve]', err);
    return NextResponse.json({ error: 'Failed to resolve report' }, { status: 500 });
  }
}
