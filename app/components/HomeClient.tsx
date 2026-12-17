'use client';

import React, { useEffect } from 'react';
import CategoryNav from '@/app/components/CategoryNav';
import HeroCarousel from '@/app/components/HeroCarousel';
import QuoteSection from '@/app/components/QuoteSection';
import EditorialHero from '@/app/components/EditorialHero';
import LookbookProductSlider from '@/app/components/LookbookProductSlider';
import PickStyles from '@/app/components/PickStyles';
import ProductGrid from '@/app/components/ProductGrid';
import Newsletter from '@/app/components/Newsletter';
import ValueProps from '@/app/components/ValueProps';
import { useStore } from '@/context/StoreContext';
import type { PublicCatalogSnapshot } from '@/lib/catalog';

interface HomeClientProps {
  initialCatalog: PublicCatalogSnapshot;
}

export default function HomeClient({ initialCatalog }: HomeClientProps) {
  const { hydrateCatalog } = useStore();

  useEffect(() => {
    hydrateCatalog(initialCatalog);
  }, [hydrateCatalog, initialCatalog]);

  return (
    <div className="flex flex-col min-h-screen bg-[#FAF8F5]">
      <CategoryNav />
      <HeroCarousel initialBanners={initialCatalog.banners} />
      <QuoteSection />
      <EditorialHero initialEditorialBanners={initialCatalog.editorialBanners} />
      <LookbookProductSlider
        initialProducts={initialCatalog.products}
        initialCategories={initialCatalog.categories}
        initialLookbookSettings={initialCatalog.lookbookSettings}
      />
      <PickStyles initialLookbookStyles={initialCatalog.lookbookStyles} />
      <ProductGrid
        initialProducts={initialCatalog.products}
        initialCategories={initialCatalog.categories}
      />
      <Newsletter />
      <ValueProps />
    </div>
  );
}
