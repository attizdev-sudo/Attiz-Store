import { cache } from 'react';
import type { Metadata } from 'next';
import { supabase } from '@/lib/db';
import { getSiteUrl, SITE_NAME } from '@/lib/site';
import ProductDetails from '@/app/components/ProductDetails';

type Props = { params: Promise<{ id: string }> };

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface SeoVariantImage {
  image_url: string;
  alt_text?: string | null;
  sort_order?: number | null;
}

interface SeoVariant {
  price?: number | null;
  discount?: number | null;
  gst_rate?: number | null;
  stock?: number | null;
  is_active?: boolean | null;
  product_variant_images?: SeoVariantImage[];
}

interface SeoProduct {
  id: string;
  slug?: string | null;
  title: string;
  description?: string | null;
  seo_title?: string | null;
  seo_description?: string | null;
  brand?: string | null;
  is_active?: boolean | null;
  product_variants?: SeoVariant[];
}

const fetchProductForSeo = cache(async (idOrSlug: string): Promise<SeoProduct | null> => {
  if (!supabase) return null;

  let decoded = idOrSlug;
  try {
    decoded = decodeURIComponent(idOrSlug);
  } catch {
    decoded = idOrSlug;
  }

  const query = supabase
    .from('products')
    .select(`
      id,
      slug,
      title,
      description,
      seo_title,
      seo_description,
      brand,
      is_active,
      product_variants (
        price,
        discount,
        gst_rate,
        stock,
        is_active,
        product_variant_images (
          image_url,
          alt_text,
          sort_order
        )
      )
    `);

  const { data } = await (UUID_REGEX.test(decoded)
    ? query.eq('id', decoded)
    : query.eq('slug', decoded)
  ).single();

  return (data as SeoProduct | null) ?? null;
});

function getSortedProductImages(product: SeoProduct): { url: string; alt: string }[] {
  const images: { url: string; alt: string; order: number }[] = [];
  for (const variant of product.product_variants || []) {
    for (const img of variant.product_variant_images || []) {
      if (img?.image_url) {
        images.push({
          url: img.image_url,
          alt: img.alt_text?.trim() || product.title,
          order: img.sort_order ?? 999,
        });
      }
    }
  }
  images.sort((a, b) => a.order - b.order);
  const seen = new Set<string>();
  return images.filter((img) => {
    if (seen.has(img.url)) return false;
    seen.add(img.url);
    return true;
  });
}

function getCustomerSellingPrice(variant: SeoVariant): number {
  const basePrice = Number(variant.price ?? 0);
  const discount = Number(variant.discount ?? 0);
  const gstRate = Number(variant.gst_rate ?? 0);
  const taxable = Math.max(0, basePrice * (1 - discount / 100));
  return Math.round(taxable * (1 + gstRate / 100));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const product = await fetchProductForSeo(id);

  if (!product || !product.title) {
    return {
      title: 'Product Not Found',
      robots: { index: false, follow: true },
    };
  }

  const seoTitle = product.seo_title?.trim() || product.title;
  const seoDescription =
    product.seo_description?.trim() ||
    product.description?.trim() ||
    `Shop ${product.title} at ${SITE_NAME}. Premium unisex streetwear and heavy-GSM apparel crafted in India.`;
  const canonicalPath = `/product/${product.slug || product.id}`;
  const images = getSortedProductImages(product);
  const ogImages = images.slice(0, 4).map((img) => ({
    url: img.url,
    width: 800,
    height: 1067,
    alt: img.alt,
  }));

  return {
    title: seoTitle,
    description: seoDescription,
    alternates: {
      canonical: canonicalPath,
    },
    openGraph: {
      type: 'website',
      url: canonicalPath,
      title: `${seoTitle} | ${SITE_NAME}`,
      description: seoDescription,
      images: ogImages,
    },
    twitter: {
      card: ogImages.length > 0 ? 'summary_large_image' : 'summary',
      title: `${seoTitle} | ${SITE_NAME}`,
      description: seoDescription,
      images: ogImages.map((img) => img.url),
    },
    robots: product.is_active === false ? { index: false, follow: false } : undefined,
  };
}

export default async function ProductRoute({ params }: Props) {
  const { id } = await params;
  const product = await fetchProductForSeo(id);

  if (!product) {
    return <ProductDetails />;
  }

  const siteUrl = getSiteUrl();
  const productUrl = `${siteUrl}/product/${product.slug || product.id}`;
  const images = getSortedProductImages(product);
  const activeVariants = (product.product_variants || []).filter((v) => v.is_active !== false);
  const variantsToEvaluate = activeVariants.length > 0 ? activeVariants : (product.product_variants || []);

  const prices = variantsToEvaluate
    .map(getCustomerSellingPrice)
    .filter((p) => p > 0);
  const minPrice = prices.length > 0 ? Math.min(...prices) : undefined;
  const inStock = variantsToEvaluate.some((v) => Number(v.stock ?? 0) > 0);

  const productJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.title,
    description: product.seo_description?.trim() || product.description?.trim() || `${product.title} by ${SITE_NAME}`,
    image: images.map((img) => img.url),
    sku: product.id,
    brand: {
      '@type': 'Brand',
      name: product.brand?.trim() || 'ATTIZ',
    },
    ...(minPrice !== undefined
      ? {
          offers: {
            '@type': 'Offer',
            url: productUrl,
            priceCurrency: 'INR',
            price: minPrice,
            availability: inStock
              ? 'https://schema.org/InStock'
              : 'https://schema.org/OutOfStock',
            itemCondition: 'https://schema.org/NewCondition',
          },
        }
      : {}),
  };

  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: 'Home',
        item: siteUrl,
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: product.title,
        item: productUrl,
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify([productJsonLd, breadcrumbJsonLd]).replace(/</g, '\\u003c'),
        }}
      />
      <ProductDetails />
    </>
  );
}
