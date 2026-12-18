import type { MetadataRoute } from 'next';
import { supabase } from '@/lib/db';
import { getCategoryHref } from '@/lib/collections';
import { getSiteUrl } from '@/lib/site';
import type { Category } from '@/lib/types';

export const revalidate = 3600; // Re-generate sitemap at most once per hour

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = getSiteUrl();
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${siteUrl}/`, lastModified: now, changeFrequency: 'daily', priority: 1.0 },
    { url: `${siteUrl}/collections`, lastModified: now, changeFrequency: 'daily', priority: 0.9 },
    { url: `${siteUrl}/about`, lastModified: now, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${siteUrl}/contact`, lastModified: now, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${siteUrl}/shipping-delivery`, lastModified: now, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${siteUrl}/refund-return`, lastModified: now, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${siteUrl}/privacy-policy`, lastModified: now, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${siteUrl}/terms`, lastModified: now, changeFrequency: 'yearly', priority: 0.3 },
  ];

  if (!supabase) {
    return staticRoutes;
  }

  try {
    const [{ data: products }, { data: categories }] = await Promise.all([
      supabase
        .from('products')
        .select('id, slug, is_active, updated_at, created_at')
        .order('created_at', { ascending: false }),
      supabase
        .from('categories')
        .select('id, name, slug, parent_id, is_active, created_at')
        .order('sort_order', { ascending: true }),
    ]);

    const activeCategories = ((categories as Category[]) || []).filter(
      (c: any) => c.is_active !== false
    );

    const categoryRoutes: MetadataRoute.Sitemap = activeCategories.map((c) => ({
      url: `${siteUrl}${getCategoryHref(c, activeCategories)}`,
      lastModified: c.created_at ? new Date(c.created_at) : now,
      changeFrequency: 'weekly' as const,
      priority: 0.85,
    }));

    const productRoutes: MetadataRoute.Sitemap = (products || [])
      .filter((p: any) => p.is_active !== false)
      .map((p: any) => ({
        url: `${siteUrl}/product/${encodeURIComponent(p.slug || p.id)}`,
        lastModified: p.updated_at ? new Date(p.updated_at) : p.created_at ? new Date(p.created_at) : now,
        changeFrequency: 'weekly' as const,
        priority: 0.8,
      }));

    return [...staticRoutes, ...categoryRoutes, ...productRoutes];
  } catch (err) {
    console.warn('Sitemap generation warning:', err);
    return staticRoutes;
  }
}
