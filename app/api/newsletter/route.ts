import { NextResponse } from 'next/server';
import { supabase } from '@/lib/db';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** POST /api/newsletter — save a newsletter subscriber email */
export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const rawEmail = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';

    if (!rawEmail || rawEmail.length > 254 || !EMAIL_REGEX.test(rawEmail)) {
      return NextResponse.json(
        { error: 'Please enter a valid email address.' },
        { status: 400 }
      );
    }

    if (!supabase) {
      return NextResponse.json(
        { error: 'Newsletter service is temporarily unavailable.' },
        { status: 503 }
      );
    }

    const { error } = await supabase
      .from('newsletter_subscribers')
      .upsert(
        { email: rawEmail, subscribed_at: new Date().toISOString() },
        { onConflict: 'email' }
      );

    if (error) {
      console.error('Newsletter signup error:', error);
      return NextResponse.json(
        { error: 'Could not save your email right now. Please try again.' },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true, email: rawEmail }, { status: 201 });
  } catch (err) {
    console.error('POST /api/newsletter error:', err);
    return NextResponse.json(
      { error: 'Something went wrong. Please try again.' },
      { status: 500 }
    );
  }
}
