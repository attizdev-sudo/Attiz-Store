import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { supabase } from '@/lib/db';
import { verifySession } from '@/lib/session';
import { trackShiprocketOrder } from '@/lib/shiprocket';
import { trackEkartShipment, persistOrderShippingUpdate } from '@/lib/ekart';
import { getShippingSettings } from '@/lib/shipping-settings';

type Params = Promise<{ id: string }>;

function isEkartOrder(order: any): boolean {
  if (order.shipping_provider === 'ekart') return true;
  if (order.shipping_provider === 'shiprocket') return false;
  if (order.ekart_tracking_id) return true;
  if (String(order.tracking_url || '').toLowerCase().includes('ekartlogistics')) return true;
  if (String(order.courier_name || '').toUpperCase().includes('EKART')) return true;
  return false;
}

/**
 * GET /api/orders/[id]/track
 * Fetches real-time tracking data from Ekart or Shiprocket depending on the order's shipping provider,
 * automatically syncs status/AWB/courier/EDD in Supabase,
 * and returns refreshed order + live tracking activity checkpoints.
 */
export async function GET(_: Request, { params }: { params: Params }) {
  try {
    const cookieStore = await cookies();
    const sessionCookie = cookieStore.get('attiz_session')?.value;
    if (!sessionCookie) {
      return NextResponse.json({ error: 'Unauthorized. Please sign in.' }, { status: 401 });
    }

    const session = await verifySession(sessionCookie);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized. Invalid session.' }, { status: 401 });
    }

    const { id } = await params;
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);

    // Fetch order row (using * so it works seamlessly before/after schema additions)
    let orderQuery = supabase.from('orders').select('*');
    orderQuery = isUuid ? orderQuery.eq('id', id) : orderQuery.eq('order_number', id);
    const { data: order, error } = await orderQuery.maybeSingle();

    if (error || !order) {
      return NextResponse.json({ error: 'Order not found.' }, { status: 404 });
    }

    if (session.role !== 'admin' && order.user_id !== session.id) {
      return NextResponse.json({ error: 'Forbidden. Access denied.' }, { status: 403 });
    }

    const shippingSettings = await getShippingSettings();

    // -------------------------------------------------------------------------
    // ROUTE A: EKART TRACKING
    // -------------------------------------------------------------------------
    if (isEkartOrder(order)) {
      if (!shippingSettings.ekart_tracking_enabled) {
        return NextResponse.json({
          success: true,
          provider: 'ekart',
          status: order.status,
          edd: order.edd || null,
          courier_name: order.courier_name || null,
          awb_code: order.awb_code || null,
          tracking_url: order.tracking_url || null,
          tracking: {
            success: true,
            disabled: true,
            current_status: order.status,
            internal_status: order.status,
            courier_name: order.courier_name || null,
            awb_code: order.awb_code || null,
            tracking_url: order.tracking_url || null,
            edd: order.edd || null,
            activities: [],
            is_manual: true,
          },
        });
      }

      const ekartTrackingId = order.ekart_tracking_id || order.awb_code;
      const ekartTrackRes = await trackEkartShipment(ekartTrackingId || '');

      if (ekartTrackRes.success && ekartTrackRes.internal_status) {
        const updates: Record<string, any> = {};
        let hasChanges = false;

        if (ekartTrackRes.internal_status !== order.status) {
          updates.status = ekartTrackRes.internal_status;
          hasChanges = true;
        }
        if (ekartTrackRes.courier_name && ekartTrackRes.courier_name !== order.courier_name) {
          updates.courier_name = ekartTrackRes.courier_name;
          hasChanges = true;
        }
        if (ekartTrackRes.tracking_url && ekartTrackRes.tracking_url !== order.tracking_url) {
          updates.tracking_url = ekartTrackRes.tracking_url;
          hasChanges = true;
        }
        if (ekartTrackRes.edd && ekartTrackRes.edd !== order.edd) {
          updates.edd = ekartTrackRes.edd;
          hasChanges = true;
        }
        if (ekartTrackRes.internal_status === 'Delivered' && order.payment_status !== 'Paid') {
          updates.payment_status = 'Paid';
          hasChanges = true;
        }

        if (hasChanges) {
          await persistOrderShippingUpdate(supabase, order.id, updates);
        }
      }

      return NextResponse.json({
        success: true,
        provider: 'ekart',
        status: ekartTrackRes.internal_status || order.status,
        edd: ekartTrackRes.edd || order.edd || null,
        courier_name: ekartTrackRes.courier_name || order.courier_name || 'EKART',
        awb_code: order.awb_code || ekartTrackRes.awb_code || null,
        tracking_url: ekartTrackRes.tracking_url || order.tracking_url || null,
        tracking: ekartTrackRes,
      });
    }

    // -------------------------------------------------------------------------
    // ROUTE B: SHIPROCKET TRACKING
    // -------------------------------------------------------------------------
    if (!shippingSettings.shiprocket_tracking_enabled) {
      return NextResponse.json({
        success: true,
        provider: 'shiprocket',
        status: order.status,
        edd: order.edd || null,
        courier_name: order.courier_name || null,
        awb_code: order.awb_code || null,
        tracking_url: order.tracking_url || null,
        tracking: {
          success: true,
          disabled: true,
          current_status: order.status,
          internal_status: order.status,
          courier_name: order.courier_name || null,
          awb_code: order.awb_code || null,
          tracking_url: order.tracking_url || null,
          edd: order.edd || null,
          activities: [],
          is_manual: true,
        },
      });
    }

    const trackingRes = await trackShiprocketOrder({
      orderId: order.shiprocket_order_id || undefined,
      shipmentId: order.shiprocket_shipment_id || undefined,
      awbCode: order.awb_code || undefined,
      orderNumber: order.order_number || order.id,
    });

    if (trackingRes.success && trackingRes.internal_status) {
      const updates: Record<string, any> = {
        updated_at: new Date().toISOString(),
      };

      let hasChanges = false;

      if (trackingRes.internal_status && trackingRes.internal_status !== order.status) {
        updates.status = trackingRes.internal_status;
        hasChanges = true;
      }
      if (trackingRes.awb_code && trackingRes.awb_code !== order.awb_code) {
        updates.awb_code = trackingRes.awb_code;
        hasChanges = true;
      }
      if (trackingRes.courier_name && trackingRes.courier_name !== order.courier_name) {
        updates.courier_name = trackingRes.courier_name;
        hasChanges = true;
      }
      if (trackingRes.tracking_url && trackingRes.tracking_url !== order.tracking_url) {
        updates.tracking_url = trackingRes.tracking_url;
        hasChanges = true;
      }
      if (trackingRes.edd && trackingRes.edd !== order.edd) {
        updates.edd = trackingRes.edd;
        hasChanges = true;
      }
      if (trackingRes.internal_status === 'Delivered' && order.payment_status !== 'Paid') {
        updates.payment_status = 'Paid';
        hasChanges = true;
      }

      if (hasChanges) {
        const { error: updateErr } = await supabase
          .from('orders')
          .update(updates)
          .eq('id', order.id);

        if (updateErr && updates.edd && updateErr.message?.includes('edd')) {
          const { edd: _omitted, ...safeUpdates } = updates;
          await supabase.from('orders').update(safeUpdates).eq('id', order.id);
        }
      }
    }

    return NextResponse.json({
      success: true,
      provider: 'shiprocket',
      status: trackingRes.internal_status || order.status,
      edd: trackingRes.edd || order.edd || null,
      courier_name: trackingRes.courier_name || order.courier_name || null,
      awb_code: trackingRes.awb_code || order.awb_code || null,
      tracking_url: trackingRes.tracking_url || order.tracking_url || null,
      tracking: trackingRes,
    });
  } catch (err: any) {
    console.error('❌ [ORDER TRACKING ERROR]', err);
    return NextResponse.json({ error: err.message || 'Failed to track order.' }, { status: 500 });
  }
}
