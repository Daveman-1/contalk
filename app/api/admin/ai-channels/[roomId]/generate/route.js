import { NextResponse } from 'next/server';
import { getAdminSessionFromRequest } from '@/lib/adminAuth';
import { logAdminAction } from '@/lib/db';
import { runAiChannelPost } from '@/lib/aiRunner';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function POST(request, { params }) {
  try {
    const admin = getAdminSessionFromRequest(request);
    if (!admin) {
      return NextResponse.json({ error: 'Admin session required' }, { status: 401 });
    }

    const { roomId } = params;
    const body = await request.json().catch(() => ({}));
    const topicHint = String(body?.topicHint || '').trim().slice(0, 160);

    const result = await runAiChannelPost(roomId, { force: true, topicHint });
    if (result.skipped) {
      return NextResponse.json(
        { error: result.reason || 'Generation skipped' },
        { status: 400 }
      );
    }

    const adminIdentifier = admin.username || admin.id || 'admin';
    await logAdminAction({
      adminUsername: adminIdentifier,
      action: 'AI_CHANNEL_GENERATE',
      target: result.channel?.name || roomId,
      details: {
        title: result.title,
        model: result.model,
        crossPosted: Boolean(result.feedPost),
      },
    }).catch(() => {});

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    console.error('[api/admin/ai-channels/generate POST]', err);
    return NextResponse.json(
      { error: err?.message || 'Gemini generation failed' },
      { status: 500 }
    );
  }
}
