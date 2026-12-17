import { supabase } from '@/lib/db';
import type {
  Banner,
  Category,
  EditorialBanner,
  LookbookSettings,
  LookbookStyle,
  Product,
} from '@/lib/types';

export const DEFAULT_LOOKBOOK_SETTINGS: LookbookSettings = {
  category_id: 'all',
  category_name: 'All Collections',
  title: 'TRENDING COLLECTION',
  subtitle: 'Handpicked bestsellers & top-rated garments loved by our community.',
  tag: 'MOST POPULAR',
  is_enabled: true,
  accent_color: '#FFCB05',
  limit_count: 10,
};

export interface PublicCatalogSnapshot {
  products: Product[];
  categories: Category[];
  banners: Banner[];
  editorialBanners: EditorialBanner[];
  lookbookStyles: LookbookStyle[];
  lookbookSettings: LookbookSettings;
}

const FALLBACK_PRODUCT_IMAGE =
  'https://images.unsplash.com/photo-1586790170083-2f9ceadc732d?w=600';

export function enrichProducts(rawProducts: any[]): Product[] {
  if (!Array.isArray(rawProducts)) return [];

  return rawProducts.map((p: any) => {
    const variants = p.product_variants || [];
    const uniqueSizes = Array.from(new Set(variants.map((v: any) => v.size))).join(',');
    const uniqueColors = Array.from(new Set(variants.map((v: any) => v.color))).join(',');
    const totalStock = variants.reduce((sum: number, v: any) => sum + (v.stock || 0), 0);
    const firstVariant = variants[0];
    const price = firstVariant ? parseFloat(String(firstVariant.price)) : 0;
    const discount = firstVariant ? parseFloat(String(firstVariant.discount || 0)) : 0;

    const imageUrls: string[] = [];
    if (p.image && typeof p.image === 'string' && p.image.trim()) {
      imageUrls.push(p.image.trim());
    }
    variants.forEach((v: any) => {
      v.product_variant_images?.forEach((img: any) => {
        if (img.image_url && typeof img.image_url === 'string' && img.image_url.trim()) {
          const url = img.image_url.trim();
          if (!imageUrls.includes(url)) {
            imageUrls.push(url);
          }
        }
      });
    });
    if (p.images && typeof p.images === 'string') {
      p.images
        .split(',')
        .map((s: string) => s.trim())
        .filter(Boolean)
        .forEach((url: string) => {
          if (!imageUrls.includes(url)) {
            imageUrls.push(url);
          }
        });
    }

    const image = imageUrls[0] || p.image || FALLBACK_PRODUCT_IMAGE;
    const images = imageUrls.join(',');

    return {
      ...p,
      category_ids:
        p.category_ids ||
        p.product_categories?.map((pc: any) => pc.category_id) ||
        [],
      price,
      discount,
      image,
      images,
      sizes: uniqueSizes,
      colors: uniqueColors,
      stock: totalStock,
    } as Product;
  });
}

export async function getPublicCatalogSnapshot(): Promise<PublicCatalogSnapshot> {
  if (!supabase) {
    return {
      products: [],
      categories: [],
      banners: [],
      editorialBanners: [],
      lookbookStyles: [],
      lookbookSettings: DEFAULT_LOOKBOOK_SETTINGS,
    };
  }

  try {
    const [
      productsRes,
      categoriesRes,
      bannersRes,
      editorialRes,
      lookbookStylesRes,
      lookbookSettingsRes,
    ] = await Promise.all([
      supabase
        .from('products')
        .select(`
          *,
          product_categories (
            category_id
          ),
          product_variants (
            *,
            product_variant_images (
              *
            )
          )
        `)
        .order('created_at', { ascending: false }),
      supabase
        .from('categories')
        .select('*')
        .order('sort_order', { ascending: true })
        .order('name', { ascending: true }),
      supabase
        .from('banners')
        .select('*')
        .order('created_at', { ascending: true }),
      supabase
        .from('editorial_banners')
        .select('*')
        .order('sort_order', { ascending: true }),
      supabase
        .from('lookbook_styles')
        .select('*')
        .order('sort_order', { ascending: true }),
      supabase
        .from('lookbook_settings')
        .select('*')
        .limit(1)
        .maybeSingle(),
    ]);

    return {
      products: enrichProducts(productsRes.data || []),
      categories: (categoriesRes.data as Category[]) || [],
      banners: (bannersRes.data as Banner[]) || [],
      editorialBanners: (editorialRes.data as EditorialBanner[]) || [],
      lookbookStyles: (lookbookStylesRes.data as LookbookStyle[]) || [],
      lookbookSettings:
        (lookbookSettingsRes.data as LookbookSettings | null) ||
        DEFAULT_LOOKBOOK_SETTINGS,
    };
  } catch (err) {
    console.error('Error loading initial catalog snapshot:', err);
    return {
      products: [],
      categories: [],
      banners: [],
      editorialBanners: [],
      lookbookStyles: [],
      lookbookSettings: DEFAULT_LOOKBOOK_SETTINGS,
    };
  }
}
