'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Heart,
  Trash2,
  ShoppingBag,
  ArrowLeft,
  ArrowRight,
  Check,
  ArrowUpDown,
} from 'lucide-react';
import { useWishlist } from '@/context/WishlistContext';
import { useCart } from '@/context/CartContext';
import { useAuth } from '@/context/AuthContext';
import { useStore } from '@/context/StoreContext';
import { SafeImage } from '@/app/components/SafeImage';
import AttizLoader from '@/app/components/AttizLoader';
import { triggerRouteProgress } from '@/app/components/RouteProgressBar';

export default function WishlistPage() {
  const { wishlistItems, loading, removeFromWishlist, clearWishlist } = useWishlist();
  const { addToCart, setIsCartOpen, openQuickAdd } = useCart();
  const { sessionLoading } = useAuth();
  const { products } = useStore();
  const router = useRouter();

  const [sortBy, setSortBy] = useState<'newest' | 'price-low' | 'price-high' | 'discount'>('newest');
  const [addedIds, setAddedIds] = useState<Set<string>>(new Set());
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 2500);
  };

  const handleQuickAddItem = (e: React.MouseEvent, item: any) => {
    e.preventDefault();
    e.stopPropagation();

    const matchedProduct = item.product_id
      ? products.find((p) => p.id === item.product_id)
      : undefined;

    if (matchedProduct) {
      openQuickAdd(matchedProduct, item.color || undefined);
      return;
    }

    const itemGst = item.gst_rate || 0;
    const taxablePrice = Math.max(0, item.price * (1 - (item.discount || 0) / 100));
    const finalPrice = Math.round(taxablePrice * (1 + itemGst / 100));

    addToCart({
      id: item.product_id || item.variant_id,
      title: item.title,
      price: finalPrice,
      discount: 0,
      image: item.image,
      quantity: 1,
      selectedSize: item.size || 'M',
      selectedColor: item.color || '',
    });

    setAddedIds((prev) => new Set(prev).add(item.id));
    showToast(`Added "${item.title}" to cart`);
    setIsCartOpen(true);

    setTimeout(() => {
      setAddedIds((prev) => {
        const next = new Set(prev);
        next.delete(item.id);
        return next;
      });
    }, 1800);
  };

  const handleAddAllToCart = () => {
    if (wishlistItems.length === 0) return;
    wishlistItems.forEach((item) => {
      const itemGst = item.gst_rate || 0;
      const taxablePrice = Math.max(0, item.price * (1 - (item.discount || 0) / 100));
      const finalPrice = Math.round(taxablePrice * (1 + itemGst / 100));

      addToCart({
        id: item.product_id || item.variant_id,
        title: item.title,
        price: finalPrice,
        discount: 0,
        image: item.image,
        quantity: 1,
        selectedSize: item.size || 'M',
        selectedColor: item.color || '',
      });
    });
    showToast(`Added ${wishlistItems.length} items to cart`);
    setIsCartOpen(true);
  };

  const sortedItems = useMemo(() => {
    const items = [...wishlistItems];
    if (sortBy === 'price-low') {
      items.sort((a, b) => a.price - b.price);
    } else if (sortBy === 'price-high') {
      items.sort((a, b) => b.price - a.price);
    } else if (sortBy === 'discount') {
      items.sort((a, b) => (b.discount || 0) - (a.discount || 0));
    }
    return items;
  }, [wishlistItems, sortBy]);

  return (
    <div className="min-h-screen bg-[#FAF8F5]">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-black text-white px-4 py-3 border border-black/15 shadow-lg flex items-center gap-2.5">
          <Check className="w-4 h-4 text-[#FFCB05]" />
          <span className="attiz-mono text-[11px] font-bold tracking-wider uppercase">{toastMessage}</span>
        </div>
      )}

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 sm:pt-8 pb-24">
        {/* Compact Header */}
        <div className="mb-3 sm:mb-5 pb-3 border-b border-black/10 flex items-center justify-between gap-3">
          <div className="flex items-baseline gap-2.5">
            <h1 className="attiz-display text-2xl sm:text-4xl text-black tracking-tight uppercase leading-none">
              Wishlist
            </h1>
            <span className="attiz-mono text-[10px] sm:text-xs font-bold tracking-widest text-black/55 uppercase">
              ({wishlistItems.length})
            </span>
          </div>

          <button
            onClick={() => {
              triggerRouteProgress('/collections');
              router.push('/collections');
            }}
            className="inline-flex items-center gap-1.5 attiz-mono text-[10px] font-bold tracking-widest text-black/65 hover:text-black transition-colors uppercase cursor-pointer group"
          >
            <ArrowLeft className="w-3.5 h-3.5 group-hover:-translate-x-0.5 transition-transform" />
            <span>Catalog</span>
          </button>
        </div>

        {/* Loading State */}
        {(loading || sessionLoading) && wishlistItems.length === 0 ? (
          <div className="py-24 flex items-center justify-center">
            <AttizLoader label="Loading your wishlist..." badge="WISHLIST" />
          </div>
        ) : wishlistItems.length === 0 ? (
          /* Minimal Empty State */
          <div className="bg-white border border-black/10 p-10 sm:p-14 text-center max-w-md mx-auto my-12 space-y-5">
            <div className="w-12 h-12 bg-[#FAF8F5] border border-black/10 flex items-center justify-center mx-auto">
              <Heart className="w-5 h-5 text-black/70" />
            </div>
            <div className="space-y-1.5">
              <h2 className="attiz-display text-2xl uppercase text-black">Your wishlist is empty</h2>
              <p className="attiz-body text-xs sm:text-sm text-black/60">
                Save your favorite pieces while browsing to find them here anytime.
              </p>
            </div>
            <button
              onClick={() => {
                triggerRouteProgress('/collections');
                router.push('/collections');
              }}
              className="inline-flex items-center justify-center px-6 py-3 bg-black text-white hover:bg-[#E63B2E] transition-colors attiz-mono text-[10px] font-bold uppercase tracking-[0.2em] cursor-pointer"
            >
              Explore Catalog
            </button>
          </div>
        ) : (
          <div className="space-y-4 sm:space-y-6">
            {/* Single-Row Compact Toolbar */}
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-black/10">
              <div className="flex items-center gap-1.5 min-w-0">
                <ArrowUpDown className="w-3.5 h-3.5 text-black/50 shrink-0 hidden sm:block" />
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as any)}
                  aria-label="Sort wishlist items"
                  className="bg-white border border-black/15 px-2 sm:px-3 py-1.5 attiz-mono text-[9.5px] sm:text-[10px] font-bold tracking-wider uppercase text-black outline-none cursor-pointer focus:border-black max-w-[135px] sm:max-w-none truncate"
                >
                  <option value="newest">Recent</option>
                  <option value="price-low">Price: Low</option>
                  <option value="price-high">Price: High</option>
                  <option value="discount">Discount</option>
                </select>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  onClick={handleAddAllToCart}
                  className="px-2.5 sm:px-3.5 py-1.5 bg-black hover:bg-[#E63B2E] text-white attiz-mono text-[9.5px] sm:text-[10px] font-bold tracking-wider sm:tracking-widest uppercase transition-colors cursor-pointer inline-flex items-center gap-1.5"
                >
                  <ShoppingBag className="w-3 h-3" />
                  <span className="sm:hidden">Add All</span>
                  <span className="hidden sm:inline">Move All to Cart</span>
                </button>
                <button
                  onClick={() => clearWishlist()}
                  className="px-2 sm:px-3 py-1.5 bg-white hover:bg-black hover:text-white text-black/70 border border-black/15 attiz-mono text-[9.5px] sm:text-[10px] font-bold tracking-wider sm:tracking-widest uppercase transition-colors cursor-pointer inline-flex items-center gap-1"
                  aria-label="Clear wishlist"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Clear</span>
                </button>
              </div>
            </div>

            {/* Catalog-Style Grid: 2 per row on mobile, 3 on tablet, 4 on desktop */}
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-4 gap-y-10 sm:gap-x-8 sm:gap-y-14">
              {sortedItems.map((item) => {
                const isAdded = addedIds.has(item.id);
                const itemGst = item.gst_rate || 0;
                const taxablePrice = Math.max(0, item.price * (1 - (item.discount || 0) / 100));
                const finalPrice = Math.round(taxablePrice * (1 + itemGst / 100));
                const mrpInclusiveGst = Math.round(item.price * (1 + itemGst / 100));
                const matchedProduct = item.product_id
                  ? products.find((p) => p.id === item.product_id)
                  : undefined;
                const productHref = item.product_id
                  ? `/product/${matchedProduct?.slug || item.product_id}${item.color ? `?color=${encodeURIComponent(item.color)}` : ''}`
                  : '/collections';

                return (
                  <div key={item.id} className="group relative flex flex-col justify-between">
                    <Link href={productHref} className="flex flex-col h-full relative">
                      {/* Media Container */}
                      <div className="relative aspect-[3/4] bg-[#F0EDE6] overflow-hidden transition-all duration-500 ease-out group-hover:shadow-xl group-hover:shadow-black/5">
                        <SafeImage
                          src={item.image}
                          alt={item.title}
                          fill
                          className="object-cover object-center scale-100 group-hover:scale-105"
                          sizes="(max-width: 768px) 50vw, (max-width: 1024px) 33vw, 25vw"
                        />

                        {/* Discount Badge */}
                        {item.discount && item.discount > 0 ? (
                          <div className="absolute top-2 left-2 sm:top-4 sm:left-4 z-20 bg-black text-white px-1.5 py-0.5 sm:px-2.5 sm:py-1 attiz-mono text-[8px] sm:text-[9px] font-bold tracking-wider sm:tracking-widest uppercase">
                            <span className="inline sm:hidden">-{item.discount}%</span>
                            <span className="hidden sm:inline">Save {item.discount}%</span>
                          </div>
                        ) : null}

                        {/* Remove from Wishlist (Heart) Button */}
                        <button
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            removeFromWishlist({
                              wishlistId: item.id,
                              variantId: item.variant_id,
                              productId: item.product_id || undefined,
                            });
                          }}
                          className="absolute top-2 right-2 sm:top-4 sm:right-4 z-20 w-7 h-7 sm:w-9 sm:h-9 flex items-center justify-center bg-white/90 backdrop-blur-sm rounded-full shadow-sm hover:bg-white active:scale-90 transition-transform duration-100 cursor-pointer"
                          aria-label="Remove from wishlist"
                          title="Remove from wishlist"
                        >
                          <Heart className="w-3.5 h-3.5 sm:w-[16px] sm:h-[16px] fill-[#E63B2E] stroke-[#E63B2E]" />
                        </button>

                        {/* Quick Add Overlay (Desktop) */}
                        <div className="absolute inset-x-0 bottom-0 p-4 translate-y-full group-hover:translate-y-0 transition-transform duration-300 ease-out hidden lg:block z-20 bg-gradient-to-t from-black/60 to-transparent">
                          <button
                            type="button"
                            onClick={(e) => handleQuickAddItem(e, item)}
                            className="w-full py-3 bg-white hover:bg-black text-black hover:text-white attiz-mono text-[10px] font-bold tracking-[0.2em] flex items-center justify-center gap-2 cursor-pointer uppercase transition-all duration-300"
                          >
                            <ShoppingBag className="w-3.5 h-3.5" />
                            <span>Quick Add +</span>
                          </button>
                        </div>
                      </div>

                      {/* Metadata Content */}
                      <div className="pt-4 sm:pt-5 flex flex-col justify-between grow">
                        <h4 className="attiz-body text-[13px] sm:text-[14px] font-medium text-black/90 group-hover:text-black transition-colors line-clamp-2 leading-snug">
                          {item.title}
                        </h4>

                        <div className="flex items-baseline justify-between mt-3 pt-2 border-t border-black/5">
                          <div className="flex items-baseline gap-2">
                            {item.discount && item.discount > 0 ? (
                              <>
                                <span className="attiz-mono text-[14px] sm:text-[15px] font-bold text-[#E63B2E]">
                                  ₹{finalPrice.toLocaleString('en-IN')}
                                </span>
                                <span className="attiz-body text-xs text-black/50 line-through font-light">
                                  ₹{mrpInclusiveGst.toLocaleString('en-IN')}
                                </span>
                              </>
                            ) : (
                              <span className="attiz-mono text-[14px] sm:text-[15px] font-bold text-black">
                                ₹{finalPrice.toLocaleString('en-IN')}
                              </span>
                            )}
                          </div>

                          {/* Desktop Hover View CTA */}
                          <div className="hidden lg:flex items-center text-[11px] attiz-mono font-bold tracking-wider text-black opacity-0 group-hover:opacity-100 transition-opacity duration-300 gap-1">
                            <span>VIEW</span>
                            <ArrowRight className="w-3 h-3 transform group-hover:translate-x-1 transition-transform" />
                          </div>

                          {/* Mobile Quick Add Trigger */}
                          <button
                            type="button"
                            onClick={(e) => handleQuickAddItem(e, item)}
                            className={`lg:hidden w-8 h-8 flex items-center justify-center rounded-none cursor-pointer transition-colors ${
                              isAdded ? 'bg-[#FAF8F5] text-black border border-black' : 'bg-black text-white'
                            }`}
                            aria-label="Quick add to cart"
                          >
                            {isAdded ? (
                              <Check className="w-3.5 h-3.5" />
                            ) : (
                              <ShoppingBag className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </div>
                    </Link>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
