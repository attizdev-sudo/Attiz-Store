import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { supabase } from '@/lib/db';
import { mapEkartStatusToInternal, persistOrderShippingUpdate } from '@/lib/ekart';
import { getShippingSettings } from '@/lib/shipping-settings';

function toIsoDate(value: unknown): string | null {
  if (value === undefined || value === null || value === '') return null;
  const num = Number(value);
  if (!isNaN(num) && num > 0) {
    const ms = num < 1e12 ? num * 1000 : num;
    const d = new Date(ms);
    return isNaN(d.getTime()) ? null : d.toISOString();
  }
  const str = String(value).trim();
  if (!str || str === 'null') return null;
  const parsed = new Date(str);
  return isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

/**
 * POST /api/webhooks/ekart
 * Receives real-time shipment webhooks from Ekart Elite:
 * - track_updated ({ id, wbn, orderNumber, status, location, desc, edd, ctime })
 * - shipment_created / shipment_recreated ({ id, wbn, vendor, orderNumber, channelId })
 */
export async function POST(request: Request) {
  try {
    const rawBody = await request.text();
    const webhookSecret = process.env.EKART_WEBHOOK_SECRET?.trim();

    if (webhookSecret) {
      const incomingSig =
        request.headers.get('x-ekart-signature') ||
        request.headers.get('x-webhook-signature') ||
        request.headers.get('x-signature') ||
        '';
      if (!incomingSig) {
        return NextResponse.json({ error: 'Missing webhook signature.' }, { status: 401 });
      }
      const expectedHex = crypto.createHmac('sha256', webhookSecret).update(rawBody).digest('hex');
      const expectedBase64 = crypto.createHmac('sha256', webhookSecret).update(rawBody).digest('base64');
      const cleanSig = incomingSig.replace(/^sha256=/i, '').trim();
      if (cleanSig !== expectedHex && cleanSig !== expectedBase64) {
        console.warn('⚠️ [EKART WEBHOOK] Signature mismatch');
        return NextResponse.json({ error: 'Invalid webhook signature.' }, { status: 401 });
      }
    }

    const payload = JSON.parse(rawBody || '{}');
    console.log('📦 [EKART WEBHOOK RECEIVED]', {
      orderNumber: payload.orderNumber || payload.order_number || null,
      status: payload.status || null,
    });

    const trackingId = payload.id ? String(payload.id).trim() : null;
    const wbn = payload.wbn ? String(payload.wbn).trim() : null;
    const orderNumber = payload.orderNumber || payload.order_number || null;

    if (!orderNumber && !trackingId && !wbn) {
      return NextResponse.json({ error: 'Order or tracking identifier missing in Ekart webhook payload.' }, { status: 400 });
    }

    const shippingSettings = await getShippingSettings();
    if (!shippingSettings.ekart_tracking_enabled) {
      console.log(`ℹ️ [EKART WEBHOOK] Update for ${orderNumber || trackingId} ignored because Ekart tracking is disabled in Admin Shipping Settings.`);
      return NextResponse.json({
        success: true,
        message: 'Ekart tracking is disabled in Admin Shipping Settings. Status update ignored.',
      });
    }

    // Locate the matching order in Supabase
    let order: any = null;
    if (orderNumber) {
      const { data } = await supabase
        .from('orders')
        .select('*')
        .eq('order_number', String(orderNumber))
        .maybeSingle();
      order = data;
    }
    if (!order && trackingId) {
      const { data } = await supabase
        .from('orders')
        .select('*')
        .eq('awb_code', trackingId)
        .maybeSingle();
      order = data;
    }
    if (!order && wbn) {
      const { data } = await supabase
        .from('orders')
        .select('*')
        .eq('awb_code', wbn)
        .maybeSingle();
      order = data;
    }
    if (!order && trackingId) {
      const { data } = await supabase
        .from('orders')
        .select('*')
        .eq('ekart_tracking_id', trackingId)
        .maybeSingle()
        .catch(() => ({ data: null })) as any;
      order = data;
    }

    if (!order) {
      console.warn(`⚠️ [EKART WEBHOOK] Order not found for orderNumber=${orderNumber}, id=${trackingId}, wbn=${wbn}`);
      return NextResponse.json({ success: true, message: 'Order not matched; acknowledged.' });
    }

    const updates: Record<string, any> = {
      shipping_provider: 'ekart',
    };

    if (trackingId) {
      updates.ekart_tracking_id = trackingId;
      updates.tracking_url = `https://app.elite.ekartlogistics.in/track/${encodeURIComponent(trackingId)}`;
    }
    if (wbn || trackingId) {
      updates.awb_code = wbn || trackingId;
    }
    if (payload.vendor) {
      updates.courier_name = String(payload.vendor);
    } else if (!order.courier_name) {
      updates.courier_name = 'EKART';
    }

    if (payload.status) {
      const internalStatus = mapEkartStatusToInternal(String(payload.status));
      updates.status = internalStatus;
      if (internalStatus === 'Delivered') {
        updates.payment_status = 'Paid';
      }
    }

    const isoEdd = toIsoDate(payload.edd);
    if (isoEdd) {
      updates.edd = isoEdd;
    }

    const { error: updateErr } = await persistOrderShippingUpdate(supabase, order.id, updates);
    if (updateErr) {
      console.error('❌ [EKART WEBHOOK UPDATE FAILED]', updateErr);
      return NextResponse.json({ error: updateErr.message }, { status: 500 });
    }

    console.log(`✅ [EKART WEBHOOK UPDATED ORDER ${order.order_number || order.id}]`, updates.status || 'metadata synced');
    return NextResponse.json({ success: true, message: 'Ekart webhook processed successfully' });
  } catch (err: any) {
    console.error('❌ [EKART WEBHOOK ERROR]', err);
    return NextResponse.json({ error: err.message || 'Server error' }, { status: 500 });
  }
}
