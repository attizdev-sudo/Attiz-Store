import type { MetadataRoute } from 'next';
import { getSiteUrl } from '@/lib/site';

export default function robots(): MetadataRoute.Robots {
  const siteUrl = getSiteUrl();

  return {
    rules: [
      {
        userAgent: '*',
        allow: [
          '/',
          '/collections',
          '/collections/',
          '/product/',
          '/about',
          '/contact',
          '/shipping-delivery',
          '/refund-return',
          '/privacy-policy',
          '/terms',
        ],
        disallow: [
          '/admin',
          '/api/',
          '/checkout',
          '/orders',
          '/wishlist',
          '/cart',
          '/login',
          '/signup',
          '/auth',
        ],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
    host: siteUrl,
  };
}
