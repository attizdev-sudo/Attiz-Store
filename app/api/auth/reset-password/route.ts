import { NextResponse } from 'next/server';
import { z } from 'zod';
import { supabase } from '@/lib/db';
import { hashPassword } from '@/lib/auth/auth';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';

const schema = z.object({
  token: z.string().trim().min(10, 'Invalid or missing reset token.'),
  password: z.string().min(6, 'Password must be at least 6 characters.'),
});

/**
 * POST /api/auth/reset-password
 * Validates a reset token, hashes the new password, and invalidates existing sessions.
 */
export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rl = checkRateLimit(`reset:${ip}`, 10, 15 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: `Too many attempts. Please try again in ${rl.retryAfterSeconds}s.` },
        { status: 429 }
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid reset request.' },
        { status: 400 }
      );
    }

    const { token, password } = parsed.data;

    const { data: tokenRow, error: tokenError } = await supabase
      .from('password_reset_tokens')
      .select('id, user_id, expires_at, used_at')
      .eq('token', token)
      .maybeSingle();

    if (tokenError || !tokenRow) {
      return NextResponse.json({ error: 'Invalid or expired reset link.' }, { status: 400 });
    }

    if (tokenRow.used_at || new Date(tokenRow.expires_at).getTime() <= Date.now()) {
      return NextResponse.json(
        { error: 'This reset link has expired or already been used. Please request a new one.' },
        { status: 400 }
      );
    }

    const passwordHash = await hashPassword(password);

    const { error: updateUserError } = await supabase
      .from('users')
      .update({
        password_hash: passwordHash,
        email_verified: true,
        updated_at: new Date().toISOString(),
      })
      .eq('id', tokenRow.user_id);

    if (updateUserError) {
      console.error('Failed to update password:', updateUserError);
      return NextResponse.json({ error: 'Failed to update password. Please try again.' }, { status: 500 });
    }

    await Promise.all([
      supabase
        .from('password_reset_tokens')
        .update({ used_at: new Date().toISOString() })
        .eq('id', tokenRow.id),
      supabase.from('sessions').delete().eq('user_id', tokenRow.user_id),
    ]);

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Reset password error:', error);
    return NextResponse.json({ error: 'An unexpected error occurred.' }, { status: 500 });
  }
}
