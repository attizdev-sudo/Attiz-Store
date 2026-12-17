import { NextResponse } from 'next/server';
import { supabase } from '@/lib/db';
import { verifyPassword, createSession, setSessionCookie } from '@/lib/auth/auth';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';

/**
 * POST /api/auth/signin
 * Backward compatibility route supporting phone/email login with secure database session management.
 */
export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rl = checkRateLimit(`signin:${ip}`, 15, 15 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: `Too many login attempts. Please try again in ${rl.retryAfterSeconds}s.` },
        { status: 429 }
      );
    }

    let phoneOrEmail: string, password: string;
    try {
      ({ phoneOrEmail, password } = await request.json());
    } catch {
      return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
    }

    if (!phoneOrEmail || !password) {
      return NextResponse.json({ error: 'Email or phone and password are required.' }, { status: 400 });
    }

    const isEmail = phoneOrEmail.includes('@');
    const query = supabase
      .from('users')
      .select('id, first_name, last_name, email, phone, role, password_hash, email_verified, account_status');
    const { data: user, error } = await (isEmail
      ? query.eq('email', phoneOrEmail.toLowerCase()).maybeSingle()
      : query.eq('phone', phoneOrEmail).maybeSingle());

    if (error || !user || !user.password_hash) {
      return NextResponse.json({ error: 'Invalid credentials.' }, { status: 401 });
    }

    // Verify hashed password via Argon2id
    const isValid = await verifyPassword(password, user.password_hash);
    if (!isValid) {
      return NextResponse.json({ error: 'Invalid credentials.' }, { status: 401 });
    }

    if (!user.email_verified) {
      return NextResponse.json({
        error: 'Your email address has not been verified.',
        code: 'EMAIL_NOT_VERIFIED',
      }, { status: 403 });
    }

    if (user.account_status && user.account_status !== 'active') {
      return NextResponse.json({
        error: 'Your account has been suspended. Please contact support.',
        code: 'ACCOUNT_SUSPENDED',
      }, { status: 403 });
    }

    // Retrieve headers/context for session logging
    const ipAddress = request.headers.get('x-forwarded-for') || undefined;
    const userAgent = request.headers.get('user-agent') || undefined;

    // Create session in database
    const { token, expiresAt } = await createSession(user.id, ipAddress, userAgent);

    // Set cookie
    await setSessionCookie(token, expiresAt);

    // Clean user object
    const { password_hash, email_verified, account_status, ...cleanUser } = user;

    return NextResponse.json({ user: cleanUser });
  } catch (error) {
    console.error('Signin backward-compatibility route error:', error);
    return NextResponse.json({ error: 'An unexpected error occurred during signin.' }, { status: 500 });
  }
}
