import { validateSession } from '@/lib/auth/session';

/**
 * Retrieve the session token from custom headers (used for API clients).
 */
export function getSessionCookieFromHeaders(headers: Headers | undefined): string | null {
  const fromHeader = headers?.get('x-attiz-session');
  if (fromHeader) return fromHeader;

  const authorization = headers?.get('authorization');
  if (authorization?.startsWith('Bearer ')) {
    return authorization.replace(/^Bearer\s+/i, '');
  }

  return null;
}

/**
 * Verify a session token strictly against the database `sessions` table.
 * Rejects forged, expired, or suspended-user tokens.
 */
export async function verifySession(cookieValue: string): Promise<{ role: string; id: string } | null> {
  if (!cookieValue) return null;

  try {
    const sessionData = await validateSession(cookieValue);
    if (sessionData?.user) {
      return {
        id: sessionData.user.id,
        role: sessionData.user.role,
      };
    }
  } catch {
    return null;
  }

  return null;
}
