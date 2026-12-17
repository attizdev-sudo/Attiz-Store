import { supabase } from '@/lib/db';
import { slugify } from '@/lib/slug';

/**
 * Resolves a unique product slug against public.products, appending -2, -3, ... if taken.
 */
export async function resolveUniqueProductSlug(
  rawSlug: string | null | undefined,
  excludeProductId?: string
): Promise<string | null> {
  if (!rawSlug || typeof rawSlug !== 'string') return null;
  const base = slugify(rawSlug);
  if (!base) return null;

  if (!supabase) return base;

  const { data } = await supabase
    .from('products')
    .select('id, slug')
    .ilike('slug', `${base}%`);

  const taken = new Set(
    (data || [])
      .filter((row: { id: string; slug: string | null }) => row.id !== excludeProductId && row.slug)
      .map((row: { slug: string }) => row.slug.toLowerCase())
  );

  if (!taken.has(base)) return base;

  let counter = 2;
  while (taken.has(`${base}-${counter}`)) {
    counter += 1;
  }
  return `${base}-${counter}`;
}
