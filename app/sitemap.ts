import type { MetadataRoute } from 'next';
import { getActiveCollectionsCatalog, getCategoryHref } from '@/lib/collections';
import { getSiteUrl } from '@/lib/site';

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

  try {
    const { categories: activeCategories, products } = await getActiveCollectionsCatalog();

    const categoryRoutes: MetadataRoute.Sitemap = activeCategories.map((c) => ({
      url: `${siteUrl}${getCategoryHref(c, activeCategories)}`,
      lastModified: c.created_at ? new Date(c.created_at) : now,
      changeFrequency: 'weekly' as const,
      priority: 0.85,
    }));

    const productRoutes: MetadataRoute.Sitemap = products.map((p) => ({
      url: `${siteUrl}/product/${encodeURIComponent(p.slug || p.id)}`,
      lastModified: (p as any).updated_at
        ? new Date((p as any).updated_at)
        : p.created_at
          ? new Date(p.created_at)
          : now,
      changeFrequency: 'weekly' as const,
      priority: 0.8,
    }));

    return [...staticRoutes, ...categoryRoutes, ...productRoutes];
  } catch (err) {
    console.warn('Sitemap generation warning:', err);
    return staticRoutes;
  }
}
