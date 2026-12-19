'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { RotateCcw, Home, AlertTriangle } from 'lucide-react';

export default function GlobalRouteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Unhandled route error:', error);
  }, [error]);

  return (
    <div className="min-h-[70vh] bg-[#FAF8F5] flex items-center justify-center px-4 py-16">
      <div className="w-full max-w-md bg-white border-[3px] border-black shadow-[8px_8px_0_0_#111111] p-7 text-center space-y-5">
        <div className="w-12 h-12 bg-[#FFCB05] border-2 border-black flex items-center justify-center mx-auto">
          <AlertTriangle className="w-6 h-6 text-black" />
        </div>

        <div className="space-y-1.5">
          <span className="attiz-mono text-[9px] font-bold tracking-[0.25em] uppercase text-[#E63B2E] block">
            Something Went Wrong
          </span>
          <h1 className="attiz-display text-2xl uppercase text-black">
            Unable to Load Page
          </h1>
          <p className="attiz-body text-xs text-black/65 leading-relaxed">
            A temporary connection or server issue occurred. Please try again or return to the storefront.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
          <button
            type="button"
            onClick={() => reset()}
            className="flex-1 py-2.5 px-4 bg-black text-[#FFCB05] hover:bg-[#E63B2E] hover:text-white border-2 border-black attiz-mono text-[10px] font-bold uppercase tracking-widest transition-colors cursor-pointer inline-flex items-center justify-center gap-2"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Try Again</span>
          </button>
          <Link
            href="/"
            className="flex-1 py-2.5 px-4 bg-white text-black hover:bg-[#FAF8F5] border-2 border-black attiz-mono text-[10px] font-bold uppercase tracking-widest transition-colors inline-flex items-center justify-center gap-2"
          >
            <Home className="w-3.5 h-3.5" />
            <span>Home</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
