import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { supabase } from '@/lib/db';
import { validateSession } from '@/lib/auth/session';
import {
  DEFAULT_SHIPPING_SETTINGS,
  getProviderCredentialStatus,
  getShippingSettings,
  normalizeShippingSettings,
} from '@/lib/shipping-settings';

async function requireAdmin() {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get('attiz_session')?.value;
  if (!sessionCookie) {
    return { error: NextResponse.json({ error: 'Unauthorized. Please sign in.' }, { status: 401 }) };
  }

  const sessionData = await validateSession(sessionCookie);
  if (!sessionData || sessionData.user.role !== 'admin') {
    return { error: NextResponse.json({ error: 'Forbidden. Admin access required.' }, { status: 403 }) };
  }

  return { user: sessionData.user };
}

/**
 * GET /api/admin/shipping-settings
 * Returns live shipping & tracking toggles stored in Supabase + credential readiness.
 */
export async function GET() {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const settings = await getShippingSettings();
  const credentials = getProviderCredentialStatus();

  return NextResponse.json({
    settings,
    credentials,
  });
}

/**
 * POST /api/admin/shipping-settings
 * Updates shipping & tracking toggles in Supabase `shipping_settings`.
 */
export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  let body: any;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400 });
  }

  const normalized = normalizeShippingSettings({
    auto_dispatch_provider: body.auto_dispatch_provider ?? DEFAULT_SHIPPING_SETTINGS.auto_dispatch_provider,
    ekart_api_enabled: body.ekart_api_enabled ?? false,
    ekart_tracking_enabled: body.ekart_tracking_enabled ?? true,
    shiprocket_api_enabled: body.shiprocket_api_enabled ?? false,
    shiprocket_tracking_enabled: body.shiprocket_tracking_enabled ?? false,
    updated_at: new Date().toISOString(),
  });

  // Safety rule: auto-dispatch at checkout for a provider requires that provider's API toggle to be ON
  if (normalized.auto_dispatch_provider === 'ekart' && !normalized.ekart_api_enabled) {
    normalized.auto_dispatch_provider = 'manual';
  }
  if (normalized.auto_dispatch_provider === 'shiprocket' && !normalized.shiprocket_api_enabled) {
    normalized.auto_dispatch_provider = 'manual';
  }

  const dbPayload = {
    auto_dispatch_provider: normalized.auto_dispatch_provider,
    ekart_api_enabled: normalized.ekart_api_enabled,
    ekart_tracking_enabled: normalized.ekart_tracking_enabled,
    shiprocket_api_enabled: normalized.shiprocket_api_enabled,
    shiprocket_tracking_enabled: normalized.shiprocket_tracking_enabled,
    updated_at: new Date().toISOString(),
  };

  const { data: existing, error: fetchErr } = await supabase
    .from('shipping_settings')
    .select('id')
    .limit(1)
    .maybeSingle();

  if (fetchErr) {
    return NextResponse.json(
      {
        error:
          fetchErr.message?.includes('shipping_settings')
            ? 'The `shipping_settings` table does not exist in Supabase yet. Run the SQL migration in Supabase SQL Editor first.'
            : fetchErr.message,
      },
      { status: 400 }
    );
  }

  const result = existing?.id
    ? await supabase
        .from('shipping_settings')
        .update(dbPayload)
        .eq('id', existing.id)
        .select()
        .single()
    : await supabase.from('shipping_settings').insert(dbPayload).select().single();

  if (result.error) {
    return NextResponse.json({ error: result.error.message }, { status: 400 });
  }

  return NextResponse.json({
    success: true,
    settings: normalizeShippingSettings(result.data),
    credentials: getProviderCredentialStatus(),
  });
}
