const FALLBACK_PROD_URL = 'https://www.attiz.in';

export const SITE_NAME = 'ATTIZ®';
export const SITE_TAGLINE = 'Trending Premium Streetwear & Gen Z Fashion';
export const SITE_DEFAULT_DESCRIPTION =
  'Shop oversized tees, polo t-shirts, sweatshirts, hoodies, and elevated daily streetwear crafted for modern comfort at ATTIZ®.';
export const SITE_SUPPORT_EMAIL = 'support@attiz.in';

/**
 * Resolves the canonical public origin for metadataBase, sitemap, robots, and JSON-LD.
 */
export function getSiteUrl(): string {
  const explicit =
    process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
    process.env.NEXT_PUBLIC_APP_URL?.trim();

  if (explicit) {
    const clean = explicit.replace(/\/+$/, '');
    // Avoid emitting localhost into production metadata/sitemaps if NEXT_PUBLIC_APP_URL wasn't overridden
    if (process.env.NODE_ENV === 'production' && clean.includes('localhost')) {
      return FALLBACK_PROD_URL;
    }
    return clean;
  }

  return FALLBACK_PROD_URL;
}
