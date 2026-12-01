import { NextResponse } from 'next/server';
import { v4 as uuidv4 } from 'uuid';
import { getAdminSessionFromRequest } from '@/lib/adminAuth';
import {
  getAllAiChannels,
  upsertAiChannel,
  findRoomBySlug,
  createRoom,
  logAdminAction,
} from '@/lib/db';
import { isGeminiConfigured } from '@/lib/gemini';

export const dynamic = 'force-dynamic';

const NO_STORE = { 'Cache-Control': 'no-store, no-cache, must-revalidate' };

export async function GET(request) {
  try {
    const admin = getAdminSessionFromRequest(request);
    if (!admin) {
      return NextResponse.json({ error: 'Admin session required' }, { status: 401 });
    }

    const channels = await getAllAiChannels();
    return NextResponse.json(
      { channels, geminiConfigured: isGeminiConfigured() },
      { headers: NO_STORE }
    );
  } catch (err) {
    console.error('[api/admin/ai-channels GET]', err);
    return NextResponse.json({ error: 'Failed to load AI channels' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const admin = getAdminSessionFromRequest(request);
    if (!admin) {
      return NextResponse.json({ error: 'Admin session required' }, { status: 401 });
    }

    const body = await request.json();
    const name = String(body.name || '').trim();
    const description = String(body.description || '').trim();
    const systemPrompt = String(body.systemPrompt || '').trim();
    const botName = String(body.botName || `${name} AI`).trim();
    const botAvatar = String(body.botAvatar || 'robot').trim();
    const icon = String(body.icon || 'zap').trim();
    const mode = ['perspective_story', 'red_blue_pill', 'custom'].includes(body.mode)
      ? body.mode
      : 'custom';
    const intervalMinutes = Math.max(0, Math.min(10080, Number(body.intervalMinutes) || 0));
    const crossPostToFeed = Boolean(body.crossPostToFeed);
    const enabled = body.enabled !== false;

    if (name.length < 2 || name.length > 40) {
      return NextResponse.json({ error: 'Channel name must be 2–40 characters' }, { status: 400 });
    }
    if (systemPrompt.length < 15) {
      return NextResponse.json(
        { error: 'System prompt must be at least 15 characters' },
        { status: 400 }
      );
    }

    const slug = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');

    if (!slug) {
      return NextResponse.json({ error: 'Channel name must include letters or numbers' }, { status: 400 });
    }

    if (await findRoomBySlug(slug)) {
      return NextResponse.json({ error: 'A channel with that name already exists' }, { status: 409 });
    }

    const roomId = `room_ai_${uuidv4().slice(0, 8)}`;
    const adminIdentifier = admin.username || admin.id || 'admin';

    const room = await createRoom({
      id: roomId,
      name,
      slug,
      description: description || 'AI-powered ConTalk channel',
      icon,
      isAiChannel: true,
      created_by: `${adminIdentifier} (AI)`,
    });

    const channel = await upsertAiChannel({
      roomId,
      name,
      slug,
      description: room.description,
      icon,
      mode,
      botName,
      botAvatar,
      enabled,
      crossPostToFeed,
      intervalMinutes,
      isBuiltIn: false,
      systemPrompt,
    });

    await logAdminAction({
      adminUsername: adminIdentifier,
      action: 'CREATE_AI_CHANNEL',
      target: `${name} (#${slug})`,
      details: { mode, crossPostToFeed, intervalMinutes },
    }).catch(() => {});

    return NextResponse.json({ room, channel }, { status: 201 });
  } catch (err) {
    console.error('[api/admin/ai-channels POST]', err);
    return NextResponse.json({ error: 'Failed to create AI channel' }, { status: 500 });
  }
}
