import crypto from 'node:crypto';
import { dbQuery, findDatabaseUrl, newUuid, utcNowIso } from './db.js';
import { ApiHttpError } from './http.js';

const VALID_ROLES = new Set(['CITIZEN', 'DEPARTMENT_OFFICIAL', 'ADMINISTRATOR']);
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TOKEN_TTL_SECONDS = 60 * 60 * 24 * 14; // 14 days for test-run sessions
export const SESSION_COOKIE_NAME = 'civicresolve_session';

function getSigningSecret() {
  const explicit = (process.env.AUTH_SECRET_KEY || process.env.SESSION_SECRET || '').trim();
  if (explicit) return explicit;
  const dbUrl = findDatabaseUrl()?.url || '';
  return crypto
    .createHash('sha256')
    .update(`civicresolve-test-run-v2:${dbUrl || 'ephemeral'}`)
    .digest('hex');
}

function base64UrlEncode(input) {
  return Buffer.from(input).toString('base64url');
}

function base64UrlDecode(input) {
  return Buffer.from(input, 'base64url').toString('utf8');
}

export function normalizeRole(role) {
  const upper = String(role || 'CITIZEN').trim().toUpperCase();
  return VALID_ROLES.has(upper) ? upper : 'CITIZEN';
}

export function normalizeEmail(email) {
  const cleaned = String(email || '').trim().toLowerCase();
  if (!cleaned || !EMAIL_RE.test(cleaned)) {
    throw new ApiHttpError(400, 'INVALID_EMAIL', 'Please provide a valid email address.');
  }
  return cleaned;
}

export function deriveDisplayName(email, explicitName) {
  const trimmed = String(explicitName || '').trim();
  if (trimmed) return trimmed.slice(0, 120);
  const local = email.split('@')[0] || 'Civic User';
  const pretty = local
    .replace(/[._-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
  return (pretty || 'Civic User').slice(0, 120);
}

export function deriveUsername(email) {
  const local = (email.split('@')[0] || 'user')
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  const hash = crypto.createHash('sha1').update(email).digest('hex').slice(0, 6);
  return `${(local || 'user').slice(0, 60)}_${hash}`;
}

export function createAccessToken(user) {
  const nowSec = Math.floor(Date.now() / 1000);
  const payload = {
    sub: user.id,
    email: user.email,
    role: user.role,
    iat: nowSec,
    exp: nowSec + TOKEN_TTL_SECONDS,
  };
  const encoded = base64UrlEncode(JSON.stringify(payload));
  const sig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyAccessToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expected = crypto
    .createHmac('sha256', getSigningSecret())
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const payload = JSON.parse(base64UrlDecode(encoded));
    const nowSec = Math.floor(Date.now() / 1000);
    if (!payload.sub || !payload.exp || payload.exp < nowSec) return null;
    return payload;
  } catch {
    return null;
  }
}

export function serializeUser(row) {
  return {
    id: row.id,
    username: row.username,
    email: row.email,
    display_name: row.display_name || row.full_name,
    full_name: row.full_name || row.display_name,
    role: row.role,
    department: row.department || null,
    ward: row.ward || null,
    phone: row.phone || null,
    state: row.state || null,
    district: row.district || null,
    city: row.city || null,
    municipal_authority: row.municipal_authority || null,
    ward_number: row.ward_number || null,
    ward_name: row.ward_name || null,
    residential_address: row.residential_address || null,
    pin_code: row.pin_code || null,
    auth_provider: row.auth_provider || 'test_email',
    email_verified: Boolean(row.email_verified ?? true),
    status: row.status || 'ACTIVE',
    created_at: row.created_at,
    last_login_at: row.last_login_at || null,
  };
}

/**
 * Frictionless passwordless upsert: immediately creates or loads a user by email
 * with ZERO passwords, ZERO OTP, and ZERO auth verification.
 */
export async function upsertUserByEmail({ email, displayName, role, department, ward, phone }) {
  const cleanEmail = normalizeEmail(email);
  const hasExplicitRole = role !== undefined && role !== null && String(role).trim() !== '';
  const cleanRole = hasExplicitRole ? normalizeRole(role) : null;
  const now = utcNowIso();

  const existing = await dbQuery(
    `SELECT * FROM users WHERE LOWER(email) = $1 LIMIT 1`,
    [cleanEmail],
  );

  if (existing.length > 0) {
    const row = existing[0];
    const nextName = displayName && String(displayName).trim()
      ? String(displayName).trim().slice(0, 120)
      : row.full_name || deriveDisplayName(cleanEmail);
    const nextRole = cleanRole || row.role || 'CITIZEN';
    const updated = await dbQuery(
      `UPDATE users
       SET full_name = $1,
           display_name = $1,
           role = $2,
           department = COALESCE($3, department),
           ward = COALESCE($4, ward),
           phone = COALESCE($5, phone),
           last_login_at = $6,
           email_verified = TRUE
       WHERE id = $7
       RETURNING *`,
      [nextName, nextRole, department || null, ward || null, phone || null, now, row.id],
    );
    return updated[0];
  }

  const name = deriveDisplayName(cleanEmail, displayName);
  const username = deriveUsername(cleanEmail);
  const id = newUuid();
  const roleToUse = cleanRole || 'CITIZEN';

  const onConflictUpdate = hasExplicitRole
    ? `last_login_at = EXCLUDED.last_login_at,
       role = EXCLUDED.role,
       display_name = COALESCE(NULLIF(EXCLUDED.display_name, ''), users.display_name),
       full_name = COALESCE(NULLIF(EXCLUDED.full_name, ''), users.full_name)`
    : `last_login_at = EXCLUDED.last_login_at,
       display_name = COALESCE(NULLIF(EXCLUDED.display_name, ''), users.display_name),
       full_name = COALESCE(NULLIF(EXCLUDED.full_name, ''), users.full_name)`;

  const inserted = await dbQuery(
    `INSERT INTO users (
      id, username, email, display_name, full_name, role, department, ward, phone,
      auth_provider, email_verified, status, created_at, last_login_at
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'test_email',TRUE,'ACTIVE',$10,$10)
    ON CONFLICT (email) DO UPDATE SET
      ${onConflictUpdate}
    RETURNING *`,
    [id, username, cleanEmail, name, name, roleToUse, department || null, ward || null, phone || null, now],
  );
  return inserted[0];
}

export function parseCookies(req) {
  const header = String(req.headers?.cookie || req.headers?.Cookie || '');
  const cookies = {};
  if (!header) return cookies;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const rawVal = part.slice(idx + 1).trim();
    if (!key) continue;
    try {
      cookies[key] = decodeURIComponent(rawVal);
    } catch {
      cookies[key] = rawVal;
    }
  }
  return cookies;
}

