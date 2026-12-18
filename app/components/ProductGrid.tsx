'use client';

import React, { useState, useEffect, useMemo, Suspense } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import { Heart, ShoppingBag, SlidersHorizontal, ArrowRight, Check } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { useStore } from '@/context/StoreContext';
import { useWishlist } from '@/context/WishlistContext';
import { SafeImage } from '@/app/components/SafeImage';
import { triggerRouteProgress } from '@/app/components/RouteProgressBar';
import { getCategoryHref } from '@/lib/collection-paths';
import { slugify } from '@/lib/slug';
import type { Category, Product } from '@/lib/types';

interface ProductGridProps {
  initialProducts?: Product[];
  initialCategories?: Category[];
  initialCollectionId?: string | null;
  useCollectionRoutes?: boolean;
}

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

function ProductGridInner({
  initialProducts,
  initialCategories,
  initialCollectionId = null,
  useCollectionRoutes = false,
}: ProductGridProps) {
  const { addToCart } = useCart();
  const { products: storeProducts, categories: storeCategories, dbLoading, hydrateCoreCatalog } = useStore();
  const allProducts = storeProducts.length > 0 ? storeProducts : (initialProducts || []);
  const allCategories = storeCategories.length > 0 ? storeCategories : (initialCategories || []);
  const isLoading = dbLoading && allProducts.length === 0;

  useEffect(() => {
    if (useCollectionRoutes && (initialProducts?.length || initialCategories?.length)) {
      hydrateCoreCatalog(initialProducts || [], initialCategories || [], !initialCollectionId);
    }
  }, [useCollectionRoutes, initialProducts, initialCategories, initialCollectionId, hydrateCoreCatalog]);
  const { isWishlisted, toggleWishlist, togglingIds } = useWishlist();
  const searchParams = useSearchParams();
  const router = useRouter();

  const parentParam = searchParams.get('parent');
  const secondaryParam = searchParams.get('secondary');
  const subcategoryParam = searchParams.get('subcategory');
  const categoryParam = searchParams.get('category');

  const initialCategoryState = (() => {
    if (!initialCollectionId) return 'All Collections';
    const matched = allCategories.find((c) => c.id === initialCollectionId);
    if (!matched) return 'All Collections';
    let root = matched;
    while (root.parent_id) {
      const next = allCategories.find((c) => c.id === root.parent_id);
      if (!next) break;
      root = next;
    }
    return root.name;
  })();

  const [selectedCategory, setSelectedCategory] = useState(initialCategoryState);
  const [selectedSort, setSelectedSort] = useState('latest');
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

  const activeSubCatId = categoryParam || secondaryParam || subcategoryParam || (
    initialCollectionId && activeParentCategory && initialCollectionId !== activeParentCategory.id
      ? initialCollectionId
      : null
  );
  const activeSubcategory = subcategories.find(
    (sub) => sub.id === activeSubCatId || sub.name.toLowerCase() === (activeSubCatId || '').toLowerCase()
  );

  const getCollectionPath = (cat: Category) => getCategoryHref(cat, allCategories);

  const handleSubcategoryTabClick = (subCatId: string | null) => {
    if (!subCatId) {
      router.push(activeParentCategory ? getCollectionPath(activeParentCategory) : '/collections');
    } else {
      const subObj = allCategories.find((c) => c.id === subCatId);
      router.push(subObj ? getCollectionPath(subObj) : '/collections');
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

    if (initialCollectionId) {
      const currentCat = allCategories.find((c) => c.id === initialCollectionId);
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
  }, [parentParam, categoryParam, secondaryParam, subcategoryParam, initialCollectionId, allCategories]);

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
    if (cat === 'All Collections') {
      router.push(useCollectionRoutes ? '/collections' : '/');
      return;
    }
    const parentObj = allCategories.find((c) => !c.parent_id && c.name === cat);
    if (parentObj) {
      router.push(getCollectionPath(parentObj));
    } else {
      router.push(`/collections/${encodeURIComponent(slugify(cat))}`);
    }
  };

  const filterParam = categoryParam || secondaryParam || parentParam || subcategoryParam || initialCollectionId;
  const { activeFilterCatIds, activeCategoryName } = useMemo(() => {
    const getDescendantIdsLocal = (catId: string): string[] => {
      const ids = [catId];
      const queue = [catId];
      while (queue.length > 0) {
        const currId = queue.shift();
        const children = allCategories.filter((c) => c.parent_id === currId);
        for (const child of children) {
          if (!ids.includes(child.id)) {
            ids.push(child.id);
            queue.push(child.id);
          }
        }
      }
      return ids;
    };

    if (filterParam && filterParam !== 'All' && filterParam !== 'All Collections') {
      const matchingCat = allCategories.find(
        (c) => c.id === filterParam || c.name.toLowerCase() === filterParam.toLowerCase()
      );
      if (matchingCat) {
        return {
          activeFilterCatIds: getDescendantIdsLocal(matchingCat.id),
          activeCategoryName: matchingCat.name,
        };
      }
    }

    return {
      activeFilterCatIds: null as string[] | null,
      activeCategoryName: '',
    };
  }, [filterParam, allCategories]);

  const categoryPreviewMap = useMemo(() => {
    const map: Record<string, string> = {};
    const usedImages = new Set<string>();
    const rootCats = allCategories.filter((c) => !c.parent_id);

    const collectDescendantIds = (rootId: string): string[] => {
      const ids = [rootId];
      const queue = [rootId];
      while (queue.length > 0) {
        const curr = queue.shift()!;
        for (const c of allCategories) {
          if (c.parent_id === curr && !ids.includes(c.id)) {
            ids.push(c.id);
            queue.push(c.id);
          }
        }
      }
      return ids;
    };

    for (const cat of rootCats) {
      if (cat.image_url) {
        map[cat.name] = cat.image_url;
        usedImages.add(cat.image_url);
        continue;
      }

      const descendantIds = collectDescendantIds(cat.id);
      const matchingProducts = allProducts.filter((p) => {
        const pCats = p.category_ids || (p.category_id ? [p.category_id] : []);
        return pCats.some((cid) => descendantIds.includes(cid)) && Boolean(p.image);
      });

      const distinct = matchingProducts.find((p) => p.image && !usedImages.has(p.image));
      const chosen = distinct?.image || matchingProducts[0]?.image;
      if (chosen) {
        map[cat.name] = chosen;
        usedImages.add(chosen);
      }
    }

    const allDistinct = allProducts.find((p) => p.image && !usedImages.has(p.image));
    const allFallback = allDistinct?.image || allProducts[0]?.image;
    if (allFallback) {
      map['All Collections'] = allFallback;
    }

    return map;
  }, [allCategories, allProducts]);

  const qParam = searchParams.get('q');

  type ExtendedProduct = Product & { selectedColorVariant?: string; colorSpecificImage?: string; colorSpecificAltImage?: string };

  const splitProducts = useMemo<ExtendedProduct[]>(() => {
    const filtered = allProducts.filter((product) => {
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
      if (inStockOnly) {
        const totalStock = product.product_variants?.length
          ? product.product_variants.reduce((sum, v) => sum + Number(v.stock ?? 0), 0)
          : Number(product.stock ?? 0);
        if (totalStock <= 0) return false;
      }
      return true;
    });

    const baseSorted = [...filtered].sort((a, b) =>
      new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()
    );

    const groupedSplit: ExtendedProduct[][] = [];

    baseSorted.forEach((product) => {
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
        groupedSplit.push(productItems);
      }
    });

    // Interleave round-robin so color variants of the same product don't sit side-by-side
    const interleaved: ExtendedProduct[] = [];
    let maxVariants = 0;
    groupedSplit.forEach((group) => {
      if (group.length > maxVariants) maxVariants = group.length;
    });

    for (let i = 0; i < maxVariants; i++) {
      for (let g = 0; g < groupedSplit.length; g++) {
        if (groupedSplit[g][i]) {
          interleaved.push(groupedSplit[g][i]);
        }
      }
    }

    return interleaved;
  }, [allProducts, activeFilterCatIds, qParam, inStockOnly]);

  const sortedProducts = useMemo(() => {
    if (selectedSort === 'latest') return splitProducts;

    const getHash = (str: string) => {
      let hash = 0;
      for (let i = 0; i < str.length; i++) {
        hash = (hash << 5) - hash + str.charCodeAt(i);
        hash |= 0;
      }
      return Math.abs(hash);
    };

    return [...splitProducts].sort((a, b) => {
      if (selectedSort === 'low-high') return parseFloat(String(a.price)) - parseFloat(String(b.price));
      if (selectedSort === 'high-low') return parseFloat(String(b.price)) - parseFloat(String(a.price));
      if (selectedSort === 'shuffle') {
        const hashA = getHash(`${a.id}-${a.selectedColorVariant || ''}`);
        const hashB = getHash(`${b.id}-${b.selectedColorVariant || ''}`);
        return hashA - hashB;
      }
      return 0;
    });
  }, [splitProducts, selectedSort]);

  // Reset to page 1 whenever filters or sort change
  useEffect(() => { setCurrentPage(1); }, [filterParam, selectedSort, selectedCategory, inStockOnly, qParam]);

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
  const hasActiveFilter = (parentParam && parentParam !== 'All Collections') || secondaryParam || subcategoryParam || categoryParam || Boolean(initialCollectionId) || inStockOnly || !!qParam;

  const handleResetFilters = () => {
    setInStockOnly(false);
    setSelectedSort('latest');
    const target = useCollectionRoutes ? '/collections' : '/?parent=All+Collections';
    triggerRouteProgress(target);
    router.push(target);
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

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-7">
        {/* Compact Header & Controls */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 mb-3.5 pb-3 border-b border-black/10">
          <h1 className="attiz-display text-2xl sm:text-4xl tracking-tight uppercase leading-none flex items-baseline gap-2.5 flex-wrap">
            <span>{bannerTitle}</span>
            <span className="attiz-mono text-[11px] sm:text-xs font-bold text-black/55 tracking-wider">
              ({sortedProducts.length})
            </span>
          </h1>

          <div className="flex flex-wrap items-center gap-2">
            {hasActiveFilter && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="px-2.5 py-1.5 border border-[#E63B2E]/40 text-[#E63B2E] hover:bg-[#E63B2E] hover:text-white transition-colors attiz-mono text-[10px] font-bold uppercase tracking-wider cursor-pointer"
              >
                Reset
              </button>
            )}
            <button
              type="button"
              onClick={() => setInStockOnly((prev) => !prev)}
              aria-pressed={inStockOnly}
              className={`px-2.5 py-1.5 border attiz-mono text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer flex items-center gap-1.5 ${
                inStockOnly
                  ? 'bg-black text-[#FFCB05] border-black shadow-[2px_2px_0_0_#E63B2E]'
                  : 'bg-black/5 text-black/85 border-black/10 hover:border-black'
              }`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${inStockOnly ? 'bg-[#FFCB05]' : 'bg-emerald-600'}`} />
              <span>In Stock</span>
            </button>
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 bg-black/5 border border-black/10">
              <SlidersHorizontal className="w-3 h-3 text-black/85" />
              <select
                value={selectedSort}
                onChange={(e) => setSelectedSort(e.target.value)}
                aria-label="Sort products by"
                className="bg-transparent attiz-mono text-[10px] font-bold uppercase tracking-wider outline-none cursor-pointer pr-1"
              >
                <option value="latest">Latest Arrivals</option>
                <option value="shuffle">Shuffle / Mixed</option>
                <option value="low-high">Price: Low - High</option>
                <option value="high-low">Price: High - Low</option>
              </select>
            </div>
          </div>
        </div>

        {/* Visual Category Tiles Strip & Subcategory Chips */}
        <div className="mb-4 sm:mb-6">
          <div className="flex flex-col gap-2.5">
            <div className="flex items-start gap-2.5 sm:gap-3.5 md:gap-4 lg:gap-5 overflow-x-auto pb-2 pt-0.5 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
              {categories.map((cat) => {
                const isActive = selectedCategory === cat;
                const parentObj = allCategories.find((c) => !c.parent_id && c.name === cat);
                const catHref =
                  cat === 'All Collections'
                    ? useCollectionRoutes
                      ? '/collections'
                      : '/'
                    : parentObj
                      ? getCollectionPath(parentObj)
                      : `/collections/${encodeURIComponent(slugify(cat))}`;
                const previewImg = categoryPreviewMap[cat];

                return (
                  <Link
                    key={cat}
                    href={catHref}
                    className="group flex flex-col items-center shrink-0 w-16 sm:w-20 md:flex-1 md:min-w-[104px] md:max-w-[152px] cursor-pointer"
                  >
                    <div
                      className={`w-full aspect-square relative overflow-hidden bg-black/5 transition-all duration-200 flex items-center justify-center ${
                        isActive
                          ? 'border-2 border-black shadow-[3px_3px_0_0_#E63B2E] sm:shadow-[4px_4px_0_0_#E63B2E]'
                          : 'border border-black/25 group-hover:border-black'
                      }`}
                    >
                      {previewImg ? (
                        <SafeImage
                          src={previewImg}
                          alt={cat}
                          fill
                          sizes="(max-width: 640px) 64px, (max-width: 1024px) 112px, 160px"
                          className="object-cover object-top transition-transform duration-300 group-hover:scale-105"
                        />
                      ) : (
                        <span className="attiz-display text-sm sm:text-base md:text-lg text-black/60 uppercase">
                          {cat.slice(0, 2)}
                        </span>
                      )}
                    </div>
                    <span
                      className={`mt-1.5 sm:mt-2 attiz-mono text-[9px] sm:text-[10px] md:text-[11px] leading-tight text-center uppercase w-full line-clamp-2 ${
                        isActive ? 'text-black font-extrabold' : 'text-black/75 font-semibold group-hover:text-black'
                      }`}
                    >
                      {cat === 'All Collections' ? 'All' : cat.replace(/\s+Collection$/i, '')}
                    </span>
                  </Link>
                );
              })}
            </div>

            {subcategories.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 border-t border-black/10 pt-2.5 animate-fadeIn">
                <Link
                  href={activeParentCategory ? getCollectionPath(activeParentCategory) : '/collections'}
                  className={`px-2.5 py-1 attiz-mono text-[10px] font-bold tracking-wider uppercase transition-all duration-200 border rounded-none cursor-pointer ${!activeSubcategory
                    ? 'bg-black text-[#FFCB05] border-black shadow-[2px_2px_0_0_#111111]'
                    : 'bg-white text-black/80 border-black/15 hover:border-black hover:text-black'
                    }`}
                >
                  All {selectedCategory.replace(/\s+Collection$/i, '')}
                </Link>
                {subcategories.map((sub) => {
                  const isActive = activeSubcategory?.id === sub.id;
                  return (
                    <Link
                      key={sub.id}
                      href={getCollectionPath(sub)}
                      className={`px-2.5 py-1 attiz-mono text-[10px] font-bold tracking-wider uppercase transition-all duration-200 border rounded-none cursor-pointer ${isActive
                        ? 'bg-black text-[#FFCB05] border-black shadow-[2px_2px_0_0_#111111]'
                        : 'bg-white text-black/85 border-black/15 hover:border-black hover:text-black'
                        }`}
                    >
                      {sub.name}
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        </div>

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

export default function ProductGrid({
  initialProducts,
  initialCategories,
  initialCollectionId,
  useCollectionRoutes,
}: ProductGridProps) {
  return (
    <Suspense fallback={null}>
      <ProductGridInner
        initialProducts={initialProducts}
        initialCategories={initialCategories}
        initialCollectionId={initialCollectionId}
        useCollectionRoutes={useCollectionRoutes}
      />
    </Suspense>
  );
}