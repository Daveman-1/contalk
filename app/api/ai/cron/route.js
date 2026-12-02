import { NextResponse } from 'next/server';
import { getAllAiChannels, getRedis } from '@/lib/db';
import { runAiChannelPost } from '@/lib/aiRunner';
import { isGeminiConfigured } from '@/lib/gemini';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const NO_STORE = { 'Cache-Control': 'no-store, no-cache, must-revalidate' };

async function handleCron(request) {
  try {
    // Optional CRON_SECRET guard if configured (clients calling with ?source=client skip secret but respect cooldown)
    const { searchParams } = new URL(request.url);
    const isClientPing = searchParams.get('source') === 'client';
    const cronSecret = process.env.CRON_SECRET;

    if (!isClientPing && cronSecret) {
      const auth = request.headers.get('authorization') || '';
      if (auth !== `Bearer ${cronSecret}`) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: NO_STORE });
      }
    }

    if (!isGeminiConfigured()) {
      return NextResponse.json(
        { ok: false, reason: 'GEMINI_API_KEY not configured', results: [] },
        { headers: NO_STORE }
      );
    }

    // For passive browser pings, debounce checks globally in Redis (once every 120s)
    if (isClientPing) {
      const redis = getRedis();
      if (redis) {
        const acquired = await redis
          .set('ct:ai:cron:client_cooldown', '1', { nx: true, ex: 120 })
          .catch(() => '1');
        if (!acquired) {
          return NextResponse.json(
            { ok: true, skipped: true, reason: 'Recently checked', results: [] },
            { headers: NO_STORE }
          );
        }
      }
    }

    const channels = await getAllAiChannels();
    const results = [];

    for (const ch of channels) {
      if (!ch?.roomId || !ch.enabled) {
        results.push({ roomId: ch?.roomId, generated: false, reason: 'Paused' });
        continue;
      }
      try {
        const res = await runAiChannelPost(ch.roomId, { force: false });
        results.push({
          roomId: ch.roomId,
          name: ch.name,
          generated: !res.skipped,
          reason: res.reason || null,
          title: res.title || null,
          crossPosted: Boolean(res.feedPost),
        });
      } catch (err) {
        console.error(`[api/ai/cron] ${ch.roomId}:`, err);
        results.push({
          roomId: ch.roomId,
          name: ch.name,
          generated: false,
          error: err?.message || 'Generation failed',
        });
      }
    }

    return NextResponse.json(
      {
        ok: true,
        checked: channels.length,
        generatedCount: results.filter((r) => r.generated).length,
        results,
      },
      { headers: NO_STORE }
    );
  } catch (err) {
    console.error('[api/ai/cron]', err);
    return NextResponse.json({ ok: false, error: 'AI cron failed' }, { status: 500, headers: NO_STORE });
  }
}

export async function GET(request) {
  return handleCron(request);
}

export async function POST(request) {
  return handleCron(request);
}
