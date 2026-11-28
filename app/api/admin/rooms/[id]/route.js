import { NextResponse } from 'next/server';
import { getAdminSessionFromRequest } from '@/lib/adminAuth';
import { getAllRooms, readLocalStore, writeLocalStore, getRedis } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function DELETE(request, { params }) {
  try {
    const admin = getAdminSessionFromRequest(request);
    if (!admin) {
      return NextResponse.json({ error: 'Admin session required' }, { status: 401 });
    }

    const { id } = params;
    const redis = getRedis();

    if (redis) {
      const rooms = await getAllRooms();
      const filtered = rooms.filter((r) => r.id !== String(id));
      await redis.set('ct:rooms', JSON.stringify(filtered));
    } else {
      const store = readLocalStore();
      store.rooms = store.rooms.filter((r) => r.id !== String(id));
      writeLocalStore(store);
    }

    const adminIdentifier = admin.username || admin.name || admin.id || 'admin';
    const { logAdminAction } = await import('@/lib/db');
    await logAdminAction({
      adminUsername: adminIdentifier,
      action: 'DELETE_ROOM',
      target: id,
    }).catch(() => {});

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('[api/admin/rooms/delete]', err);
    return NextResponse.json({ error: 'Failed to delete room' }, { status: 500 });
  }
}
