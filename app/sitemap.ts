import type { MetadataRoute } from 'next';
import { getActiveCollectionsCatalog, getCategoryHref } from '@/lib/collections';
import { getSiteUrl } from '@/lib/site';

export const revalidate = 3600; // Re-generate sitemap at most once per hour

const STATIC_PAGES_LASTMOD = new Date('2026-12-01T00:00:00.000Z');

function isValidHttpUrl(url?: string | null): url is string {
  return Boolean(url && /^https?:\/\//i.test(url.trim()));
}

function getProductLastMod(product: any, fallback: Date): Date {
  const raw = product?.updated_at || product?.created_at;
  if (!raw) return fallback;
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? fallback : parsed;
}

function getProductImagesForSitemap(product: any): string[] | undefined {
  const urls: string[] = [];
  if (isValidHttpUrl(product?.image)) {
    urls.push(product.image.trim());
  }
  if (Array.isArray(product?.product_variants)) {
    for (const v of product.product_variants) {
      if (Array.isArray(v?.product_variant_images)) {
        for (const img of v.product_variant_images) {
          if (isValidHttpUrl(img?.image_url) && !urls.includes(img.image_url.trim())) {
            urls.push(img.image_url.trim());
            if (urls.length >= 4) return urls;
          }
        }
      }
    }
  }
  return urls.length > 0 ? urls : undefined;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = getSiteUrl();

  const staticInfoRoutes: MetadataRoute.Sitemap = [
    { url: `${siteUrl}/about`, lastModified: STATIC_PAGES_LASTMOD, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${siteUrl}/contact`, lastModified: STATIC_PAGES_LASTMOD, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${siteUrl}/shipping-delivery`, lastModified: STATIC_PAGES_LASTMOD, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${siteUrl}/refund-return`, lastModified: STATIC_PAGES_LASTMOD, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${siteUrl}/privacy-policy`, lastModified: STATIC_PAGES_LASTMOD, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${siteUrl}/terms`, lastModified: STATIC_PAGES_LASTMOD, changeFrequency: 'yearly', priority: 0.3 },
  ];

  try {
    const { categories: activeCategories, products } = await getActiveCollectionsCatalog();

    // Compute latest product update timestamp for home & collections root
    let catalogLastMod = STATIC_PAGES_LASTMOD;
    for (const p of products) {
      const pDate = getProductLastMod(p, STATIC_PAGES_LASTMOD);
      if (pDate > catalogLastMod) catalogLastMod = pDate;
    }

    const coreStoreRoutes: MetadataRoute.Sitemap = [
      { url: `${siteUrl}/`, lastModified: catalogLastMod, changeFrequency: 'daily', priority: 1.0 },
      { url: `${siteUrl}/collections`, lastModified: catalogLastMod, changeFrequency: 'daily', priority: 0.9 },
    ];

    const collectDescendantIds = (rootId: string): string[] => {
      const ids: string[] = [rootId];
      const queue: string[] = [rootId];
      while (queue.length > 0) {
        const curr = queue.shift()!;
        for (const c of activeCategories) {
          if (c.parent_id === curr && !ids.includes(c.id)) {
            ids.push(c.id);
            queue.push(c.id);
          }
        }
      }
      return ids;
    };

    const categoryRoutes: MetadataRoute.Sitemap = activeCategories.map((c) => {
      const descendantIds = collectDescendantIds(c.id);
      let catLastMod = c.created_at ? new Date(c.created_at) : STATIC_PAGES_LASTMOD;
      if (Number.isNaN(catLastMod.getTime())) catLastMod = STATIC_PAGES_LASTMOD;

      for (const p of products) {
        const pCats = p.category_ids || (p.category_id ? [p.category_id] : []);
        if (pCats.some((cid: string) => descendantIds.includes(cid))) {
          const pDate = getProductLastMod(p, STATIC_PAGES_LASTMOD);
          if (pDate > catLastMod) catLastMod = pDate;
        }
      }

      return {
        url: `${siteUrl}${getCategoryHref(c, activeCategories)}`,
        lastModified: catLastMod,
        changeFrequency: 'weekly' as const,
        priority: 0.85,
        ...(isValidHttpUrl(c.image_url) ? { images: [c.image_url.trim()] } : {}),
      };
    });

    const productRoutes: MetadataRoute.Sitemap = products.map((p) => {
      const images = getProductImagesForSitemap(p);
      return {
        url: `${siteUrl}/product/${encodeURIComponent(p.slug || p.id)}`,
        lastModified: getProductLastMod(p, STATIC_PAGES_LASTMOD),
        changeFrequency: 'weekly' as const,
        priority: 0.8,
        ...(images ? { images } : {}),
      };
    });

    return [...coreStoreRoutes, ...categoryRoutes, ...productRoutes, ...staticInfoRoutes];
  } catch (err) {
    console.warn('Sitemap generation warning:', err);
    return [
      { url: `${siteUrl}/`, lastModified: STATIC_PAGES_LASTMOD, changeFrequency: 'daily', priority: 1.0 },
      { url: `${siteUrl}/collections`, lastModified: STATIC_PAGES_LASTMOD, changeFrequency: 'daily', priority: 0.9 },
      ...staticInfoRoutes,
    ];
  }
}
