import { supabase } from '@/lib/db';
import type { AutoDispatchProvider, ShippingSettings } from '@/lib/types';

export const DEFAULT_SHIPPING_SETTINGS: ShippingSettings = {
  auto_dispatch_provider: 'manual',
  ekart_api_enabled: true,
  ekart_tracking_enabled: true,
  shiprocket_api_enabled: false,
  shiprocket_tracking_enabled: false,
};

function normalizeProvider(val: unknown): AutoDispatchProvider {
  if (val === 'ekart' || val === 'shiprocket') return val;
  return 'manual';
}

export function normalizeShippingSettings(row: any): ShippingSettings {
  if (!row) return { ...DEFAULT_SHIPPING_SETTINGS };
  return {
    id: row.id,
    auto_dispatch_provider: normalizeProvider(row.auto_dispatch_provider),
    ekart_api_enabled: Boolean(row.ekart_api_enabled),
    ekart_tracking_enabled: row.ekart_tracking_enabled !== undefined ? Boolean(row.ekart_tracking_enabled) : true,
    shiprocket_api_enabled: Boolean(row.shiprocket_api_enabled),
    shiprocket_tracking_enabled: Boolean(row.shiprocket_tracking_enabled),
    updated_at: row.updated_at,
  };
}

/**
 * Loads live Shipping & Tracking toggles from Supabase `shipping_settings`.
 * Falls back safely to manual mode (no auto-shipment, no paid Ekart API push)
 * if the table has not been created yet.
 */
export async function getShippingSettings(): Promise<ShippingSettings> {
  try {
    const { data, error } = await supabase
      .from('shipping_settings')
      .select('*')
      .limit(1)
      .maybeSingle();

    if (error || !data) {
      return { ...DEFAULT_SHIPPING_SETTINGS };
    }

    return normalizeShippingSettings(data);
  } catch {
    return { ...DEFAULT_SHIPPING_SETTINGS };
  }
}

export function getProviderCredentialStatus() {
  const ekartConfigured = Boolean(
    process.env.EKART_CLIENT_ID?.trim() &&
    process.env.EKART_USERNAME?.trim() &&
    process.env.EKART_PASSWORD?.trim()
  );

  const shiprocketConfigured = Boolean(
    process.env.SHIPROCKET_EMAIL?.trim() &&
    process.env.SHIPROCKET_PASSWORD?.trim()
  );

  return { ekartConfigured, shiprocketConfigured };
}
