-- WARNING: This schema is for context only and is not meant to be run.
-- Table order and constraints may not be valid for execution.

CREATE TABLE public.users (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  first_name text,
  last_name text,
  phone text UNIQUE,
  email text NOT NULL UNIQUE,
  password_hash text,
  role text DEFAULT 'customer'::text,
  created_at timestamp with time zone DEFAULT now(),
  email_verified boolean NOT NULL DEFAULT false,
  updated_at timestamp with time zone DEFAULT now(),
  google_id text UNIQUE,
  avatar_url text,
  last_login_at timestamp with time zone,
  account_status text NOT NULL DEFAULT 'active'::text CHECK (account_status = ANY (ARRAY['active'::text, 'blocked'::text, 'deleted'::text])),
  CONSTRAINT users_pkey PRIMARY KEY (id)
);
CREATE TABLE public.orders (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid,
  total_price numeric DEFAULT 0,
  status text DEFAULT 'Confirmed'::text CHECK (status = ANY (ARRAY['Confirmed'::text, 'Processing'::text, 'Packed'::text, 'Dispatched'::text, 'Shipped'::text, 'Out for Delivery'::text, 'Delivered'::text, 'Cancelled'::text, 'Returned'::text, 'Refunded'::text])),
  created_at timestamp with time zone DEFAULT now(),
  order_number text NOT NULL UNIQUE,
  payment_status text DEFAULT 'Pending'::text CHECK (payment_status = ANY (ARRAY['Pending'::text, 'Paid'::text, 'Failed'::text, 'Refunded'::text])),
  subtotal numeric DEFAULT 0,
  discount numeric DEFAULT 0,
  shipping_charge numeric DEFAULT 0,
  tax numeric DEFAULT 0,
  shipping_name text,
  shipping_phone text,
  shipping_address1 text,
  shipping_address2 text,
  shipping_city text,
  shipping_state text,
  shipping_country text,
  shipping_postal_code text,
  updated_at timestamp with time zone DEFAULT now(),
  shiprocket_order_id text,
  shiprocket_shipment_id text,
  awb_code text,
  courier_name text,
  tracking_url text,
  edd timestamp with time zone,
  shipping_provider text DEFAULT 'shiprocket'::text,
  ekart_tracking_id text,
  CONSTRAINT orders_pkey PRIMARY KEY (id),
  CONSTRAINT orders_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id)
);
CREATE TABLE public.categories (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text NOT NULL,
  parent_id uuid,
  created_at timestamp with time zone DEFAULT now(),
  sort_order integer DEFAULT 0,
  slug text UNIQUE,
  image_url text,
  size_chart_url text,
  is_active boolean DEFAULT true,
  CONSTRAINT categories_pkey PRIMARY KEY (id),
  CONSTRAINT categories_parent_id_fkey FOREIGN KEY (parent_id) REFERENCES public.categories(id)
);
CREATE TABLE public.products (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text,
  specifications text,
  wash_care text,
  category_id uuid,
  created_at timestamp with time zone DEFAULT now(),
  size_chart text,
  split_variants boolean DEFAULT false,
  slug text UNIQUE,
  brand text,
  is_active boolean DEFAULT true,
  seo_title text,
  seo_description text,
  updated_at timestamp with time zone DEFAULT now(),
  is_couple_product boolean DEFAULT false,
  CONSTRAINT products_pkey PRIMARY KEY (id),
  CONSTRAINT products_category_id_fkey FOREIGN KEY (category_id) REFERENCES public.categories(id)
);
CREATE TABLE public.product_variants (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL,
  color text NOT NULL,
  size text NOT NULL,
  stock integer DEFAULT 0,
  price numeric DEFAULT 0,
  discount numeric DEFAULT 0 CHECK (discount >= 0::numeric AND discount <= 100::numeric),
  sku text,
  created_at timestamp with time zone DEFAULT now(),
  barcode text,
  weight numeric,
  is_active boolean DEFAULT true,
  updated_at timestamp with time zone DEFAULT now(),
  gst_rate numeric DEFAULT 0,
  mens_size character varying,
  womens_size character varying,
  CONSTRAINT product_variants_pkey PRIMARY KEY (id),
  CONSTRAINT product_variants_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.products(id)
);
CREATE TABLE public.product_variant_images (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  variant_id uuid NOT NULL,
  image_url text NOT NULL,
  sort_order integer DEFAULT 0,
  created_at timestamp with time zone DEFAULT now(),
  alt_text text,
  CONSTRAINT product_variant_images_pkey PRIMARY KEY (id),
  CONSTRAINT product_variant_images_variant_id_fkey FOREIGN KEY (variant_id) REFERENCES public.product_variants(id)
);
CREATE TABLE public.product_categories (
  product_id uuid NOT NULL,
  category_id uuid NOT NULL,
  CONSTRAINT product_categories_pkey PRIMARY KEY (product_id, category_id),
  CONSTRAINT product_categories_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.products(id),
  CONSTRAINT product_categories_category_id_fkey FOREIGN KEY (category_id) REFERENCES public.categories(id)
);
CREATE TABLE public.banners (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  title text,
  discount text,
  tagline text,
  bg_split_left text,
  bg_split_right text,
  image_url text,
  redirect_url text,
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT banners_pkey PRIMARY KEY (id)
);
CREATE TABLE public.editorial_banners (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  image_url text NOT NULL,
  redirect_url text DEFAULT '/#catalog-grid'::text,
  tag text NOT NULL,
  title text NOT NULL,
  subtitle text NOT NULL,
  description text NOT NULL,
  sort_order integer DEFAULT 0,
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT editorial_banners_pkey PRIMARY KEY (id)
);
CREATE TABLE public.lookbook_styles (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text NOT NULL,
  subtitle text NOT NULL,
  tag text NOT NULL,
  category text NOT NULL,
  image_url text NOT NULL,
  color text DEFAULT '#E63B2E'::text,
  sort_order integer DEFAULT 0,
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT lookbook_styles_pkey PRIMARY KEY (id)
);
CREATE TABLE public.sessions (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  session_token text NOT NULL UNIQUE,
  ip_address text,
  user_agent text,
  expires_at timestamp with time zone NOT NULL,
  created_at timestamp with time zone DEFAULT now(),
  last_active timestamp with time zone DEFAULT now(),
  CONSTRAINT sessions_pkey PRIMARY KEY (id),
  CONSTRAINT sessions_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id)
);
CREATE TABLE public.addresses (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  recipient_name text NOT NULL,
  phone text NOT NULL,
  address_line1 text NOT NULL,
  address_line2 text,
  city text NOT NULL,
  state text NOT NULL,
  country text NOT NULL DEFAULT 'India'::text,
  postal_code text NOT NULL,
  is_default boolean DEFAULT false,
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT addresses_pkey PRIMARY KEY (id),
  CONSTRAINT addresses_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id)
);
CREATE TABLE public.order_items (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL,
  product_id uuid,
  variant_id uuid,
  product_title text NOT NULL,
  color text,
  size text,
  quantity integer NOT NULL DEFAULT 1,
  unit_price numeric NOT NULL,
  discount numeric DEFAULT 0,
  subtotal numeric NOT NULL,
  created_at timestamp with time zone DEFAULT now(),
  image_url text,
  sku text,
  gst_rate numeric DEFAULT 0.00,
  original_price numeric DEFAULT 0.00,
  discount_percentage numeric DEFAULT 0.00,
  taxable_amount numeric DEFAULT 0.00,
  gst_amount numeric DEFAULT 0.00,
  mens_size character varying,
  womens_size character varying,
  CONSTRAINT order_items_pkey PRIMARY KEY (id),
  CONSTRAINT order_items_product_fkey FOREIGN KEY (product_id) REFERENCES public.products(id),
  CONSTRAINT order_items_variant_fkey FOREIGN KEY (variant_id) REFERENCES public.product_variants(id),
  CONSTRAINT order_items_order_fkey FOREIGN KEY (order_id) REFERENCES public.orders(id)
);
CREATE TABLE public.carts (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE,
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT carts_pkey PRIMARY KEY (id),
  CONSTRAINT carts_user_fkey FOREIGN KEY (user_id) REFERENCES public.users(id)
);
CREATE TABLE public.cart_items (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  cart_id uuid NOT NULL,
  variant_id uuid NOT NULL,
  quantity integer DEFAULT 1,
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT cart_items_pkey PRIMARY KEY (id),
  CONSTRAINT cart_items_variant_fkey FOREIGN KEY (variant_id) REFERENCES public.product_variants(id),
  CONSTRAINT cart_items_cart_fkey FOREIGN KEY (cart_id) REFERENCES public.carts(id)
);
CREATE TABLE public.wishlist (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  variant_id uuid NOT NULL,
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT wishlist_pkey PRIMARY KEY (id),
  CONSTRAINT wishlist_variant_fkey FOREIGN KEY (variant_id) REFERENCES public.product_variants(id),
  CONSTRAINT wishlist_user_fkey FOREIGN KEY (user_id) REFERENCES public.users(id)
);
CREATE TABLE public.payments (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL,
  provider text,
  payment_id text,
  status text,
  amount numeric,
  currency text DEFAULT 'INR'::text,
  paid_at timestamp with time zone,
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT payments_pkey PRIMARY KEY (id),
  CONSTRAINT payments_order_fkey FOREIGN KEY (order_id) REFERENCES public.orders(id)
);
CREATE TABLE public.reviews (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL,
  user_id uuid NOT NULL,
  rating integer CHECK (rating >= 1 AND rating <= 5),
  review text,
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT reviews_pkey PRIMARY KEY (id),
  CONSTRAINT reviews_user_fkey FOREIGN KEY (user_id) REFERENCES public.users(id),
  CONSTRAINT reviews_product_fkey FOREIGN KEY (product_id) REFERENCES public.products(id)
);
CREATE TABLE public.email_verification_tokens (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  token text NOT NULL UNIQUE,
  expires_at timestamp with time zone NOT NULL,
  used_at timestamp with time zone,
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT email_verification_tokens_pkey PRIMARY KEY (id),
  CONSTRAINT email_verification_tokens_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id)
);
CREATE TABLE public.password_reset_tokens (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  token text NOT NULL UNIQUE,
  expires_at timestamp with time zone NOT NULL,
  used_at timestamp with time zone,
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT password_reset_tokens_pkey PRIMARY KEY (id),
  CONSTRAINT password_reset_tokens_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id)
);
CREATE TABLE public.lookbook_settings (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  category_id text NOT NULL DEFAULT 'all'::text,
  category_name text DEFAULT 'All Collections'::text,
  title text NOT NULL DEFAULT 'TRENDING COLLECTION'::text,
  subtitle text DEFAULT 'Handpicked bestsellers & top-rated garments loved by our community.'::text,
  tag text DEFAULT 'MOST POPULAR'::text,
  is_enabled boolean DEFAULT true,
  accent_color text DEFAULT '#FFCB05'::text,
  limit_count integer DEFAULT 10,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  CONSTRAINT lookbook_settings_pkey PRIMARY KEY (id)
);
CREATE TABLE public.shipping_settings (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  auto_dispatch_provider text NOT NULL DEFAULT 'manual'::text CHECK (auto_dispatch_provider = ANY (ARRAY['manual'::text, 'ekart'::text, 'shiprocket'::text])),
  ekart_api_enabled boolean NOT NULL DEFAULT true,
  ekart_tracking_enabled boolean NOT NULL DEFAULT true,
  shiprocket_api_enabled boolean NOT NULL DEFAULT false,
  shiprocket_tracking_enabled boolean NOT NULL DEFAULT false,
  updated_at timestamp with time zone DEFAULT now(),
  CONSTRAINT shipping_settings_pkey PRIMARY KEY (id)
);
CREATE TABLE public.newsletter_subscribers (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE,
  subscribed_at timestamp with time zone DEFAULT now(),
  CONSTRAINT newsletter_subscribers_pkey PRIMARY KEY (id)
);