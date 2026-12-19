This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

---

## 📦 Shipping, Tracking & Provider Controls (Admin Console)

All shipping and tracking modes are controlled directly inside **`/admin` → Shipping & Tracking** (saved in Supabase `shipping_settings` — **no `.env` edits or redeploys needed**).

---

### 1. Current Default Mode (Safe Admin-Triggered Ekart Flow)

By default (`auto_dispatch_provider = 'manual'`, `ekart_api_enabled = true`, `ekart_tracking_enabled = true`, `shiprocket_api_enabled = false`), checkout **never** auto-creates shipments or deducts Ekart wallet balance:
1. **Customer Places Order:** Saved in Supabase as `Waiting for confirmation` with **no shipment booked** and **₹0 deducted**.
2. **Admin Reviews & Packs Order:** Open `/admin` → **Customer Orders** and verify order details.
3. **Admin Ships via Ekart When Ready:** Click **"Ship via Ekart"** on that order (a confirmation popup warns before booking, and already-booked orders show `✓ Ekart Booked` to prevent double-booking).
4. **Live Customer Tracking:** Customers click **"Tracking Details"** on `/orders/[id]` (`GET /api/orders/[id]/track`) to fetch live Ekart milestones & EDD (or receive automatic updates via `/api/webhooks/ekart`).

*(Alternatively, turn OFF **Allow Direct Ekart Shipment API** in `/admin` → **Shipping & Tracking** if you prefer creating shipments manually in Ekart's web portal and pasting the Tracking ID into **Edit Order**.)*

---

### 2. Switching Options Anytime in `/admin` → Shipping & Tracking

Open **`/admin` → Shipping & Tracking** to switch between:
- **Quick Presets:**
  - *Ekart Portal + Live Tracking (Recommended)*
  - *Manual Admin Statuses Only (100% Manual)*
  - *Shiprocket Draft + Live Tracking*
- **Individual Toggles:**
  - Enable/disable **Ekart Live Tracking & Webhooks**
  - Enable/disable **Shiprocket Draft Order Push** and **Shiprocket Live Tracking & Webhooks**
  - Enable/disable **Direct Ekart Shipment API** *(protected by a confirmation warning because Ekart deducts wallet balance immediately)*
  - Choose **Checkout Auto-Shipment Mode** (`Manual` / `Auto-Push Shiprocket Draft` / `Auto-Book Ekart Shipment`)

---

### 3. Environment Variables Cleanup

Because toggles are managed in `/admin` → **Shipping & Tracking**, you can **remove** these toggle variables from `.env` and your production hosting environment (Vercel):
- `SHIPPING_PROVIDER`
- `ENABLE_EKART`
- `ENABLE_EKART_TRACKING`
- `ENABLE_SHIPROCKET`
- `ENABLE_SHIPROCKET_TRACKING`

Keep only your courier credentials and store/pickup details in `.env` / production environment variables:
- **Ekart:** `EKART_CLIENT_ID`, `EKART_USERNAME`, `EKART_PASSWORD`, `EKART_PICKUP_LOCATION`, `EKART_SELLER_NAME`, `EKART_SELLER_ADDRESS`, `EKART_SELLER_GSTIN`, `EKART_SELLER_PHONE`, `EKART_PICKUP_CITY`, `EKART_PICKUP_STATE`, `EKART_PICKUP_PINCODE`, `EKART_HSN_CODE`, `EKART_SERVICE_TYPE`
- **Shiprocket:** `SHIPROCKET_EMAIL`, `SHIPROCKET_PASSWORD`, `SHIPROCKET_PICKUP_LOCATION`

---

### 4. Supabase Schema Update (Run Once in Supabase SQL Editor)

```sql
CREATE TABLE IF NOT EXISTS public.shipping_settings (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  auto_dispatch_provider text NOT NULL DEFAULT 'manual'::text CHECK (auto_dispatch_provider = ANY (ARRAY['manual'::text, 'ekart'::text, 'shiprocket'::text])),
  ekart_api_enabled boolean NOT NULL DEFAULT false,
  ekart_tracking_enabled boolean NOT NULL DEFAULT true,
  shiprocket_api_enabled boolean NOT NULL DEFAULT false,
  shiprocket_tracking_enabled boolean NOT NULL DEFAULT false,
  updated_at timestamp with time zone DEFAULT now(),
  CONSTRAINT shipping_settings_pkey PRIMARY KEY (id)
);

ALTER TABLE public.shipping_settings ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS shipping_provider text DEFAULT 'shiprocket',
  ADD COLUMN IF NOT EXISTS ekart_tracking_id text;

ALTER TABLE public.orders DROP CONSTRAINT IF EXISTS orders_status_check;
ALTER TABLE public.orders
  ADD CONSTRAINT orders_status_check CHECK (
    status = ANY (ARRAY[
      'Waiting for confirmation',
      'Confirmed',
      'Processing',
      'Packed',
      'Dispatched',
      'Shipped',
      'Out for Delivery',
      'Delivered',
      'Cancelled',
      'Returned',
      'Refunded'
    ])
  );
```




