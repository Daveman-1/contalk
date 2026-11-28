import { NextResponse } from 'next/server';
import { getAdminSessionFromRequest } from '@/lib/adminAuth';
import { getAllAdminUsers, createAdminUser, deleteAdminUser, logAdminAction } from '@/lib/db';
import bcrypt from 'bcryptjs';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    const admin = getAdminSessionFromRequest(request);
    if (!admin) {
      return NextResponse.json({ error: 'Admin session required' }, { status: 401 });
    }

    const admins = await getAllAdminUsers();
    // Return sanitized admin list without password hashes
    const sanitized = admins.map((a) => ({
      id: a.id,
      username: a.username,
      role: a.role || 'admin',
      createdBy: a.createdBy || 'system',
      createdAt: a.createdAt,
      lastLogin: a.lastLogin,
    }));

    return NextResponse.json({
      admins: sanitized,
      currentAdmin: {
        id: admin.id,
        username: admin.username || admin.name || 'admin',
        role: admin.role || 'admin',
      },
    });
  } catch (err) {
    console.error('[api/admin/admins GET]', err);
    return NextResponse.json({ error: 'Failed to fetch admins' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const currentAdmin = getAdminSessionFromRequest(request);
    if (!currentAdmin) {
      return NextResponse.json({ error: 'Admin session required' }, { status: 401 });
    }

    const { username, password, role = 'admin' } = await request.json();

    const u = String(username || '').trim().toLowerCase();
    const p = String(password || '').trim();

    if (!u || u.length < 3) {
      return NextResponse.json({ error: 'Username must be at least 3 characters' }, { status: 400 });
    }
    if (!/^[a-z0-9_-]+$/.test(u)) {
      return NextResponse.json({ error: 'Username can only contain letters, numbers, hyphens and underscores' }, { status: 400 });
    }
    if (!p || p.length < 5) {
      return NextResponse.json({ error: 'Password must be at least 5 characters' }, { status: 400 });
    }

    const passwordHash = await bcrypt.hash(p, 10);
    const creatorUsername = currentAdmin.username || currentAdmin.name || 'admin';

    const newAdmin = await createAdminUser({
      username: u,
      passwordHash,
      createdBy: creatorUsername,
      role: role === 'superadmin' ? 'superadmin' : 'admin',
    });

    await logAdminAction({
      adminUsername: creatorUsername,
      action: 'CREATE_ADMIN',
      target: u,
      details: { role: newAdmin.role },
    }).catch(() => {});

    return NextResponse.json({
      ok: true,
      admin: {
        id: newAdmin.id,
        username: newAdmin.username,
        role: newAdmin.role,
        createdAt: newAdmin.createdAt,
      },
    });
  } catch (err) {
    console.error('[api/admin/admins POST]', err);
    return NextResponse.json({ error: err.message || 'Failed to create admin' }, { status: 400 });
  }
}

export async function DELETE(request) {
  try {
    const currentAdmin = getAdminSessionFromRequest(request);
    if (!currentAdmin) {
      return NextResponse.json({ error: 'Admin session required' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    const username = searchParams.get('username');

    if (!id) {
      return NextResponse.json({ error: 'Admin ID is required' }, { status: 400 });
    }

    const currentUsername = currentAdmin.username || currentAdmin.name || 'admin';
    if (username && username.toLowerCase() === currentUsername.toLowerCase()) {
      return NextResponse.json({ error: 'You cannot delete your own admin account while logged in.' }, { status: 400 });
    }

    const ok = await deleteAdminUser(id);
    if (!ok) {
      return NextResponse.json({ error: 'Admin user not found' }, { status: 404 });
    }

    await logAdminAction({
      adminUsername: currentUsername,
      action: 'DELETE_ADMIN',
      target: username || id,
    }).catch(() => {});

    return NextResponse.json({ ok: true, id });
  } catch (err) {
    console.error('[api/admin/admins DELETE]', err);
    return NextResponse.json({ error: 'Failed to delete admin' }, { status: 500 });
  }
}
