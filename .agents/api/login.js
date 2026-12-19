import { createAccessToken, serializeUser, setSessionCookie, upsertUserByEmail } from './_lib/auth.js';
import {
  ApiHttpError,
  handleHandlerError,
  handleOptions,
  parseJsonBody,
  sendJson,
} from './_lib/http.js';

export const config = {
  api: {
    bodyParser: false,
  },
};

/**
 * POST /api/login
 * Frictionless passwordless test-run login:
 * - Accepts any valid email address (+ optional display_name/name and role)
 * - Upserts user in Neon Postgres immediately (zero password, zero OTP, zero verification)
 * - Returns signed stateless bearer token + user profile
 */
export default async function handler(req, res) {
  if (handleOptions(req, res)) return;

  try {
    if (req.method !== 'POST') {
      throw new ApiHttpError(405, 'METHOD_NOT_ALLOWED', 'Use POST /api/login with { email, display_name?, role? }.');
    }

    const body = await parseJsonBody(req);
    const email = body.email || body.identifier;
    const displayName = body.display_name || body.name || body.full_name || null;
    const role = body.role;

    const userRow = await upsertUserByEmail({
      email,
      displayName,
      role,
    });
    const accessToken = createAccessToken(userRow);
    setSessionCookie(req, res, accessToken);

    return sendJson(res, 200, {
      access_token: accessToken,
      token_type: 'bearer',
      user: serializeUser(userRow),
    });
  } catch (err) {
    return handleHandlerError(res, err);
  }
}
