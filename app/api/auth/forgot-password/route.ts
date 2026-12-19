import { NextResponse } from 'next/server';
import { z } from 'zod';
import crypto from 'crypto';
import { supabase } from '@/lib/db';
import { sendPasswordResetEmail } from '@/lib/auth/email';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';

const schema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
});

/**
 * POST /api/auth/forgot-password
 * Sends a password reset link if the account exists and is active.
 * Always returns 200 to prevent email enumeration.
 */
export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rl = checkRateLimit(`forgot:${ip}`, 5, 15 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json({ ok: true });
    }

    const body = await request.json().catch(() => null);
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid email address.' },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase();

    const { data: user } = await supabase
      .from('users')
      .select('id, first_name, email, account_status')
      .eq('email', email)
      .maybeSingle();

    if (!user || (user.account_status && user.account_status !== 'active')) {
      return NextResponse.json({ ok: true });
    }

    // Invalidate any previous unused reset tokens for this user
    await supabase
      .from('password_reset_tokens')
      .update({ used_at: new Date().toISOString() })
      .eq('user_id', user.id)
      .is('used_at', null);

    const token = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

    const { error: insertError } = await supabase.from('password_reset_tokens').insert({
      user_id: user.id,
      token,
      expires_at: expiresAt.toISOString(),
    });

    if (insertError) {
      console.error('Failed to insert password reset token:', insertError);
      return NextResponse.json({ ok: true });
    }

    await sendPasswordResetEmail(user.email, token, user.first_name || 'there');

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Forgot password error:', error);
    return NextResponse.json({ ok: true });
  }
}
