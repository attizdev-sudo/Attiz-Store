import React, { Suspense } from 'react';
import HomeClient from '@/app/components/HomeClient';
import { getPublicCatalogSnapshot } from '@/lib/catalog';

export const revalidate = 60;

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

  return (
    <Suspense fallback={<HomePageFallback />}>
      <HomeClient initialCatalog={initialCatalog} />
    </Suspense>
  );
}
