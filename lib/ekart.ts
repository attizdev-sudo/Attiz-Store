import { calculateOrderShipmentDimensions, createShiprocketOrder } from '@/lib/shiprocket';
import { getShippingSettings } from '@/lib/shipping-settings';

const EKART_API_BASE = 'https://app.elite.ekartlogistics.in';

interface EkartAuthResponse {
  access_token: string;
  scope?: string;
  expires_in?: number;
  token_type?: string;
}

export interface CreateEkartShipmentParams {
  orderId: string;
  orderNumber: string;
  orderDate: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  shippingAddress1: string;
  shippingAddress2?: string;
  city: string;
  state: string;
  postalCode: string;
  country?: string;
  paymentMethod: 'COD' | 'Prepaid' | 'Partial COD' | 'Partial_COD' | string;
  subtotal: number;
  totalPrice: number;
  taxAmount?: number;
  partial_cod_collected?: number | string;
  items: Array<{
    title: string;
    sku?: string;
    quantity: number;
    price: number;
    discount?: number;
    gst_rate?: number;
    gst_amount?: number;
    tax?: number;
    hsn?: string | number;
    selectedSize?: string;
    mens_size?: string;
    womens_size?: string;
    category?: string;
  }>;
  length?: number;
  breadth?: number;
  height?: number;
  weight?: number; // in Kg (converted to grams for Ekart)
  service?: 'SURFACE' | 'EXPRESS';
  force?: boolean;
}

export interface EkartTrackingActivity {
  date: string;
  status: string;
  activity: string;
  location?: string;
}

export interface EkartTrackingResult {
  success: boolean;
  disabled?: boolean;
  is_manual?: boolean;
  error?: string;
  current_status?: string;
  internal_status?: string;
  courier_name?: string;
  awb_code?: string;
  tracking_id?: string;
  tracking_url?: string;
  edd?: string | null;
  activities?: EkartTrackingActivity[];
  raw?: any;
}

let cachedEkartToken: string | null = null;
let ekartTokenExpiryTime = 0;

