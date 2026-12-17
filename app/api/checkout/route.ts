import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { supabase } from '@/lib/db';
import { validateSession } from '@/lib/auth/session';
import { calculateServerCartPricing } from '@/lib/pricing';
import { dispatchOrderToShippingProvider } from '@/lib/ekart';

interface CheckoutBody {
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
}

/**
 * POST /api/checkout
 * Processes COD order placement using strictly server-calculated database prices.
 * Online / Partial COD prepaid orders must go through /api/razorpay/verify.
 */
export async function POST(request: Request) {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get('attiz_session')?.value;
  if (!sessionCookie) {
    return NextResponse.json({ error: 'Unauthorized. Please sign in to place an order.' }, { status: 401 });
  }

  const sessionData = await validateSession(sessionCookie);
  if (!sessionData) {
    return NextResponse.json({ error: 'Unauthorized. Invalid session.' }, { status: 401 });
  }
  const { user } = sessionData;

  let body: CheckoutBody;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request payload.' }, { status: 400 });
  }

  const { userId, phone: contactPhone, updateUserPhone = true, saveAddress = false, shippingDetails, cartItems } = body;

  if (!userId || !cartItems?.length || !shippingDetails) {
    return NextResponse.json({ error: 'User details, shipping details and cart items are required.' }, { status: 400 });
  }

  // Security check: user must match session unless admin
  if (user.role !== 'admin' && userId !== user.id) {
    return NextResponse.json({ error: 'Forbidden. Session mismatch.' }, { status: 403 });
  }

  const recipientName = shippingDetails.recipientName?.trim();
  const shippingPhone = shippingDetails.phone?.trim();
  const address1 = (shippingDetails.addressLine1 || shippingDetails.address || '').trim();
  const address2 = (shippingDetails.addressLine2 || '').trim();
  const city = shippingDetails.city?.trim();
  const state = shippingDetails.state?.trim();
  const postalCode = shippingDetails.postalCode?.trim();
  const country = (shippingDetails.country || 'India').trim();

  if (!recipientName || !shippingPhone || !address1 || !city || !state || !postalCode || !country) {
    return NextResponse.json({ error: 'Please provide all required shipping fields.' }, { status: 400 });
  }

  if (recipientName.length < 3) {
    return NextResponse.json({ error: 'Recipient name must be at least 3 characters long.' }, { status: 400 });
  }

  const cleanPhoneNum = shippingPhone.replace(/\D/g, '').slice(-10);
  if (cleanPhoneNum.length < 10 || !/^[6-9]\d{9}$/.test(cleanPhoneNum)) {
    return NextResponse.json({ error: 'Please enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.' }, { status: 400 });
  }

  if (!/^\d{6}$/.test(postalCode.replace(/\D/g, ''))) {
    return NextResponse.json({ error: 'PIN code must be a valid 6-digit number.' }, { status: 400 });
  }

  if (address1.length < 10) {
    return NextResponse.json({ error: 'Street address line 1 must be at least 10 characters long (include house/flat no., street, and area) for courier shipping.' }, { status: 400 });
  }

  // 1. SERVER-SIDE PRICING CALCULATION (Never trust client-submitted prices or totals)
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

  // 2. UPDATE USER'S PHONE IN `users` TABLE IF PROVIDED & CHANGED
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
      console.warn('Failed to update phone in users table during checkout:', err);
    }
  }

  // 3. SAVE OR UPDATE ADDRESS IN `addresses` TABLE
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

  // 4. CREATE COD ORDER IN `orders` TABLE (Always Pending until payment collected)
  const orderPayload = {
    user_id: userId,
    order_number: orderNumber,
    subtotal: finalSubtotal,
    shipping_charge: shippingCharge,
    discount: finalDiscount,
    tax: finalTax,
    total_price: totalPrice,
    status: 'Waiting for confirmation',
    payment_status: 'Pending',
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
  console.log(`📦 [COD ORDER CREATED] Order #${orderData.order_number} (${orderId}), items: ${orderItemsData.length}`);

  const finalOrderItems = orderItemsData.map((oi) => ({ ...oi, order_id: orderId }));
  const { error: itemsError } = await supabase.from('order_items').insert(finalOrderItems);
  if (itemsError) {
    console.error('Order items insertion error:', itemsError);
  }

  // 5. CREATE PAYMENT RECORD IN `payments` TABLE
  try {
    await supabase.from('payments').insert({
      order_id: orderId,
      provider: 'COD',
      payment_id: `PAY-${Date.now().toString().slice(-8)}`,
      status: 'Pending',
      amount: totalPrice,
      currency: 'INR',
      paid_at: null,
    });
  } catch (err) {
    console.warn('Payment record insert warning:', err);
  }

  // 6. AUTO-DISPATCH (Controlled by Admin → Shipping & Tracking settings; defaults to 'manual')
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
      paymentMethod: 'COD',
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

  return NextResponse.json(
    {
      success: true,
      message: 'Order placed successfully!',
      orderNumber: orderData.order_number,
      orderId,
      shippingProvider: shippingDispatchResult.provider,
    },
    { status: 201 }
  );
}
