import { cache } from 'react';
import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { supabase } from '@/lib/db';
import { enrichProducts, getCoreCatalogSnapshot } from '@/lib/catalog';
import { getCategoryChain, getCategoryHref, getCategorySegment } from '@/lib/collection-paths';
import { getRelatedProducts } from '@/lib/related-products';
import { getSiteUrl, SITE_NAME } from '@/lib/site';
import type { Category, Product } from '@/lib/types';
import ProductDetails from '@/app/components/ProductDetails';

export const revalidate = 3600;

export async function generateStaticParams() {
  try {
    const { products } = await getCoreCatalogSnapshot();
    return products
      .filter((p) => p.is_active !== false)
      .map((p) => ({ id: p.slug || p.id }));
  } catch {
    return [];
  }
}

type Props = { params: Promise<{ id: string }> };

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface ProductSeoPayload {
  raw: any;
  enriched: Product;
  category: { id: string; name: string; slug: string } | null;
  categoryChain: Array<{ id: string; name: string; href: string }>;
  relatedProducts: Product[];
}

const fetchProductForSeo = cache(async (idOrSlug: string): Promise<ProductSeoPayload | null> => {
  let decoded = idOrSlug;
  try {
    decoded = decodeURIComponent(idOrSlug);
  } catch {
    decoded = idOrSlug;
  }

  const core = await getCoreCatalogSnapshot();
  const isUuid = UUID_REGEX.test(decoded);
  const cachedMatch = core.products.find((p) =>
    isUuid ? p.id === decoded : p.slug === decoded
  );

  let rawProduct: any = cachedMatch || null;
  let enriched: Product | null = cachedMatch || null;

  if (!rawProduct) {
    if (!supabase) return null;

    const query = supabase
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
      `);

    const { data } = await (isUuid
      ? query.eq('id', decoded)
      : query.eq('slug', decoded)
    ).single();

    if (!data) return null;
    rawProduct = data;
    enriched = enrichProducts([data])[0];
  }

  const primaryCatId =
    rawProduct.category_id ||
    rawProduct.category_ids?.[0] ||
    rawProduct.product_categories?.[0]?.category_id ||
    null;

  let category: { id: string; name: string; slug: string } | null = null;
  let categoryChain: Array<{ id: string; name: string; href: string }> = [];
  if (primaryCatId) {
    let catList = core.categories;
    if (catList.length === 0 && supabase) {
      const { data: allCats } = await supabase
        .from('categories')
        .select('id, name, slug, parent_id');
      catList = (allCats || []) as Category[];
    }

    const matched = catList.find((c) => c.id === primaryCatId);
    if (matched) {
      category = {
        id: matched.id,
        name: matched.name,
        slug: getCategorySegment(matched),
      };
      categoryChain = getCategoryChain(matched, catList).map((c) => ({
        id: c.id,
        name: c.name,
        href: getCategoryHref(c, catList),
      }));
    }
  }

  const relatedProducts = getRelatedProducts(enriched, core.products, 10);

  return { raw: rawProduct, enriched: enriched!, category, categoryChain, relatedProducts };
});

function getSortedProductImages(product: any): { url: string; alt: string }[] {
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

function getCustomerSellingPrice(variant: any): number {
  const basePrice = Number(variant.price ?? 0);
  const discount = Number(variant.discount ?? 0);
  const gstRate = Number(variant.gst_rate ?? 0);
  const taxable = Math.max(0, basePrice * (1 - discount / 100));
  return Math.round(taxable * (1 + gstRate / 100));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const payload = await fetchProductForSeo(id);

  if (!payload || !payload.raw?.title) {
    return {
      title: 'Product Not Found',
      robots: { index: false, follow: true },
    };
  }

  const product = payload.raw;
  const seoTitle = product.seo_title?.trim() || product.title;
  const seoDescription =
    product.seo_description?.trim() ||
    product.description?.trim() ||
    `Shop ${product.title} at ${SITE_NAME}. Premium unisex streetwear and heavy-GSM apparel crafted in India.`;
  const canonicalPath = `/product/${encodeURIComponent(product.slug || product.id)}`;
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
  const payload = await fetchProductForSeo(id);

  if (!payload) {
    notFound();
  }

  let decoded = id;
  try {
    decoded = decodeURIComponent(id);
  } catch {
    decoded = id;
  }

  // Permanently redirect legacy UUID URLs onto canonical keyword slug URLs
  if (UUID_REGEX.test(decoded) && payload.raw.slug) {
    permanentRedirect(`/product/${encodeURIComponent(payload.raw.slug)}`);
  }

  const product = payload.raw;
  const siteUrl = getSiteUrl();
  const productUrl = `${siteUrl}/product/${encodeURIComponent(product.slug || product.id)}`;
  const images = getSortedProductImages(product);
  const activeVariants = (product.product_variants || []).filter((v: any) => v.is_active !== false);
  const variantsToEvaluate = activeVariants.length > 0 ? activeVariants : (product.product_variants || []);

  const prices = variantsToEvaluate
    .map(getCustomerSellingPrice)
    .filter((p: number) => p > 0);
  const minPrice = prices.length > 0 ? Math.min(...prices) : undefined;
  const inStock = variantsToEvaluate.some((v: any) => Number(v.stock ?? 0) > 0);
  const priceValidUntil = `${new Date().getFullYear() + 1}-12-31`;

  const productJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.title,
    description:
      product.seo_description?.trim() ||
      product.description?.trim() ||
      `${product.title} by ${SITE_NAME}`,
    image: images.map((img) => img.url),
    sku: product.id,
    ...(payload.category ? { category: payload.category.name } : {}),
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
            priceValidUntil,
            availability: inStock
              ? 'https://schema.org/InStock'
              : 'https://schema.org/OutOfStock',
            itemCondition: 'https://schema.org/NewCondition',
            shippingDetails: {
              '@type': 'OfferShippingDetails',
              shippingRate: {
                '@type': 'MonetaryAmount',
                value: 0,
                currency: 'INR',
              },
              shippingDestination: {
                '@type': 'DefinedRegion',
                addressCountry: 'IN',
              },
              deliveryTime: {
                '@type': 'ShippingDeliveryTime',
                handlingTime: {
                  '@type': 'QuantitativeValue',
                  minValue: 1,
                  maxValue: 2,
                  unitCode: 'DAY',
                },
                transitTime: {
                  '@type': 'QuantitativeValue',
                  minValue: 3,
                  maxValue: 6,
                  unitCode: 'DAY',
                },
              },
            },
            hasMerchantReturnPolicy: {
              '@type': 'MerchantReturnPolicy',
              applicableCountry: 'IN',
              returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
              merchantReturnDays: 7,
              returnMethod: 'https://schema.org/ReturnByMail',
              returnFees: 'https://schema.org/FreeReturn',
            },
          },
        }
      : {}),
  };

  const breadcrumbItems: any[] = [
    {
      '@type': 'ListItem',
      position: 1,
      name: 'Home',
      item: siteUrl,
    },
  ];

  if (payload.categoryChain.length > 0) {
    for (const crumb of payload.categoryChain) {
      breadcrumbItems.push({
        '@type': 'ListItem',
        position: breadcrumbItems.length + 1,
        name: crumb.name,
        item: `${siteUrl}${crumb.href}`,
      });
    }
  } else if (payload.category) {
    breadcrumbItems.push({
      '@type': 'ListItem',
      position: breadcrumbItems.length + 1,
      name: payload.category.name,
      item: `${siteUrl}/collections/${encodeURIComponent(payload.category.slug)}`,
    });
  }

  breadcrumbItems.push({
    '@type': 'ListItem',
    position: breadcrumbItems.length + 1,
    name: product.title,
    item: productUrl,
  });

  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: breadcrumbItems,
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify([productJsonLd, breadcrumbJsonLd]).replace(/</g, '\\u003c'),
        }}
      />
      <ProductDetails
        initialProduct={payload.enriched}
        initialCategory={payload.category}
        initialRelatedProducts={payload.relatedProducts}
      />
    </>
  );
}
