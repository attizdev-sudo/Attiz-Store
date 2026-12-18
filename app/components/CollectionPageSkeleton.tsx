import React from 'react';

export default function CollectionPageSkeleton() {
  return (
    <div className="min-h-screen bg-[#FAF8F5] text-black">
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-7 animate-pulse">
        {/* Compact Header Skeleton */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 mb-3.5 pb-3 border-b border-black/10">
          <div className="w-56 sm:w-80 h-8 sm:h-10 bg-black/15" />
          <div className="flex items-center gap-2">
            <div className="w-24 h-8 bg-black/10 border border-black/10" />
            <div className="w-32 h-8 bg-black/10 border border-black/10" />
          </div>
        </div>

        {/* Category Thumbnail Strip Skeleton */}
        <div className="mb-4 sm:mb-6 flex items-start gap-2.5 sm:gap-3.5 md:gap-4 lg:gap-5 overflow-hidden">
          {Array.from({ length: 7 }).map((_, idx) => (
            <div key={idx} className="flex flex-col items-center shrink-0 w-16 sm:w-20 md:flex-1 md:min-w-[104px] md:max-w-[152px] gap-1.5 sm:gap-2">
              <div className="w-full aspect-square bg-black/10 border border-black/15" />
              <div className="w-3/4 h-2.5 bg-black/10" />
            </div>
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
