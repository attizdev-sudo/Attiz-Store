'use client';

import React from 'react';
import Link from 'next/link';
import { useStore } from '@/context/StoreContext';
import { getCategoryHref } from '@/lib/collection-paths';

const fallbackShopLinks = [
  { name: 'All Collections', href: '/collections' },
  { name: 'Shop All Drops', href: '/?parent=All+Collections#catalog-grid' },
  { name: 'New Arrivals', href: '/#catalog-grid' },
];

const policyLinks = [
  { name: 'ABOUT US', href: '/about' },
  { name: 'CONTACT US', href: '/contact' },
  { name: 'TERMS & CONDITIONS', href: '/terms' },
  { name: 'PRIVACY POLICY', href: '/privacy-policy' },
  { name: 'REFUND & RETURN POLICY', href: '/refund-return' },
  { name: 'SHIPPING & DELIVERY POLICY', href: '/shipping-delivery' },
  { name: 'CANCELLATION & RETURN POLICY', href: '/refund-return' },
];

export default function Footer() {
  const { categories } = useStore();

  const activeCategories = (categories || []).filter((c) => c.is_active !== false);
  const parentCategories = activeCategories
    .filter((c) => !c.parent_id)
    .slice(0, 6);

  const shopLinks =
    parentCategories.length > 0
      ? [
          { name: 'All Collections', href: '/collections' },
          ...parentCategories.map((cat) => ({
            name: cat.name,
            href: getCategoryHref(cat, activeCategories),
          })),
        ]
      : fallbackShopLinks;

  return (
    <footer className="bg-[#FAF8F5] border-t-2 border-black pt-6 pb-20 sm:pt-16 sm:pb-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-10 lg:gap-8 mb-6 sm:mb-16">

          {/* Shop */}
          <div>
            <h2 className="attiz-display text-xs sm:text-sm tracking-wider text-black mb-2.5 sm:mb-5 uppercase">SHOP</h2>
            <ul className="space-y-1.5 sm:space-y-3">
              {shopLinks.map((link) => (
                <li key={link.name}>
                  <Link href={link.href} className="attiz-mono text-[10px] sm:text-[12px] font-bold text-black hover:text-[#E63B2E] tracking-widest transition-colors duration-200 uppercase">
                    {link.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Connect */}
          <div>
            <h2 className="attiz-display text-xs sm:text-sm tracking-wider text-black mb-2.5 sm:mb-5 uppercase">CONNECT WITH US</h2>
            <ul className="space-y-2 sm:space-y-4">
              <li>
                <span className="block attiz-mono text-[9px] text-black/90 tracking-widest font-bold uppercase mb-0.5">Hotline</span>
                <a href="tel:+917845351604" className="attiz-mono text-[11px] sm:text-[13px] font-bold text-black hover:text-[#E63B2E] transition-colors duration-200">+91 7845351604</a>
              </li>
              <li>
                <span className="block attiz-mono text-[9px] text-black/90 tracking-widest font-bold uppercase mb-0.5">Mail</span>
                <a href="mailto:support@attiz.in" className="attiz-mono text-[10px] sm:text-[12px] font-bold text-black hover:text-[#E63B2E] tracking-wider transition-colors duration-200 break-all">support@attiz.in</a>
              </li>
            </ul>
          </div>

          {/* Policies */}
          <div>
            <h2 className="attiz-display text-xs sm:text-sm tracking-wider text-black mb-2.5 sm:mb-5 uppercase">POLICIES</h2>
            <ul className="space-y-1.5 sm:space-y-3">
              {policyLinks.map((link) => (
                <li key={link.name}>
                  {link.href.startsWith('/') ? (
                    <Link href={link.href} className="attiz-mono text-[10px] sm:text-[12px] font-bold text-black hover:text-[#E63B2E] tracking-widest transition-colors duration-200 uppercase">
                      {link.name}
                    </Link>
                  ) : (
                    <a href={link.href} className="attiz-mono text-[10px] sm:text-[12px] font-bold text-black hover:text-[#E63B2E] tracking-widest transition-colors duration-200 uppercase">
                      {link.name}
                    </a>
                  )}
                </li>
              ))}
            </ul>
          </div>

          {/* Social */}
          <div>
            <h2 className="attiz-display text-xs sm:text-sm tracking-wider text-black mb-2.5 sm:mb-5 uppercase">FOLLOW US</h2>
            <div className="flex items-center space-x-2.5">
              <a href="https://www.facebook.com/share/1DNbmUgxkS/" className="w-8 h-8 sm:w-9 sm:h-9 border-2 border-black flex items-center justify-center text-black bg-white hover:text-white hover:bg-[#1877F2] hover:border-[#1877F2] transition-all duration-200 shadow-[1.5px_1.5px_0_0_#111111] hover:translate-x-[0.5px] hover:translate-y-[0.5px] hover:shadow-none" aria-label="Facebook">
                <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" /></svg>
              </a>
              <a href="https://www.instagram.com/p/DZInjhrzx2S/?utm_source=ig_web_copy_link&igsh=MzRlODBiNWFlZA==" className="w-8 h-8 sm:w-9 sm:h-9 border-2 border-black flex items-center justify-center text-black bg-white hover:text-white hover:bg-[#E1306C] hover:border-[#E1306C] transition-all duration-200 shadow-[1.5px_1.5px_0_0_#111111] hover:translate-x-[0.5px] hover:translate-y-[0.5px] hover:shadow-none" aria-label="Instagram">
                <svg className="w-4 h-4 stroke-[1.5] fill-none" viewBox="0 0 24 24" stroke="currentColor"><rect x="2" y="2" width="20" height="20" rx="5" ry="5"></rect><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"></path><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"></line></svg>
              </a>
              <a href="https://x.com/Attizofficial" className="w-8 h-8 sm:w-9 sm:h-9 border-2 border-black flex items-center justify-center text-black bg-white hover:text-white hover:bg-[#1DA1F2] hover:border-[#1DA1F2] transition-all duration-200 shadow-[1.5px_1.5px_0_0_#111111] hover:translate-x-[0.5px] hover:translate-y-[0.5px] hover:shadow-none" aria-label="Twitter">
                <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" /></svg>
              </a>
              <a href="https://www.linkedin.com/company/attiz/" className="w-8 h-8 sm:w-9 sm:h-9 border-2 border-black flex items-center justify-center text-black bg-white hover:text-white hover:bg-[#0077B5] hover:border-[#0077B5] transition-all duration-200 shadow-[1.5px_1.5px_0_0_#111111] hover:translate-x-[0.5px] hover:translate-y-[0.5px] hover:shadow-none" aria-label="Linkedin">
                <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24"><path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0z" /></svg>
              </a>
            </div>
          </div>
        </div>

        <div className="border-t border-black/10 pt-4 sm:pt-8 text-center">
          <p className="attiz-mono text-[9px] sm:text-[11px] font-bold tracking-[0.25em] text-black/90 uppercase">
            © 2026, ATTIZ®. ALL RIGHTS RESERVED.
          </p>
        </div>
      </div>
    </footer>
  );
}


