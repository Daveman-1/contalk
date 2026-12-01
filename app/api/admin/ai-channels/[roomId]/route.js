import { NextResponse } from 'next/server';
import { getAdminSessionFromRequest } from '@/lib/adminAuth';
import {
  getAiChannelByRoomId,
  upsertAiChannel,
  deleteAiChannel,
  logAdminAction,
} from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function PATCH(request, { params }) {
  try {
    const admin = getAdminSessionFromRequest(request);
    if (!admin) {
      return NextResponse.json({ error: 'Admin session required' }, { status: 401 });
    }

    const { roomId } = params;
    const existing = await getAiChannelByRoomId(roomId);
    if (!existing) {
      return NextResponse.json({ error: 'AI channel not found' }, { status: 404 });
    }

    const body = await request.json();
    if (body.systemPrompt !== undefined && String(body.systemPrompt).trim().length < 15) {
      return NextResponse.json(
        { error: 'System prompt must be at least 15 characters' },
        { status: 400 }
      );
    }

    const updated = await upsertAiChannel({
      roomId,
      ...(body.name !== undefined ? { name: body.name } : {}),
      ...(body.description !== undefined ? { description: body.description } : {}),
      ...(body.icon !== undefined ? { icon: body.icon } : {}),
      ...(body.mode !== undefined ? { mode: body.mode } : {}),
      ...(body.botName !== undefined ? { botName: body.botName } : {}),
      ...(body.botAvatar !== undefined ? { botAvatar: body.botAvatar } : {}),
      ...(body.enabled !== undefined ? { enabled: body.enabled } : {}),
      ...(body.crossPostToFeed !== undefined ? { crossPostToFeed: body.crossPostToFeed } : {}),
      ...(body.intervalMinutes !== undefined ? { intervalMinutes: body.intervalMinutes } : {}),
      ...(body.systemPrompt !== undefined ? { systemPrompt: body.systemPrompt } : {}),
    });

    const adminIdentifier = admin.username || admin.id || 'admin';
    await logAdminAction({
      adminUsername: adminIdentifier,
      action: 'UPDATE_AI_CHANNEL',
      target: updated.name,
      details: {
        roomId,
        enabled: updated.enabled,
        crossPostToFeed: updated.crossPostToFeed,
        intervalMinutes: updated.intervalMinutes,
      },
    }).catch(() => {});

    return NextResponse.json({ channel: updated });
  } catch (err) {
    console.error('[api/admin/ai-channels PATCH]', err);
    return NextResponse.json({ error: 'Failed to update AI channel' }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  try {
    const admin = getAdminSessionFromRequest(request);
    if (!admin) {
      return NextResponse.json({ error: 'Admin session required' }, { status: 401 });
    }

    const { roomId } = params;
    const existing = await getAiChannelByRoomId(roomId);
    if (!existing) {
      return NextResponse.json({ error: 'AI channel not found' }, { status: 404 });
    }
    if (existing.isBuiltIn) {
      return NextResponse.json(
        { error: 'Built-in AI channels cannot be deleted—pause them instead.' },
        { status: 400 }
      );
    }

    await deleteAiChannel(roomId, { removeRoom: true });

    const adminIdentifier = admin.username || admin.id || 'admin';
    await logAdminAction({
      adminUsername: adminIdentifier,
      action: 'DELETE_AI_CHANNEL',
      target: existing.name,
      details: { roomId },
    }).catch(() => {});

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('[api/admin/ai-channels DELETE]', err);
    return NextResponse.json({ error: 'Failed to delete AI channel' }, { status: 500 });
  }
}
