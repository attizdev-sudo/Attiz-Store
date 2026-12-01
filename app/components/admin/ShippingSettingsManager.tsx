'use client';

import React, { useEffect, useState, useCallback } from 'react';
import {
  Truck,
  ShieldCheck,
  AlertTriangle,
  RefreshCw,
  Save,
  CheckCircle2,
  Sliders,
  Radio,
  Copy,
  Check,
} from 'lucide-react';
import type { AutoDispatchProvider, ShippingSettings } from '@/lib/types';

interface ShippingSettingsManagerProps {
  setErrorMsg: (msg: string) => void;
  setSuccessMsg: (msg: string) => void;
}

const DEFAULT_FORM: ShippingSettings = {
  auto_dispatch_provider: 'manual',
  ekart_api_enabled: true,
  ekart_tracking_enabled: true,
  shiprocket_api_enabled: false,
  shiprocket_tracking_enabled: false,
};

const MIGRATION_SQL = `CREATE TABLE IF NOT EXISTS public.shipping_settings (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  auto_dispatch_provider text NOT NULL DEFAULT 'manual'::text CHECK (auto_dispatch_provider = ANY (ARRAY['manual'::text, 'ekart'::text, 'shiprocket'::text])),
  ekart_api_enabled boolean NOT NULL DEFAULT true,
  ekart_tracking_enabled boolean NOT NULL DEFAULT true,
  shiprocket_api_enabled boolean NOT NULL DEFAULT false,
  shiprocket_tracking_enabled boolean NOT NULL DEFAULT false,
  updated_at timestamp with time zone DEFAULT now(),
  CONSTRAINT shipping_settings_pkey PRIMARY KEY (id)
);

ALTER TABLE public.shipping_settings ENABLE ROW LEVEL SECURITY;`;

