import { NextResponse } from 'next/server';
import { supabase } from '@/lib/db';
import { mapShiprocketStatusToInternal } from '@/lib/shiprocket';
import { getShippingSettings } from '@/lib/shipping-settings';

/**
 * POST /api/webhooks/shiprocket
 * Receives real-time shipment status callbacks from Shiprocket
 * and automatically updates order status in Supabase.
 */
export async function POST(request: Request) {
  try {
    // Verify Shiprocket webhook secret token (x-api-key) if configured, or fail closed if unset
    const expectedToken = process.env.SHIPROCKET_WEBHOOK_TOKEN?.trim();
    if (!expectedToken) {
      return NextResponse.json(
        { error: 'Shiprocket webhook token (SHIPROCKET_WEBHOOK_TOKEN) is not configured.' },
        { status: 403 }
      );
    }

    const incomingToken =
      request.headers.get('x-api-key')?.trim() ||
      request.headers.get('x-shiprocket-token')?.trim() ||
      '';
    if (incomingToken !== expectedToken) {
      return NextResponse.json({ error: 'Unauthorized webhook request.' }, { status: 401 });
    }

    const payload = await request.json();
    console.log('📦 [SHIPROCKET WEBHOOK RECEIVED]', {
      orderIdentifier: payload.order_id || payload.order_number || null,
      status: payload.current_status || payload.status || null,
    });

    const orderIdentifier = payload.order_id || payload.order_number;
    const rawStatus = payload.current_status_id ?? payload.shipment_status_id ?? payload.status_id ?? payload.current_status ?? payload.status;
    const awb = payload.awb || payload.awb_code;
    const courierName = payload.courier_name || payload.courier;

    if (!orderIdentifier) {
      return NextResponse.json({ error: 'Order identifier missing in webhook payload.' }, { status: 400 });
    }

    // If Shiprocket tracking is disabled in Admin Shipping Settings, do not overwrite manual admin status
    const shippingSettings = await getShippingSettings();
    if (!shippingSettings.shiprocket_tracking_enabled) {
      console.log(`ℹ️ [SHIPROCKET WEBHOOK] Webhook update for order ${orderIdentifier} ignored because Shiprocket tracking is disabled in Admin Shipping Settings.`);
      return NextResponse.json({
        success: true,
        message: 'Shiprocket tracking is disabled in Admin Shipping Settings. Status update ignored.',
      });
    }

    // Map Shiprocket status to ATTIZ internal status using numeric IDs & string fallback
    const internalStatus = rawStatus !== undefined && rawStatus !== null ? mapShiprocketStatusToInternal(rawStatus) : null;

    const updates: Record<string, any> = {
      updated_at: new Date().toISOString(),
    };

    if (internalStatus) updates.status = internalStatus;
    if (awb) updates.awb_code = awb;
    if (courierName) updates.courier_name = courierName;
    if (payload.tracking_url) updates.tracking_url = payload.tracking_url;

    const rawEdd = payload.edd || payload.expected_delivery_date || payload.etd;
    if (rawEdd && String(rawEdd).trim() && String(rawEdd) !== 'null' && String(rawEdd) !== '0000-00-00 00:00:00') {
      updates.edd = String(rawEdd).trim();
    }

    // Automatically mark payment status as Paid if Delivered via COD
    if (internalStatus === 'Delivered') {
      updates.payment_status = 'Paid';
    }

    // Try matching order by order_number first, fallback to id
    let { error } = await supabase
      .from('orders')
      .update(updates)
      .eq('order_number', orderIdentifier);

    if (error && updates.edd && error.message?.includes('edd')) {
      delete updates.edd;
      const retry = await supabase.from('orders').update(updates).eq('order_number', orderIdentifier);
      error = retry.error;
    }

    if (error) {
      const { error: idErr } = await supabase
        .from('orders')
        .update(updates)
        .eq('id', orderIdentifier);
      if (idErr) {
        console.error('❌ [SHIPROCKET WEBHOOK UPDATE FAILED]', idErr);
        return NextResponse.json({ error: idErr.message }, { status: 500 });
      }
    }

    console.log(`✅ [SHIPROCKET WEBHOOK UPDATED ORDER ${orderIdentifier}] Status: ${internalStatus || rawStatus}`);
    return NextResponse.json({ success: true, message: 'Status updated successfully' });
  } catch (err: any) {
    console.error('❌ [SHIPROCKET WEBHOOK ERROR]', err);
    return NextResponse.json({ error: err.message || 'Server error' }, { status: 500 });
  }
}
