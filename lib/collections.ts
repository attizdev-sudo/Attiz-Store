import { cache } from 'react';
import { unstable_cache } from 'next/cache';
import { supabase } from '@/lib/db';
import { enrichProducts } from '@/lib/catalog';
import {
  getCategoryChain,
  getCategoryFullPathSegments,
  getCategoryHref,
  getCategorySegment,
} from '@/lib/collection-paths';
import { slugify } from '@/lib/slug';
import type { Category, Product } from '@/lib/types';

export { getCategoryChain, getCategoryFullPathSegments, getCategoryHref, getCategorySegment };
export { getCategorySegment as getCategorySlug };

export interface CollectionWithCount {
  category: Category;
  slug: string;
  href: string;
  pathSegments: string[];
  productCount: number;
  previewImage?: string;
}

const fetchAllCollectionsUncached = async (): Promise<{
  categories: Category[];
  products: Product[];
  collections: CollectionWithCount[];
}> => {
  if (!supabase) {
    return { categories: [], products: [], collections: [] };
  }

  const [{ data: catRows }, { data: prodRows }] = await Promise.all([
    supabase
      .from('categories')
      .select('*')
      .order('sort_order', { ascending: true })
      .order('name', { ascending: true }),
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
  ]);

  const categories = ((catRows as Category[]) || []).filter(
    (c: any) => c.is_active !== false
  );
  const products = enrichProducts(prodRows || []).filter((p) => p.is_active !== false);

  const getDescendantIds = (rootId: string): string[] => {
    const ids = [rootId];
    const queue = [rootId];
    while (queue.length > 0) {
      const current = queue.shift()!;
      for (const c of categories) {
        if (c.parent_id === current && !ids.includes(c.id)) {
          ids.push(c.id);
          queue.push(c.id);
        }
      }
    }
    return ids;
  };

  const collections: CollectionWithCount[] = categories.map((category) => {
    const matchingIds = getDescendantIds(category.id);
    const matchingProducts = products.filter((p) => {
      const pCats = p.category_ids || (p.category_id ? [p.category_id] : []);
      return pCats.some((cid) => matchingIds.includes(cid));
    });
    const pathSegments = getCategoryFullPathSegments(category, categories);

    return {
      category,
      slug: getCategorySegment(category),
      href: getCategoryHref(category, categories),
      pathSegments,
      productCount: matchingProducts.length,
      previewImage: matchingProducts[0]?.image,
    };
  });

  return { categories, products, collections };
};

const getCachedCollections = unstable_cache(
  fetchAllCollectionsUncached,
  ['attiz-all-collections-v1'],
  { revalidate: 60, tags: ['collections'] }
);

export const getAllCollections = cache(async () => {
  return getCachedCollections();
});

function findMatchingCategoryInPool(pool: Category[], rawSegment: string): Category | undefined {
  let decoded = rawSegment;
  try {
    decoded = decodeURIComponent(rawSegment);
  } catch {
    decoded = rawSegment;
  }
  const normalized = slugify(decoded);

  return (
    pool.find((c) => c.id === decoded) ||
    pool.find((c) => getCategorySegment(c) === normalized) ||
    pool.find((c) => slugify(c.name || '') === normalized) ||
    pool.find((c) => c.name.toLowerCase() === decoded.toLowerCase())
  );
}

const getCollectionByPathKey = cache(async (pathKey: string): Promise<{
  category: Category;
  parentChain: Category[];
  canonicalHref: string;
  isCanonical: boolean;
  subcategories: Category[];
  products: Product[];
  allCategories: Category[];
  allProducts: Product[];
} | null> => {
  const slugSegments = pathKey ? pathKey.split('\u0000') : [];
  if (!Array.isArray(slugSegments) || slugSegments.length === 0) return null;

  const { categories, products } = await getAllCollections();
  if (categories.length === 0) return null;

  const decodedSegments = slugSegments.map((s) => {
    try {
      return decodeURIComponent(s);
    } catch {
      return s;
    }
  });

  let matched: Category | undefined;

  if (decodedSegments.length === 1) {
    // Prefer root categories first when matching a single segment, then fall back to any category
    const rootCats = categories.filter((c) => !c.parent_id);
    matched =
      findMatchingCategoryInPool(rootCats, decodedSegments[0]) ||
      findMatchingCategoryInPool(categories, decodedSegments[0]);
  } else {
    // Walk hierarchy from root parent -> child segments
    const rootPool = categories.filter((c) => !c.parent_id);
    let current = findMatchingCategoryInPool(rootPool, decodedSegments[0]);

    if (current) {
      for (let i = 1; i < decodedSegments.length; i += 1) {
        const childrenPool = categories.filter((c) => c.parent_id === current!.id);
        const nextMatch = findMatchingCategoryInPool(childrenPool, decodedSegments[i]);
        if (!nextMatch) {
          current = undefined;
          break;
        }
        current = nextMatch;
      }
    }
    matched = current;
  }

  if (!matched) return null;

  const parentChain = getCategoryChain(matched, categories);
  const canonicalSegments = parentChain.map((c) => getCategorySegment(c));
  const canonicalHref = getCategoryHref(matched, categories);
  const isCanonical =
    decodedSegments.length === canonicalSegments.length &&
    decodedSegments.every((seg, i) => seg === canonicalSegments[i]);

  const descendantIds = [matched.id];
  const queue = [matched.id];
  while (queue.length > 0) {
    const curr = queue.shift()!;
    for (const c of categories) {
      if (c.parent_id === curr && !descendantIds.includes(c.id)) {
        descendantIds.push(c.id);
        queue.push(c.id);
      }
    }
  }

  const subcategories = categories.filter((c) => c.parent_id === matched.id);
  const matchingProducts = products.filter((p) => {
    const pCats = p.category_ids || (p.category_id ? [p.category_id] : []);
    return pCats.some((cid) => descendantIds.includes(cid));
  });

  return {
    category: matched,
    parentChain,
    canonicalHref,
    isCanonical,
    subcategories,
    products: matchingProducts,
    allCategories: categories,
    allProducts: products,
  };
});

export async function getCollectionByPath(slugSegments: string[]) {
  if (!Array.isArray(slugSegments) || slugSegments.length === 0) return null;
  return getCollectionByPathKey(slugSegments.join('\u0000'));
}
