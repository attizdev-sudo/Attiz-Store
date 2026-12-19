import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import ProductGrid from '@/app/components/ProductGrid';
import {
  getActiveCollectionsCatalog,
  getCategoryFullPathSegments,
  getCategoryHref,
  getCollectionByPath,
} from '@/lib/collections';
import { getSiteUrl, SITE_NAME } from '@/lib/site';

export const revalidate = 3600;

export async function generateStaticParams() {
  try {
    const { categories } = await getActiveCollectionsCatalog();
    return categories
      .map((c) => ({ slugs: getCategoryFullPathSegments(c, categories) }))
      .filter((entry) => entry.slugs.length > 0);
  } catch {
    return [];
  }
}

type Props = { params: Promise<{ slugs: string[] }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slugs } = await params;
  const result = await getCollectionByPath(slugs);

  if (!result) {
    return {
      title: 'Collection Not Found',
      robots: { index: false, follow: true },
    };
  }

  const { category, parentChain, canonicalHref, products } = result;
  const titleLabel =
    parentChain.length > 1
      ? `${parentChain.map((c) => c.name).join(' — ')} Collection`
      : `${category.name} Collection`;
  const description = `Shop ${products.length}+ ${parentChain.map((c) => c.name).join(' ')} styles at ${SITE_NAME}. Premium heavy-GSM cotton streetwear with free Pan-India delivery and easy 7-day returns.`;
  const previewImage = category.image_url || products[0]?.image;

  return {
    title: titleLabel,
    description,
    alternates: {
      canonical: canonicalHref,
    },
    openGraph: {
      type: 'website',
      url: canonicalHref,
      title: `${titleLabel} | ${SITE_NAME}`,
      description,
      images: previewImage
        ? [{ url: previewImage, width: 800, height: 1067, alt: titleLabel }]
        : [],
    },
    twitter: {
      card: previewImage ? 'summary_large_image' : 'summary',
      title: `${titleLabel} | ${SITE_NAME}`,
      description,
      images: previewImage ? [previewImage] : [],
    },
  };
}

export default async function CollectionCatchAllPage({ params }: Props) {
  const { slugs } = await params;
  const result = await getCollectionByPath(slugs);

  if (!result) {
    notFound();
  }

  if (!result.isCanonical) {
    permanentRedirect(result.canonicalHref);
  }

  const { category, parentChain, canonicalHref, products, allCategories } = result;
  const siteUrl = getSiteUrl();
  const pageUrl = `${siteUrl}${canonicalHref}`;

  const breadcrumbItems = [
    { '@type': 'ListItem', position: 1, name: 'Home', item: siteUrl },
    { '@type': 'ListItem', position: 2, name: 'Collections', item: `${siteUrl}/collections` },
    ...parentChain.map((cat, idx) => ({
      '@type': 'ListItem',
      position: idx + 3,
      name: cat.name,
      item: `${siteUrl}${getCategoryHref(cat, allCategories)}`,
    })),
  ];

  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: breadcrumbItems,
  };

  const collectionJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: `${parentChain.map((c) => c.name).join(' — ')} — ${SITE_NAME}`,
    url: pageUrl,
    description: `Browse ${parentChain.map((c) => c.name).join(' ')} apparel crafted by ${SITE_NAME}.`,
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: products.length,
      itemListElement: products.slice(0, 24).map((p, index) => ({
        '@type': 'ListItem',
        position: index + 1,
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
          __html: JSON.stringify([collectionJsonLd, breadcrumbJsonLd]).replace(/</g, '\\u003c'),
        }}
      />

      <ProductGrid
        initialProducts={products}
        initialCategories={allCategories}
        initialCollectionId={category.id}
        useCollectionRoutes={true}
      />
    </div>
  );
}
