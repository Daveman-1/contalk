import { NextResponse } from 'next/server';
import { getAdminSessionFromRequest } from '@/lib/adminAuth';
import { getBans } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    const admin = getAdminSessionFromRequest(request);
    if (!admin) {
      return NextResponse.json({ error: 'Admin session required' }, { status: 401 });
    }

    const bans = await getBans();
    return NextResponse.json({ bans });
  } catch (err) {
    console.error('[api/admin/bans]', err);
    return NextResponse.json({ error: 'Failed to load bans' }, { status: 500 });
  }
}
