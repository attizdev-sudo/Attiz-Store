'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import { Search, User, ShoppingBag, ChevronDown, ChevronRight, Menu, X, ClipboardList, Database, LogOut, Heart, Home, LayoutGrid, Package, Loader2, Check } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { useAuth } from '@/context/AuthContext';
import { useStore } from '@/context/StoreContext';
import { useWishlist } from '@/context/WishlistContext';
import { SafeImage } from '@/app/components/SafeImage';
import dynamic from 'next/dynamic';
import { triggerRouteProgress } from '@/app/components/RouteProgressBar';

const SearchOverlay = dynamic(() => import('@/app/components/SearchOverlay'), { ssr: false });
import { getCategoryHref } from '@/lib/collection-paths';
import type { Category } from '@/lib/types';

export default function Navbar() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isMobileProfileOpen, setIsMobileProfileOpen] = useState(false);
  const [isMobileCollectionsOpen, setIsMobileCollectionsOpen] = useState(false);
  const [isCollectionsOpen, setIsCollectionsOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [activeBottomNavTab, setActiveBottomNavTab] = useState<'home' | 'collections' | 'search' | 'cart' | 'account' | null>(null);
  const [expandedParentIds, setExpandedParentIds] = useState<string[]>([]);
  const [activeTab, setActiveTab] = useState('HOME');
  const [isProfileDropdownOpen, setIsProfileDropdownOpen] = useState(false);
  const [isCollectionsHovered, setIsCollectionsHovered] = useState(false);
  const [hoverTimeoutId, setHoverTimeoutId] = useState<any>(null);

  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    setIsMobileProfileOpen(false);
    setIsProfileDropdownOpen(false);
  }, [pathname]);

  const handleNavigateOrders = () => {
    setIsProfileDropdownOpen(false);
    setIsMobileProfileOpen(false);
    if (pathname !== '/orders') triggerRouteProgress();
    router.push('/orders');
  };

  const handleNavigateWishlist = () => {
    setIsProfileDropdownOpen(false);
    setIsMobileProfileOpen(false);
    if (pathname !== '/wishlist') triggerRouteProgress();
    router.push('/wishlist');
  };

  const handleNavigateAdmin = () => {
    setIsProfileDropdownOpen(false);
    setIsMobileProfileOpen(false);
    if (pathname !== '/admin') triggerRouteProgress();
    router.push('/admin');
  };

  const toggleParentCategory = (parentId: string) => {
    setExpandedParentIds((prev) =>
      prev.includes(parentId) ? prev.filter((id) => id !== parentId) : [...prev, parentId]
    );
  };

  const handleMouseEnter = () => {
    if (hoverTimeoutId) {
      clearTimeout(hoverTimeoutId);
      setHoverTimeoutId(null);
    }
    setIsCollectionsHovered(true);
  };

  const handleMouseLeave = () => {
    const timeout = setTimeout(() => {
      setIsCollectionsHovered(false);
    }, 180);
    setHoverTimeoutId(timeout);
  };

  const { cartItems, isCartOpen, setIsCartOpen } = useCart();
  const { user, logout } = useAuth();
  const { categories, products } = useStore();
  const { wishlistItems, isWishlisted, toggleWishlist } = useWishlist();

  // Prevent background body scroll when any overlay or mobile drawer is open
  useEffect(() => {
    if (isCollectionsOpen || isCartOpen || isSearchOpen || isMobileProfileOpen || isMobileMenuOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isCollectionsOpen, isCartOpen, isSearchOpen, isMobileProfileOpen, isMobileMenuOpen]);

  const cartCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);

  const parentCategories = categories.filter(c => !c.parent_id);
  const showScroll = parentCategories.length > 6;

  const collectionImages = useMemo(() => {
    const map: Record<string, string> = {};
    const usedImages = new Set<string>();

    const collectDescendantIds = (rootId: string): string[] => {
      const ids: string[] = [rootId];
      const queue: string[] = [rootId];
      while (queue.length > 0) {
        const curr = queue.shift()!;
        for (const c of categories) {
          if (c.parent_id === curr && !ids.includes(c.id)) {
            ids.push(c.id);
            queue.push(c.id);
          }
        }
      }
      return ids;
    };

    for (const parent of parentCategories) {
      if (parent.image_url) {
        map[parent.id] = parent.image_url;
        usedImages.add(parent.image_url);
        continue;
      }

      const descendantIds = collectDescendantIds(parent.id);
      const matchingProducts = products.filter((p) => {
        const pCats = p.category_ids || (p.category_id ? [p.category_id] : []);
        return pCats.some((cid) => descendantIds.includes(cid)) && Boolean(p.image);
      });

      const distinct = matchingProducts.find((p) => p.image && !usedImages.has(p.image));
      const chosen = distinct?.image || matchingProducts[0]?.image;
      if (chosen) {
        map[parent.id] = chosen;
        usedImages.add(chosen);
      }
    }

    return map;
  }, [categories, parentCategories, products]);

  const getCollectionHref = (cat: Category) => getCategoryHref(cat, categories);

  const navItems = [
    { name: 'HOME', href: '/' },
    { name: 'COLLECTIONS', href: '/collections', hasDropdown: true },
    { name: 'ABOUT US', href: '/about' },
    { name: 'CONTACT US', href: '/contact' },
  ];

  const handleNavClick = (e: React.MouseEvent, item: { name: string; href: string }) => {
    if (item.href === '#') return;
    e.preventDefault();
    if (hoverTimeoutId) {
      clearTimeout(hoverTimeoutId);
      setHoverTimeoutId(null);
    }
    setIsCollectionsHovered(false);
    setActiveTab(item.name);
    triggerRouteProgress(item.href);
    router.push(item.href);
    setIsMobileMenuOpen(false);
  };

  return (
    <>
      <header className="sticky top-0 z-[9999] bg-[#FAF8F5]/95 backdrop-blur-md border-b border-black/10 transition-all duration-300">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative">
          <div className="flex justify-between items-center h-14 lg:h-20">

            {/* ── MOBILE HEADER BAR (Centered Brand Logo Only) ── */}
            <div className="lg:hidden flex items-center justify-center w-full">
              <div className="flex items-center cursor-pointer" onClick={() => router.push('/')}>
                <Image
                  src="/ATTIZ.png"
                  alt="ATTIZ Logo"
                  width={110}
                  height={40}
                  style={{ width: 'auto', height: '2.2rem', aspectRatio: '110 / 40' }}
                  className="object-contain"
                  priority
                />
              </div>
            </div>

            {/* ── DESKTOP HEADER BAR (Logo Left, Center Nav, Right Utilities) ── */}
            <div className="hidden lg:flex items-center justify-between w-full">
              {/* Brand Logo */}
              <div className="shrink-0 flex items-center cursor-pointer" onClick={() => router.push('/')}>
                <Image
                  src="/ATTIZ.png"
                  alt="ATTIZ Logo"
                  width={120}
                  height={48}
                  style={{ width: 'auto', height: '2.5rem', aspectRatio: '120 / 48' }}
                  className="object-contain hover:scale-105 transition-transform duration-300"
                  priority
                />
              </div>

              {/* Center Nav - Desktop */}
              <nav className="flex space-x-8">
                {navItems.map((item) => (
                  <div
                    key={item.name}
                    className={`group flex items-center ${item.hasDropdown ? '' : 'relative'}`}
                    onMouseEnter={() => item.hasDropdown && handleMouseEnter()}
                    onMouseLeave={() => item.hasDropdown && handleMouseLeave()}
                  >
                    <a
                      href={item.href}
                      onClick={(e) => handleNavClick(e, item)}
                      className={`attiz-mono text-[13px] font-bold tracking-widest transition-colors duration-300 py-2 flex items-center space-x-1 ${activeTab === item.name
                        ? 'text-[#E63B2E] border-b-2 border-[#E63B2E]'
                        : 'text-black/90 hover:text-black'
                        }`}
                    >
                      <span>{item.name}</span>
                      {item.hasDropdown && (
                        <ChevronDown className={`w-3.5 h-3.5 opacity-60 transition-transform duration-300 ${isCollectionsHovered ? 'rotate-180' : ''}`} />
                      )}
                    </a>

                    {item.hasDropdown && (
                      <div className={`absolute top-full left-4 right-4 mt-1 bg-white border-2 border-black shadow-[6px_6px_0_0_#111111] transition-all duration-300 transform z-50 p-6 ${isCollectionsHovered
                        ? 'opacity-100 visible translate-y-0'
                        : 'opacity-0 invisible translate-y-2 pointer-events-none'
                        }`}>
                        <div className={showScroll
                          ? "flex flex-row overflow-x-auto gap-8 pb-2 scrollbar-thin scrollbar-thumb-[#E63B2E]/20 scrollbar-track-transparent"
                          : `grid gap-6 w-full ${parentCategories.length === 1 ? 'grid-cols-1' :
                            parentCategories.length === 2 ? 'grid-cols-2' :
                              parentCategories.length === 3 ? 'grid-cols-3' :
                                parentCategories.length === 4 ? 'grid-cols-4' :
                                  parentCategories.length === 5 ? 'grid-cols-5' :
                                    'grid-cols-6'
                          }`
                        }>
                          {parentCategories.map((parent) => (
                            <div key={parent.id} className={`space-y-4 ${showScroll ? 'shrink-0 min-w-[180px]' : 'w-full'}`}>
                              <Link
                                href={getCollectionHref(parent)}
                                onClick={() => { setActiveTab('COLLECTIONS'); setIsCollectionsHovered(false); }}
                                className="block attiz-display text-base tracking-wider text-black hover:text-[#E63B2E] uppercase border-b-2 border-black/15 pb-2 w-full text-left transition-colors cursor-pointer"
                              >
                                {parent.name}
                              </Link>
                              <div className="space-y-2.5 flex flex-col items-start max-h-[220px] overflow-y-auto pr-1.5 scrollbar-thin scrollbar-thumb-[#E63B2E]/25 scrollbar-track-transparent">
                                {categories.filter(c => c.parent_id === parent.id).map((secondary) => (
                                  <Link
                                    key={secondary.id}
                                    href={getCollectionHref(secondary)}
                                    onClick={() => { setActiveTab('COLLECTIONS'); setIsCollectionsHovered(false); }}
                                    className="block attiz-mono text-[11px] font-bold tracking-widest text-black/85 hover:text-black uppercase text-left w-full transition-colors cursor-pointer"
                                  >
                                    {secondary.name}
                                  </Link>
                                ))}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </nav>

              {/* Right Utilities - Desktop */}
              <div className="flex items-center space-x-6">
                <div className="flex items-center space-x-1 text-[11px] attiz-mono font-bold tracking-wider text-black/90 hover:text-black cursor-pointer transition-colors duration-300">
                  <span>INR (₹) | India</span>
                  <ChevronDown className="w-3 h-3" />
                </div>

                <button onClick={() => setIsSearchOpen(true)} className="text-black/75 hover:text-black hover:bg-black/5 transition-all duration-200 p-1.5 cursor-pointer" title="Search Catalog" aria-label="Search Catalog">
                  <Search className="w-4.5 h-4.5" />
                </button>

                {/* User Profile Dropdown - Desktop */}
                <div className="relative">
                  {user ? (
                    <div>
                      <button
                        onClick={() => setIsProfileDropdownOpen(!isProfileDropdownOpen)}
                        aria-label="User account menu"
                        className="flex items-center space-x-1 attiz-mono text-xs font-bold tracking-widest text-[#E63B2E] hover:text-[#E63B2E]/80 transition-colors cursor-pointer uppercase border-b-2 border-dashed border-[#E63B2E]/30"
                      >
                        <span>{user.first_name}</span>
                        <ChevronDown className="w-3 h-3" />
                      </button>
                      {isProfileDropdownOpen && (
                        <div className="absolute right-0 mt-2 w-48 border-2 border-black bg-[#FAF8F5] shadow-[4px_4px_0_0_#111111] z-50">
                          <div className="py-1" onMouseLeave={() => setIsProfileDropdownOpen(false)}>
                            <button
                              onClick={handleNavigateOrders}
                              className="w-full text-left flex items-center justify-between px-4 py-2.5 attiz-mono text-[11px] font-bold text-black/75 hover:bg-black/5 hover:text-black tracking-wider transition-colors cursor-pointer"
                            >
                              <div className="flex items-center space-x-2">
                                <ClipboardList className="w-3.5 h-3.5" />
                                <span>My Orders</span>
                              </div>
                            </button>
                            <button
                              onClick={handleNavigateWishlist}
                              className="w-full text-left flex items-center justify-between px-4 py-2.5 attiz-mono text-[11px] font-bold text-black/75 hover:bg-black/5 hover:text-black tracking-wider transition-colors cursor-pointer"
                            >
                              <div className="flex items-center space-x-2">
                                <Heart className="w-3.5 h-3.5 text-[#E63B2E]" />
                                <span>My Wishlist</span>
                              </div>
                              {wishlistItems.length > 0 && (
                                <span className="bg-[#E63B2E] text-white text-[9px] px-1.5 py-0.5 rounded-full font-mono">
                                  {wishlistItems.length}
                                </span>
                              )}
                            </button>
                            {user.role === 'admin' && (
                              <button
                                onClick={handleNavigateAdmin}
                                className="w-full text-left flex items-center justify-between px-4 py-2.5 attiz-mono text-[11px] font-bold text-black/95 hover:bg-black/5 hover:text-black tracking-wider transition-colors cursor-pointer"
                              >
                                <div className="flex items-center space-x-2">
                                  <Database className="w-3.5 h-3.5" />
                                  <span>Admin Panel</span>
                                </div>
                              </button>
                            )}
                            <button
                              onClick={() => { setIsProfileDropdownOpen(false); logout(); router.push('/'); }}
                              className="w-full text-left flex items-center space-x-2 px-4 py-2.5 attiz-mono text-[11px] font-bold text-red-600 hover:bg-red-50 hover:text-red-700 tracking-wider transition-colors cursor-pointer"
                            >
                              <LogOut className="w-3.5 h-3.5" />
                              <span>Sign Out</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <Link
                      href="/login"
                      prefetch={true}
                      onClick={() => {
                        if (pathname !== '/login') triggerRouteProgress();
                      }}
                      className="text-black/95 hover:text-black hover:bg-black/5 transition-all duration-200 p-1.5 cursor-pointer flex items-center justify-center"
                      title="Sign In"
                      aria-label="Sign In"
                    >
                      <User className="w-4.5 h-4.5" />
                    </Link>
                  )}
                </div>

                {/* Cart */}
                <button
                  onClick={() => setIsCartOpen(true)}
                  className="relative text-black/95 hover:text-black hover:bg-black/5 transition-all duration-200 p-1.5 cursor-pointer"
                  title="Shopping Cart"
                  aria-label="Shopping Cart"
                >
                  <ShoppingBag className="w-4.5 h-4.5" />
                  {cartCount > 0 && (
                    <span className="absolute top-0 right-0 w-4 h-4 bg-[#E63B2E] border border-black rounded-full text-[8px] font-bold text-white flex items-center justify-center">
                      {cartCount}
                    </span>
                  )}
                </button>
              </div>
            </div>

          </div>
        </div>
      </header>

      {/* ── MOBILE ACCOUNT & PREFERENCES PAGE VIEW OVERLAY (Dedicated Mobile Screen) ── */}
      {isMobileProfileOpen && (
        <div className="lg:hidden fixed top-[56px] left-0 right-0 bottom-[56px] z-[9980] bg-[#FAF8F5] flex flex-col animate-in fade-in slide-in-from-bottom-4 duration-200">
          {/* Main Scrollable Account & Preferences Content */}
          <div className="flex-1 overflow-y-auto overscroll-contain p-4 space-y-4 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
            {user ? (
              <div className="space-y-4 max-w-md mx-auto">
                {/* User Branded Profile Card */}
                <div className="p-4 bg-[#111111] border-2 border-black shadow-[4px_4px_0_0_#FFCB05] flex items-center space-x-3.5">
                  <div className="w-12 h-12 bg-[#FFCB05] border-2 border-black flex items-center justify-center shrink-0">
                    <span className="attiz-display text-xl font-bold text-black">
                      {user.first_name?.[0]?.toUpperCase() ?? 'U'}
                    </span>
                  </div>
                  <div className="min-w-0 grow">
                    <p className="attiz-display text-base tracking-wider text-white truncate">
                      {user.first_name} {user.last_name}
                    </p>
                    {user.email && (
                      <p className="attiz-mono text-xs text-white/70 truncate mt-0.5">
                        {user.email}
                      </p>
                    )}
                  </div>
                </div>

                {/* Account Navigation Grid */}
                <div className="divide-y divide-black/10 border-2 border-black bg-white shadow-[4px_4px_0_0_#111111]">
                  <button
                    onClick={handleNavigateOrders}
                    className="w-full flex items-center justify-between px-4 py-3.5 attiz-mono text-xs font-bold tracking-wider text-black/85 hover:bg-black/5 hover:text-black transition-colors cursor-pointer uppercase text-left"
                  >
                    <div className="flex items-center gap-3.5">
                      <ClipboardList className="w-4.5 h-4.5 shrink-0 text-black/60" />
                      <span>My Orders</span>
                    </div>
                    <ChevronRight className="w-4 h-4 text-black/40" />
                  </button>

                  <button
                    onClick={handleNavigateWishlist}
                    className="w-full flex items-center justify-between px-4 py-3.5 attiz-mono text-xs font-bold tracking-wider text-black/85 hover:bg-black/5 hover:text-black transition-colors cursor-pointer uppercase text-left"
                  >
                    <div className="flex items-center gap-3.5">
                      <Heart className="w-4.5 h-4.5 shrink-0 text-[#E63B2E]" />
                      <span>My Wishlist</span>
                    </div>
                    <div className="flex items-center gap-2">
                      {wishlistItems.length > 0 && (
                        <span className="bg-[#E63B2E] text-white text-[10px] px-2 py-0.5 rounded-full font-mono font-bold">
                          {wishlistItems.length}
                        </span>
                      )}
                      <ChevronRight className="w-4 h-4 text-black/40" />
                    </div>
                  </button>

                  {user.role === 'admin' && (
                    <button
                      onClick={handleNavigateAdmin}
                      className="w-full flex items-center justify-between px-4 py-3.5 attiz-mono text-xs font-bold tracking-wider text-black/95 hover:bg-black/5 hover:text-black transition-colors cursor-pointer uppercase text-left"
                    >
                      <div className="flex items-center gap-3.5">
                        <Database className="w-4.5 h-4.5 shrink-0 text-black/60" />
                        <span>Admin Panel</span>
                      </div>
                      <ChevronRight className="w-4 h-4 text-black/40" />
                    </button>
                  )}

                  <button
                    onClick={() => { setIsMobileProfileOpen(false); logout().then(() => router.push('/')); }}
                    className="w-full flex items-center justify-between px-4 py-3.5 attiz-mono text-xs font-bold tracking-wider text-[#E63B2E] hover:bg-red-50 transition-colors cursor-pointer uppercase text-left"
                  >
                    <div className="flex items-center gap-3.5">
                      <LogOut className="w-4.5 h-4.5 shrink-0" />
                      <span>Sign Out</span>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#E63B2E]/50" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4 max-w-md mx-auto pt-4">
                <p className="attiz-mono text-xs text-black/70 font-semibold tracking-wider text-center">
                  Sign in to manage your orders, wishlist, and profile preferences.
                </p>
                <div className="grid grid-cols-1 gap-3">
                  <Link
                    href="/login"
                    prefetch={true}
                    onClick={() => {
                      if (pathname !== '/login') triggerRouteProgress();
                      setIsMobileProfileOpen(false);
                    }}
                    className="w-full py-3.5 border-2 border-black bg-white text-black attiz-mono text-xs font-bold tracking-widest uppercase shadow-[4px_4px_0_0_#111111] hover:bg-black hover:text-white transition-all text-center block"
                  >
                    Sign In
                  </Link>
                  <Link
                    href="/signup"
                    prefetch={true}
                    onClick={() => {
                      if (pathname !== '/signup') triggerRouteProgress();
                      setIsMobileProfileOpen(false);
                    }}
                    className="w-full py-3.5 border-2 border-black bg-black text-[#FFCB05] attiz-mono text-xs font-bold tracking-widest uppercase shadow-[4px_4px_0_0_#E63B2E] hover:bg-white hover:text-black transition-all text-center block"
                  >
                    Sign Up
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── MOBILE BOTTOM NAVIGATION BAR (Home, Collections, Orders, Cart, Account) ── */}
      <nav className="fixed bottom-0 left-0 right-0 z-[9990] md:hidden bg-[#FAF8F5] border-t-2 border-black shadow-[0_-4px_16px_rgba(0,0,0,0.12)] px-2 py-1.5 flex items-center justify-around">
        {/* 1. Home */}
        <button
          onClick={() => {
            setActiveBottomNavTab('home');
            setIsCartOpen(false);
            setIsCollectionsOpen(false);
            setIsSearchOpen(false);
            setIsMobileProfileOpen(false);
            if (pathname === '/' && typeof window !== 'undefined' && !window.location.search) {
              window.scrollTo({ top: 0, behavior: 'smooth' });
            } else {
              router.push('/');
              if (typeof window !== 'undefined') {
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }
            }
          }}
          className={`flex flex-col items-center justify-center py-1 px-2.5 rounded transition-all cursor-pointer ${activeBottomNavTab === 'home' || (!activeBottomNavTab && pathname === '/' && !isCollectionsOpen && !isSearchOpen && !isMobileProfileOpen && !isCartOpen)
              ? 'text-[#E63B2E] font-black scale-105'
              : 'text-black/75 hover:text-black font-bold'
            }`}
        >
          <Home className="w-5 h-5 stroke-[2]" />
          <span className="attiz-mono text-[9px] uppercase tracking-wider mt-0.5 font-extrabold">Home</span>
        </button>

        {/* 2. Collections (Opens Parent Category Cards Page) */}
        <button
          onClick={() => {
            setActiveBottomNavTab('collections');
            setIsCartOpen(false);
            setIsSearchOpen(false);
            setIsMobileProfileOpen(false);
            setIsCollectionsOpen(true);
          }}
          className={`flex flex-col items-center justify-center py-1 px-2.5 rounded transition-all cursor-pointer ${isCollectionsOpen || (activeBottomNavTab === 'collections' && !isCartOpen && !isSearchOpen && !isMobileProfileOpen)
              ? 'text-[#E63B2E] font-black scale-105'
              : 'text-black/75 hover:text-black font-bold'
            }`}
        >
          <LayoutGrid className="w-5 h-5 stroke-[2]" />
          <span className="attiz-mono text-[9px] uppercase tracking-wider mt-0.5 font-extrabold">Collections</span>
        </button>

        {/* 3. Search */}
        <button
          onClick={() => {
            setActiveBottomNavTab('search');
            setIsCartOpen(false);
            setIsCollectionsOpen(false);
            setIsMobileProfileOpen(false);
            setIsSearchOpen(true);
          }}
          className={`flex flex-col items-center justify-center py-1 px-2.5 rounded transition-all cursor-pointer ${isSearchOpen || (activeBottomNavTab === 'search' && !isCartOpen && !isCollectionsOpen && !isMobileProfileOpen)
              ? 'text-[#E63B2E] font-black scale-105'
              : 'text-black/75 hover:text-black font-bold'
            }`}
        >
          <Search className="w-5 h-5 stroke-[2]" />
          <span className="attiz-mono text-[9px] uppercase tracking-wider mt-0.5 font-extrabold">Search</span>
        </button>

        {/* 4. Cart */}
        <button
          onClick={() => {
            setActiveBottomNavTab('cart');
            setIsCollectionsOpen(false);
            setIsMobileProfileOpen(false);
            setIsSearchOpen(false);
            setIsCartOpen(true);
          }}
          className={`flex flex-col items-center justify-center py-1 px-2.5 rounded transition-all relative cursor-pointer ${isCartOpen || activeBottomNavTab === 'cart' || (pathname === '/cart' && !isSearchOpen && !isCollectionsOpen && !isMobileProfileOpen)
              ? 'text-[#E63B2E] font-black scale-105'
              : 'text-black/75 hover:text-black font-bold'
            }`}
        >
          <div className="relative">
            <ShoppingBag className="w-5 h-5 stroke-[2]" />
            {cartCount > 0 && (
              <span className="absolute -top-1.5 -right-2.5 w-4 h-4 bg-[#E63B2E] text-white border border-black rounded-full text-[9px] font-black attiz-mono flex items-center justify-center shadow-[1px_1px_0_0_#000]">
                {cartCount}
              </span>
            )}
          </div>
          <span className="attiz-mono text-[9px] uppercase tracking-wider mt-0.5 font-extrabold">Cart</span>
        </button>

        {/* 5. Account */}
        {user ? (
          <button
            onClick={() => {
              setActiveBottomNavTab('account');
              setIsCartOpen(false);
              setIsCollectionsOpen(false);
              setIsSearchOpen(false);
              setIsMobileProfileOpen(true);
            }}
            className={`flex flex-col items-center justify-center py-1 px-2.5 rounded transition-all cursor-pointer ${isMobileProfileOpen || (activeBottomNavTab === 'account' && !isCartOpen && !isSearchOpen && !isCollectionsOpen)
                ? 'text-[#E63B2E] font-black scale-105'
                : 'text-black/75 hover:text-black font-bold'
              }`}
          >
            <User className="w-5 h-5 stroke-[2]" />
            <span className="attiz-mono text-[9px] uppercase tracking-wider mt-0.5 font-extrabold">Account</span>
          </button>
        ) : (
          <Link
            href="/login"
            onClick={() => {
              setActiveBottomNavTab('account');
              setIsCartOpen(false);
              setIsCollectionsOpen(false);
              setIsSearchOpen(false);
              setIsMobileProfileOpen(false);
            }}
            className={`flex flex-col items-center justify-center py-1 px-2.5 rounded transition-all cursor-pointer ${pathname === '/login' && !isSearchOpen && !isCollectionsOpen && !isCartOpen
                ? 'text-[#E63B2E] font-black scale-105'
                : 'text-black/75 hover:text-black font-bold'
              }`}
          >
            <User className="w-5 h-5 stroke-[2]" />
            <span className="attiz-mono text-[9px] uppercase tracking-wider mt-0.5 font-extrabold">Account</span>
          </Link>
        )}
      </nav>

      {/* ── SEARCH OVERLAY (Lazy-loaded Separate Component) ── */}
      {isSearchOpen && (
        <SearchOverlay
          onClose={() => {
            setIsSearchOpen(false);
            setActiveBottomNavTab(null);
          }}
        />
      )}

      {/* ── MOBILE COLLECTIONS PAGE MODAL (Aesthetic 2 Per Row Cards) ── */}
      {isCollectionsOpen && (
        <div className="fixed top-[56px] left-0 right-0 bottom-[56px] lg:top-20 z-[9980] bg-[#FAF8F5] flex flex-col animate-in fade-in slide-in-from-bottom-4 duration-200">

          {/* Scrollable Categories Grid */}
          <div className="flex-1 overflow-y-auto overscroll-contain p-3.5 space-y-4 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
            {/* View All Products Action Banner */}
            <button
              onClick={() => {
                setIsCollectionsOpen(false);
                triggerRouteProgress('/collections');
                router.push('/collections');
              }}
              className="w-full py-3 px-4 bg-[#FFCB05] border-2 border-black text-black attiz-mono text-xs font-black uppercase tracking-widest shadow-[3px_3px_0_0_#111111] hover:bg-black hover:text-[#FFCB05] transition-all flex items-center justify-between cursor-pointer"
            >
              <span>View Full Catalog Grid</span>
              <ChevronRight className="w-4 h-4" />
            </button>

            <div className="flex items-center justify-between px-1">
              <span className="attiz-mono text-[10px] font-bold text-black/60 uppercase tracking-widest">
                Main Collections ({parentCategories.length})
              </span>
              <span className="attiz-mono text-[9px] font-bold text-[#E63B2E] uppercase">
                Tap to view
              </span>
            </div>

            {/* Aesthetic 2-Per-Row Category Grid */}
            <div className="grid grid-cols-2 gap-2.5">
              {parentCategories.map((parent) => {
                const cardImage = collectionImages[parent.id];
                return (
                  <div
                    key={parent.id}
                    onClick={() => {
                      const target = getCollectionHref(parent);
                      setIsCollectionsOpen(false);
                      triggerRouteProgress(target);
                      router.push(target);
                    }}
                    className="bg-white border-2 border-black shadow-[2px_2px_0_0_#111111] hover:shadow-[4px_4px_0_0_#E63B2E] hover:border-black transition-all cursor-pointer flex flex-col group relative overflow-hidden"
                  >
                    {/* Collection Image Preview */}
                    <div className="relative w-full aspect-[5/4] bg-[#FAF8F5] border-b-2 border-black overflow-hidden">
                      {cardImage ? (
                        <SafeImage
                          src={cardImage}
                          alt={parent.name}
                          fill
                          sizes="(max-width: 768px) 45vw, 200px"
                          showHoverEffect={false}
                          className="object-cover object-top group-hover:scale-105 transition-transform duration-300"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <LayoutGrid className="w-6 h-6 text-black/40" />
                        </div>
                      )}
                    </div>

                    {/* Compact Title & Arrow Row */}
                    <div className="px-2.5 py-1.5 flex items-center justify-between gap-1.5">
                      <h3 className="attiz-mono text-[11px] font-black uppercase text-black group-hover:text-[#E63B2E] transition-colors leading-tight line-clamp-1">
                        {parent.name}
                      </h3>
                      <div className="w-4 h-4 shrink-0 bg-black text-[#FFCB05] group-hover:bg-[#E63B2E] group-hover:text-white flex items-center justify-center transition-colors">
                        <ChevronRight className="w-2.5 h-2.5" />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Quick Sub-Categories Section */}
            {categories.some(c => c.parent_id) && (
              <div className="pt-2 space-y-2">
                <span className="attiz-mono text-[10px] font-bold text-black/60 uppercase tracking-widest block px-1">
                  Popular Sub-Categories
                </span>
                <div className="flex flex-wrap gap-1.5 bg-white border-2 border-black p-3 shadow-[3px_3px_0_0_#111111]">
                  {categories
                    .filter((c) => c.parent_id)
                    .map((sub) => (
                      <button
                        key={sub.id}
                        onClick={() => {
                          const target = getCollectionHref(sub);
                          setIsCollectionsOpen(false);
                          triggerRouteProgress(target);
                          router.push(target);
                        }}
                        className="py-1 px-2.5 bg-[#FAF8F5] border border-black/20 hover:border-black hover:bg-black hover:text-[#FFCB05] text-black attiz-mono text-[10px] font-bold uppercase tracking-wider transition-colors cursor-pointer"
                      >
                        {sub.name}
                      </button>
                    ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
