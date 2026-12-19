'use client';

import React, { useState, useEffect, useMemo, useDeferredValue } from 'react';
import Link from 'next/link';
import { Search, Heart, ShoppingBag, X } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { useStore } from '@/context/StoreContext';
import { useWishlist } from '@/context/WishlistContext';
import { SafeImage } from '@/app/components/SafeImage';
import { triggerRouteProgress } from '@/app/components/RouteProgressBar';

interface SearchOverlayProps {
  onClose: () => void;
}

const POPULAR_TAGS = ['Oversized', 'Hoodie', 'Polo', 'Acid Wash', 'Skull', 'Black', 'Graphic'];

export default function SearchOverlay({ onClose }: SearchOverlayProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const deferredQuery = useDeferredValue(searchQuery);

  const { openQuickAdd } = useCart();
  const { categories, products } = useStore();
  const { isWishlisted, toggleWishlist } = useWishlist();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const categoryNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const cat of categories) {
      map.set(cat.id, cat.name.toLowerCase());
    }
    return map;
  }, [categories]);

  const liveSearchResults = useMemo(() => {
    const raw = deferredQuery.toLowerCase().trim();
    if (!raw) return products;
    const terms = raw.split(/\s+/).filter(Boolean);

    const scored = products
      .map((p) => {
        const title = p.title.toLowerCase();
        const desc = (p.description || '').toLowerCase();
        const catNames = [
          (p.category?.name || '').toLowerCase(),
          ...(p.category_ids || (p.category_id ? [p.category_id] : [])).map(
            (cid) => categoryNameById.get(cid) || ''
          ),
        ].join(' ');
        const variantText = (p.product_variants || [])
          .map((v: any) => `${v.color || ''} ${v.sku || ''}`.toLowerCase())
          .join(' ');
        const combined = `${title} ${catNames} ${variantText} ${desc}`;

        if (!terms.every((term) => combined.includes(term))) return null;

        let score = 0;
        if (title.startsWith(raw)) score += 4;
        else if (title.includes(raw)) score += 3;
        if (terms.every((t) => title.includes(t))) score += 2;
        if (terms.some((t) => catNames.includes(t))) score += 1;
        return { product: p, score };
      })
      .filter((entry): entry is { product: (typeof products)[number]; score: number } => entry !== null);

    scored.sort((a, b) => b.score - a.score);
    return scored.map((s) => s.product);
  }, [deferredQuery, products, categoryNameById]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  };

  return (
    <div className="fixed top-[56px] left-0 right-0 bottom-[56px] lg:top-20 lg:bottom-0 z-[9980] bg-[#FAF8F5] flex flex-col animate-in fade-in slide-in-from-bottom-4 duration-200">
      {/* Sticky Search Header */}
      <div className="bg-white border-b border-black/10 shrink-0 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 py-3 space-y-2.5">
          <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
            <div className="relative flex-1 flex items-center">
              <Search className="w-4 h-4 text-black/45 absolute left-3.5 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search tees, hoodies, oversized, black..."
                autoFocus
                className="w-full bg-[#FAF8F5] border border-black/20 focus:border-black py-2.5 pl-10 pr-9 attiz-body text-sm font-medium text-black placeholder:text-black/40 focus:outline-none transition-colors"
              />
              {searchQuery.trim().length > 0 && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search query"
                  className="absolute right-2.5 text-black/45 hover:text-black p-1 cursor-pointer transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close search"
              className="px-3 py-2.5 border border-black/15 bg-white hover:bg-black hover:text-white text-black attiz-mono text-[10px] font-bold uppercase tracking-wider transition-colors cursor-pointer shrink-0 flex items-center gap-1"
            >
              <X className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Close</span>
            </button>
          </form>

          {/* Compact Horizontal Quick Search Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
            <span className="attiz-mono text-[9px] font-bold text-black/45 uppercase tracking-widest shrink-0 mr-1">
              Popular:
            </span>
            {POPULAR_TAGS.map((tag) => {
              const isActive = searchQuery.toLowerCase().trim() === tag.toLowerCase();
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setSearchQuery(isActive ? '' : tag)}
                  className={`py-1 px-2.5 border attiz-mono text-[9.5px] font-bold uppercase tracking-wider transition-colors cursor-pointer shrink-0 ${
                    isActive
                      ? 'bg-black text-white border-black'
                      : 'bg-[#FAF8F5] border-black/15 hover:border-black text-black/80'
                  }`}
                >
                  {tag}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Scrollable Results Container */}
      <div className="flex-1 overflow-y-auto overscroll-contain [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
        <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 py-4 sm:py-6 space-y-4">
          {/* Results Count Header */}
          <div className="flex items-center justify-between">
            <span className="attiz-mono text-[10px] font-bold text-black/65 uppercase tracking-widest">
              {deferredQuery.trim().length > 0
                ? `${liveSearchResults.length} ${liveSearchResults.length === 1 ? 'Result' : 'Results'} for "${deferredQuery.trim()}"`
                : `All Products (${liveSearchResults.length})`}
            </span>
            {searchQuery.trim().length > 0 && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="attiz-mono text-[9.5px] font-bold text-[#E63B2E] uppercase hover:underline cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>

          {/* Product Grid */}
          {liveSearchResults.length > 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-4 gap-y-8 sm:gap-x-6 sm:gap-y-12 pb-8">
              {liveSearchResults.map((product) => {
                const discount = product.discount || 0;
                const originalPrice = parseFloat(String(product.price || 0));
                const finalPrice =
                  discount > 0 ? Math.round(originalPrice * (1 - discount / 100)) : originalPrice;
                const isLiked = isWishlisted(product.id);
                const totalStock =
                  product.product_variants && product.product_variants.length > 0
                    ? product.product_variants.reduce((acc, v) => acc + (v.stock || 0), 0)
                    : (product.stock ?? 10);
                const isSoldOut = totalStock <= 0;
                const productHref = `/product/${product.slug || product.id}`;

                const handleQuickAdd = (e: React.MouseEvent) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (isSoldOut) return;
                  openQuickAdd(product);
                };

                return (
                  <div key={product.id} className="group relative flex flex-col justify-between">
                    <Link
                      href={productHref}
                      onClick={() => {
                        onClose();
                        triggerRouteProgress(productHref);
                      }}
                      className="flex flex-col h-full relative"
                    >
                      <div className="relative aspect-[3/4] bg-[#F0EDE6] overflow-hidden transition-all duration-500 ease-out group-hover:shadow-xl group-hover:shadow-black/5">
                        <SafeImage
                          src={product.image}
                          alt={product.title}
                          fill
                          className="object-cover object-center transition-all duration-700 ease-out scale-100 group-hover:scale-105"
                          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                        />

                        {isSoldOut ? (
                          <div className="absolute top-2 left-2 sm:top-4 sm:left-4 z-20 bg-[#E63B2E] text-white px-1.5 py-0.5 sm:px-2.5 sm:py-1 attiz-mono text-[8px] sm:text-[9px] font-bold tracking-wider sm:tracking-widest uppercase">
                            Sold Out
                          </div>
                        ) : discount > 0 ? (
                          <div className="absolute top-2 left-2 sm:top-4 sm:left-4 z-20 bg-black text-white px-1.5 py-0.5 sm:px-2.5 sm:py-1 attiz-mono text-[8px] sm:text-[9px] font-bold tracking-wider sm:tracking-widest uppercase">
                            <span className="inline sm:hidden">-{discount}%</span>
                            <span className="hidden sm:inline">Save {discount}%</span>
                          </div>
                        ) : null}

                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            toggleWishlist(product);
                          }}
                          className="absolute top-2 right-2 sm:top-4 sm:right-4 z-20 w-7 h-7 sm:w-9 sm:h-9 flex items-center justify-center bg-white/90 backdrop-blur-sm rounded-full shadow-sm hover:bg-white active:scale-90 transition-transform duration-100 cursor-pointer"
                          aria-label="Wishlist item"
                        >
                          <Heart
                            className={`w-3.5 h-3.5 sm:w-[16px] sm:h-[16px] transition-colors duration-100 ${
                              isLiked ? 'fill-[#E63B2E] stroke-[#E63B2E]' : 'stroke-black fill-none'
                            }`}
                          />
                        </button>

                        {!isSoldOut && (
                          <div className="absolute inset-x-0 bottom-0 p-4 translate-y-full group-hover:translate-y-0 transition-transform duration-300 ease-out hidden lg:block z-20 bg-gradient-to-t from-black/60 to-transparent">
                            <button
                              type="button"
                              onClick={handleQuickAdd}
                              className="w-full py-3 bg-white hover:bg-black text-black hover:text-white attiz-mono text-[10px] font-bold tracking-[0.2em] flex items-center justify-center gap-2 cursor-pointer uppercase transition-all duration-300"
                            >
                              <ShoppingBag className="w-3.5 h-3.5" />
                              <span>Quick Add +</span>
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="pt-3.5 sm:pt-4 flex flex-col justify-between grow">
                        <h4 className="attiz-body text-[13px] sm:text-[14px] font-medium text-black/90 group-hover:text-black transition-colors line-clamp-2 leading-snug">
                          {product.title}
                        </h4>

                        <div className="flex items-baseline justify-between mt-2.5 pt-2 border-t border-black/5">
                          <div className="flex items-baseline gap-1.5">
                            {discount > 0 ? (
                              <>
                                <span className="attiz-mono text-[14px] sm:text-[15px] font-bold text-[#E63B2E]">
                                  ₹{finalPrice.toLocaleString('en-IN')}
                                </span>
                                <span className="attiz-body text-xs text-black/50 line-through font-light">
                                  ₹{originalPrice.toLocaleString('en-IN')}
                                </span>
                              </>
                            ) : (
                              <span className="attiz-mono text-[14px] sm:text-[15px] font-bold text-black">
                                ₹{originalPrice.toLocaleString('en-IN')}
                              </span>
                            )}
                          </div>

                          {!isSoldOut && (
                            <button
                              type="button"
                              onClick={handleQuickAdd}
                              className="lg:hidden w-8 h-8 flex items-center justify-center rounded-none cursor-pointer transition-colors bg-black text-white"
                              aria-label="Quick add to cart"
                            >
                              <ShoppingBag className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </Link>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="p-8 bg-white border border-black/15 text-center space-y-3 max-w-md mx-auto my-8">
              <span className="attiz-mono text-xs font-bold text-black/70 uppercase block">
                No matching products found for &quot;{searchQuery}&quot;
              </span>
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="py-2 px-4 bg-black text-white hover:bg-[#E63B2E] transition-colors attiz-mono text-[10px] font-bold uppercase tracking-widest cursor-pointer"
              >
                View All Products
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
