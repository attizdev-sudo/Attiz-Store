import { NextResponse } from 'next/server';
import { z } from 'zod';
import { supabase } from '@/lib/db';
import { verifyPassword, createSession, setSessionCookie } from '@/lib/auth/auth';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';

const loginSchema = z.object({
  email: z.string().trim().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
});

/** POST /api/auth/login */
export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rl = checkRateLimit(`login:${ip}`, 15, 15 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: `Too many login attempts. Please try again in ${rl.retryAfterSeconds}s.` },
        { status: 429 }
      );
    }

    const body = await request.json();
    const result = loginSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json({ error: 'Invalid email or password.' }, { status: 400 });
    }

    const { email, password } = result.data;

    // Look up user by email — include verification and status fields
    const { data: user, error: selectError } = await supabase
      .from('users')
      .select('id, first_name, last_name, email, phone, role, password_hash, email_verified, account_status')
      .eq('email', email.trim().toLowerCase())
      .maybeSingle();

    if (selectError) {
      console.error('Login user lookup error:', selectError);
      return NextResponse.json({ error: 'Unable to verify credentials right now. Please try again.' }, { status: 500 });
    }

    if (user && !user.password_hash) {
      return NextResponse.json({
        error: 'This account is linked with Google. Please click "Continue with Google" to sign in.',
        code: 'GOOGLE_ACCOUNT_ONLY',
      }, { status: 400 });
    }

    // 1. User not found or wrong password (generic message prevents email enumeration)
    const isValid = Boolean(user?.password_hash && (await verifyPassword(password, user.password_hash)));
    if (!user || !isValid) {
      return NextResponse.json({
        error: 'Invalid email or password.',
        code: 'INVALID_CREDENTIALS',
      }, { status: 401 });
    }

    // 3. Email not verified
    if (!user.email_verified) {
      return NextResponse.json({
        error: 'Your email address has not been verified.',
        code: 'EMAIL_NOT_VERIFIED',
        hint: 'Please check your inbox for the verification link, or request a new one.',
      }, { status: 403 });
    }

    // 4. Account blocked or deleted
    if (user.account_status !== 'active') {
      return NextResponse.json({
        error: 'Your account has been suspended. Please contact support.',
        code: 'ACCOUNT_SUSPENDED',
      }, { status: 403 });
    }

    // Extract headers for session logging
    const ipAddress = request.headers.get('x-forwarded-for') || undefined;
    const userAgent = request.headers.get('user-agent') || undefined;

    // Create session
    const { token, expiresAt } = await createSession(user.id, ipAddress, userAgent);

    // Set cookie
    await setSessionCookie(token, expiresAt);

    // Return clean user object
    const { password_hash, email_verified, account_status, ...cleanUser } = user;

    return NextResponse.json({ user: cleanUser });
  } catch (error) {
    console.error('Login error:', error);
    return NextResponse.json({ error: 'An unexpected error occurred during login.' }, { status: 500 });
  }
}
