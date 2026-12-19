export interface SessionUser {
  id: string;
  first_name: string;
  last_name: string;
  phone: string;
  email?: string;
  role: 'admin' | 'customer';
}

export interface CartItem {
  id: string;
  product_id?: string;
  variant_id?: string;
  title: string;
  price: number;
  image: string;
  quantity: number;
  selectedSize?: string;
  mens_size?: string;
  womens_size?: string;
  is_couple_product?: boolean;
  color?: string;
  stock?: number;
  discount?: number;
  sku?: string;
  [key: string]: any;
}

export interface ProductVariantImage {
  id: string;
  variant_id: string;
  image_url: string;
  alt_text?: string | null;
  sort_order?: number;
  created_at?: string;
}

export interface ProductVariant {
  id: string;
  product_id: string;
  color: string;
  size: string;
  mens_size?: string;
  womens_size?: string;
  stock: number;
  price: number;
  discount?: number;
  gst_rate?: number;
  sku?: string | null;
  created_at?: string;
  product_variant_images?: ProductVariantImage[];
}

export interface Product {
  id: string;
  slug?: string | null;
  title: string;
  description?: string;
  specifications?: string;
  wash_care?: string;
  brand?: string | null;
  is_active?: boolean;
  seo_title?: string | null;
  seo_description?: string | null;
  updated_at?: string;
  category_id?: string | null;
  category_ids?: string[];
  created_at?: string;
  product_variants?: ProductVariant[];
  is_couple_product?: boolean;
  mens_size?: string;
  womens_size?: string;
  // Legacy / convenience fields (can be computed at runtime):
  price?: number;
  discount?: number;
  image?: string;
  images?: string;
  sizes?: string;
  colors?: string;
  stock?: number;
  size_chart?: string;
  split_variants?: boolean;
  category?: any;
}

export interface Category {
  id: string;
  name: string;
  slug?: string | null;
  image_url?: string | null;
  size_chart_url?: string | null;
  is_active?: boolean;
  parent_id?: string | null;
  sort_order?: number;
  created_at?: string;
}

export interface Order {
  id: string;
  user_id: string;
  order_number?: string;
  customer_name?: string;
  customer_phone?: string;
  shipping_address: string;
  shipping_name?: string;
  shipping_phone?: string;
  shipping_address1?: string;
  shipping_address2?: string;
  shipping_city?: string;
  shipping_state?: string;
  shipping_country?: string;
  shipping_postal_code?: string;
  payment_method?: string;
  payment_status?: string;
  paid_amount?: number;
  amount_paid?: number;
  payments?: any[];
  is_partial_cod?: boolean;
  subtotal?: number;
  discount?: number;
  shipping_charge?: number;
  tax?: number;
  items: CartItem[];
  total_price: number;
  status: string;
  created_at: string;
  awb_code?: string;
  courier_name?: string;
  tracking_url?: string;
  shipping_provider?: 'ekart' | 'shiprocket' | string | null;
  ekart_tracking_id?: string | null;
  shiprocket_order_id?: number | string;
  shiprocket_shipment_id?: number | string;
  edd?: string | null;
}

export interface Banner {
  id: string;
  image_url: string;
  redirect_url: string;
  title?: string | null;
  discount?: string | null;
  tagline?: string | null;
  bg_split_left?: string | null;
  bg_split_right?: string | null;
  created_at?: string;
}

export interface EditorialBanner {
  id: string;
  image_url: string;
  redirect_url: string;
  tag: string;
  title: string;
  subtitle: string;
  description: string;
  sort_order?: number;
  created_at?: string;
}

export interface LookbookStyle {
  id: string;
  name: string;
  subtitle: string;
  tag: string;
  category: string;
  image_url: string;
  color?: string;
  sort_order?: number;
  created_at?: string;
}

export interface ShippingDetails {
  recipientName: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

export interface WishlistItem {
  id: string;
  user_id: string;
  variant_id: string;
  product_id?: string | null;
  title: string;
  description?: string;
  color?: string;
  size?: string;
  stock?: number;
  price: number;
  discount?: number;
  gst_rate?: number;
  image: string;
  created_at?: string;
}

export interface LookbookSettings {
  id?: string;
  category_id: string;
  category_name?: string;
  title: string;
  subtitle: string;
  tag: string;
  is_enabled: boolean;
  accent_color?: string;
  limit_count?: number;
  updated_at?: string;
}

export type AutoDispatchProvider = 'manual' | 'ekart' | 'shiprocket';

export interface ShippingSettings {
  id?: string;
  auto_dispatch_provider: AutoDispatchProvider;
  ekart_api_enabled: boolean;
  ekart_tracking_enabled: boolean;
  shiprocket_api_enabled: boolean;
  shiprocket_tracking_enabled: boolean;
  updated_at?: string;
}



