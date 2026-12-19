'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { X, ShoppingBag, Plus, Minus, ExternalLink } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { SafeImage } from '@/app/components/SafeImage';
import type { Product } from '@/lib/types';

const SIZE_ORDER = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL', '3XL', '4XL'];

function sortSizes(sizes: string[]): string[] {
  return [...sizes].sort((a, b) => {
    const iA = SIZE_ORDER.indexOf(a.toUpperCase().trim());
    const iB = SIZE_ORDER.indexOf(b.toUpperCase().trim());
    if (iA === -1 && iB === -1) return a.localeCompare(b);
    if (iA === -1) return 1;
    if (iB === -1) return -1;
    return iA - iB;
  });
}

function QuickAddModalContent({
  product,
  preferredColor,
  onClose,
}: {
  product: Product;
  preferredColor: string;
  onClose: () => void;
}) {
  const { addToCart } = useCart();
  const variants = product.product_variants || [];

  const availableColors = useMemo(
    () => Array.from(new Set(variants.map((v) => v.color).filter(Boolean))) as string[],
    [variants]
  );

  const initialColor =
    (preferredColor && availableColors.find((c) => c.toLowerCase() === preferredColor.toLowerCase())) ||
    availableColors[0] ||
    '';

  const [selectedColor, setSelectedColor] = useState<string>(initialColor);
  const [selectedSize, setSelectedSize] = useState<string>(() => {
    const colorFiltered = initialColor
      ? variants.filter((v) => (v.color || '').toLowerCase() === initialColor.toLowerCase())
      : variants;
    const firstInStock = colorFiltered.find((v) => Number(v.stock ?? 0) > 0);
    if (firstInStock?.size) return firstInStock.size;
    if (colorFiltered[0]?.size) return colorFiltered[0].size;
    if (product.sizes) return product.sizes.split(',')[0].trim();
    return 'M';
  });
  const [quantity, setQuantity] = useState<number>(1);
  const [errorMsg, setErrorMsg] = useState<string>('');

  const matchingVariants = useMemo(
    () =>
      selectedColor
        ? variants.filter((v) => (v.color || '').toLowerCase() === selectedColor.toLowerCase())
        : variants,
    [selectedColor, variants]
  );

  const sizeOptions = useMemo(() => {
    if (matchingVariants.length > 0) {
      const stockBySize = new Map<string, number>();
      for (const v of matchingVariants) {
        const s = (v.size || '').trim();
        if (!s) continue;
        stockBySize.set(s, (stockBySize.get(s) || 0) + Number(v.stock ?? 0));
      }
      return sortSizes(Array.from(stockBySize.keys())).map((size) => ({
        size,
        stock: stockBySize.get(size) || 0,
      }));
    }
    if (product.sizes) {
      const fallbackStock = Number(product.stock ?? 1);
      return sortSizes(
        product.sizes
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      ).map((size) => ({ size, stock: fallbackStock }));
    }
    return [{ size: 'M', stock: Number(product.stock ?? 1) }];
  }, [matchingVariants, product.sizes, product.stock]);

  // Keep selectedSize valid when color changes
  useEffect(() => {
    if (variants.length === 0) return;
    const currentMatch = matchingVariants.find((v) => v.size === selectedSize && Number(v.stock ?? 0) > 0);
    if (!currentMatch) {
      const nextInStock = matchingVariants.find((v) => Number(v.stock ?? 0) > 0);
      if (nextInStock?.size) {
        setSelectedSize(nextInStock.size);
      } else if (matchingVariants[0]?.size) {
        setSelectedSize(matchingVariants[0].size);
      }
    }
  }, [selectedColor, variants.length, matchingVariants, selectedSize]);

  // Escape key & scroll lock while modal is open
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose]);

  const activeVariant =
    matchingVariants.find((v) => v.size === selectedSize) ||
    matchingVariants[0] ||
    variants[0];

  const previewImage =
    activeVariant?.product_variant_images?.[0]?.image_url ||
    matchingVariants.find((v) => v.product_variant_images?.[0]?.image_url)?.product_variant_images?.[0]?.image_url ||
    (product as any).colorSpecificImage ||
    product.image;

  const basePrice = Number(activeVariant?.price ?? product.price ?? 0);
  const discountPct = Number(activeVariant?.discount ?? product.discount ?? 0);
  const gstRate = Number((activeVariant as any)?.gst_rate ?? (product as any).gst_rate ?? 0);
  const taxable = Math.max(0, basePrice * (1 - discountPct / 100));
  const finalPrice = Math.round(taxable * (1 + gstRate / 100));
  const mrpPrice = Math.round(basePrice * (1 + gstRate / 100));

  const activeStock = activeVariant ? Number(activeVariant.stock ?? 0) : Number(product.stock ?? 1);
  const isOutOfStock = activeStock <= 0;

  const handleConfirmAdd = () => {
    if (!selectedSize) {
      setErrorMsg('Please select a size.');
      return;
    }
    if (isOutOfStock) {
      setErrorMsg('Selected variant is out of stock.');
      return;
    }

    addToCart(
      {
        ...product,
        product_id: product.id,
        variant_id: activeVariant?.id,
        sku: activeVariant?.sku,
        image: previewImage,
        price: finalPrice,
        discount: discountPct,
        original_mrp: basePrice,
        gst_rate: gstRate,
        quantity,
        selectedSize,
        selectedColor: selectedColor || activeVariant?.color || '',
        color: selectedColor || activeVariant?.color || '',
      } as any,
      true
    );
    onClose();
  };

  const productHref = `/product/${product.slug || product.id}${
    selectedColor ? `?color=${encodeURIComponent(selectedColor)}` : ''
  }`;

  return (
    <div
      className="fixed inset-0 z-[10010] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/55 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Quick Add ${product.title}`}
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-xl bg-[#FAF8F5] border-t-2 sm:border-2 border-black shadow-[0_-6px_24px_rgba(0,0,0,0.2)] sm:shadow-[6px_6px_0_0_#111111] overflow-hidden max-h-[90vh] flex flex-col"
      >
        {/* Top Bar */}
        <div className="px-4 sm:px-5 py-3 border-b-2 border-black bg-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <span className="bg-black text-[#FFCB05] px-2 py-0.5 attiz-mono text-[9px] font-bold tracking-widest uppercase">
              Quick Add
            </span>
            <span className="attiz-mono text-[10px] text-black/60 uppercase tracking-wider hidden xs:inline">
              Select Variant
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-black/75 hover:text-black border border-transparent hover:border-black transition-colors cursor-pointer"
            aria-label="Close Quick Add"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 overflow-y-auto grid grid-cols-1 sm:grid-cols-12 gap-4 sm:gap-5">
          {/* Product Image */}
          <div className="sm:col-span-5">
            <div className="relative aspect-[3/4] max-h-56 sm:max-h-none mx-auto sm:mx-0 bg-[#F0EDE6] border-2 border-black overflow-hidden">
              <SafeImage
                src={previewImage}
                alt={product.title}
                fill
                className="object-cover object-center"
                sizes="(max-width: 640px) 220px, 240px"
              />
              {discountPct > 0 && (
                <div className="absolute top-2 left-2 bg-black text-[#FFCB05] px-2 py-0.5 attiz-mono text-[9px] font-bold tracking-widest uppercase">
                  Save {discountPct}%
                </div>
              )}
            </div>
          </div>

          {/* Variant Selectors */}
          <div className="sm:col-span-7 flex flex-col justify-between gap-4">
            <div className="space-y-4">
              <div>
                <h3 className="attiz-display text-lg sm:text-xl text-black uppercase leading-snug line-clamp-2">
                  {product.title}
                </h3>

                <div className="flex items-baseline gap-2 mt-1.5">
                  <span
                    className={`attiz-mono text-base sm:text-lg font-black ${
                      discountPct > 0 ? 'text-[#E63B2E]' : 'text-black'
                    }`}
                  >
                    ₹{finalPrice.toLocaleString('en-IN')}
                  </span>
                  {discountPct > 0 && mrpPrice > finalPrice && (
                    <span className="attiz-body text-xs text-black/50 line-through">
                      ₹{mrpPrice.toLocaleString('en-IN')}
                    </span>
                  )}
                  <span className="attiz-mono text-[9px] text-black/55 uppercase tracking-wider">
                    Incl. taxes
                  </span>
                </div>
              </div>

              {/* Color Selection */}
              {availableColors.length > 0 && (
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="attiz-mono text-[10px] font-bold uppercase tracking-wider text-black/70">
                      Color: <strong className="text-black">{selectedColor}</strong>
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {availableColors.map((col) => {
                      const isActive = col.toLowerCase() === selectedColor.toLowerCase();
                      return (
                        <button
                          key={col}
                          type="button"
                          onClick={() => {
                            setSelectedColor(col);
                            setErrorMsg('');
                          }}
                          className={`px-2.5 py-1 border attiz-mono text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer ${
                            isActive
                              ? 'bg-black text-[#FFCB05] border-black shadow-[2px_2px_0_0_#E63B2E]'
                              : 'bg-white text-black border-black/25 hover:border-black'
                          }`}
                        >
                          {col}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Size Selection */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="attiz-mono text-[10px] font-bold uppercase tracking-wider text-black/70">
                    Size: <strong className="text-black">{selectedSize || 'Select'}</strong>
                  </span>
                  {activeStock > 0 && activeStock <= 5 && (
                    <span className="attiz-mono text-[9px] font-bold text-[#E63B2E] uppercase">
                      Only {activeStock} left
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {sizeOptions.map(({ size, stock }) => {
                    const isSelected = selectedSize === size;
                    const disabled = stock <= 0;
                    return (
                      <button
                        key={size}
                        type="button"
                        disabled={disabled}
                        onClick={() => {
                          setSelectedSize(size);
                          setErrorMsg('');
                        }}
                        className={`min-w-[40px] h-9 px-2.5 border attiz-mono text-xs font-bold uppercase transition-all ${
                          disabled
                            ? 'border-black/10 text-black/30 bg-black/[0.03] line-through cursor-not-allowed'
                            : isSelected
                              ? 'bg-black text-[#FFCB05] border-black shadow-[2px_2px_0_0_#E63B2E] cursor-pointer'
                              : 'bg-white text-black border-black/25 hover:border-black cursor-pointer'
                        }`}
                      >
                        {size}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Quantity */}
              <div className="flex items-center justify-between pt-1">
                <span className="attiz-mono text-[10px] font-bold uppercase tracking-wider text-black/70">
                  Quantity
                </span>
                <div className="flex items-center border-2 border-black bg-white">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="px-2.5 py-1 text-black hover:bg-black/10 cursor-pointer border-r border-black"
                    aria-label="Decrease quantity"
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <span className="attiz-mono text-xs font-bold px-3 select-none">{quantity}</span>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.min(Math.max(1, activeStock), q + 1))}
                    className="px-2.5 py-1 text-black hover:bg-black/10 cursor-pointer border-l border-black"
                    aria-label="Increase quantity"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>
              </div>

              {errorMsg && (
                <p className="attiz-mono text-[10px] font-bold text-[#E63B2E] uppercase">{errorMsg}</p>
              )}
            </div>

            {/* Actions */}
            <div className="space-y-2 pt-2 border-t border-black/10">
              <button
                type="button"
                disabled={isOutOfStock}
                onClick={handleConfirmAdd}
                className={`w-full py-3 px-4 border-2 border-black attiz-mono text-xs font-black tracking-widest uppercase flex items-center justify-center gap-2 transition-all ${
                  isOutOfStock
                    ? 'bg-black/15 text-black/40 border-black/20 cursor-not-allowed'
                    : 'bg-black text-[#FFCB05] hover:bg-[#E63B2E] hover:text-white shadow-[3px_3px_0_0_#111111] cursor-pointer'
                }`}
              >
                <ShoppingBag className="w-4 h-4" />
                <span>{isOutOfStock ? 'Out of Stock' : 'Add to Cart'}</span>
              </button>

              <Link
                href={productHref}
                onClick={onClose}
                className="w-full py-2 text-center attiz-mono text-[10px] font-bold tracking-widest uppercase text-black/70 hover:text-black flex items-center justify-center gap-1.5 transition-colors"
              >
                <span>View Full Product Details</span>
                <ExternalLink className="w-3 h-3" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function QuickAddModal() {
  const { quickAddState, closeQuickAdd } = useCart();
  if (!quickAddState?.product) return null;

  return (
    <QuickAddModalContent
      key={`${quickAddState.product.id}-${quickAddState.preferredColor || ''}`}
      product={quickAddState.product}
      preferredColor={quickAddState.preferredColor || ''}
      onClose={closeQuickAdd}
    />
  );
}
