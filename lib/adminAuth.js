import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import {
  getAdminPasswordHash,
  setAdminPasswordHash,
  getAllAdminUsers,
  createAdminUser,
  updateAdminUserLogin,
} from '@/lib/db';

const JWT_SECRET = process.env.JWT_SECRET || 'contalk_dev_secret_key_change_in_production';
const ADMIN_COOKIE = 'ct_admin_token';
const ADMIN_EXPIRES_IN = '8h';

function parseCookies(cookieHeader) {
  const out = {};
  if (!cookieHeader) return out;
  for (const part of String(cookieHeader).split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (!key) continue;
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  }
  return out;
}

function getCookieOptions(maxAgeSeconds) {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: maxAgeSeconds,
  };
}

/** Sign an admin JWT (kind: 'admin'). */
export function signAdminToken(payload) {
  return jwt.sign({ ...payload, kind: 'admin' }, JWT_SECRET, { expiresIn: ADMIN_EXPIRES_IN });
}

/** Verify an admin JWT. Returns the decoded payload or null. */
export function verifyAdminToken(token) {
  if (!token) return null;
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    return decoded.kind === 'admin' ? decoded : null;
  } catch {
    return null;
  }
}

/** Extract the admin session from the HttpOnly admin cookie. */
export function getAdminSessionFromRequest(request) {
  const cookies = parseCookies(request.headers.get('cookie') || '');
  return verifyAdminToken(cookies[ADMIN_COOKIE]);
}

/** Attach the admin session cookie to a NextResponse. */
export function attachAdminCookie(response, token) {
  response.cookies.set(ADMIN_COOKIE, token, getCookieOptions(60 * 60 * 8));
  return response;
}

/** Clear the admin session cookie. */
export function clearAdminCookie(response) {
  response.cookies.set(ADMIN_COOKIE, '', getCookieOptions(0));
  return response;
}

/** Verify the admin login credentials against Admin Accounts, Database Hash, Environment, or Default seed. */
export async function verifyAdminCredentials(username = 'admin', password) {
  const u = String(username || 'admin').trim().toLowerCase();
  const p = String(password || '');

  // 1. Check if there are named Admin Accounts in the database
  try {
    const adminUsers = await getAllAdminUsers();
    if (adminUsers.length > 0) {
      const found = adminUsers.find((a) => a.username === u);
      if (found && found.passwordHash) {
        const match = await bcrypt.compare(p, found.passwordHash);
        if (match) {
          await updateAdminUserLogin(u);
          return {
            id: found.id,
            username: found.username,
            role: found.role || 'admin',
          };
        }
      }
      // If admin users exist in the DB and user didn't match any, still check if root "admin" fallback applies
      if (u !== 'admin') {
        return null;
      }
    }
  } catch (err) {
    console.error('[verifyAdminCredentials adminUsers]', err);
  }

  // 2. Check root/global password in database
  try {
    const dbHash = await getAdminPasswordHash();
    if (dbHash) {
      const match = await bcrypt.compare(p, dbHash);
      if (match) {
        return { id: 'admin', username: u || 'admin', role: 'superadmin' };
      }
    }
  } catch (err) {
    console.error('[verifyAdminCredentials dbHash]', err);
  }

  // 3. Check environment variables
  const envHash = process.env.ADMIN_PASSWORD_HASH;
  const envPlain = process.env.ADMIN_PASSWORD;

  if (envHash) {
    const match = await bcrypt.compare(p, envHash);
    if (match) {
      return { id: 'admin', username: u || 'admin', role: 'superadmin' };
    }
  }

  if (envPlain && p === envPlain) {
    return { id: 'admin', username: u || 'admin', role: 'superadmin' };
  }

  // 4. Default seed "admin" if nothing configured yet
  const adminUsers = await getAllAdminUsers().catch(() => []);
  const dbHash = await getAdminPasswordHash().catch(() => null);
  if (!envHash && !envPlain && !dbHash && adminUsers.length === 0 && p === 'admin') {
    return { id: 'admin', username: u || 'admin', role: 'superadmin' };
  }

  return null;
}

/** Verify backwards compatible password check */
export async function verifyAdminPassword(password) {
  const result = await verifyAdminCredentials('admin', password);
  return Boolean(result);
}

/** Change and store the new admin password in the database. */
export async function updateAdminPassword(newPassword) {
  const p = String(newPassword || '').trim();
  if (p.length < 5) {
    throw new Error('Password must be at least 5 characters');
  }
  const hash = await bcrypt.hash(p, 10);
  await setAdminPasswordHash(hash);
  return true;
}

export { ADMIN_COOKIE };
