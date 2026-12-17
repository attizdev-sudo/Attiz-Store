import { NextResponse } from 'next/server';

/**
 * POST /api/checkout
 * Legacy direct unpaid COD endpoint — disabled to enforce Razorpay-verified
 * payment (100% Online or 30% Partial COD advance) via /api/razorpay/verify.
 */
export async function POST() {
  return NextResponse.json(
    {
      error:
        'Direct unpaid checkout is disabled. Please complete payment via checkout.',
    },
    { status: 410 }
  );
}
