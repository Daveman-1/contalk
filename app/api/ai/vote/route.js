import { NextResponse } from 'next/server';
import { castPillVote, isBanned } from '@/lib/db';
import { getSessionFromRequest } from '@/lib/auth';
import { getRateLimitKey, rateLimit } from '@/lib/rateLimit';

export const dynamic = 'force-dynamic';

const NO_STORE = { 'Cache-Control': 'no-store, no-cache, must-revalidate' };

export async function POST(request) {
  try {
    const session = getSessionFromRequest(request);
    if (!session.active) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: NO_STORE });
    }

    if (await isBanned(session.active.id)) {
      return NextResponse.json({ error: 'Your account has been banned.' }, { status: 403, headers: NO_STORE });
    }

    const limit = await rateLimit(getRateLimitKey(request, `pill_vote_${session.active.id}`), {
      max: 40,
      windowMs: 60000,
    });
    if (!limit.allowed) {
      return NextResponse.json(
        { error: 'Too many votes. Please wait a moment.' },
        { status: 429, headers: NO_STORE }
      );
    }

    const body = await request.json().catch(() => ({}));
    const roomId = String(body.roomId || '').trim();
    const messageId = String(body.messageId || '').trim();
    const choice = body.choice === 'red' ? 'red' : body.choice === 'blue' ? 'blue' : '';

    if (!roomId.startsWith('chatroom:') || !messageId || !choice) {
      return NextResponse.json(
        { error: 'Valid roomId, messageId, and choice ("red" or "blue") are required.' },
        { status: 400, headers: NO_STORE }
      );
    }

    const result = await castPillVote({
      roomId,
      messageId,
      voterId: session.active.id,
      choice,
    });

    return NextResponse.json(result, { headers: NO_STORE });
  } catch (err) {
    console.error('[api/ai/vote POST]', err);
    return NextResponse.json({ error: 'Failed to record vote' }, { status: 500, headers: NO_STORE });
  }
}
