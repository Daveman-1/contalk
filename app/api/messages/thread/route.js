import { NextResponse } from 'next/server';
import { v4 as uuidv4 } from 'uuid';
import { getSessionFromRequest } from '@/lib/auth';
import { getThreadMessages, addThreadMessage, isBanned } from '@/lib/db';
import { checkContentSafety } from '@/lib/moderation';
import { getRateLimitKey, rateLimit } from '@/lib/rateLimit';

export const dynamic = 'force-dynamic';

const NO_STORE = { 'Cache-Control': 'no-store, no-cache, must-revalidate' };

export async function GET(request) {
  try {
    const session = getSessionFromRequest(request);
    if (!session.active) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: NO_STORE });
    }

    const { searchParams } = new URL(request.url);
    const messageId = String(searchParams.get('messageId') || '').trim();
    if (!messageId) {
      return NextResponse.json({ comments: [] }, { headers: NO_STORE });
    }

    const comments = await getThreadMessages(messageId, 200);
    return NextResponse.json({ comments }, { headers: NO_STORE });
  } catch (err) {
    console.error('[api/messages/thread GET]', err);
    return NextResponse.json({ error: 'Failed to load discussion' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const session = getSessionFromRequest(request);
    if (!session.active) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const banRecord = await isBanned(session.active.id);
    if (banRecord) {
      return NextResponse.json(
        { error: `You have been suspended from posting: ${banRecord.reason || 'Policy violation'}` },
        { status: 403 }
      );
    }

    const rlKey = getRateLimitKey(request, session.active.id, 'thread_comment');
    const rl = await rateLimit(rlKey, { limit: 25, windowSeconds: 60 });
    if (!rl.allowed) {
      return NextResponse.json(
        { error: 'You are commenting too fast. Please wait a moment.' },
        { status: 429 }
      );
    }

    const { roomId, messageId, content, senderAvatar } = await request.json();
    const r = String(roomId || '').trim();
    const mId = String(messageId || '').trim();
    if (!r.startsWith('chatroom:') || !mId) {
      return NextResponse.json({ error: 'Valid chatroom roomId and messageId are required' }, { status: 400 });
    }

    const safety = checkContentSafety(content, { maxLength: 1000 });
    if (!safety.ok) {
      return NextResponse.json({ error: safety.reason }, { status: 400 });
    }

    const { comment, meta } = await addThreadMessage({
      roomId: r,
      parentMessageId: mId,
      id: uuidv4(),
      sender: session.active.name,
      senderId: session.active.id,
      senderAvatar: senderAvatar ? String(senderAvatar).slice(0, 24) : null,
      content: String(content).trim(),
    });

    return NextResponse.json({ comment, meta }, { status: 201 });
  } catch (err) {
    console.error('[api/messages/thread POST]', err);
    return NextResponse.json({ error: 'Failed to post comment' }, { status: 500 });
  }
}
