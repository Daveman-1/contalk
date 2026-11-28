import { NextResponse } from 'next/server';
import { getAdminSessionFromRequest } from '@/lib/adminAuth';
import { getReports } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    const admin = getAdminSessionFromRequest(request);
    if (!admin) {
      return NextResponse.json({ error: 'Admin session required' }, { status: 401 });
    }

    const reports = await getReports();
    return NextResponse.json({ reports });
  } catch (err) {
    console.error('[api/admin/reports]', err);
    return NextResponse.json({ error: 'Failed to load reports' }, { status: 500 });
  }
}
