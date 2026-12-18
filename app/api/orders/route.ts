import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { supabase } from '@/lib/db';
import { validateSession } from '@/lib/auth/session';
import { enrichOrdersForResponse } from '@/lib/order-enrichment';

/** 
 * GET /api/orders — list orders (filtered by authenticated user unless admin, or when ?scope=mine).
 * Joins order_items table and enriches primary product/variant thumbnail images when needed.
 */
export async function GET(request: Request) {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get('attiz_session')?.value;
  if (!sessionCookie) {
    return NextResponse.json([]);
  }

  const sessionData = await validateSession(sessionCookie);
  if (!sessionData) {
    return NextResponse.json([]);
  }
  const { user } = sessionData;

  const { searchParams } = new URL(request.url);
  const scope = searchParams.get('scope');
  const limitParam = Number(searchParams.get('limit'));
  const limit = Number.isFinite(limitParam) && limitParam > 0 ? Math.min(limitParam, 500) : 250;

  let query = supabase.from('orders').select('*, order_items(*), payments(*)');
  if (user.role !== 'admin' || scope === 'mine') {
    query = query.eq('user_id', user.id);
  }

  const { data, error } = await query
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) {
    console.error('Error fetching orders:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const enrichedOrders = await enrichOrdersForResponse(data || []);
  return NextResponse.json(enrichedOrders);
}

/** POST /api/orders — direct order insertion (Admin Only; customers must use /api/checkout or /api/razorpay/verify) */
export async function POST(request: Request) {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get('attiz_session')?.value;
  if (!sessionCookie) {
    return NextResponse.json({ error: 'Unauthorized. Please sign in.' }, { status: 401 });
  }

  const sessionData = await validateSession(sessionCookie);
  if (!sessionData) {
    return NextResponse.json({ error: 'Unauthorized. Invalid session.' }, { status: 401 });
  }
  const { user } = sessionData;

  if (user.role !== 'admin') {
    return NextResponse.json(
      { error: 'Forbidden. Customers must place orders via /api/checkout or /api/razorpay/verify.' },
      { status: 403 }
    );
  }

  const body = await request.json();
  const { data, error } = await supabase.from('orders').insert(body).select();
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json(data, { status: 201 });
}
