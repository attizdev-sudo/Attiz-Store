import { NextResponse, after } from 'next/server';
import { cookies } from 'next/headers';
import { supabase } from '@/lib/db';
import { validateSession } from '@/lib/auth/session';
import { getRazorpayInstance, verifyRazorpaySignature } from '@/lib/razorpay';
import { calculateServerCartPricing } from '@/lib/pricing';
import { dispatchOrderToShippingProvider } from '@/lib/ekart';
import {
  sendNewOrderNotificationEmail,
  sendCustomerOrderConfirmationEmail,
} from '@/lib/auth/email';

interface VerifyBody {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
  userId: string;
  phone?: string;
  updateUserPhone?: boolean;
  saveAddress?: boolean;
  shippingDetails: {
    recipientName: string;
    phone: string;
    address?: string;
    addressLine1?: string;
    addressLine2?: string;
    city: string;
    state: string;
    postalCode: string;
    country: string;
  };
  cartItems: Array<{
    id: string;
    product_id?: string;
    variant_id?: string | null;
    title?: string;
    quantity: number;
    selectedSize?: string;
    size?: string;
    color?: string;
    image?: string;
  }>;
  isPartialCod?: boolean;
  partial_cod_payment_mode?: string;
}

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

  let body: VerifyBody;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request payload.' }, { status: 400 });
  }

  const {
    razorpayOrderId,
    razorpayPaymentId,
    razorpaySignature,
    userId,
    phone: contactPhone,
    updateUserPhone = true,
    saveAddress = false,
    shippingDetails,
    cartItems,
    isPartialCod = false,
    partial_cod_payment_mode = 'online',
  } = body;

  if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
    return NextResponse.json({ error: 'Razorpay payment verification parameters missing.' }, { status: 400 });
  }

  if (!userId || !cartItems?.length || !shippingDetails) {
    return NextResponse.json({ error: 'Shipping details and cart items are required.' }, { status: 400 });
  }

  // Security check: user must match session unless admin
  if (user.role !== 'admin' && userId !== user.id) {
    return NextResponse.json({ error: 'Forbidden. Session mismatch.' }, { status: 403 });
  }

  // 1. VERIFY HMAC SIGNATURE
  const isValidSignature = verifyRazorpaySignature(razorpayOrderId, razorpayPaymentId, razorpaySignature);
  if (!isValidSignature) {
    console.error('❌ [RAZORPAY VERIFY FAILED] Invalid payment signature:', { razorpayOrderId });
    return NextResponse.json({ error: 'Payment verification failed. Invalid signature.' }, { status: 400 });
  }

  // 2. REPLAY PROTECTION: Ensure this Razorpay payment ID was not already used for an order
  const { data: existingPayment } = await supabase
    .from('payments')
    .select('id, order_id')
    .eq('payment_id', razorpayPaymentId)
    .maybeSingle();

  if (existingPayment) {
    return NextResponse.json(
      { error: 'This payment has already been processed.' },
      { status: 409 }
    );
  }

  // 3. SERVER-SIDE PRICING CALCULATION (Never trust client-submitted prices or totals)
  const pricingResult = await calculateServerCartPricing(cartItems);
  if (pricingResult.error || !pricingResult.data) {
    return NextResponse.json({ error: pricingResult.error || 'Failed to validate cart pricing.' }, { status: 400 });
  }

  const {
    items: orderItemsData,
    subtotal: finalSubtotal,
    discount: finalDiscount,
    tax: finalTax,
    shippingCharge,
    totalPrice,
  } = pricingResult.data;

  const expectedChargeAmount = isPartialCod ? Math.round(totalPrice * 0.30) : totalPrice;
  const expectedPaise = Math.round(expectedChargeAmount * 100);

  // 4. VERIFY ACTUAL PAID AMOUNT & OWNERSHIP WITH RAZORPAY SERVER API
  let verifiedPaidAmount = expectedChargeAmount;
  try {
    const razorpay = getRazorpayInstance();
    const [rzpOrder, rzpPayment] = await Promise.all([
      razorpay.orders.fetch(razorpayOrderId),
      razorpay.payments.fetch(razorpayPaymentId),
    ]);

    if (user.role !== 'admin' && rzpOrder?.notes?.userId && String(rzpOrder.notes.userId) !== user.id) {
      return NextResponse.json({ error: 'Payment order does not belong to current user.' }, { status: 403 });
    }

    if (rzpPayment.order_id !== razorpayOrderId) {
      return NextResponse.json({ error: 'Payment does not match Razorpay order.' }, { status: 400 });
    }

    const validPaymentStatuses = new Set(['captured', 'authorized']);
    if (!validPaymentStatuses.has(String(rzpPayment.status || '').toLowerCase())) {
      return NextResponse.json({ error: `Payment not completed (status: ${rzpPayment.status}).` }, { status: 400 });
    }

    if (Number(rzpOrder.amount) !== expectedPaise || Number(rzpPayment.amount) < expectedPaise) {
      console.error('❌ [RAZORPAY AMOUNT MISMATCH]', {
        orderId: razorpayOrderId,
        expectedPaise,
        orderAmount: rzpOrder.amount,
        paymentAmount: rzpPayment.amount,
      });
      return NextResponse.json(
        { error: 'Payment amount mismatch detected. Order rejected for security.' },
        { status: 400 }
      );
    }

    verifiedPaidAmount = Number(rzpPayment.amount) / 100;
  } catch (rzpErr: any) {
    console.error('❌ [RAZORPAY API VERIFY ERROR]', rzpErr?.message || rzpErr);
    return NextResponse.json(
      { error: 'Unable to verify payment status with Razorpay. Please contact support.' },
      { status: 502 }
    );
  }

  const recipientName = shippingDetails.recipientName?.trim();
  const shippingPhone = shippingDetails.phone?.trim();
  const address1 = (shippingDetails.addressLine1 || shippingDetails.address || '').trim();
  const address2 = (shippingDetails.addressLine2 || '').trim();
  const city = shippingDetails.city?.trim();
  const state = shippingDetails.state?.trim();
  const postalCode = shippingDetails.postalCode?.trim();
  const country = (shippingDetails.country || 'India').trim();

  if (!recipientName || !shippingPhone || !address1 || !city || !state || !postalCode) {
    return NextResponse.json({ error: 'Please provide all required shipping fields.' }, { status: 400 });
  }

  // 5. UPDATE USER'S PHONE IN `users` TABLE IF PROVIDED & CHANGED
  const finalPhone = contactPhone?.trim() || shippingPhone;
  if (finalPhone && updateUserPhone) {
    try {
      await supabase
        .from('users')
        .update({
          phone: finalPhone,
          updated_at: new Date().toISOString(),
        })
        .eq('id', userId);
    } catch (err) {
      console.warn('Failed to update phone in users table during online checkout:', err);
    }
  }

  // 6. SAVE OR UPDATE ADDRESS IN `addresses` TABLE
  try {
    const { count } = await supabase
      .from('addresses')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId);

    if (saveAddress || count === 0) {
      const isDefault = count === 0;
      if (isDefault) {
        await supabase.from('addresses').update({ is_default: false }).eq('user_id', userId);
      }
      await supabase.from('addresses').insert({
        user_id: userId,
        recipient_name: recipientName,
        phone: shippingPhone,
        address_line1: address1,
        address_line2: address2 || null,
        city,
        state,
        country,
        postal_code: postalCode,
        is_default: isDefault,
      });
    }
  } catch (err) {
    console.warn('Address saving skipped/failed:', err);
  }

  const orderNumber = `ATZ-${Date.now().toString().slice(-6)}-${Math.floor(1000 + Math.random() * 9000)}`;

  // 7. CREATE ORDER IN `orders` TABLE
  const orderPayload = {
    user_id: userId,
    order_number: orderNumber,
    subtotal: finalSubtotal,
    shipping_charge: shippingCharge,
    discount: finalDiscount,
    tax: finalTax,
    total_price: totalPrice,
    status: 'Confirmed',
    payment_status: isPartialCod ? 'Pending' : 'Paid',
    shipping_name: recipientName,
    shipping_phone: shippingPhone,
    shipping_address1: address1,
    shipping_address2: address2 || null,
    shipping_city: city,
    shipping_state: state,
    shipping_country: country,
    shipping_postal_code: postalCode,
  };

  const { data: orderData, error: orderError } = await supabase
    .from('orders')
    .insert(orderPayload)
    .select('id, order_number')
    .single();

  if (orderError || !orderData) {
    console.error('Order creation failed:', orderError);
    return NextResponse.json({ error: orderError?.message || 'Failed to create order.' }, { status: 500 });
  }

  const orderId = orderData.id;
  console.log(`📦 [RAZORPAY ORDER CREATED] Order #${orderData.order_number} (${orderId}), items: ${orderItemsData.length}`);

  const finalOrderItems = orderItemsData.map((oi) => ({ ...oi, order_id: orderId }));
  const { error: itemsError } = await supabase.from('order_items').insert(finalOrderItems);
  if (itemsError) {
    console.error('Order items insertion error:', itemsError);
  }

  // 8. CREATE PAYMENT RECORD IN `payments` TABLE
  try {
    await supabase.from('payments').insert({
      order_id: orderId,
      provider: isPartialCod ? 'Razorpay (Partial COD)' : 'Razorpay',
      payment_id: razorpayPaymentId,
      status: 'Completed',
      amount: verifiedPaidAmount,
      currency: 'INR',
      paid_at: new Date().toISOString(),
    });
  } catch (err) {
    console.warn('Razorpay payment record insert warning:', err);
  }

  // 9. AUTO-DISPATCH (Controlled by Admin → Shipping & Tracking settings; defaults to 'manual')
  let shippingDispatchResult: { provider: string; ekart: any; shiprocket: any } = {
    provider: 'none',
    ekart: null,
    shiprocket: null,
  };

  try {
    shippingDispatchResult = await dispatchOrderToShippingProvider(supabase, {
      orderId,
      orderNumber: orderData.order_number || orderId,
      orderDate: new Date().toISOString(),
      customerName: recipientName,
      customerPhone: shippingPhone,
      customerEmail: user.email || '',
      shippingAddress1: address1,
      shippingAddress2: address2 || '',
      city,
      state,
      postalCode,
      country,
      paymentMethod: isPartialCod ? 'COD' : 'Prepaid',
      partial_cod_collected: isPartialCod ? String(verifiedPaidAmount) : undefined,
      partial_cod_payment_mode: isPartialCod ? (partial_cod_payment_mode || 'online') : undefined,
      subtotal: finalSubtotal,
      totalPrice,
      taxAmount: finalTax,
      items: finalOrderItems.map((oi) => ({
        title: oi.product_title,
        sku: oi.sku || undefined,
        quantity: oi.quantity,
        price: oi.unit_price,
        discount: oi.discount,
        gst_rate: oi.gst_rate,
        gst_amount: oi.gst_amount,
      })),
    });
  } catch (shipErr) {
    console.error('Shipping auto-dispatch error (non-fatal):', shipErr);
  }

  // 10. SEND TEAM & CUSTOMER ORDER EMAILS IN BACKGROUND (0ms impact on checkout response)
  after(async () => {
    const emailPayload = {
      orderId,
      orderNumber: orderData.order_number || orderId,
      customerName: recipientName,
      customerEmail: user.email || undefined,
      customerPhone: shippingPhone,
      shippingAddress: [address1, address2, city, state, postalCode, country].filter(Boolean).join(', '),
      paymentMode: isPartialCod ? `Partial COD (${partial_cod_payment_mode || 'online'})` : '100% Online (Razorpay)',
      paidAmount: verifiedPaidAmount,
      totalPrice,
      subtotal: finalSubtotal,
      discount: finalDiscount,
      tax: finalTax,
      shippingProvider: shippingDispatchResult.provider,
      items: finalOrderItems.map((oi) => ({
        title: oi.product_title,
        size: oi.size || null,
        color: oi.color || null,
        sku: oi.sku || null,
        quantity: oi.quantity,
        unitPrice: oi.unit_price,
        subtotal: oi.subtotal,
      })),
    };

    const results = await Promise.allSettled([
      sendNewOrderNotificationEmail(emailPayload),
      sendCustomerOrderConfirmationEmail(emailPayload),
    ]);
    results.forEach((r) => {
      if (r.status === 'rejected') {
        console.error('Order email error (non-fatal):', r.reason);
      }
    });
  });

  return NextResponse.json(
    {
      success: true,
      message: 'Razorpay payment verified and order placed successfully!',
      orderNumber: orderData.order_number,
      orderId,
      shippingProvider: shippingDispatchResult.provider,
    },
    { status: 201 }
  );
}
