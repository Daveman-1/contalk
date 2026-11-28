import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';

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

/** Verify the admin login password against ADMIN_PASSWORD_HASH or ADMIN_PASSWORD. */
export async function verifyAdminPassword(password) {
  const hash = process.env.ADMIN_PASSWORD_HASH;
  const plaintext = process.env.ADMIN_PASSWORD;

  if (hash) {
    const match = await bcrypt.compare(password, hash);
    if (match) return true;
  }

  if (plaintext && password === plaintext) {
    return true;
  }

  // Developer fallback for localhost if not configured yet:
  // default dev password: "admin"
  if (!hash && !plaintext && process.env.NODE_ENV !== 'production' && password === 'admin') {
    return true;
  }

  return false;
}

export { ADMIN_COOKIE };
