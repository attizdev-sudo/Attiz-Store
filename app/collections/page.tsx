import type { Metadata } from 'next';
import ProductGrid from '@/app/components/ProductGrid';
import { getActiveCollectionsCatalog } from '@/lib/collections';
import { getSiteUrl, SITE_NAME } from '@/lib/site';

export const revalidate = 3600;

export const metadata: Metadata = {
  title: 'All Collections',
  description: `Browse every collection at ${SITE_NAME} — oversized graphic tees, polo t-shirts, hoodies, sweatshirts, and couple matching sets with free Pan-India shipping.`,
  alternates: {
    canonical: '/collections',
  },
  openGraph: {
    type: 'website',
    url: '/collections',
    title: `All Collections | ${SITE_NAME}`,
    description: `Explore all streetwear collections at ${SITE_NAME}.`,
  },
};

export default async function CollectionsPage() {
  const { categories, products } = await getActiveCollectionsCatalog();
  const siteUrl = getSiteUrl();

  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: siteUrl },
      { '@type': 'ListItem', position: 2, name: 'Collections', item: `${siteUrl}/collections` },
    ],
  };

  const collectionPageJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: `${SITE_NAME} Collections`,
    url: `${siteUrl}/collections`,
    description: `All streetwear & apparel collections curated by ${SITE_NAME}.`,
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: Math.min(products.length, 24),
      itemListElement: products.slice(0, 24).map((p, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        url: `${siteUrl}/product/${encodeURIComponent(p.slug || p.id)}`,
        name: p.title,
      })),
    },
  };

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-black">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify([collectionPageJsonLd, breadcrumbJsonLd]).replace(/</g, '\\u003c'),
        }}
      />

      <ProductGrid
        initialProducts={products}
        initialCategories={categories}
        useCollectionRoutes={true}
      />
    </div>
  );
}
