import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import HomeClient from '@/app/components/HomeClient';
import { getPublicCatalogSnapshot } from '@/lib/catalog';
import { getSiteUrl, SITE_DEFAULT_DESCRIPTION, SITE_NAME, SITE_TAGLINE } from '@/lib/site';

export const revalidate = 3600;

export const metadata: Metadata = {
  title: {
    absolute: `${SITE_NAME} | ${SITE_TAGLINE}`,
  },
  description: SITE_DEFAULT_DESCRIPTION,
  alternates: {
    canonical: '/',
  },
};

function HomePageFallback() {
  return (
    <div className="flex flex-col min-h-screen bg-[#FAF8F5] animate-pulse">
      <div className="h-[52px] border-b border-black/10 bg-[#FAF8F5]" />
      <div className="aspect-[16/9] sm:aspect-[16/7] md:aspect-[21/9] bg-black/5 border-b border-black/10" />
    </div>
  );
}

export default async function HomePage() {
  const initialCatalog = await getPublicCatalogSnapshot();
  const siteUrl = getSiteUrl();

  const activeProducts = (initialCatalog.products || []).filter((p) => p.is_active !== false);

  const storeJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ClothingStore',
    '@id': `${siteUrl}/#store`,
    name: SITE_NAME,
    url: siteUrl,
    image: `${siteUrl}/logo.png`,
    telephone: '+91-7845351604',
    email: 'support@attiz.in',
    priceRange: '₹₹',
    currenciesAccepted: 'INR',
    paymentAccepted: 'UPI, Credit Card, Debit Card, NetBanking, Partial COD',
    address: {
      '@type': 'PostalAddress',
      streetAddress: '30/1, Needhiammal nagar 1st Street, PN Rd, Muruganandhapuram',
      addressLocality: 'Tiruppur',
      addressRegion: 'Tamil Nadu',
      postalCode: '641602',
      addressCountry: 'IN',
    },
  };

  const featuredListJsonLd =
    activeProducts.length > 0
      ? {
          '@context': 'https://schema.org',
          '@type': 'ItemList',
          name: 'ATTIZ Featured Streetwear Collection',
          numberOfItems: Math.min(activeProducts.length, 12),
          itemListElement: activeProducts.slice(0, 12).map((product, index) => ({
            '@type': 'ListItem',
            position: index + 1,
            url: `${siteUrl}/product/${encodeURIComponent(product.slug || product.id)}`,
            name: product.title,
          })),
        }
      : null;

  const faqJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: [
      {
        '@type': 'Question',
        name: 'Does ATTIZ® offer free shipping across India?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: 'Yes, ATTIZ® offers free Pan-India delivery on all orders with tracking updates and typical delivery within 4 to 8 days.',
        },
      },
      {
        '@type': 'Question',
        name: 'What payment methods does ATTIZ® accept?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: 'You can pay online via UPI (Google Pay, PhonePe, Paytm), Credit/Debit Cards, NetBanking, or choose 30% Advance Partial Cash on Delivery.',
        },
      },
      {
        '@type': 'Question',
        name: 'What fabric GSM does ATTIZ® use for oversized T-shirts and sweatshirts?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: 'ATTIZ® oversized T-shirts and graphic streetwear are crafted from heavyweight combed cotton (typically 240–260 GSM) and fleece sweatshirts (320–350 GSM).',
        },
      },
      {
        '@type': 'Question',
        name: 'How do returns and exchanges work at ATTIZ®?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: 'ATTIZ® offers a 7-day return and exchange window under our Refund & Return Policy for unused, unwashed garments with original tags.',
        },
      },
    ],
  };

  const schemas = [storeJsonLd, ...(featuredListJsonLd ? [featuredListJsonLd] : []), faqJsonLd];

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(schemas).replace(/</g, '\\u003c'),
        }}
      />
      <Suspense fallback={<HomePageFallback />}>
        <HomeClient initialCatalog={initialCatalog} />
      </Suspense>
    </>
  );
}
