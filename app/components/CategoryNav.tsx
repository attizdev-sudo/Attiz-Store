'use client';

import React from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useStore } from '@/context/StoreContext';
import { triggerRouteProgress } from '@/app/components/RouteProgressBar';
import { getCategoryHref } from '@/lib/collection-paths';

const categories = [
  { name: 'SHOP ALL', src: '/Artboard 2.svg' },
  { name: 'NEW ARRIVALS', src: '/Artboard 3.svg' },
  { name: "DESIGNER'S CHOICE", src: '/Artboard 4.svg' },
  { name: 'TRENDING NOW', src: '/Artboard 5.svg' },
  { name: 'SHOP BY MOOD', src: '/Artboard 6.svg' },
];

export default function CategoryNav() {
  const router = useRouter();
  const { categories: storeCategories } = useStore();

  const handleCategoryClick = (catName: string) => {
    if (catName === 'SHOP ALL') {
      triggerRouteProgress('/collections');
      router.push('/collections');
      return;
    }
    const matched = (storeCategories || []).find(
      (c) => c.name.toLowerCase() === catName.toLowerCase()
    );
    if (matched) {
      const target = getCategoryHref(matched, storeCategories || []);
      triggerRouteProgress(target);
      router.push(target);
      return;
    }
    const formatted = catName.charAt(0) + catName.slice(1).toLowerCase();
    const fallbackTarget = `/?secondary=${encodeURIComponent(formatted)}#catalog-grid`;
    triggerRouteProgress(fallbackTarget);
    router.push(fallbackTarget);
    const gridEl = document.getElementById('catalog-grid');
    if (gridEl) gridEl.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <nav aria-label="Category Navigation" className="py-4 sm:py-16 bg-[#FAF8F5]">
      <div className="max-w-5xl mx-auto px-2 sm:px-6 lg:px-8">

        {/* 5-Column Fixed Non-scrollable Grid */}
        <div className="grid grid-cols-5 gap-0.5 sm:gap-4 items-start">
          {categories.map((cat) => (
            <button
              key={cat.name}
              type="button"
              onClick={() => handleCategoryClick(cat.name)}
              aria-label={`View ${cat.name}`}
              className="flex flex-col items-center group cursor-pointer active:scale-95 transition-transform duration-150 bg-transparent border-0 p-0 text-left w-full"
            >
              {/* Icon Container */}
              <div className="w-16 h-16 sm:w-24 sm:h-24 md:w-28 md:h-28 flex items-center justify-center transition-all duration-300 relative">
                <Image
                  src={cat.src}
                  alt={cat.name}
                  width={112}
                  height={112}
                  priority
                  className="w-full h-full object-contain scale-125 sm:scale-110 transition-transform duration-300 group-hover:scale-125 filter drop-shadow-[2px_2px_0_rgba(0,0,0,3)]"
                />
              </div>

              {/* Text Label */}
              <span className="mt-1.5 attiz-mono text-[8.5px] sm:text-[9.5px] md:text-[10px] font-bold tracking-tight sm:tracking-[0.15em] text-black/90 group-hover:text-black transition-colors duration-300 uppercase text-center leading-tight px-0.5">
                {cat.name}
              </span>

              {/* Underline indicator */}
              <span className="mt-1 block w-0 group-hover:w-full h-[1.5px] bg-black transition-all duration-300 ease-out" />
            </button>
          ))}
        </div>
      </div>
    </nav>
  );
}
