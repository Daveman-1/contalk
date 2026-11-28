import { NextResponse } from 'next/server';
import { getAdminSessionFromRequest } from '@/lib/adminAuth';
import { getAdminAuditLogs } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    const admin = getAdminSessionFromRequest(request);
    if (!admin) {
      return NextResponse.json({ error: 'Admin session required' }, { status: 401 });
    }

    const logs = await getAdminAuditLogs(100);
    return NextResponse.json({ logs });
  } catch (err) {
    console.error('[api/admin/audit GET]', err);
    return NextResponse.json({ error: 'Failed to fetch audit logs' }, { status: 500 });
  }
}
