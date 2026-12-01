import { NextResponse } from 'next/server';
import { runAiChannelPost } from '@/lib/aiRunner';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function POST(request) {
  try {
    const body = await request.json().catch(() => ({}));
    const roomId = String(body?.roomId || '').trim();
    if (!roomId) {
      return NextResponse.json({ skipped: true, reason: 'roomId required' }, { status: 400 });
    }

    const result = await runAiChannelPost(roomId, { force: false });
    return NextResponse.json({
      generated: !result.skipped,
      reason: result.reason || null,
      title: result.title || null,
      crossPosted: Boolean(result.feedPost),
    });
  } catch (err) {
    console.error('[api/ai/tick POST]', err);
    return NextResponse.json({ generated: false, error: 'AI tick failed' }, { status: 500 });
  }
}
