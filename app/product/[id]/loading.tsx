import React from 'react';

export default function ProductDetailLoading() {
  return (
    <div className="min-h-screen bg-[#FAF8F5] text-black">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-12 animate-pulse">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
          {/* Gallery Skeleton */}
          <div className="lg:col-span-7 flex flex-col gap-3">
            <div className="aspect-[3/4] w-full bg-black/10 border border-black/10" />
            <div className="grid grid-cols-4 gap-2 sm:gap-3">
              {Array.from({ length: 4 }).map((_, idx) => (
                <div key={idx} className="aspect-[3/4] bg-black/10 border border-black/10" />
              ))}
            </div>
          </div>

          {/* Info & Actions Skeleton */}
          <div className="lg:col-span-5 flex flex-col gap-5">
            <div className="h-4 w-28 bg-black/10" />
            <div className="h-10 w-4/5 bg-black/15" />
            <div className="h-7 w-32 bg-black/15" />
            <div className="h-20 w-full bg-black/5 border border-black/10" />
            <div className="flex gap-2">
              {Array.from({ length: 5 }).map((_, idx) => (
                <div key={idx} className="h-10 w-12 bg-black/10 border border-black/10" />
              ))}
            </div>
            <div className="h-12 w-full bg-black/20" />
            <div className="h-12 w-full bg-black/10 border border-black/15" />
          </div>
        </div>
      </div>
    </div>
  );
}