function formatEpochToIso(value: unknown): string | null {
  if (value === undefined || value === null || value === '') return null;
  const num = Number(value);
  if (!isNaN(num) && num > 0) {
    // Ekart timestamps can be in milliseconds (13 digits) or seconds (10 digits)
    const ms = num < 1e12 ? num * 1000 : num;
    const d = new Date(ms);
    return isNaN(d.getTime()) ? null : d.toISOString();
  }
  const str = String(value).trim();
  if (!str || str === 'null' || str === '0000-00-00 00:00:00') return null;
  const parsed = new Date(str.includes(' ') && !str.includes('T') ? str.replace(' ', 'T') : str);
  return isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

/**
 * Obtain or return a cached Ekart Elite Bearer token (valid 24 hours).
 */
export async function getEkartToken(): Promise<string | null> {
  const clientId = process.env.EKART_CLIENT_ID?.trim();
  const username = process.env.EKART_USERNAME?.trim();
  const password = process.env.EKART_PASSWORD?.trim();

  if (!clientId || !username || !password) {
    console.warn('⚠️ [EKART] EKART_CLIENT_ID, EKART_USERNAME, or EKART_PASSWORD missing in environment variables.');
    return null;
  }

  if (cachedEkartToken && Date.now() < ekartTokenExpiryTime) {
    return cachedEkartToken;
  }

  try {
    const res = await fetch(`${EKART_API_BASE}/integrations/v2/auth/token/${encodeURIComponent(clientId)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });

    if (!res.ok) {
      const errText = await res.text();
      console.error('❌ [EKART AUTH FAILED]', res.status, errText);
      return null;
    }

    const data: EkartAuthResponse = await res.json();
    if (data?.access_token) {
      cachedEkartToken = data.access_token;
      const ttlSeconds = Math.max(60, (Number(data.expires_in) || 86400) - 300);
      ekartTokenExpiryTime = Date.now() + ttlSeconds * 1000;
      console.log('✅ [EKART AUTH SUCCESS] Access token acquired.');
      return cachedEkartToken;
    }
  } catch (error) {
    console.error('❌ [EKART AUTH ERROR]', error);
  }

  return null;
}

/**
 * Map Ekart swift_status values to ATTIZ internal order status values.
 */
export function mapEkartStatusToInternal(statusInput?: string | null): string {
  if (!statusInput) return 'Confirmed';
  const upper = String(statusInput).trim().toUpperCase();

  if (upper === 'DELIVERED' || (upper.includes('DELIVERED') && !upper.includes('UNDELIVERED') && !upper.includes('RTO'))) {
    return 'Delivered';
  }
  if (upper.includes('OUT FOR DELIVERY') && !upper.includes('RTO')) {
    return 'Out for Delivery';
  }
  if (
    upper.includes('RTO') ||
    upper === 'LOST' ||
    upper === 'DAMAGED'
  ) {
    return 'Returned';
  }
  if (upper.includes('CANCEL')) {
    return 'Cancelled';
  }
  if (
    upper === 'IN TRANSIT' ||
    upper === 'SHIPMENT DELAYED' ||
    upper === 'UNDELIVERED' ||
    upper.includes('TRANSIT') ||
    upper.includes('DISPATCH')
  ) {
    return 'Shipped';
  }
  if (
    upper === 'PICKED UP' ||
    upper === 'PICKUP SCHEDULED' ||
    upper === 'PICKUP PENDING' ||
    upper === 'OUT FOR PICKUP' ||
    upper === 'NOT PICKED' ||
    upper.includes('PICKUP') ||
    upper.includes('PACKED')
  ) {
    return 'Packed';
  }
  if (upper === 'ORDER PLACED' || upper.includes('CONFIRMED') || upper.includes('PLACED')) {
    return 'Confirmed';
  }

  return 'Processing';
}

/**
 * Create a forward shipment in Ekart Elite (PUT /api/v1/package/create).
 */
export async function createEkartShipment(params: CreateEkartShipmentParams) {
  if (!params.force) {
    const settings = await getShippingSettings();
    if (!settings.ekart_api_enabled) {
      console.log('ℹ️ [EKART] Shipment creation skipped because Ekart API push is disabled in Admin Shipping Settings.');
      return {
        success: false,
        disabled: true,
        error: 'Ekart direct shipment creation is disabled in Admin Shipping Settings.',
      };
    }
  }

  const token = await getEkartToken();
  if (!token) {
    return {
      success: false,
      error: 'Ekart authentication failed or credentials missing in .env.',
    };
  }

  const pickupLocationName = process.env.EKART_PICKUP_LOCATION?.trim() || 'Needhiammal nagar';
  const sellerName = process.env.EKART_SELLER_NAME?.trim() || 'Attiz';
  const sellerAddress =
    process.env.EKART_SELLER_ADDRESS?.trim() ||
    '30/1, Needhiammal nagar 1st Street, PN Rd, Muruganandhapuram, Tiruppur, Tamil Nadu - 641602';
  const sellerGstin = process.env.EKART_SELLER_GSTIN?.trim() || '33PZAPS5519C1Z8';
  const sellerPhoneDigits = (process.env.EKART_SELLER_PHONE?.trim() || '9003993549').replace(/\D/g, '').slice(-10);
  const pickupCity = process.env.EKART_PICKUP_CITY?.trim() || 'Tiruppur';
  const pickupState = process.env.EKART_PICKUP_STATE?.trim() || 'Tamil Nadu';
  const pickupPinDigits = (process.env.EKART_PICKUP_PINCODE?.trim() || '641602').replace(/\D/g, '').slice(0, 6);
  const defaultHsn = process.env.EKART_HSN_CODE?.trim() || '6109';
  const serviceType: 'SURFACE' | 'EXPRESS' =
    (params.service || process.env.EKART_SERVICE_TYPE?.trim().toUpperCase()) === 'EXPRESS' ? 'EXPRESS' : 'SURFACE';

  const cleanPhone = (params.customerPhone || '').replace(/\D/g, '').slice(-10);
  const validPhoneDigits = cleanPhone.length === 10 ? cleanPhone : sellerPhoneDigits || '9003993549';
  const alternatePhoneDigits =
    sellerPhoneDigits.length === 10 && sellerPhoneDigits !== validPhoneDigits
      ? sellerPhoneDigits
      : validPhoneDigits === '9003993549'
        ? '9003993548'
        : '9003993549';
  const cleanPincode = (params.postalCode || '').replace(/\D/g, '').slice(0, 6);

  const dateObj = new Date(params.orderDate);
  const invoiceDate = !isNaN(dateObj.getTime())
    ? dateObj.toISOString().slice(0, 10)
    : new Date().toISOString().slice(0, 10);

  const isCod = params.paymentMethod !== 'Prepaid';
  const paymentMode: 'COD' | 'Prepaid' = isCod ? 'COD' : 'Prepaid';

  const totalAmount = Math.max(1, Math.round(Number(params.totalPrice) || 1));

  // Compute GST tax value across items if not passed directly
  const computedTaxFromItems = params.items.reduce((acc, item) => {
    const qty = Math.max(1, Number(item.quantity || 1));
    if (item.gst_amount !== undefined && item.gst_amount !== null) {
      return acc + Number(item.gst_amount) * qty;
    }
    const gstRate = Number(item.gst_rate ?? item.tax ?? (item.price > 2500 ? 18 : 5));
    const unitSelling = Number(item.price || 0);
    const taxableUnit = gstRate > 0 ? unitSelling / (1 + gstRate / 100) : unitSelling;
    return acc + Math.max(0, unitSelling - taxableUnit) * qty;
  }, 0);

  const rawTaxValue = params.taxAmount !== undefined ? Number(params.taxAmount) : computedTaxFromItems;
  const taxValue = Math.min(
    Math.max(0, Number(rawTaxValue.toFixed(2))),
    Math.max(0, totalAmount - 1)
  );
  const taxableAmount = Math.max(1, Number((totalAmount - taxValue).toFixed(2)));

  let codAmount = 0;
  if (paymentMode === 'COD') {
    const advancePaid = Number(params.partial_cod_collected || 0);
    const remaining = advancePaid > 0 ? Math.max(0, totalAmount - advancePaid) : totalAmount;
    codAmount = Math.min(49999, Math.round(remaining));
  }

  const totalQuantity = Math.max(
    1,
    params.items.reduce((sum, item) => sum + Math.max(1, Number(item.quantity || 1)), 0)
  );

  const productsDesc = params.items
    .map((item) => {
      const sizeStr =
        item.mens_size && item.womens_size
          ? ` (His: ${item.mens_size} | Hers: ${item.womens_size})`
          : item.selectedSize
            ? ` (${item.selectedSize})`
            : '';
      return `${item.title}${sizeStr} x${item.quantity || 1}`;
    })
    .join(', ')
    .slice(0, 200) || 'Apparel Order';

  const dimensions = calculateOrderShipmentDimensions(params.items, {
    length: params.length,
    breadth: params.breadth,
    height: params.height,
    weight: params.weight,
  });

  const weightGrams = Math.max(1, Math.round(dimensions.weight * 1000));
  const fullDropAddress = [params.shippingAddress1, params.shippingAddress2]
    .map((s) => (s || '').trim())
    .filter(Boolean)
    .join(', ') || 'Customer Address';

  const warehouseLocation = {
    location_type: 'Office' as const,
    name: pickupLocationName,
    address: sellerAddress,
    city: pickupCity,
    state: pickupState,
    country: 'India',
    phone: Number(sellerPhoneDigits) || 9003993549,
    pin: Number(pickupPinDigits) || 641602,
  };

  const payload = {
    seller_name: sellerName,
    seller_address: sellerAddress,
    seller_gst_tin: sellerGstin,
    seller_gst_amount: 0,
    consignee_gst_amount: 0,
    integrated_gst_amount: taxValue,
    order_number: params.orderNumber || params.orderId,
    invoice_number: params.orderNumber || params.orderId,
    invoice_date: invoiceDate,
    consignee_name: (params.customerName || 'Valued Customer').trim(),
    consignee_alternate_phone: alternatePhoneDigits,
    payment_mode: paymentMode,
    category_of_goods: 'Apparel',
    hsn_code: defaultHsn,
    products_desc: productsDesc,
    total_amount: totalAmount,
    tax_value: taxValue,
    taxable_amount: taxableAmount,
    commodity_value: String(taxableAmount),
    cod_amount: codAmount,
    return_reason: '',
    quantity: totalQuantity,
    weight: weightGrams,
    length: Math.max(1, Math.round(dimensions.length)),
    height: Math.max(1, Math.round(dimensions.height)),
    width: Math.max(1, Math.round(dimensions.breadth)),
    service: serviceType,
    drop_location: {
      location_type: 'Home' as const,
      name: (params.customerName || 'Valued Customer').trim(),
      address: fullDropAddress,
      city: (params.city || '').trim(),
      state: (params.state || '').trim(),
      country: (params.country || 'India').trim(),
      phone: Number(validPhoneDigits),
      pin: Number(cleanPincode),
    },
    pickup_location: warehouseLocation,
    return_location: warehouseLocation,
  };

  console.log('🚀 [EKART SHIPMENT CREATION]', {
    order_number: payload.order_number,
    payment_mode: payload.payment_mode,
    total_amount: payload.total_amount,
    cod_amount: payload.cod_amount,
    service: payload.service,
  });

  try {
    const res = await fetch(`${EKART_API_BASE}/api/v1/package/create`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });

    const data = await res.json().catch(() => ({}));
    console.log(`📩 [EKART RESPONSE - HTTP ${res.status}]:\n`, JSON.stringify(data, null, 2));

    if (res.ok && data?.status === true && data?.tracking_id) {
      const trackingId = String(data.tracking_id);
      const wbn = data.barcodes?.wbn ? String(data.barcodes.wbn) : trackingId;
      const vendor = data.vendor ? String(data.vendor) : 'EKART';
      const trackingUrl = `${EKART_API_BASE}/track/${encodeURIComponent(trackingId)}`;

      console.log('✅ [EKART SHIPMENT CREATED] Tracking ID:', trackingId, 'WBN:', wbn, 'Vendor:', vendor);
      return {
        success: true,
        tracking_id: trackingId,
        awb_code: wbn,
        courier_name: vendor,
        tracking_url: trackingUrl,
        remark: data.remark,
        barcodes: data.barcodes,
        raw: data,
      };
    }

    const errMsg =
      data?.message ||
      data?.description ||
      data?.remark ||
      (typeof data?.error === 'string' ? data.error : null) ||
      `Failed to create Ekart shipment (HTTP ${res.status})`;

    console.error('❌ [EKART SHIPMENT CREATION FAILED]', data);
    return {
      success: false,
      error: errMsg,
      raw: data,
    };
  } catch (err: any) {
    console.error('❌ [EKART SHIPMENT ERROR]', err);
    return {
      success: false,
      error: err.message || 'Network error creating Ekart shipment.',
    };
  }
}

/**
 * Track an Ekart shipment by Ekart tracking_id (GET /api/v1/track/{id}).
 */
export async function trackEkartShipment(trackingId: string): Promise<EkartTrackingResult> {
  const settings = await getShippingSettings();
  if (!settings.ekart_tracking_enabled) {
    console.log('ℹ️ [EKART] Tracking API call skipped because Ekart live tracking is disabled in Admin Shipping Settings.');
    return {
      success: false,
      disabled: true,
      error: 'Ekart live tracking is disabled in Admin Shipping Settings. Status is updated manually by admin.',
    };
  }

  const cleanId = (trackingId || '').trim();
  if (!cleanId) {
    return { success: false, error: 'Ekart tracking ID is required.' };
  }

  try {
    const res = await fetch(`${EKART_API_BASE}/api/v1/track/${encodeURIComponent(cleanId)}`, {
      headers: { Accept: 'application/json' },
    });

    if (!res.ok) {
      return {
        success: false,
        error: `Ekart tracking request returned status ${res.status}.`,
      };
    }

    const data: any = await res.json();
    const track = data?.track;
    if (!track) {
      return {
        success: false,
        error: 'Tracking data structure not recognized in Ekart response.',
        raw: data,
      };
    }

    const currentStatus = String(track.status || '').trim();
    const internalStatus = mapEkartStatusToInternal(currentStatus);
    const edd = formatEpochToIso(data.edd);

    const rawDetails = Array.isArray(track.details) ? track.details : [];
    const activities: EkartTrackingActivity[] = rawDetails
      .slice()
      .sort((a: any, b: any) => Number(b.ctime || 0) - Number(a.ctime || 0))
      .map((item: any) => ({
        date: formatEpochToIso(item.ctime) || '',
        status: item.status || '',
        activity: item.desc || item.status || 'Checkpoint',
        location: item.location || '',
      }));

    if (activities.length === 0 && (currentStatus || track.desc)) {
      activities.push({
        date: formatEpochToIso(track.ctime) || '',
        status: currentStatus,
        activity: track.desc || currentStatus || 'Status Update',
        location: track.location || '',
      });
    }

    return {
      success: true,
      current_status: currentStatus,
      internal_status: internalStatus,
      courier_name: 'EKART',
      tracking_id: cleanId,
      awb_code: cleanId,
      tracking_url: `${EKART_API_BASE}/track/${encodeURIComponent(cleanId)}`,
      edd,
      activities,
      raw: data,
    };
  } catch (err: any) {
    console.warn(`Ekart tracking fetch failed for ${cleanId}:`, err);
    return {
      success: false,
      error: err.message || 'Ekart tracking fetch failed.',
    };
  }
}

/**
 * Cancel an existing Ekart shipment (DELETE /api/v1/package/cancel?tracking_id=...).
 */
export async function cancelEkartShipment(trackingId: string) {
  const token = await getEkartToken();
  if (!token) return { success: false, error: 'Ekart auth failed.' };

  try {
    const res = await fetch(
      `${EKART_API_BASE}/api/v1/package/cancel?tracking_id=${encodeURIComponent(trackingId)}`,
      {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      }
    );
    const data = await res.json().catch(() => ({}));
    return { success: res.ok, data };
  } catch (err: any) {
    return { success: false, error: err.message || 'Failed to cancel Ekart shipment.' };
  }
}

/**
 * Check Ekart pincode serviceability (GET /api/v2/serviceability/{pincode}).
 */
export async function checkEkartServiceability(pincode: string | number) {
  const cleanPin = String(pincode).replace(/\D/g, '').slice(0, 6);
  if (cleanPin.length !== 6) {
    return { success: false, error: 'Invalid 6-digit pincode.' };
  }

  const token = await getEkartToken();
  if (!token) return { success: false, error: 'Ekart auth failed.' };

  try {
    const res = await fetch(`${EKART_API_BASE}/api/v2/serviceability/${cleanPin}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json().catch(() => ({}));
    return { success: res.ok && Boolean(data?.status), data };
  } catch (err: any) {
    return { success: false, error: err.message || 'Serviceability check failed.' };
  }
}

/**
 * Helper to resolve which automatic shipping provider should be used on checkout
 * based on Admin Shipping & Tracking settings in Supabase.
 */
export async function getActiveShippingProvider(): Promise<'ekart' | 'shiprocket' | 'none'> {
  const settings = await getShippingSettings();
  if (settings.auto_dispatch_provider === 'ekart' && settings.ekart_api_enabled) {
    return 'ekart';
  }
  if (settings.auto_dispatch_provider === 'shiprocket' && settings.shiprocket_api_enabled) {
    return 'shiprocket';
  }
  return 'none';
}

/**
 * Safely persist Ekart / shipping metadata onto the orders table.
 * If new columns (shipping_provider, ekart_tracking_id) have not been migrated yet,
 * falls back to updating existing schema columns (awb_code, courier_name, tracking_url, edd).
 */
export async function persistOrderShippingUpdate(
  supabaseClient: any,
  orderId: string,
  updates: Record<string, any>
) {
  const payload: Record<string, any> = {
    ...updates,
    updated_at: new Date().toISOString(),
  };

  const { error } = await supabaseClient.from('orders').update(payload).eq('id', orderId);
  if (!error) return { error: null };

  const msg = String(error.message || '').toLowerCase();
  if (msg.includes('shipping_provider') || msg.includes('ekart_tracking_id') || msg.includes('edd')) {
    const fallbackPayload: Record<string, any> = { ...payload };
    if (msg.includes('shipping_provider')) delete fallbackPayload.shipping_provider;
    if (msg.includes('ekart_tracking_id')) delete fallbackPayload.ekart_tracking_id;
    if (msg.includes('edd')) delete fallbackPayload.edd;

    console.warn('⚠️ [EKART] Optional column missing in Supabase orders table; retrying with base columns:', error.message);
    const retry = await supabaseClient.from('orders').update(fallbackPayload).eq('id', orderId);
    return { error: retry.error };
  }

  return { error };
}

export interface AutoDispatchOrderInput {
  orderId: string;
  orderNumber: string;
  orderDate: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  shippingAddress1: string;
  shippingAddress2?: string;
  city: string;
  state: string;
  postalCode: string;
  country?: string;
  paymentMethod: 'COD' | 'Prepaid' | string;
  subtotal: number;
  totalPrice: number;
  taxAmount?: number;
  partial_cod_collected?: number | string;
  partial_cod_payment_mode?: string;
  items: Array<{
    title: string;
    sku?: string;
    quantity: number;
    price: number;
    discount?: number;
    gst_rate?: number;
    gst_amount?: number;
  }>;
}

/**
 * Automatically dispatches a newly placed order to the configured shipping provider
 * (Ekart or Shiprocket) and persists the resulting tracking metadata on the order row.
 */
export async function dispatchOrderToShippingProvider(supabaseClient: any, input: AutoDispatchOrderInput) {
  const provider = await getActiveShippingProvider();

  if (provider === 'ekart') {
    const ekartRes = await createEkartShipment({
      orderId: input.orderId,
      orderNumber: input.orderNumber,
      orderDate: input.orderDate,
      customerName: input.customerName,
      customerPhone: input.customerPhone,
      customerEmail: input.customerEmail,
      shippingAddress1: input.shippingAddress1,
      shippingAddress2: input.shippingAddress2,
      city: input.city,
      state: input.state,
      postalCode: input.postalCode,
      country: input.country,
      paymentMethod: input.paymentMethod,
      subtotal: input.subtotal,
      totalPrice: input.totalPrice,
      taxAmount: input.taxAmount,
      partial_cod_collected: input.partial_cod_collected,
      items: input.items,
    });

    if (ekartRes.success && ekartRes.tracking_id) {
      await persistOrderShippingUpdate(supabaseClient, input.orderId, {
        shipping_provider: 'ekart',
        ekart_tracking_id: ekartRes.tracking_id,
        awb_code: ekartRes.awb_code || ekartRes.tracking_id,
        courier_name: ekartRes.courier_name || 'EKART',
        tracking_url: ekartRes.tracking_url,
      });
    }

    return { provider: 'ekart' as const, ekart: ekartRes, shiprocket: null };
  }

  if (provider === 'shiprocket') {
    const srRes = await createShiprocketOrder({
      orderId: input.orderId,
      orderNumber: input.orderNumber,
      orderDate: input.orderDate,
      customerName: input.customerName,
      customerPhone: input.customerPhone,
      customerEmail: input.customerEmail,
      shippingAddress1: input.shippingAddress1,
      shippingAddress2: input.shippingAddress2,
      city: input.city,
      state: input.state,
      postalCode: input.postalCode,
      country: input.country,
      paymentMethod: input.paymentMethod,
      partial_cod_collected: input.partial_cod_collected,
      partial_cod_payment_mode: input.partial_cod_payment_mode,
      subtotal: input.subtotal,
      totalPrice: input.totalPrice,
      items: input.items,
    });

    if (srRes.success) {
      const srUpdates: Record<string, any> = {
        shipping_provider: 'shiprocket',
        shiprocket_order_id: srRes.shiprocket_order_id,
        shiprocket_shipment_id: srRes.shiprocket_shipment_id,
      };
      if (srRes.awb_code) srUpdates.awb_code = srRes.awb_code;
      await persistOrderShippingUpdate(supabaseClient, input.orderId, srUpdates);
    }

    return { provider: 'shiprocket' as const, ekart: null, shiprocket: srRes };
  }

  return { provider: 'none' as const, ekart: null, shiprocket: null };
}