export default function ShippingSettingsManager({
  setErrorMsg,
  setSuccessMsg,
}: ShippingSettingsManagerProps) {
  const [form, setForm] = useState<ShippingSettings>(DEFAULT_FORM);
  const [credentials, setCredentials] = useState({
    ekartConfigured: false,
    shiprocketConfigured: false,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [needsMigration, setNeedsMigration] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);

  const loadSettings = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/admin/shipping-settings', { credentials: 'include' });
      const data = await res.json();
      if (res.ok && data.settings) {
        setForm(data.settings);
        if (data.credentials) setCredentials(data.credentials);
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to load shipping settings.');
    } finally {
      setIsLoading(false);
    }
  }, [setErrorMsg]);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const applyPreset = (preset: 'ekart_admin' | 'ekart_portal' | 'all_manual' | 'shiprocket_draft') => {
    setErrorMsg('');
    if (preset === 'ekart_admin') {
      setForm((prev) => ({
        ...prev,
        auto_dispatch_provider: 'manual',
        ekart_api_enabled: true,
        ekart_tracking_enabled: true,
        shiprocket_api_enabled: false,
        shiprocket_tracking_enabled: false,
      }));
    } else if (preset === 'ekart_portal') {
      setForm((prev) => ({
        ...prev,
        auto_dispatch_provider: 'manual',
        ekart_api_enabled: false,
        ekart_tracking_enabled: true,
        shiprocket_api_enabled: false,
        shiprocket_tracking_enabled: false,
      }));
    } else if (preset === 'all_manual') {
      setForm((prev) => ({
        ...prev,
        auto_dispatch_provider: 'manual',
        ekart_api_enabled: false,
        ekart_tracking_enabled: false,
        shiprocket_api_enabled: false,
        shiprocket_tracking_enabled: false,
      }));
    } else if (preset === 'shiprocket_draft') {
      setForm((prev) => ({
        ...prev,
        auto_dispatch_provider: 'manual',
        ekart_api_enabled: false,
        ekart_tracking_enabled: true,
        shiprocket_api_enabled: true,
        shiprocket_tracking_enabled: true,
      }));
    }
  };

  const handleSelectAutoProvider = (provider: AutoDispatchProvider) => {
    if (provider === 'ekart') {
      const confirmed = window.confirm(
        'WARNING: Enabling automatic Ekart shipment on checkout will immediately book a paid shipment and deduct shipping charges from your Ekart wallet for every new order. Are you sure?'
      );
      if (!confirmed) return;
      setForm((prev) => ({
        ...prev,
        auto_dispatch_provider: 'ekart',
        ekart_api_enabled: true,
      }));
      return;
    }

    if (provider === 'shiprocket') {
      setForm((prev) => ({
        ...prev,
        auto_dispatch_provider: 'shiprocket',
        shiprocket_api_enabled: true,
      }));
      return;
    }

    setForm((prev) => ({
      ...prev,
      auto_dispatch_provider: 'manual',
    }));
  };

  const handleToggleEkartApi = (nextVal: boolean) => {
    if (nextVal) {
      const confirmed = window.confirm(
        'WARNING: Ekart has no unpaid draft order mode. Calling the Ekart shipment API immediately generates an AWB and deducts charges from your Ekart wallet. Enable anyway?'
      );
      if (!confirmed) return;
    }
    setForm((prev) => ({
      ...prev,
      ekart_api_enabled: nextVal,
      auto_dispatch_provider:
        !nextVal && prev.auto_dispatch_provider === 'ekart' ? 'manual' : prev.auto_dispatch_provider,
    }));
  };

  const handleToggleShiprocketApi = (nextVal: boolean) => {
    setForm((prev) => ({
      ...prev,
      shiprocket_api_enabled: nextVal,
      auto_dispatch_provider:
        !nextVal && prev.auto_dispatch_provider === 'shiprocket' ? 'manual' : prev.auto_dispatch_provider,
    }));
  };

  const handleSave = async () => {
    setErrorMsg('');
    setSuccessMsg('');
    setNeedsMigration(false);
    setIsSaving(true);
    try {
      const res = await fetch('/api/admin/shipping-settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        if (String(data.error || '').includes('shipping_settings')) {
          setNeedsMigration(true);
        }
        throw new Error(data.error || 'Failed to save shipping settings.');
      }
      if (data.settings) setForm(data.settings);
      if (data.credentials) setCredentials(data.credentials);
      setSuccessMsg('Shipping & Tracking settings saved and applied live!');
    } catch (err: any) {
      setErrorMsg(err.message || 'Could not save shipping settings.');
    } finally {
      setIsSaving(false);
    }
  };

  const copySql = () => {
    navigator.clipboard.writeText(MIGRATION_SQL);
    setCopiedSql(true);
    setTimeout(() => setCopiedSql(false), 2500);
  };

  if (isLoading) {
    return (
      <div className="bg-white border-2 border-black p-12 text-center shadow-[4px_4px_0_0_#111111]">
        <div className="w-8 h-8 rounded-full border-2 border-black border-t-[#E63B2E] animate-spin mx-auto mb-3" />
        <p className="attiz-mono text-xs font-bold uppercase text-black/60">
          Loading Shipping &amp; Tracking Controls...
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6 attiz-mono">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="attiz-display text-2xl font-bold uppercase text-black">
            Shipping &amp; Tracking Settings
          </h3>
          <p className="text-xs text-black/60 uppercase tracking-wider mt-0.5">
            Switch between Ekart, Shiprocket, and Manual Tracking anytime — no code or .env changes needed
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadSettings}
            disabled={isLoading || isSaving}
            className="flex items-center space-x-1.5 px-3 py-2 border-2 border-black bg-white hover:bg-black hover:text-[#FFCB05] text-black text-[11px] font-bold uppercase transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Reload</span>
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving}
            className="flex items-center space-x-1.5 px-5 py-2 border-2 border-black bg-[#E63B2E] hover:bg-black text-white text-[11px] font-extrabold uppercase transition-colors cursor-pointer shadow-[2px_2px_0_0_#111] disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{isSaving ? 'Saving...' : 'Save Settings'}</span>
          </button>
        </div>
      </div>

      {/* SQL Migration Notice (shown only if table missing) */}
      {needsMigration && (
        <div className="bg-amber-50 border-2 border-black p-4 space-y-3 shadow-[4px_4px_0_0_#111]">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-[#E63B2E] shrink-0 mt-0.5" />
              <div>
                <h4 className="font-extrabold text-xs uppercase text-black">
                  One-Time Supabase Table Setup Required
                </h4>
                <p className="text-[11px] text-black/80 mt-0.5">
                  Run this SQL once in your Supabase SQL Editor to store shipping settings in the database:
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={copySql}
              className="px-3 py-1.5 bg-black text-[#FFCB05] text-[10px] font-bold uppercase flex items-center gap-1 cursor-pointer shrink-0"
            >
              {copiedSql ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
              <span>{copiedSql ? 'Copied!' : 'Copy SQL'}</span>
            </button>
          </div>
          <pre className="bg-white border border-black/20 p-3 text-[10px] overflow-x-auto text-black">
            {MIGRATION_SQL}
          </pre>
        </div>
      )}

      {/* Live Status Summary Bar */}
      <div className="bg-white border-2 border-black p-4 shadow-[4px_4px_0_0_#111111] grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-3 bg-[#FAF8F5] border border-black/15">
          <div className="text-[10px] font-bold text-black/50 uppercase">Checkout Auto-Shipment</div>
          <div className="mt-1 flex items-center gap-2">
            {form.auto_dispatch_provider === 'manual' ? (
              <span className="px-2 py-0.5 bg-emerald-100 border border-black text-emerald-900 font-extrabold text-[11px] uppercase">
                Safe Manual Mode
              </span>
            ) : (
              <span className="px-2 py-0.5 bg-[#FFCB05] border border-black text-black font-extrabold text-[11px] uppercase">
                Auto: {form.auto_dispatch_provider}
              </span>
            )}
          </div>
          <p className="text-[10px] text-black/60 mt-1.5">
            {form.auto_dispatch_provider === 'manual'
              ? 'Orders save cleanly without booking any shipment.'
              : `New orders auto-send to ${form.auto_dispatch_provider}.`}
          </p>
        </div>

        <div className="p-3 bg-[#FAF8F5] border border-black/15">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-black/50 uppercase">Ekart Elite</span>
            <span
              className={`text-[9px] font-bold px-1.5 py-0.5 border border-black uppercase ${
                credentials.ekartConfigured ? 'bg-emerald-100 text-emerald-900' : 'bg-red-100 text-red-800'
              }`}
            >
              {credentials.ekartConfigured ? 'Keys Ready' : 'Keys Missing'}
            </span>
          </div>
          <div className="mt-1.5 flex flex-wrap gap-1.5 text-[10px] font-bold uppercase">
            <span
              className={`px-2 py-0.5 border border-black ${
                form.ekart_api_enabled ? 'bg-red-100 text-red-800' : 'bg-white text-black'
              }`}
            >
              API Push: {form.ekart_api_enabled ? 'ON (Paid)' : 'OFF (Safe)'}
            </span>
            <span
              className={`px-2 py-0.5 border border-black ${
                form.ekart_tracking_enabled ? 'bg-[#FFCB05] text-black' : 'bg-white text-black/60'
              }`}
            >
              Tracking: {form.ekart_tracking_enabled ? 'Live' : 'Manual'}
            </span>
          </div>
        </div>

        <div className="p-3 bg-[#FAF8F5] border border-black/15">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-black/50 uppercase">Shiprocket</span>
            <span
              className={`text-[9px] font-bold px-1.5 py-0.5 border border-black uppercase ${
                credentials.shiprocketConfigured ? 'bg-emerald-100 text-emerald-900' : 'bg-red-100 text-red-800'
              }`}
            >
              {credentials.shiprocketConfigured ? 'Keys Ready' : 'Keys Missing'}
            </span>
          </div>
          <div className="mt-1.5 flex flex-wrap gap-1.5 text-[10px] font-bold uppercase">
            <span
              className={`px-2 py-0.5 border border-black ${
                form.shiprocket_api_enabled ? 'bg-[#FFCB05] text-black' : 'bg-white text-black'
              }`}
            >
              Draft Push: {form.shiprocket_api_enabled ? 'ON' : 'OFF'}
            </span>
            <span
              className={`px-2 py-0.5 border border-black ${
                form.shiprocket_tracking_enabled ? 'bg-[#FFCB05] text-black' : 'bg-white text-black/60'
              }`}
            >
              Tracking: {form.shiprocket_tracking_enabled ? 'Live' : 'Manual'}
            </span>
          </div>
        </div>
      </div>

      {/* Quick One-Click Presets */}
      <div className="bg-white border-2 border-black p-5 shadow-[4px_4px_0_0_#111111] space-y-4">
        <div className="flex items-center gap-2 border-b border-black/10 pb-3">
          <Sliders className="w-4 h-4 text-[#E63B2E]" />
          <div>
            <h4 className="attiz-display text-sm uppercase text-black font-bold">
              Quick Presets (One-Click Modes)
            </h4>
            <p className="text-[10px] text-black/60 uppercase">
              Choose a ready-made workflow, then click &ldquo;Save Settings&rdquo;
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <button
            type="button"
            onClick={() => applyPreset('ekart_admin')}
            className={`text-left p-4 border-2 transition-all cursor-pointer ${
              form.auto_dispatch_provider === 'manual' &&
              form.ekart_api_enabled &&
              form.ekart_tracking_enabled &&
              !form.shiprocket_api_enabled
                ? 'border-black bg-[#FFCB05]/25 shadow-[3px_3px_0_0_#111]'
                : 'border-black/25 bg-[#FAF8F5] hover:border-black'
            }`}
          >
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[9px] font-black uppercase bg-black text-[#FFCB05] px-2 py-0.5">
                Recommended
              </span>
              <Truck className="w-4 h-4 text-[#E63B2E]" />
            </div>
            <div className="font-extrabold text-xs uppercase text-black">
              Ship via Ekart from /admin
            </div>
            <p className="text-[10px] text-black/70 mt-1 leading-relaxed normal-case">
              Checkout never charges Ekart. When ready to pack &amp; ship, click &ldquo;Ship via Ekart&rdquo; in Customer Orders (with confirmation) + live tracking.
            </p>
          </button>

          <button
            type="button"
            onClick={() => applyPreset('ekart_portal')}
            className={`text-left p-4 border-2 transition-all cursor-pointer ${
              form.auto_dispatch_provider === 'manual' &&
              !form.ekart_api_enabled &&
              form.ekart_tracking_enabled &&
              !form.shiprocket_api_enabled
                ? 'border-black bg-[#FFCB05]/20 shadow-[3px_3px_0_0_#111]'
                : 'border-black/25 bg-[#FAF8F5] hover:border-black'
            }`}
          >
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[9px] font-black uppercase bg-white border border-black text-black px-2 py-0.5">
                Portal Only
              </span>
              <ShieldCheck className="w-4 h-4 text-emerald-700" />
            </div>
            <div className="font-extrabold text-xs uppercase text-black">
              Ekart Portal + Live Tracking
            </div>
            <p className="text-[10px] text-black/70 mt-1 leading-relaxed normal-case">
              Ekart push button is hidden. Create shipments inside Ekart&apos;s portal and paste the Tracking ID in Edit Order for live customer tracking.
            </p>
          </button>

          <button
            type="button"
            onClick={() => applyPreset('all_manual')}
            className={`text-left p-4 border-2 transition-all cursor-pointer ${
              form.auto_dispatch_provider === 'manual' &&
              !form.ekart_api_enabled &&
              !form.ekart_tracking_enabled &&
              !form.shiprocket_api_enabled &&
              !form.shiprocket_tracking_enabled
                ? 'border-black bg-[#FFCB05]/20 shadow-[3px_3px_0_0_#111]'
                : 'border-black/25 bg-[#FAF8F5] hover:border-black'
            }`}
          >
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[9px] font-black uppercase bg-white border border-black text-black px-2 py-0.5">
                100% Manual
              </span>
              <CheckCircle2 className="w-4 h-4 text-black/70" />
            </div>
            <div className="font-extrabold text-xs uppercase text-black">
              Manual Admin Statuses Only
            </div>
            <p className="text-[10px] text-black/70 mt-1 leading-relaxed normal-case">
              All courier APIs and webhooks are paused. Admin updates order progress (`Confirmed` → `Packed` → `Shipped` → `Delivered`) directly in Customer Orders.
            </p>
          </button>

          <button
            type="button"
            onClick={() => applyPreset('shiprocket_draft')}
            className={`text-left p-4 border-2 transition-all cursor-pointer ${
              form.auto_dispatch_provider === 'manual' &&
              !form.ekart_api_enabled &&
              form.shiprocket_api_enabled &&
              form.shiprocket_tracking_enabled
                ? 'border-black bg-[#FFCB05]/20 shadow-[3px_3px_0_0_#111]'
                : 'border-black/25 bg-[#FAF8F5] hover:border-black'
            }`}
          >
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[9px] font-black uppercase bg-white border border-black text-black px-2 py-0.5">
                Shiprocket Mode
              </span>
              <Truck className="w-4 h-4 text-[#E63B2E]" />
            </div>
            <div className="font-extrabold text-xs uppercase text-black">
              Shiprocket Draft + Live Tracking
            </div>
            <p className="text-[10px] text-black/70 mt-1 leading-relaxed normal-case">
              Enables the &ldquo;Shiprocket&rdquo; button in Customer Orders to send unpaid draft orders to Shiprocket, plus live Shiprocket tracking &amp; webhooks.
            </p>
          </button>
        </div>
      </div>

      {/* Granular Settings */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Ekart Controls */}
        <div className="bg-white border-2 border-black p-5 shadow-[4px_4px_0_0_#111111] space-y-4">
          <div className="flex items-center justify-between border-b border-black/10 pb-3">
            <h4 className="attiz-display text-sm uppercase text-black font-bold flex items-center gap-2">
              <Truck className="w-4 h-4 text-[#E63B2E]" />
              <span>Ekart Elite Controls</span>
            </h4>
            <span className="text-[9px] font-bold uppercase px-2 py-0.5 bg-[#FAF8F5] border border-black">
              Prepaid Wallet Courier
            </span>
          </div>

          <label className="flex items-start justify-between gap-4 p-3 bg-[#FAF8F5] border border-black/15 cursor-pointer">
            <div>
              <div className="font-extrabold text-xs uppercase text-black">
                Allow Direct Ekart Shipment API
              </div>
              <p className="text-[10px] text-black/70 mt-1 normal-case">
                When ON, enables the &ldquo;Ekart&rdquo; push button in Customer Orders.{' '}
                <strong className="text-[#E63B2E]">
                  Warning: Ekart immediately books a shipment and deducts wallet balance when called.
                </strong>
              </p>
            </div>
            <input
              type="checkbox"
              checked={form.ekart_api_enabled}
              onChange={(e) => handleToggleEkartApi(e.target.checked)}
              className="w-5 h-5 mt-0.5 accent-[#E63B2E] cursor-pointer shrink-0"
            />
          </label>

          <label className="flex items-start justify-between gap-4 p-3 bg-[#FAF8F5] border border-black/15 cursor-pointer">
            <div>
              <div className="font-extrabold text-xs uppercase text-black">
                Ekart Live Tracking &amp; Webhooks
              </div>
              <p className="text-[10px] text-black/70 mt-1 normal-case">
                Fetches live courier scan history on the customer&apos;s Order Details page and accepts status updates from Ekart webhooks (`/api/webhooks/ekart`).
              </p>
            </div>
            <input
              type="checkbox"
              checked={form.ekart_tracking_enabled}
              onChange={(e) => setForm({ ...form, ekart_tracking_enabled: e.target.checked })}
              className="w-5 h-5 mt-0.5 accent-black cursor-pointer shrink-0"
            />
          </label>
        </div>

        {/* Shiprocket Controls */}
        <div className="bg-white border-2 border-black p-5 shadow-[4px_4px_0_0_#111111] space-y-4">
          <div className="flex items-center justify-between border-b border-black/10 pb-3">
            <h4 className="attiz-display text-sm uppercase text-black font-bold flex items-center gap-2">
              <Radio className="w-4 h-4 text-black" />
              <span>Shiprocket Controls</span>
            </h4>
            <span className="text-[9px] font-bold uppercase px-2 py-0.5 bg-[#FAF8F5] border border-black">
              Optional Provider
            </span>
          </div>

          <label className="flex items-start justify-between gap-4 p-3 bg-[#FAF8F5] border border-black/15 cursor-pointer">
            <div>
              <div className="font-extrabold text-xs uppercase text-black">
                Allow Shiprocket Order Push
              </div>
              <p className="text-[10px] text-black/70 mt-1 normal-case">
                Shows &amp; enables the &ldquo;Shiprocket&rdquo; button in Customer Orders to push unpaid draft orders into your Shiprocket dashboard.
              </p>
            </div>
            <input
              type="checkbox"
              checked={form.shiprocket_api_enabled}
              onChange={(e) => handleToggleShiprocketApi(e.target.checked)}
              className="w-5 h-5 mt-0.5 accent-black cursor-pointer shrink-0"
            />
          </label>

          <label className="flex items-start justify-between gap-4 p-3 bg-[#FAF8F5] border border-black/15 cursor-pointer">
            <div>
              <div className="font-extrabold text-xs uppercase text-black">
                Shiprocket Live Tracking &amp; Webhooks
              </div>
              <p className="text-[10px] text-black/70 mt-1 normal-case">
                Fetches live courier tracking from Shiprocket and lets Shiprocket webhooks (`/api/webhooks/shiprocket`) update order status automatically.
              </p>
            </div>
            <input
              type="checkbox"
              checked={form.shiprocket_tracking_enabled}
              onChange={(e) => setForm({ ...form, shiprocket_tracking_enabled: e.target.checked })}
              className="w-5 h-5 mt-0.5 accent-black cursor-pointer shrink-0"
            />
          </label>
        </div>
      </div>

      {/* Checkout Auto-Dispatch Behavior */}
      <div className="bg-white border-2 border-black p-5 shadow-[4px_4px_0_0_#111111] space-y-3">
        <h4 className="attiz-display text-sm uppercase text-black font-bold">
          Automatic Action When Customer Places an Order (Checkout)
        </h4>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <button
            type="button"
            onClick={() => handleSelectAutoProvider('manual')}
            className={`p-3.5 border-2 text-left cursor-pointer transition-colors ${
              form.auto_dispatch_provider === 'manual'
                ? 'border-black bg-[#FFCB05] text-black'
                : 'border-black/20 bg-[#FAF8F5] hover:border-black'
            }`}
          >
            <div className="font-extrabold text-xs uppercase">Manual (Recommended)</div>
            <p className="text-[10px] mt-1 normal-case text-black/80">
              Do NOT call Ekart or Shiprocket at checkout. Admin reviews and ships manually.
            </p>
          </button>

          <button
            type="button"
            onClick={() => handleSelectAutoProvider('shiprocket')}
            className={`p-3.5 border-2 text-left cursor-pointer transition-colors ${
              form.auto_dispatch_provider === 'shiprocket'
                ? 'border-black bg-[#FFCB05] text-black'
                : 'border-black/20 bg-[#FAF8F5] hover:border-black'
            }`}
          >
            <div className="font-extrabold text-xs uppercase">Auto-Push Shiprocket Draft</div>
            <p className="text-[10px] mt-1 normal-case text-black/80">
              Creates an unshipped draft order in Shiprocket automatically when an order is placed.
            </p>
          </button>

          <button
            type="button"
            onClick={() => handleSelectAutoProvider('ekart')}
            className={`p-3.5 border-2 text-left cursor-pointer transition-colors ${
              form.auto_dispatch_provider === 'ekart'
                ? 'border-black bg-red-100 text-red-900'
                : 'border-black/20 bg-[#FAF8F5] hover:border-black'
            }`}
          >
            <div className="font-extrabold text-xs uppercase flex items-center justify-between">
              <span>Auto-Book Ekart Shipment</span>
              <AlertTriangle className="w-3.5 h-3.5 text-[#E63B2E]" />
            </div>
            <p className="text-[10px] mt-1 normal-case text-black/80">
              Immediately books paid Ekart shipment &amp; deducts wallet balance on every order.
            </p>
          </button>
        </div>
      </div>

      {/* Bottom Save Bar */}
      <div className="flex justify-end">
        <button
          type="button"
          onClick={handleSave}
          disabled={isSaving}
          className="flex items-center space-x-2 px-6 py-3 border-2 border-black bg-[#E63B2E] hover:bg-black text-white text-xs font-extrabold uppercase transition-colors cursor-pointer shadow-[3px_3px_0_0_#111] disabled:opacity-50"
        >
          <Save className="w-4 h-4" />
          <span>{isSaving ? 'Saving Settings...' : 'Save Shipping & Tracking Settings'}</span>
        </button>
      </div>
    </div>
  );
}
