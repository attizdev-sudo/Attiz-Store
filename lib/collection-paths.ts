import { slugify } from '@/lib/slug';
import type { Category } from '@/lib/types';

/**
 * Returns the canonical URL segment for a single category row.
 */
export function getCategorySegment(
  category: Pick<Category, 'id' | 'name' | 'slug'>
): string {
  const explicit = category.slug;
  if (typeof explicit === 'string' && explicit.trim().length > 0) {
    return slugify(explicit);
  }
  const fromName = slugify(category.name || '');
  return fromName || category.id;
}

/**
 * Returns ordered category hierarchy from root parent down to the target category.
 */
export function getCategoryChain(
  category: Category,
  allCategories: Category[]
): Category[] {
  const chain: Category[] = [category];
  const visited = new Set<string>([category.id]);
  let current: Category = category;

  while (current.parent_id) {
    if (visited.has(current.parent_id)) break;
    const parent = allCategories.find((c) => c.id === current.parent_id);
    if (!parent) break;
    visited.add(parent.id);
    chain.unshift(parent);
    current = parent;
  }

  return chain;
}

/**
 * Returns ordered URL slug segments (e.g. ['men'] or ['men', 'oversized-tees']).
 */
export function getCategoryFullPathSegments(
  category: Category,
  allCategories: Category[]
): string[] {
  return getCategoryChain(category, allCategories).map((c) =>
    getCategorySegment(c)
  );
}

/**
 * Builds the canonical nested collection path (e.g. '/collections/men/oversized-tees').
 */
export function getCategoryHref(
  category: Category,
  allCategories: Category[]
): string {
  const segments = getCategoryFullPathSegments(category, allCategories);
  return `/collections/${segments.map((seg) => encodeURIComponent(seg)).join('/')}`;
}
