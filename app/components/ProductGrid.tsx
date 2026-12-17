'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import { Heart, ShoppingBag, SlidersHorizontal, ArrowRight, Check } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { useStore } from '@/context/StoreContext';
import { useWishlist } from '@/context/WishlistContext';
import { SafeImage } from '@/app/components/SafeImage';
import type { Category, Product } from '@/lib/types';

interface ProductGridProps {
  initialProducts?: Product[];
  initialCategories?: Category[];
}

const STANDARD_SIZE_ORDER = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL'];

const getProductImages = (product: Product) => {
  const urls: string[] = [];
  if (product.image) urls.push(product.image);

  product.product_variants?.forEach((v) => {
    v.product_variant_images?.forEach((img) => {
      if (img.image_url && !urls.includes(img.image_url)) {
        urls.push(img.image_url);
      }
    });
  });

  if (urls.length === 1 && product.images) {
    product.images.split(',').map((img) => img.trim()).filter(Boolean).forEach((img) => {
      if (!urls.includes(img)) {
        urls.push(img);
      }
    });
  }

  return urls;
};

function ProductGridInner({ initialProducts, initialCategories }: ProductGridProps) {
  const { addToCart } = useCart();
  const { products: storeProducts, categories: storeCategories, dbLoading } = useStore();
  const allProducts = storeProducts.length > 0 ? storeProducts : (initialProducts || []);
  const allCategories = storeCategories.length > 0 ? storeCategories : (initialCategories || []);
  const isLoading = dbLoading && allProducts.length === 0;
  const { isWishlisted, toggleWishlist, togglingIds } = useWishlist();
  const searchParams = useSearchParams();
  const router = useRouter();

  const parentParam = searchParams.get('parent');
  const secondaryParam = searchParams.get('secondary');
  const subcategoryParam = searchParams.get('subcategory');
  const categoryParam = searchParams.get('category');

  const [selectedCategory, setSelectedCategory] = useState('All Collections');
  const [selectedSort, setSelectedSort] = useState('latest');
  const [selectedSize, setSelectedSize] = useState<string>('ALL');
  const [inStockOnly, setInStockOnly] = useState<boolean>(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [isMobile, setIsMobile] = useState(false);
  const [addedCardId, setAddedCardId] = useState<string | null>(null);
  const ITEMS_PER_PAGE = 16;

  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 640);
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  const categories = ['All Collections', ...allCategories.filter(c => !c.parent_id).map(c => c.name)];

  const activeParentCategory = allCategories.find(c => c.name === selectedCategory && !c.parent_id);
  const subcategories = activeParentCategory
    ? allCategories.filter(c => c.parent_id === activeParentCategory.id)
    : [];

  const activeSubCatId = categoryParam || secondaryParam || subcategoryParam;
  const activeSubcategory = subcategories.find(
    (sub) => sub.id === activeSubCatId || sub.name.toLowerCase() === (activeSubCatId || '').toLowerCase()
  );

  const handleSubcategoryTabClick = (subCatId: string | null) => {
    if (!subCatId) {
      router.push(`/?parent=${selectedCategory}`);
    } else {
      router.push(`/?parent=${selectedCategory}&category=${subCatId}`);
    }
  };

  useEffect(() => {
    if (parentParam) {
      const lowerParent = parentParam.toLowerCase();
      if (lowerParent === 'all' || lowerParent === 'all collections') {
        setSelectedCategory('All Collections');
        return;
      }
      const matchingParent = allCategories.find(
        (c) => !c.parent_id && (c.name.toLowerCase() === lowerParent || c.id === parentParam)
      );
      if (matchingParent) {
        setSelectedCategory(matchingParent.name);
      } else {
        setSelectedCategory(parentParam);
      }
      return;
    }

    const activeCatId = categoryParam || secondaryParam || subcategoryParam;
    if (activeCatId) {
      const currentCat = allCategories.find(
        (c) => c.id === activeCatId || c.name.toLowerCase() === activeCatId.toLowerCase()
      );
      if (currentCat) {
        let parentCat = currentCat;
        while (parentCat.parent_id) {
          const nextParent = allCategories.find((c) => c.id === parentCat.parent_id);
          if (!nextParent) break;
          parentCat = nextParent;
        }
        setSelectedCategory(parentCat.name);
        return;
      }
    }

    setSelectedCategory('All Collections');
  }, [parentParam, categoryParam, secondaryParam, subcategoryParam, allCategories]);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.location.hash === '#catalog-grid') {
      const timer = setTimeout(() => {
        const gridEl = document.getElementById('catalog-grid');
        if (gridEl) gridEl.scrollIntoView({ behavior: 'smooth' });
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [searchParams]);

  const handleCategoryTabClick = (cat: string) => {
    router.push(cat === 'All Collections' ? '/?parent=All+Collections' : `/?parent=${cat}`);
  };

  const getDescendantIds = (catId: string): string[] => {
    const ids = [catId];
    const queue = [catId];
    while (queue.length > 0) {
      const currId = queue.shift();
      const children = allCategories.filter(c => c.parent_id === currId);
      for (const child of children) {
        if (!ids.includes(child.id)) {
          ids.push(child.id);
          queue.push(child.id);
        }
      }
    }
    return ids;
  };

  const filterParam = categoryParam || secondaryParam || parentParam || subcategoryParam;
  let activeFilterCatIds: string[] | null = null;
  let activeCategoryName = '';

  if (filterParam && filterParam !== 'All' && filterParam !== 'All Collections') {
    const matchingCat = allCategories.find(
      (c) => c.id === filterParam || c.name.toLowerCase() === filterParam.toLowerCase()
    );
    if (matchingCat) {
      activeFilterCatIds = getDescendantIds(matchingCat.id);
      activeCategoryName = matchingCat.name;
    }
  }

  const qParam = searchParams.get('q');

  const availableSizes = React.useMemo(() => {
    const sizeSet = new Set<string>();
    allProducts.forEach((product) => {
      product.product_variants?.forEach((v) => {
        if (v.size) sizeSet.add(v.size.trim().toUpperCase());
      });
      if (product.sizes) {
        product.sizes
          .split(',')
          .map((s) => s.trim().toUpperCase())
          .filter(Boolean)
          .forEach((s) => sizeSet.add(s));
      }
    });
    return Array.from(sizeSet).sort((a, b) => {
      const idxA = STANDARD_SIZE_ORDER.indexOf(a);
      const idxB = STANDARD_SIZE_ORDER.indexOf(b);
      if (idxA !== -1 && idxB !== -1) return idxA - idxB;
      if (idxA !== -1) return -1;
      if (idxB !== -1) return 1;
      return a.localeCompare(b);
    });
  }, [allProducts]);

  const filteredProducts = allProducts.filter((product) => {
    if (activeFilterCatIds) {
      const pCats = product.category_ids || (product.category_id ? [product.category_id] : []);
      const matches = pCats.some((id) => activeFilterCatIds.includes(id));
      if (!matches) return false;
    }
    if (qParam) {
      const query = qParam.toLowerCase().trim();
      const titleMatch = product.title.toLowerCase().includes(query);
      const catMatch = product.category?.name?.toLowerCase().includes(query);
      const descMatch = product.description?.toLowerCase().includes(query);
      if (!titleMatch && !catMatch && !descMatch) return false;
    }
    if (selectedSize !== 'ALL') {
      const variants = product.product_variants || [];
      if (variants.length > 0) {
        const hasSize = variants.some((v) => {
          const matchesSize =
            v.size?.trim().toUpperCase() === selectedSize ||
            v.mens_size?.trim().toUpperCase() === selectedSize ||
            v.womens_size?.trim().toUpperCase() === selectedSize;
          return matchesSize && (!inStockOnly || Number(v.stock ?? 0) > 0);
        });
        if (!hasSize) return false;
      } else {
        const legacySizes = (product.sizes || '')
          .split(',')
          .map((s) => s.trim().toUpperCase());
        if (!legacySizes.includes(selectedSize)) return false;
      }
    }
    if (inStockOnly) {
      const totalStock = product.product_variants?.length
        ? product.product_variants.reduce((sum, v) => sum + Number(v.stock ?? 0), 0)
        : Number(product.stock ?? 0);
      if (totalStock <= 0) return false;
    }
    return true;
  });

  // Group and split products by color variants if split_variants is checked
  const baseProductsSorted = [...filteredProducts].sort((a, b) =>
    new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()
  );

  type ExtendedProduct = Product & { selectedColorVariant?: string; colorSpecificImage?: string; colorSpecificAltImage?: string };
  const groupedSplitProducts: ExtendedProduct[][] = [];

  baseProductsSorted.forEach((product) => {
    const productItems: ExtendedProduct[] = [];
    if (product.split_variants && product.product_variants && product.product_variants.length > 0) {
      const colors = Array.from(new Set(product.product_variants.map((v) => v.color))).filter(Boolean);
      if (colors.length > 0) {
        colors.forEach((color) => {
          const colorVariants = product.product_variants!.filter((v) => v.color === color);
          const firstColorVariant = colorVariants[0];

          const colorImages: string[] = [];
          colorVariants.forEach((v) => {
            v.product_variant_images?.forEach((img) => {
              if (img.image_url && !colorImages.includes(img.image_url)) {
                colorImages.push(img.image_url);
              }
            });
          });

          const primaryImage = colorImages[0] || product.image;
          const secondaryImage = colorImages[1] || colorImages[0] || product.image;

          productItems.push({
            ...product,
            title: `${product.title} - ${color}`,
            price: firstColorVariant ? parseFloat(String(firstColorVariant.price)) : product.price,
            discount: firstColorVariant ? parseFloat(String(firstColorVariant.discount || 0)) : product.discount,
            image: primaryImage,
            selectedColorVariant: color,
            colorSpecificImage: primaryImage,
            colorSpecificAltImage: secondaryImage,
          });
        });
      } else {
        productItems.push(product);
      }
    } else {
      productItems.push(product);
    }
    if (productItems.length > 0) {
      groupedSplitProducts.push(productItems);
    }
  });

  // Interleave round-robin so color variants of the same product don't sit side-by-side
  const splitProducts: ExtendedProduct[] = [];
  let maxVariants = 0;
  groupedSplitProducts.forEach((group) => {
    if (group.length > maxVariants) maxVariants = group.length;
  });

  for (let i = 0; i < maxVariants; i++) {
    for (let g = 0; g < groupedSplitProducts.length; g++) {
      if (groupedSplitProducts[g][i]) {
        splitProducts.push(groupedSplitProducts[g][i]);
      }
    }
  }

  // Hash helper for deterministic shuffle
  const getHash = (str: string) => {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      hash = (hash << 5) - hash + str.charCodeAt(i);
      hash |= 0;
    }
    return Math.abs(hash);
  };

  const sortedProducts = [...splitProducts].sort((a, b) => {
    if (selectedSort === 'low-high') return parseFloat(String(a.price)) - parseFloat(String(b.price));
    if (selectedSort === 'high-low') return parseFloat(String(b.price)) - parseFloat(String(a.price));
    if (selectedSort === 'shuffle') {
      const hashA = getHash(`${a.id}-${a.selectedColorVariant || ''}`);
      const hashB = getHash(`${b.id}-${b.selectedColorVariant || ''}`);
      return hashA - hashB;
    }
    // Default ('latest') uses the interleaved round-robin order
    return 0;
  });

  // Reset to page 1 whenever filters or sort change
  useEffect(() => { setCurrentPage(1); }, [filterParam, selectedSort, selectedCategory, selectedSize, inStockOnly, qParam]);

  const totalPages = Math.ceil(sortedProducts.length / ITEMS_PER_PAGE);
  const paginatedProducts = sortedProducts.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  const goToPage = (page: number) => {
    setCurrentPage(page);
    const gridEl = document.getElementById('catalog-grid');
    if (gridEl) gridEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const hasFilter = !!filterParam && filterParam !== 'All' && filterParam !== 'All Collections';
  const isAllCollectionsActive = parentParam === 'All Collections' || filterParam === 'All Collections';
  const hasActiveFilter = (parentParam && parentParam !== 'All Collections') || secondaryParam || subcategoryParam || categoryParam || selectedSize !== 'ALL' || inStockOnly || !!qParam;

  const handleResetFilters = () => {
    setSelectedSize('ALL');
    setInStockOnly(false);
    setSelectedSort('latest');
    router.push('/?parent=All+Collections');
  };

  let bannerTitle = isAllCollectionsActive ? 'All Collections' : 'Collections';
  if (hasFilter) {
    const mainCat = activeCategoryName || filterParam || '';
    if (mainCat) {
      const lowerCat = mainCat.toLowerCase();
      if (lowerCat.includes('polo')) bannerTitle = 'Polo T-Shirts';
      else if (lowerCat.includes('crew') || lowerCat.includes('tee')) bannerTitle = 'Crew Necks';
      else if (lowerCat.includes('jogger')) bannerTitle = 'Jogger Pants';
      else if (lowerCat.includes('sweatshirt')) bannerTitle = 'Sweatshirts';
      else bannerTitle = mainCat;
    }
  }

  return (
    <section id="catalog-grid" className="bg-[#FAF8F5] text-black scroll-mt-24 relative overflow-hidden">
      {/* Decorative Large Background Typography */}
      <div className="absolute right-0 top-10 pointer-events-none select-none opacity-[0.02] translate-x-1/4 hidden lg:block">
        <span className="attiz-display text-[240px] leading-none tracking-tighter uppercase">{bannerTitle}</span>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 sm:py-16">
        {/* Top Header section */}
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-4 pb-3 sm:mb-8 sm:pb-6 border-b border-black/10">
          <div>
            <span className="attiz-mono text-[10px] sm:text-xs text-[#E63B2E] tracking-[0.25em] uppercase font-bold flex items-center gap-1.5 mb-1 sm:mb-2">
              <span className="w-1.5 h-1.5 rounded-full bg-[#E63B2E]" /> ATTIZ
            </span>
            <h1 className="attiz-display text-3xl sm:text-6xl tracking-tight uppercase leading-none">
              {bannerTitle}
            </h1>
            <p className="hidden sm:block attiz-body text-sm text-black/85 mt-4 max-w-md font-light">
              Architected profiles engineered for comfort. Functional daily wear prioritizing modern ergonomics.
            </p>
          </div>

          {/* Filtering controls unified */}
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 mt-3 md:mt-0">
            <button
              type="button"
              onClick={() => setInStockOnly((prev) => !prev)}
              aria-pressed={inStockOnly}
              className={`px-3 py-2 sm:px-3.5 sm:py-2.5 border attiz-mono text-[10px] sm:text-[11px] font-bold uppercase tracking-wider transition-all cursor-pointer flex items-center gap-2 ${
                inStockOnly
                  ? 'bg-black text-[#FFCB05] border-black shadow-[2px_2px_0_0_#E63B2E]'
                  : 'bg-black/5 text-black/85 border-black/10 hover:border-black'
              }`}
            >
              <span className={`w-2 h-2 rounded-full ${inStockOnly ? 'bg-[#FFCB05]' : 'bg-emerald-600'}`} />
              <span>In Stock Only</span>
            </button>
            <div className="flex items-center gap-2 px-3 py-2 sm:px-4 sm:py-2.5 bg-black/5 border border-black/10">
              <SlidersHorizontal className="w-3.5 h-3.5 text-black/85" />
              <select
                value={selectedSort}
                onChange={(e) => setSelectedSort(e.target.value)}
                aria-label="Sort products by"
                className="bg-transparent attiz-mono text-[10px] sm:text-[11px] font-bold uppercase tracking-wider outline-none cursor-pointer pr-1 sm:pr-2"
              >
                <option value="latest">Latest Arrivals</option>
                <option value="shuffle">Shuffle / Mixed</option>
                <option value="low-high">Price: Low - High</option>
                <option value="high-low">Price: High - Low</option>
              </select>
            </div>
          </div>
        </div>

        {/* Categories Horizontal Navigation Slider */}
        <div className="mb-4 sm:mb-12">
          <div className="flex flex-col gap-4">
            {/* Category Pills Row (Wraps to next line when overflowing) */}
            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              {categories.map((cat) => {
                const isActive = selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    onClick={() => handleCategoryTabClick(cat)}
                    className={`px-3.5 py-2 sm:px-4 sm:py-2.5 attiz-mono text-[10px] sm:text-[11px] font-bold tracking-wider uppercase transition-all duration-300 border rounded-none cursor-pointer ${isActive
                      ? 'bg-black text-white border-black shadow-lg shadow-black/10'
                      : 'bg-transparent text-black/85 border-black/10 hover:border-black hover:text-black'
                      }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>

            {subcategories.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 border-t border-black/5 pt-4 animate-fadeIn">
                <span className="attiz-mono text-[9px] font-bold tracking-[0.2em] text-black/85 uppercase mr-2">Subcategories:</span>
                <button
                  onClick={() => handleSubcategoryTabClick(null)}
                  className={`px-3 py-1.5 attiz-mono text-[10px] font-bold tracking-wider uppercase transition-all duration-200 border rounded-none cursor-pointer ${!activeSubcategory
                    ? 'bg-black text-[#FFCB05] border-black shadow-[2px_2px_0_0_#111111] translate-x-[-1px] translate-y-[-1px]'
                    : 'bg-white text-black/80 border-black/15 hover:border-black hover:text-black'
                    }`}
                >
                  All {selectedCategory}
                </button>
                {subcategories.map((sub) => {
                  const isActive = activeSubcategory?.id === sub.id;
                  return (
                    <button
                      key={sub.id}
                      onClick={() => handleSubcategoryTabClick(sub.id)}
                      className={`px-3 py-1.5 attiz-mono text-[10px] font-bold tracking-wider uppercase transition-all duration-200 border rounded-none cursor-pointer ${isActive
                        ? 'bg-black text-[#FFCB05] border-black shadow-[2px_2px_0_0_#111111] translate-x-[-1px] translate-y-[-1px]'
                        : 'bg-white text-black/85 border-black/10 hover:border-black hover:text-black'
                        }`}
                    >
                      {sub.name}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Quick Size Filter Chips */}
            {availableSizes.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 border-t border-black/5 pt-3.5">
                <span className="attiz-mono text-[9px] font-bold tracking-[0.2em] text-black/80 uppercase mr-1">
                  Size:
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedSize('ALL')}
                  className={`px-2.5 py-1 attiz-mono text-[10px] font-bold tracking-wider uppercase border transition-all cursor-pointer ${
                    selectedSize === 'ALL'
                      ? 'bg-black text-[#FFCB05] border-black'
                      : 'bg-white text-black/80 border-black/15 hover:border-black'
                  }`}
                >
                  All
                </button>
                {availableSizes.map((sz) => {
                  const isSizeActive = selectedSize === sz;
                  return (
                    <button
                      type="button"
                      key={sz}
                      onClick={() => setSelectedSize(isSizeActive ? 'ALL' : sz)}
                      className={`px-2.5 py-1 attiz-mono text-[10px] font-bold tracking-wider uppercase border transition-all cursor-pointer ${
                        isSizeActive
                          ? 'bg-black text-[#FFCB05] border-black shadow-[2px_2px_0_0_#E63B2E]'
                          : 'bg-white text-black/85 border-black/15 hover:border-black'
                      }`}
                    >
                      {sz}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Filter Breadcrumbs */}
        {hasActiveFilter && (
          <div className="mb-8 p-4 bg-black/[0.03] border border-black/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center flex-wrap gap-2 attiz-mono text-[11px] font-medium tracking-wide text-black/85">
              <span className="text-black/90">Active Scope:</span>
              <span className="text-black font-bold">{parentParam || 'All Collections'}</span>
              {secondaryParam && <><span className="text-black/90">→</span><span className="text-black font-bold">{secondaryParam}</span></>}
              {subcategoryParam && <><span className="text-black/90">→</span><span className="text-black font-bold">{subcategoryParam}</span></>}
              {qParam && <><span className="text-black/90">•</span><span className="text-black font-bold">&ldquo;{qParam}&rdquo;</span></>}
              {selectedSize !== 'ALL' && <><span className="text-black/90">•</span><span className="text-black font-bold">Size {selectedSize}</span></>}
              {inStockOnly && <><span className="text-black/90">•</span><span className="text-emerald-700 font-bold">In Stock</span></>}
              <span className="ml-1 px-2 py-0.5 bg-black/10 text-[10px] text-black font-bold">{sortedProducts.length} items</span>
            </div>
            <button
              onClick={handleResetFilters}
              className="attiz-mono text-[10px] font-bold tracking-widest text-[#E63B2E] uppercase hover:underline cursor-pointer self-start sm:self-auto"
            >
              Reset Filters
            </button>
          </div>
        )}

        {/* Product System Grid */}
        {isLoading ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-3 gap-y-10 sm:gap-x-6 sm:gap-y-16">
            {[...Array(8)].map((_, i) => (
              <div key={i} className="flex flex-col space-y-3">
                <div className="aspect-[3/4] bg-black/10 animate-pulse relative" />
                <div className="h-4 bg-black/10 animate-pulse w-3/4" />
                <div className="h-4 bg-black/10 animate-pulse w-1/3" />
              </div>
            ))}
          </div>
        ) : sortedProducts.length === 0 ? (
          <div className="text-center py-24 sm:py-32 border-2 border-dashed border-black/15 bg-black/[0.02] px-4">
            <span className="attiz-mono text-black text-xs font-bold tracking-widest uppercase block mb-2">Zero Results Found</span>
            <p className="attiz-body text-sm text-black/80 font-light mb-5">Try adjusting your selected size, stock filter, or categories.</p>
            <button
              type="button"
              onClick={handleResetFilters}
              className="px-5 py-2.5 bg-black text-[#FFCB05] border-2 border-black attiz-mono text-[10px] font-bold tracking-widest uppercase hover:bg-[#E63B2E] hover:text-white transition-colors cursor-pointer"
            >
              Show All Products
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-3 gap-y-10 sm:gap-x-6 sm:gap-y-16">
              {paginatedProducts.map((product) => {
                const isLiked = isWishlisted(product.id);
                const isToggling = togglingIds.has(product.id);
                const cardKey = (product as any).selectedColorVariant
                  ? `${product.id}-${(product as any).selectedColorVariant}`
                  : product.id;
                const images = getProductImages(product);
                const nextImage = (product as any).colorSpecificAltImage || images[1];
                const itemGst = (product as any).gst_rate || product.product_variants?.[0]?.gst_rate || 0;
                const taxablePrice = Math.max(0, (product.price || 0) * (1 - (product.discount || 0) / 100));
                const finalPrice = Math.round(taxablePrice * (1 + itemGst / 100));
                const mrpInclusiveGst = Math.round((product.price || 0) * (1 + itemGst / 100));

                const handleQuickAdd = (e: React.MouseEvent) => {
                  e.preventDefault();
                  e.stopPropagation();

                  const selectedSize = product.sizes ? product.sizes.split(',')[0].trim() : 'M';
                  const targetColor = (product as any).selectedColorVariant || '';
                  const targetVariant = product.product_variants?.find(v =>
                    v.size === selectedSize &&
                    (!targetColor || v.color.toLowerCase() === targetColor.toLowerCase())
                  ) || product.product_variants?.[0];

                  addToCart({
                    ...product,
                    variant_id: targetVariant?.id,
                    sku: targetVariant?.sku,
                    price: finalPrice,
                    discount: product.discount || 0,
                    original_mrp: product.price,
                    gst_rate: itemGst,
                    quantity: 1,
                    selectedSize,
                    selectedColor: targetColor || (targetVariant?.color) || '',
                  } as any, !isMobile);

                  if (isMobile) {
                    setAddedCardId(cardKey);
                    setTimeout(() => setAddedCardId(null), 1500);
                  }
                };

                const queryColor = (product as any).selectedColorVariant
                  ? `?color=${encodeURIComponent((product as any).selectedColorVariant)}`
                  : '';

                return (
                  <div key={cardKey} className="group relative flex flex-col justify-between">
                    <Link href={`/product/${product.slug || product.id}${queryColor}`} className="flex flex-col h-full relative">

                      {/* Media container */}
                      <div className="relative aspect-[3/4] bg-[#F0EDE6] overflow-hidden transition-all duration-500 ease-out group-hover:shadow-xl group-hover:shadow-black/5">

                        {/* Product Base & Alternate Hover Images */}
                        <SafeImage
                          src={product.image}
                          hoverSrc={nextImage}
                          alt={product.title}
                          fill
                          className="object-cover object-center scale-100 group-hover:scale-105"
                          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                        />

                        {/* Floating Discount / Stock Badges */}
                        {(() => {
                          const totalVariantStock = product.product_variants?.length
                            ? product.product_variants.reduce((sum, v) => sum + Number(v.stock ?? 0), 0)
                            : Number(product.stock ?? 1);
                          if (totalVariantStock <= 0) {
                            return (
                              <div className="absolute top-2 left-2 sm:top-4 sm:left-4 z-20 bg-[#E63B2E] text-white px-1.5 py-0.5 sm:px-2.5 sm:py-1 attiz-mono text-[8px] sm:text-[9px] font-bold tracking-wider sm:tracking-widest uppercase">
                                Sold Out
                              </div>
                            );
                          }
                          if (product.discount && product.discount > 0) {
                            return (
                              <div className="absolute top-2 left-2 sm:top-4 sm:left-4 z-20 bg-black text-white px-1.5 py-0.5 sm:px-2.5 sm:py-1 attiz-mono text-[8px] sm:text-[9px] font-bold tracking-wider sm:tracking-widest uppercase">
                                <span className="inline sm:hidden">-{product.discount}%</span>
                                <span className="hidden sm:inline">Save {product.discount}%</span>
                              </div>
                            );
                          }
                          return null;
                        })()}

                        {/* Wishlist Button Core */}
                        <button
                          onClick={(e) => { e.preventDefault(); e.stopPropagation(); toggleWishlist(product); }}
                          className="absolute top-4 right-4 z-20 w-9 h-9 flex items-center justify-center bg-white/90 backdrop-blur-sm rounded-full shadow-sm hover:bg-white active:scale-90 transition-transform duration-100 cursor-pointer"
                          aria-label="Wishlist item"
                        >
                          <Heart className={`w-[16px] h-[16px] transition-colors duration-100 ${isLiked ? 'fill-[#E63B2E] stroke-[#E63B2E]' : 'stroke-black fill-none'}`} />
                        </button>

                        {/* Quick Add Overlay System (Desktop) */}
                        <div className="absolute inset-x-0 bottom-0 p-4 translate-y-full group-hover:translate-y-0 transition-transform duration-300 ease-out hidden lg:block z-20 bg-gradient-to-t from-black/60 to-transparent">
                          <button
                            onClick={handleQuickAdd}
                            className="w-full py-3 bg-white hover:bg-black text-black hover:text-white attiz-mono text-[10px] font-bold tracking-[0.2em] flex items-center justify-center gap-2 cursor-pointer uppercase transition-all duration-300"
                          >
                            <ShoppingBag className="w-3.5 h-3.5" />
                            <span>Quick Add +</span>
                          </button>
                        </div>
                      </div>

                      {/* Metadata Content */}
                      <div className="pt-5 flex flex-col justify-between grow">
                        <div>
                          {/* <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="attiz-mono text-[9px] text-black/85 uppercase tracking-widest font-semibold">
                            {product.sizes ? `Sizes: ${product.sizes}` : 'Standard Fit'}
                          </span>
                          <span className="w-1 h-1 bg-black/20 rounded-full group-hover:bg-[#E63B2E] transition-colors" />
                        </div> */}
                          <h4 className="attiz-body text-[14px] font-medium text-black/90 group-hover:text-black transition-colors line-clamp-2 leading-snug">
                            {product.title}
                          </h4>
                        </div>

                        <div className="flex items-baseline justify-between mt-3 pt-2 border-t border-black/5">
                          <div className="flex items-baseline gap-2">
                            {product.discount && product.discount > 0 ? (
                              <>
                                <span className="attiz-mono text-[15px] font-bold text-[#E63B2E]">
                                  ₹{finalPrice.toLocaleString('en-IN')}
                                </span>
                                <span className="attiz-body text-xs text-black/85 line-through font-light">
                                  ₹{parseFloat(String(product.price || 0)).toLocaleString('en-IN')}
                                </span>
                              </>
                            ) : (
                              <span className="attiz-mono text-[15px] font-bold text-black">
                                ₹{parseFloat(String(product.price || 0)).toLocaleString('en-IN')}
                              </span>
                            )}
                          </div>

                          {/* Inline Interactive CTA */}
                          <div className="flex items-center text-[11px] attiz-mono font-bold tracking-wider text-black opacity-0 group-hover:opacity-100 transition-opacity duration-300 gap-1 lg:flex hidden">
                            <span>VIEW</span>
                            <ArrowRight className="w-3 h-3 transform group-hover:translate-x-1 transition-transform" />
                          </div>

                          {/* Mobile Action Button Trigger */}
                          <button
                            onClick={handleQuickAdd}
                            className={`lg:hidden w-8 h-8 flex items-center justify-center rounded-none cursor-pointer transition-colors ${addedCardId === cardKey ? 'bg-emerald-600 text-white' : 'bg-black text-white'
                              }`}
                            aria-label="Add to cart context"
                          >
                            {addedCardId === cardKey ? (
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

            {/* Pagination Controls */}
            {totalPages > 1 && (
              <div className="mt-12 sm:mt-16 border-t-[3px] border-black pt-8 sm:pt-10">
                {/* Mobile: compact Prev / counter / Next */}
                <div className="flex items-center justify-between gap-3 sm:hidden">
                  <button
                    onClick={() => goToPage(currentPage - 1)}
                    disabled={currentPage === 1}
                    className={`flex items-center gap-1.5 px-4 py-3 border-2 attiz-mono text-[10px] font-bold tracking-widest uppercase transition-all duration-200 ${currentPage === 1
                      ? 'border-black/10 text-black/25 cursor-not-allowed'
                      : 'border-black bg-white text-black shadow-[3px_3px_0_0_#111111] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none cursor-pointer'
                      }`}
                  >
                    ← Prev
                  </button>
                  <span className="attiz-mono text-[10px] font-bold text-black/85 tracking-widest uppercase text-center">
                    {currentPage} / {totalPages}
                  </span>
                  <button
                    onClick={() => goToPage(currentPage + 1)}
                    disabled={currentPage === totalPages}
                    className={`flex items-center gap-1.5 px-4 py-3 border-2 attiz-mono text-[10px] font-bold tracking-widest uppercase transition-all duration-200 ${currentPage === totalPages
                      ? 'border-black/10 text-black/25 cursor-not-allowed'
                      : 'border-black bg-black text-[#FFCB05] shadow-[3px_3px_0_0_#E63B2E] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none cursor-pointer'
                      }`}
                  >
                    Next →
                  </button>
                </div>

                {/* Desktop: full pill row + Prev/Next */}
                <div className="hidden sm:flex items-center justify-between gap-6">
                  <div className="flex items-center gap-3">
                    <span className="attiz-mono text-[9px] font-bold text-black/65 tracking-widest uppercase">
                      Page {currentPage} of {totalPages}
                    </span>
                    <span className="w-px h-4 bg-black/15" />
                    <span className="attiz-mono text-[9px] font-bold text-black/65 tracking-widest uppercase">
                      {sortedProducts.length} Products
                    </span>
                  </div>

                  {/* Page number pills */}
                  <div className="flex items-center gap-2">
                    {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                      <button
                        key={page}
                        onClick={() => goToPage(page)}
                        className={`w-9 h-9 border-2 attiz-mono text-[10px] font-bold tracking-wider transition-all duration-200 cursor-pointer ${currentPage === page
                          ? 'bg-black text-[#FFCB05] border-black shadow-[3px_3px_0_0_#E63B2E] -translate-x-[1px] -translate-y-[1px]'
                          : 'bg-white text-black border-black/30 hover:border-black hover:shadow-[2px_2px_0_0_#111111] hover:-translate-x-[1px] hover:-translate-y-[1px]'
                          }`}
                      >
                        {page}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => goToPage(currentPage - 1)}
                      disabled={currentPage === 1}
                      className={`flex items-center gap-2 px-5 py-2.5 border-2 attiz-mono text-[10px] font-bold tracking-widest uppercase transition-all duration-200 ${currentPage === 1
                        ? 'border-black/10 text-black/25 cursor-not-allowed'
                        : 'border-black bg-white text-black shadow-[3px_3px_0_0_#111111] hover:bg-black hover:text-[#FFCB05] hover:shadow-[1px_1px_0_0_#111111] hover:translate-x-[2px] hover:translate-y-[2px] cursor-pointer'
                        }`}
                    >
                      ← Prev
                    </button>
                    <button
                      onClick={() => goToPage(currentPage + 1)}
                      disabled={currentPage === totalPages}
                      className={`flex items-center gap-2 px-5 py-2.5 border-2 attiz-mono text-[10px] font-bold tracking-widest uppercase transition-all duration-200 ${currentPage === totalPages
                        ? 'border-black/10 text-black/25 cursor-not-allowed'
                        : 'border-black bg-black text-[#FFCB05] shadow-[3px_3px_0_0_#E63B2E] hover:bg-white hover:text-black hover:shadow-[1px_1px_0_0_#111111] hover:translate-x-[2px] hover:translate-y-[2px] cursor-pointer'
                        }`}
                    >
                      Next →
                    </button>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}

export default function ProductGrid({ initialProducts, initialCategories }: ProductGridProps) {
  return (
    <Suspense fallback={null}>
      <ProductGridInner initialProducts={initialProducts} initialCategories={initialCategories} />
    </Suspense>
  );
}