import { revalidatePath, revalidateTag } from 'next/cache';

/**
 * Invalidates public catalog Data Cache tags and storefront ISR routes
 * whenever products, categories, banners, or lookbook settings change.
 */
export function revalidateStorefrontCatalog(options?: { includeProducts?: boolean }) {
  revalidateTag('catalog');
  revalidateTag('collections');
  revalidatePath('/');
  revalidatePath('/collections', 'layout');
  revalidatePath('/sitemap.xml');

  if (options?.includeProducts) {
    revalidatePath('/product/[id]', 'page');
  }
}
