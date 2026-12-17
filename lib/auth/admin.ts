import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { validateSession } from '@/lib/auth/session';

function extractSessionToken(cookieStore: Awaited<ReturnType<typeof cookies>>, request?: Request): string | null {
  const fromCookie = cookieStore.get('attiz_session')?.value;
  if (fromCookie) return fromCookie;

  if (request) {
    const fromHeader = request.headers.get('x-attiz-session');
    if (fromHeader) return fromHeader;

    const authorization = request.headers.get('authorization');
    if (authorization?.startsWith('Bearer ')) {
      return authorization.replace(/^Bearer\s+/i, '');
    }
  }

  return null;
}

export function isAdminRole(role?: string | null): boolean {
  if (!role) return false;
  const clean = role.trim().toLowerCase();
  return clean === 'admin' || clean === 'super_admin' || clean === 'administrator';
}

/**
 * Ensures the caller holds a valid, active database session.
 */
export async function requireSessionUser(request?: Request) {
  const cookieStore = await cookies();
  const token = extractSessionToken(cookieStore, request);

  if (!token) {
    return {
      error: NextResponse.json({ error: 'Unauthorized. Please sign in.' }, { status: 401 }),
    };
  }

  const sessionData = await validateSession(token);
  if (!sessionData?.user) {
    return {
      error: NextResponse.json({ error: 'Unauthorized. Invalid or expired session.' }, { status: 401 }),
    };
  }

  return { user: sessionData.user, session: sessionData.session };
}

/**
 * Ensures the caller holds a valid, active database session with admin privileges.
 */
export async function requireAdminUser(request?: Request) {
  const auth = await requireSessionUser(request);
  if (auth.error) return auth;

  if (!isAdminRole(auth.user.role)) {
    return {
      error: NextResponse.json({ error: 'Forbidden. Admin access required.' }, { status: 403 }),
    };
  }

  return auth;
}
