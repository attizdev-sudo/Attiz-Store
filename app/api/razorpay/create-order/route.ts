import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { validateSession } from '@/lib/auth/session';
import { getRazorpayInstance, isRazorpayConfigured } from '@/lib/razorpay';
import { calculateServerCartPricing, type PricedCartItemInput } from '@/lib/pricing';

export async function POST(request: Request) {
  if (!isRazorpayConfigured) {
    return NextResponse.json(
      { error: 'Razorpay is not configured on the server. Missing API Keys.' },
      { status: 500 }
    );
  }

  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get('attiz_session')?.value;
  if (!sessionCookie) {
    return NextResponse.json({ error: 'Unauthorized. Please sign in.' }, { status: 401 });
  }

  const sessionData = await validateSession(sessionCookie);
  if (!sessionData) {
    return NextResponse.json({ error: 'Unauthorized. Invalid session.' }, { status: 401 });
  }

  let body: {
    cartItems?: PricedCartItemInput[];
    isPartialCod?: boolean;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  }

  const { cartItems, isPartialCod = false } = body;
  if (!Array.isArray(cartItems) || cartItems.length === 0) {
    return NextResponse.json({ error: 'Cart items are required to initiate payment.' }, { status: 400 });
  }

  // Always compute payable amount strictly on the server from database product_variants
  const pricingResult = await calculateServerCartPricing(cartItems);
  if (pricingResult.error || !pricingResult.data) {
    return NextResponse.json({ error: pricingResult.error || 'Failed to calculate order total.' }, { status: 400 });
  }

  const { totalPrice } = pricingResult.data;
  const partialAdvanceAmount = Math.round(totalPrice * 0.30);
  const chargeAmount = isPartialCod ? partialAdvanceAmount : totalPrice;
  const remainingCodAmount = isPartialCod ? Math.max(0, totalPrice - partialAdvanceAmount) : 0;

  if (!chargeAmount || chargeAmount <= 0) {
    return NextResponse.json({ error: 'Invalid payable amount.' }, { status: 400 });
  }

  try {
    const razorpay = getRazorpayInstance();
    const amountInPaise = Math.round(chargeAmount * 100);

    const razorpayOrder = await razorpay.orders.create({
      amount: amountInPaise,
      currency: 'INR',
      receipt: `ATZ-${isPartialCod ? 'PCOD' : 'RZP'}-${Date.now().toString().slice(-8)}`,
      notes: {
        userId: sessionData.user.id,
        userEmail: sessionData.user.email || '',
        isPartialCod: isPartialCod ? 'true' : 'false',
        partialAdvanceAmount: isPartialCod ? String(partialAdvanceAmount) : '0',
        remainingCodAmount: isPartialCod ? String(remainingCodAmount) : '0',
        totalOrderAmount: String(totalPrice),
      },
    });

    const keyId = process.env.RAZORPAY_KEY_ID || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;

    return NextResponse.json({
      success: true,
      razorpayOrderId: razorpayOrder.id,
      amount: razorpayOrder.amount,
      currency: razorpayOrder.currency,
      keyId,
    });
  } catch (err: any) {
    console.error('❌ [RAZORPAY CREATE ORDER ERROR]', err);
    return NextResponse.json(
      { error: err.message || 'Failed to create Razorpay payment order.' },
      { status: 500 }
    );
  }
}
