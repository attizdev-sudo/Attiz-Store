import type { Product } from '@/lib/types';

/**
 * Selects up to `limit` related active products based on shared categories,
 * title keyword overlap, and a deterministic per-product variation seed.
 */
export function getRelatedProducts(
  currentProduct: Product | null | undefined,
  catalogProducts: Product[] | null | undefined,
  limit = 10
): Product[] {
  if (!currentProduct || !catalogProducts || catalogProducts.length <= 1) {
    return [];
  }

  const otherProducts = catalogProducts.filter(
    (p) => p.id !== currentProduct.id && p.is_active !== false
  );
  if (otherProducts.length === 0) return [];

  const currentTitleWords = (currentProduct.title || '')
    .toLowerCase()
    .split(/\s+/)
    .filter((w) => w.length > 3);
  const productCatIds =
    currentProduct.category_ids ||
    (currentProduct.category_id ? [currentProduct.category_id] : []);

  const scoredProducts = otherProducts.map((p) => {
    let score = 0;
    const pCatIds = p.category_ids || (p.category_id ? [p.category_id] : []);
    const catMatches = pCatIds.filter((c) => productCatIds.includes(c)).length;
    score += catMatches * 5;

    const pTitle = (p.title || '').toLowerCase();
    for (const word of currentTitleWords) {
      if (pTitle.includes(word)) score += 3;
    }

    // Deterministic tie-breaker so each product page gets a varied selection
    let seed = 0;
    const seedStr = (currentProduct.id || '') + (p.id || '');
    for (let i = 0; i < seedStr.length; i++) {
      seed = (seed << 5) - seed + seedStr.charCodeAt(i);
      seed |= 0;
    }
    score += Math.abs(seed) % 10;

    return { product: p, score };
  });

  scoredProducts.sort((a, b) => b.score - a.score);
  return scoredProducts.slice(0, limit).map((sp) => sp.product);
}
