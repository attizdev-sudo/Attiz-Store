import React from 'react';

export default function CollectionPageSkeleton() {
  return (
    <div className="min-h-screen bg-[#FAF8F5] text-black">
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 sm:py-16 animate-pulse">
        {/* Header skeleton matching ProductGrid */}
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-4 pb-3 sm:mb-8 sm:pb-6 border-b border-black/10">
          <div>
            <div className="w-16 h-3 bg-[#E63B2E]/30 mb-2" />
            <div className="w-52 sm:w-80 h-9 sm:h-14 bg-black/15" />
            <div className="hidden sm:block w-80 h-4 bg-black/10 mt-4" />
          </div>
          <div className="flex items-center gap-2.5 sm:gap-3 mt-3 md:mt-0">
            <div className="w-28 h-9 bg-black/10 border border-black/10" />
            <div className="w-36 h-9 bg-black/10 border border-black/10" />
          </div>
        </div>

        {/* Category pills skeleton */}
        <div className="mb-6 sm:mb-12 flex flex-wrap gap-2 sm:gap-3">
          {['w-32', 'w-20', 'w-24', 'w-28', 'w-24'].map((wClass, idx) => (
            <div key={idx} className={`${wClass} h-9 bg-black/10 border border-black/10`} />
          ))}
        </div>

        {/* Product cards grid skeleton */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6">
          {Array.from({ length: 8 }).map((_, idx) => (
            <div
              key={idx}
              className="bg-white border border-black/15 p-2 sm:p-3 flex flex-col gap-2.5"
            >
              <div className="aspect-[3/4] w-full bg-black/10" />
              <div className="h-3.5 w-4/5 bg-black/15" />
              <div className="flex items-center justify-between pt-1">
                <div className="h-4 w-16 bg-black/15" />
                <div className="h-7 w-7 bg-black/10" />
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
