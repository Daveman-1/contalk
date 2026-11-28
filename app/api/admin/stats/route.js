import { NextResponse } from 'next/server';
import { getAdminSessionFromRequest } from '@/lib/adminAuth';
import {
  getRedis,
  getAllRooms,
  getAllPosts,
  getOnlineState,
  readLocalStore,
  getBans,
  getReports,
} from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    const admin = getAdminSessionFromRequest(request);
    if (!admin) {
      return NextResponse.json({ error: 'Admin session required' }, { status: 401 });
    }

    const redis = getRedis();
    const online = await getOnlineState();
    const rooms = await getAllRooms();
    const posts = await getAllPosts();
    const bans = await getBans();
    const reports = await getReports();

    const pendingReports = reports.filter((r) => !r.resolvedAt).length;

    let randomQueue = 0;
    let randomSessions = 0;
    if (redis) {
      const queue = (await redis.get('ct:random:queue')) || '[]';
      randomQueue = JSON.parse(queue).length;
      // Count active random sessions
      const keys = await redis.keys('ct:random:session:*');
      randomSessions = keys.length;
    } else {
      const store = readLocalStore();
      randomQueue = store.randomQueue.length;
      randomSessions = Object.keys(store.randomSessions || {}).length;
    }

    return NextResponse.json({
      onlineUsers: online.onlineUsers.length,
      totalRooms: rooms.length,
      totalPosts: posts.length,
      pendingReports,
      totalReports: reports.length,
      totalBans: bans.length,
      randomQueue,
      randomSessions,
    });
  } catch (err) {
    console.error('[api/admin/stats]', err);
    return NextResponse.json({ error: 'Failed to load stats' }, { status: 500 });
  }
}