function isSecureRequest(req) {
  const proto = String(req.headers?.['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase();
  if (proto === 'https') return true;
  if (req.socket?.encrypted) return true;
  if (process.env.VERCEL === '1') return true;
  return false;
}

function appendSetCookie(res, cookieValue) {
  if (!res?.setHeader) return;
  const existing = res.getHeader?.('Set-Cookie');
  if (!existing) {
    res.setHeader('Set-Cookie', cookieValue);
  } else if (Array.isArray(existing)) {
    res.setHeader('Set-Cookie', [...existing, cookieValue]);
  } else {
    res.setHeader('Set-Cookie', [String(existing), cookieValue]);
  }
}

export function setSessionCookie(req, res, token) {
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${TOKEN_TTL_SECONDS}`,
  ];
  if (isSecureRequest(req)) parts.push('Secure');
  appendSetCookie(res, parts.join('; '));
}

export function clearSessionCookie(req, res) {
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0',
  ];
  if (isSecureRequest(req)) parts.push('Secure');
  appendSetCookie(res, parts.join('; '));
}

export function extractBearerToken(req) {
  const auth = String(req.headers?.authorization || req.headers?.Authorization || '');
  if (auth.toLowerCase().startsWith('bearer ')) {
    return auth.slice(7).trim();
  }
  return null;
}

export function extractSessionToken(req) {
  const bearer = extractBearerToken(req);
  if (bearer) return bearer;
  const cookies = parseCookies(req);
  return cookies[SESSION_COOKIE_NAME] || null;
}

export async function getOptionalUser(req) {
  const token = extractSessionToken(req);
  if (!token) return null;
  const payload = verifyAccessToken(token);
  if (!payload?.sub) return null;
  const rows = await dbQuery(`SELECT * FROM users WHERE id = $1 LIMIT 1`, [payload.sub]);
  if (rows.length === 0 || rows[0].status !== 'ACTIVE') return null;
  return rows[0];
}

export function isStaffRole(role) {
  return role === 'DEPARTMENT_OFFICIAL' || role === 'ADMINISTRATOR';
}

export function isOwnerOfGrievance(user, grievance) {
  if (!user || !grievance) return false;
  if (grievance.citizen_id && user.id && grievance.citizen_id === user.id) return true;
  const userEmail = String(user.email || '').trim().toLowerCase();
  const caseEmail = String(grievance.contact_email || '').trim().toLowerCase();
  return Boolean(userEmail && caseEmail && userEmail === caseEmail);
}

export function isStaffAssignedToGrievance(user, grievance) {
  if (!user || !grievance) return false;
  if (user.role === 'ADMINISTRATOR') return true;
  if (user.role === 'DEPARTMENT_OFFICIAL') {
    const assignedDept = String(user.department || '').trim();
    if (!assignedDept) return true;
    return grievance.department === assignedDept;
  }
  return false;
}

export function canAccessGrievance(user, grievance) {
  if (!user || !grievance) return false;
  if (user.role === 'CITIZEN') return isOwnerOfGrievance(user, grievance);
  return isStaffAssignedToGrievance(user, grievance);
}

export function assertCanAccessGrievance(user, grievance) {
  if (!canAccessGrievance(user, grievance)) {
    throw new ApiHttpError(
      403,
      'FORBIDDEN',
      'You are not authorised to view or modify this complaint.',
    );
  }
}

export async function getCurrentUser(req) {
  const user = await getOptionalUser(req);
  if (!user) {
    throw new ApiHttpError(401, 'UNAUTHORIZED', 'Authentication token required. Sign in via /api/login or /api/auth/login.');
  }
  return user;
}

export async function requireRoles(req, allowedRoles) {
  const user = await getCurrentUser(req);
  if (!allowedRoles.includes(user.role)) {
    throw new ApiHttpError(
      403,
      'FORBIDDEN',
      `Role ${user.role} is not authorised for this action. Required: ${allowedRoles.join(', ')}.`,
    );
  }
  return user;
}
