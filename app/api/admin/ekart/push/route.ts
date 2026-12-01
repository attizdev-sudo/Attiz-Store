import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { supabase } from '@/lib/db';
import { validateSession } from '@/lib/auth/session';
import { createEkartShipment, persistOrderShippingUpdate } from '@/lib/ekart';
import { getShippingSettings } from '@/lib/shipping-settings';

/**
 * POST /api/admin/ekart/push
 * Admin endpoint to manually push an existing order to Ekart Elite.
 */
export async function POST(request: Request) {
  const settings = await getShippingSettings();
  if (!settings.ekart_api_enabled) {
    return NextResponse.json(
      {
        error:
          'Direct Ekart shipment creation is disabled in Admin → Shipping & Tracking. Enable it there if needed, or ship via Ekart Admin Portal and enter the Tracking ID in Edit Order.',
      },
      { status: 403 }
    );
  }

  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get('attiz_session')?.value;
  if (!sessionCookie) {
    return NextResponse.json({ error: 'Unauthorized. Please sign in.' }, { status: 401 });
  }

  const sessionData = await validateSession(sessionCookie);
  if (!sessionData || sessionData.user.role !== 'admin') {
    return NextResponse.json({ error: 'Forbidden. Admin access required.' }, { status: 403 });
  }

  let body: { orderId: string; service?: 'SURFACE' | 'EXPRESS' };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request payload.' }, { status: 400 });
  }

  const { orderId, service } = body;
  if (!orderId) {
    return NextResponse.json({ error: 'Order ID is required.' }, { status: 400 });
  }

  // Fetch full order data from Supabase
  const { data: order, error } = await supabase
    .from('orders')
    .select('*, order_items(*), payments(*), users(email)')
    .eq('id', orderId)
    .single();

  if (error || !order) {
    return NextResponse.json({ error: error?.message || 'Order not found.' }, { status: 404 });
  }

  // Prevent accidental duplicate Ekart shipment creation & wallet deduction
  const existingEkartId = order.ekart_tracking_id || (order.shipping_provider === 'ekart' ? order.awb_code : null);
  if (existingEkartId) {
    return NextResponse.json(
      {
        error: `This order already has an Ekart shipment (Tracking ID: ${existingEkartId}). Cancel it in Ekart and clear it in Edit Order before creating a new one.`,
      },
      { status: 400 }
    );
  }

  const rawItems = order.order_items || order.items || [];
  const missingSkuVariantIds = rawItems
    .filter((i: any) => !i.sku && i.variant_id)
    .map((i: any) => i.variant_id);

  let variantSkuMap: Record<string, string> = {};
  if (missingSkuVariantIds.length > 0) {
    const { data: vData } = await supabase
      .from('product_variants')
      .select('id, sku')
      .in('id', missingSkuVariantIds);
    if (vData) {
      vData.forEach((v: any) => {
        if (v.sku) variantSkuMap[v.id] = v.sku;
      });
    }
  }

  const items = rawItems.map((item: any) => {
    const matchedSku = item.sku || (item.variant_id ? variantSkuMap[item.variant_id] : null);
    const itemPrice = Number(item.unit_price || item.price || 0);
    const itemDiscount = Number(item.discount || 0);
    const itemGst = Number(item.gst_rate || item.tax || (itemPrice > 2500 ? 18 : 5));

    return {
      title: item.product_title || item.title || 'Product',
      quantity: item.quantity || 1,
      sku: matchedSku || undefined,
      price: itemPrice,
      discount: itemDiscount,
      gst_rate: itemGst,
      gst_amount: item.gst_amount !== undefined && item.gst_amount !== null ? Number(item.gst_amount) : undefined,
      selectedSize: item.size || item.selectedSize,
      mens_size: item.mens_size,
      womens_size: item.womens_size,
    };
  });

  const address1 = order.shipping_address1 || order.shipping_address || 'Address';
  const paidAmount = Number(order.payments?.[0]?.amount ?? order.paid_amount ?? order.amount_paid ?? 0);
  const isPartialCod = order.payment_status === 'Pending' && paidAmount > 0;

  const ekartRes = await createEkartShipment({
    orderId: order.id,
    orderNumber: order.order_number || order.id,
    orderDate: order.created_at,
    customerName: order.shipping_name || order.customer_name || 'Customer',
    customerPhone: order.shipping_phone || order.customer_phone || '',
    customerEmail: (order as any).users?.email,
    shippingAddress1: address1,
    shippingAddress2: order.shipping_address2 || '',
    city: order.shipping_city || '',
    state: order.shipping_state || '',
    postalCode: order.shipping_postal_code || '',
    country: order.shipping_country || 'India',
    paymentMethod: order.payment_status === 'Pending' ? 'COD' : 'Prepaid',
    partial_cod_collected: isPartialCod ? paidAmount : undefined,
    subtotal: Number(order.subtotal || order.total_price) || 0,
    totalPrice: Number(order.total_price) || 0,
    taxAmount: order.tax !== undefined && order.tax !== null ? Number(order.tax) : undefined,
    items,
    service,
  });

  if (!ekartRes.success || !ekartRes.tracking_id) {
    return NextResponse.json(
      { error: ekartRes.error || 'Failed to push order to Ekart.' },
      { status: 400 }
    );
  }

  await persistOrderShippingUpdate(supabase, order.id, {
    shipping_provider: 'ekart',
    ekart_tracking_id: ekartRes.tracking_id,
    awb_code: ekartRes.awb_code || ekartRes.tracking_id,
    courier_name: ekartRes.courier_name || 'EKART',
    tracking_url: ekartRes.tracking_url,
  });

  return NextResponse.json({
    success: true,
    message: 'Order pushed to Ekart successfully!',
    ekart: ekartRes,
  });
}
