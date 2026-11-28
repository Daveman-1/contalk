import { NextResponse } from 'next/server';
import { getAllPosts, createPost } from '@/lib/db';
import { getSessionFromRequest } from '@/lib/auth';
import { checkContentSafety } from '@/lib/moderation';
import { getRateLimitKey, rateLimit } from '@/lib/rateLimit';
import { isBanned } from '@/lib/db';
import { v4 as uuidv4 } from 'uuid';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const posts = await getAllPosts();
    return NextResponse.json({ posts });
  } catch (err) {
    console.error('[api/posts GET]', err);
    return NextResponse.json({ error: 'Failed to load posts' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const session = getSessionFromRequest(request);
    if (!session.active) {
      return NextResponse.json({ error: 'Session required' }, { status: 401 });
    }

    // Require registered account to publish takes to the public feed
    if (!session.account) {
      return NextResponse.json(
        {
          error: 'Posting to the public feed requires a free registered account. Please sign in or create an account.',
          requireAuth: true,
        },
        { status: 403 }
      );
    }

    if (await isBanned(session.active.id)) {
      return NextResponse.json({ error: 'Your account has been banned.' }, { status: 403 });
    }

    // Rate limit: max 10 posts per minute per account
    const postLimit = await rateLimit(getRateLimitKey(request, session.active.id), {
      max: 10,
      windowMs: 60000,
    });
    if (!postLimit.allowed) {
      return NextResponse.json(
        { error: 'You are posting too fast. Please slow down and try again later.' },
        { status: 429 }
      );
    }

    const { authorAvatar, isAnon, content } = await request.json();
    const safety = checkContentSafety(content, { maxLength: 500 });
    if (!safety.ok) {
      return NextResponse.json({ error: safety.reason }, { status: 400 });
    }

    // Preserve signed-in users' "Post anonymously" toggle using their verified anon token
    const effective = Boolean(isAnon) && session.anon ? session.anon : session.active;

    const post = await createPost({
      id: uuidv4(),
      author_id: effective.id,
      author_name: String(effective.name).slice(0, 32),
      author_avatar: authorAvatar ? String(authorAvatar).slice(0, 24) : null,
      is_anon: effective.isAnon,
      content: String(content).trim(),
    });

    return NextResponse.json({ post }, { status: 201 });
  } catch (err) {
    console.error('[api/posts POST]', err);
    return NextResponse.json({ error: 'Failed to create post' }, { status: 500 });
  }
}
