import { NextResponse } from 'next/server';
import { getAdminSessionFromRequest } from '@/lib/adminAuth';
import { getAllPosts, adminDeletePost } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    const admin = getAdminSessionFromRequest(request);
    if (!admin) {
      return NextResponse.json({ error: 'Admin session required' }, { status: 401 });
    }

    const posts = await getAllPosts();
    return NextResponse.json({ posts: posts.slice(0, 50) });
  } catch (err) {
    console.error('[api/admin/posts GET]', err);
    return NextResponse.json({ error: 'Failed to load posts' }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    const admin = getAdminSessionFromRequest(request);
    if (!admin) {
      return NextResponse.json({ error: 'Admin session required' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ error: 'Post ID is required' }, { status: 400 });
    }

    const result = await adminDeletePost(id);
    if (result.status === 'not_found') {
      return NextResponse.json({ error: 'Post not found' }, { status: 404 });
    }

    const adminIdentifier = admin.username || admin.name || admin.id || 'admin';
    const { logAdminAction } = await import('@/lib/db');
    await logAdminAction({
      adminUsername: adminIdentifier,
      action: 'DELETE_POST',
      target: id,
    }).catch(() => {});

    return NextResponse.json({ ok: true, id });
  } catch (err) {
    console.error('[api/admin/posts DELETE]', err);
    return NextResponse.json({ error: 'Failed to delete post' }, { status: 500 });
  }
}
