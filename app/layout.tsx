import type { Metadata, Viewport } from 'next';
import Script from 'next/script';
import { Anton, Space_Mono, Work_Sans, Alex_Brush } from 'next/font/google';
import './globals.css';
import { AuthProvider } from '@/context/AuthContext';
import { StoreProvider } from '@/context/StoreContext';
import { CartProvider } from '@/context/CartContext';
import { WishlistProvider } from '@/context/WishlistContext';
import StoreLayoutShell from '@/app/components/StoreLayoutShell';
import {
  getSiteUrl,
  SITE_NAME,
  SITE_TAGLINE,
  SITE_DEFAULT_DESCRIPTION,
  SITE_SUPPORT_EMAIL,
} from '@/lib/site';

const anton = Anton({
  weight: '400',
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-anton',
});

const spaceMono = Space_Mono({
  weight: ['400', '700'],
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-space-mono',
});

const workSans = Work_Sans({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-work-sans',
});

const alexBrush = Alex_Brush({
  weight: '400',
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-alex-brush',
});

const rawGaId = process.env.NEXT_PUBLIC_GA_ID || 'G-T2TWH6D9MQ';
const GA_TRACKING_ID = /^[A-Za-z0-9-]+$/.test(rawGaId) ? rawGaId : 'G-T2TWH6D9MQ';
const siteUrl = getSiteUrl();

export const viewport: Viewport = {
  themeColor: '#FAF8F5',
};

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: `${SITE_NAME} | ${SITE_TAGLINE}`,
    template: `%s | ${SITE_NAME}`,
  },
  description: SITE_DEFAULT_DESCRIPTION,
  keywords: [
    'ATTIZ',
    'streetwear India',
    'oversized t-shirts',
    'Gen Z fashion',
    'graphic tees',
    'polo t-shirts',
    'hoodies India',
    'sweatshirts',
  ],
  alternates: {
    canonical: '/',
  },
  openGraph: {
    type: 'website',
    locale: 'en_IN',
    url: siteUrl,
    siteName: SITE_NAME,
    title: `${SITE_NAME} | ${SITE_TAGLINE}`,
    description: SITE_DEFAULT_DESCRIPTION,
  },
  twitter: {
    card: 'summary_large_image',
    title: `${SITE_NAME} | ${SITE_TAGLINE}`,
    description: SITE_DEFAULT_DESCRIPTION,
  },
  ...(process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION
    ? {
        verification: {
          google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION,
        },
      }
    : {}),
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  icons: {
    icon: '/logo.png',
    apple: '/logo.png',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const organizationJsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${siteUrl}/#organization`,
        name: 'ATTIZ',
        url: siteUrl,
        logo: `${siteUrl}/logo.png`,
        email: SITE_SUPPORT_EMAIL,
        telephone: '+91-7845351604',
        contactPoint: {
          '@type': 'ContactPoint',
          telephone: '+91-7845351604',
          email: SITE_SUPPORT_EMAIL,
          contactType: 'customer service',
          areaServed: 'IN',
          availableLanguage: ['en', 'ta', 'hi'],
        },
        sameAs: [
          'https://www.facebook.com/share/1DNbmUgxkS/',
          'https://www.instagram.com/p/DZInjhrzx2S/',
          'https://x.com/Attizofficial',
          'https://www.linkedin.com/company/attiz/',
        ],
        address: {
          '@type': 'PostalAddress',
          streetAddress: '30/1, Needhiammal nagar 1st Street, PN Rd, Muruganandhapuram',
          addressLocality: 'Tiruppur',
          addressRegion: 'Tamil Nadu',
          postalCode: '641602',
          addressCountry: 'IN',
        },
      },
      {
        '@type': 'WebSite',
        '@id': `${siteUrl}/#website`,
        url: siteUrl,
        name: 'ATTIZ',
        publisher: { '@id': `${siteUrl}/#organization` },
        potentialAction: {
          '@type': 'SearchAction',
          target: `${siteUrl}/?q={search_term_string}#catalog-grid`,
          'query-input': 'required name=search_term_string',
        },
      },
    ],
  };

  return (
    <html lang="en" className={`${anton.variable} ${spaceMono.variable} ${workSans.variable} ${alexBrush.variable}`}>
      <head>
        <link rel="preconnect" href="https://jqwitqkpsbgnubsrjwah.supabase.co" />
        <link rel="dns-prefetch" href="https://jqwitqkpsbgnubsrjwah.supabase.co" />
      </head>
      <body>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd) }}
        />
        <Script
          src={`https://www.googletagmanager.com/gtag/js?id=${GA_TRACKING_ID}`}
          strategy="afterInteractive"
        />
        <Script id="google-analytics" strategy="afterInteractive">
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
            gtag('config', '${GA_TRACKING_ID}');
          `}
        </Script>
        <AuthProvider>
          <WishlistProvider>
            <StoreProvider>
              <CartProvider>
                <StoreLayoutShell>
                  {children}
                </StoreLayoutShell>
              </CartProvider>
            </StoreProvider>
          </WishlistProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
