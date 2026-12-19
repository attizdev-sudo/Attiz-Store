'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowRight,
  Check,
  Loader2,
  RotateCcw,
  ShieldCheck,
  Truck,
  Headphones,
} from 'lucide-react';
import { useStore } from '@/context/StoreContext';
import { getCategoryHref } from '@/lib/collection-paths';

const fallbackShopLinks = [
  { name: 'All Collections', href: '/collections' },
  { name: 'New Arrivals', href: '/collections' },
];

const policyLinks = [
  { name: 'About Us', href: '/about' },
  { name: 'Terms & Conditions', href: '/terms' },
  { name: 'Privacy Policy', href: '/privacy-policy' },
  { name: 'Shipping Policy', href: '/shipping-delivery' },
  { name: 'Returns & Exchanges', href: '/refund-return' },
  { name: 'Sitemap', href: '/sitemap.xml' },
];

const helpLinks = [
  { name: 'My Account', href: '/login' },
  { name: 'My Orders', href: '/orders' },
  { name: 'Wishlist', href: '/wishlist' },
  { name: 'Shopping Cart', href: '/cart' },
  { name: 'Contact Us', href: '/contact' },
];

const assurances = [
  {
    title: 'Free Returns',
    desc: 'Easy 7-day exchanges',
    icon: RotateCcw,
  },
  {
    title: 'Safe Payment',
    desc: 'Encrypted checkout',
    icon: ShieldCheck,
  },
  {
    title: 'Free Shipping',
    desc: 'Pan-India delivery',
    icon: Truck,
  },
  {
    title: 'Client Support',
    desc: 'Mon–Sat · 10 AM–7 PM',
    icon: Headphones,
  },
];

export default function Footer() {
  const { categories } = useStore();
  const [email, setEmail] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const activeCategories = (categories || []).filter((c) => c.is_active !== false);
  const parentCategories = activeCategories.filter((c) => !c.parent_id).slice(0, 6);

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

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed || isSubmitting) return;

    setErrorMsg(null);
    setIsSubmitting(true);
    try {
      const res = await fetch('/api/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: trimmed }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(json?.error || 'Could not subscribe right now.');
        return;
      }
      setIsSubscribed(true);
      setEmail('');
      setTimeout(() => setIsSubscribed(false), 6000);
    } catch {
      setErrorMsg('Network error. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <footer className="bg-[#111111] text-[#FAF8F5] border-t border-black/15 pb-20 md:pb-0">
      {/* Compact Assurances Bar */}
      <div className="border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-y-4 gap-x-4 lg:gap-0 lg:divide-x lg:divide-white/10">
            {assurances.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="flex items-center gap-3 lg:px-6 first:lg:pl-0 last:lg:pr-0"
                >
                  <div className="w-8 h-8 border border-white/15 flex items-center justify-center shrink-0 text-[#FAF8F5]/85">
                    <Icon className="w-3.5 h-3.5 stroke-[1.5]" />
                  </div>
                  <div className="min-w-0">
                    <p className="attiz-mono text-[10px] font-bold tracking-[0.15em] text-[#FAF8F5] uppercase leading-tight">
                      {item.title}
                    </p>
                    <p className="attiz-body text-[11px] text-[#FAF8F5]/60 font-light leading-tight mt-0.5 truncate">
                      {item.desc}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Main 5-Column Footer Grid */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-11">
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-12 gap-y-8 gap-x-6 lg:gap-0">
          {/* Col 1: Brand, Private List Newsletter & Socials */}
          <div className="col-span-2 md:col-span-3 lg:col-span-4 lg:pr-8 lg:border-r lg:border-white/10 space-y-4">
            <div>
              <Link href="/" className="inline-block">
                <Image
                  src="/ATTIZ.png"
                  alt="ATTIZ Logo"
                  width={120}
                  height={48}
                  style={{ width: 'auto', height: '2.25rem', aspectRatio: '120 / 48' }}
                  className="object-contain"
                />
              </Link>
              <span className="attiz-mono text-[9px] tracking-[0.25em] text-[#FAF8F5]/75 uppercase block mt-1.5">
                Tiruppur · Heavy-GSM Streetwear
              </span>
            </div>

            <p className="attiz-body text-xs text-[#FAF8F5]/70 font-light leading-relaxed max-w-xs">
              Elevated silhouettes and heavyweight combed cotton crafted for everyday wear. Join our private list for drop access.
            </p>

            {/* Compact Newsletter Form */}
            <form onSubmit={handleSubscribe} className="max-w-xs">
              {isSubscribed ? (
                <div className="h-9 px-3 border border-white/25 bg-white/10 flex items-center gap-2 attiz-mono text-[10px] font-bold tracking-wider uppercase text-[#FFCB05]">
                  <Check className="w-3.5 h-3.5 shrink-0" />
                  <span>You&apos;re on the list</span>
                </div>
              ) : (
                <div className="flex items-center border border-white/20 bg-white/[0.04] focus-within:border-white/60 transition-colors">
                  <input
                    type="email"
                    required
                    disabled={isSubmitting}
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (errorMsg) setErrorMsg(null);
                    }}
                    placeholder="Email for early drops"
                    aria-label="Email for newsletter"
                    className="w-full h-9 px-3 bg-transparent text-xs text-[#FAF8F5] placeholder-[#FAF8F5]/40 outline-none border-none"
                  />
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    aria-label="Subscribe"
                    className="h-9 px-3.5 bg-[#FAF8F5] hover:bg-[#FFCB05] text-[#111111] transition-colors flex items-center justify-center cursor-pointer shrink-0 disabled:opacity-60"
                  >
                    {isSubmitting ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <ArrowRight className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              )}
              {errorMsg && (
                <p className="mt-1.5 text-[10px] text-red-400">{errorMsg}</p>
              )}
            </form>

            {/* Social Icons */}
            <div className="flex items-center gap-2 pt-1">
              <a
                href="https://www.facebook.com/share/1DNbmUgxkS/"
                target="_blank"
                rel="noopener noreferrer"
                className="w-8 h-8 border border-white/20 flex items-center justify-center text-[#FAF8F5]/80 hover:text-[#111111] hover:bg-[#FAF8F5] hover:border-[#FAF8F5] transition-colors"
                aria-label="Facebook"
              >
                <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                  <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
                </svg>
              </a>
              <a
                href="https://www.instagram.com/p/DZInjhrzx2S/?utm_source=ig_web_copy_link&igsh=MzRlODBiNWFlZA=="
                target="_blank"
                rel="noopener noreferrer"
                className="w-8 h-8 border border-white/20 flex items-center justify-center text-[#FAF8F5]/80 hover:text-[#111111] hover:bg-[#FAF8F5] hover:border-[#FAF8F5] transition-colors"
                aria-label="Instagram"
              >
                <svg className="w-3.5 h-3.5 stroke-[1.5] fill-none" viewBox="0 0 24 24" stroke="currentColor">
                  <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
                  <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                  <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
                </svg>
              </a>
              <a
                href="https://x.com/Attizofficial"
                target="_blank"
                rel="noopener noreferrer"
                className="w-8 h-8 border border-white/20 flex items-center justify-center text-[#FAF8F5]/80 hover:text-[#111111] hover:bg-[#FAF8F5] hover:border-[#FAF8F5] transition-colors"
                aria-label="X"
              >
                <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                  <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                </svg>
              </a>
              <a
                href="https://www.linkedin.com/company/attiz/"
                target="_blank"
                rel="noopener noreferrer"
                className="w-8 h-8 border border-white/20 flex items-center justify-center text-[#FAF8F5]/80 hover:text-[#111111] hover:bg-[#FAF8F5] hover:border-[#FAF8F5] transition-colors"
                aria-label="LinkedIn"
              >
                <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                  <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0z" />
                </svg>
              </a>
            </div>
          </div>

          {/* Col 2: Collections */}
          <div className="col-span-1 lg:col-span-2 lg:px-6 lg:border-r lg:border-white/10">
            <h2 className="attiz-mono text-[10px] font-bold tracking-[0.2em] text-[#FAF8F5]/75 uppercase pb-2.5 mb-3 border-b border-white/10">
              Collections
            </h2>
            <ul className="space-y-2">
              {shopLinks.map((link) => (
                <li key={link.name}>
                  <Link
                    href={link.href}
                    className="attiz-body text-xs text-[#FAF8F5]/85 hover:text-[#FFCB05] transition-colors block truncate"
                  >
                    {link.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Col 3: Quick Links */}
          <div className="col-span-1 lg:col-span-2 lg:px-6 lg:border-r lg:border-white/10">
            <h2 className="attiz-mono text-[10px] font-bold tracking-[0.2em] text-[#FAF8F5]/75 uppercase pb-2.5 mb-3 border-b border-white/10">
              Quick Links
            </h2>
            <ul className="space-y-2">
              {policyLinks.map((link) => (
                <li key={link.name}>
                  <Link
                    href={link.href}
                    className="attiz-body text-xs text-[#FAF8F5]/85 hover:text-[#FFCB05] transition-colors block"
                  >
                    {link.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Col 4: Help */}
          <div className="col-span-1 lg:col-span-2 lg:px-6 lg:border-r lg:border-white/10">
            <h2 className="attiz-mono text-[10px] font-bold tracking-[0.2em] text-[#FAF8F5]/75 uppercase pb-2.5 mb-3 border-b border-white/10">
              Help
            </h2>
            <ul className="space-y-2">
              {helpLinks.map((link) => (
                <li key={link.name}>
                  <Link
                    href={link.href}
                    className="attiz-body text-xs text-[#FAF8F5]/85 hover:text-[#FFCB05] transition-colors block"
                  >
                    {link.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Col 5: Support & Return Address */}
          <div className="col-span-1 md:col-span-1 lg:col-span-2 lg:pl-6 space-y-4">
            <div>
              <h2 className="attiz-mono text-[10px] font-bold tracking-[0.2em] text-[#FAF8F5]/75 uppercase pb-2.5 mb-3 border-b border-white/10">
                Support
              </h2>
              <div className="space-y-1.5 attiz-body text-xs text-[#FAF8F5]/85">
                <p className="text-[11px] text-[#FAF8F5]/60">Mon–Sat · 10 AM – 7 PM IST</p>
                <a
                  href="mailto:support@attiz.in"
                  className="block hover:text-[#FFCB05] transition-colors break-all"
                >
                  support@attiz.in
                </a>
                <a
                  href="tel:+917845351604"
                  className="block hover:text-[#FFCB05] transition-colors"
                >
                  +91 7845351604
                </a>
              </div>
            </div>

            <div className="pt-2 border-t border-white/10">
              <span className="attiz-mono text-[9px] font-bold tracking-[0.2em] text-[#FAF8F5]/75 uppercase block mb-1.5">
                Studio / Return Address
              </span>
              <p className="attiz-body text-[11px] text-[#FAF8F5]/65 leading-relaxed font-light">
                30/1, Needhiammal Nagar 1st St, PN Rd, Tiruppur, Tamil Nadu – 641602
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Copyright & Payment Strip */}
      <div className="border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row items-center justify-between gap-3">
          <p className="attiz-mono text-[10px] tracking-[0.18em] text-[#FAF8F5]/75 uppercase text-center sm:text-left">
            © 2026 ATTIZ®. All rights reserved.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-1.5">
            <div className="h-6 px-2.5 bg-white border border-white/20 flex items-center justify-center">
              <svg className="h-2.5 w-auto" viewBox="0 0 122.88 26.53" xmlns="http://www.w3.org/2000/svg">
                <polygon fill="#072654" points="11.19,9.03 7.94,21.47 0,21.47 1.61,15.35 11.19,9.03" />
                <path fill="#072654" d="M28.09,5.08C29.95,5.09,31.26,5.5,32,6.33s0.92,2.01,0.51,3.56c-0.27,1.06-0.82,2.03-1.59,2.8 c-0.8,0.8-1.78,1.38-2.87,1.68c0.83,0.19,1.34,0.78,1.5,1.79l0.03,0.22l0.6,5.09h-3.7l-0.62-5.48c-0.01-0.18-0.06-0.36-0.15-0.52 c-0.09-0.16-0.22-0.29-0.37-0.39c-0.31-0.16-0.65-0.24-1-0.25h-0.21h-2.28l-1.74,6.63h-3.46l4.3-16.38H28.09L28.09,5.08z M122.88,9.37l-4.4,6.34l-5.19,7.52l-0.04,0.04l-1.16,1.68l-0.04,0.06L112,25.09l-1,1.44h-3.44l4.02-5.67l-1.82-11.09h3.57 l0.9,7.23l4.36-6.19l0.06-0.09l0.07-0.1l0.07-0.09l0.54-1.15H122.88L122.88,9.37z M92.4,10.25c0.66,0.56,1.09,1.33,1.24,2.19 c0.18,1.07,0.1,2.18-0.21,3.22c-0.29,1.15-0.78,2.23-1.46,3.19c-0.62,0.88-1.42,1.61-2.35,2.13c-0.88,0.48-1.85,0.73-2.85,0.73 c-0.71,0.03-1.41-0.15-2.02-0.51c-0.47-0.28-0.83-0.71-1.03-1.22l-0.06-0.2l-1.77,6.75h-3.43l3.51-13.4l0.02-0.06l0.01-0.06 l0.86-3.25h3.35l-0.57,1.88l-0.01,0.08c0.49-0.7,1.15-1.27,1.91-1.64c0.76-0.4,1.6-0.6,2.45-0.6C90.84,9.43,91.7,9.71,92.4,10.25 L92.4,10.25z M88.26,12.11c-0.4-0.01-0.8,0.07-1.18,0.22c-0.37,0.15-0.71,0.38-1,0.66c-0.68,0.7-1.15,1.59-1.36,2.54 c-0.3,1.11-0.28,1.95,0.02,2.53c0.3,0.58,0.87,0.88,1.72,0.88c0.81,0.02,1.59-0.29,2.18-0.86c0.66-0.69,1.12-1.55,1.33-2.49 c0.29-1.09,0.27-1.96-0.03-2.57S89.08,12.11,88.26,12.11L88.26,12.11z M103.66,9.99c0.46,0.29,0.82,0.72,1.02,1.23l0.07,0.19 l0.44-1.66h3.36l-3.08,11.7h-3.37l0.45-1.73c-0.51,0.61-1.15,1.09-1.87,1.42c-0.7,0.32-1.45,0.49-2.21,0.49 c-0.88,0.04-1.76-0.21-2.48-0.74c-0.66-0.52-1.1-1.28-1.24-2.11c-0.18-1.06-0.12-2.14,0.19-3.17c0.3-1.15,0.8-2.24,1.49-3.21 c0.63-0.89,1.44-1.64,2.38-2.18c0.86-0.5,1.84-0.77,2.83-0.77C102.36,9.43,103.06,9.61,103.66,9.99L103.66,9.99z M101.92,12.14 c-0.41,0-0.82,0.08-1.19,0.24c-0.38,0.16-0.72,0.39-1.01,0.68c-0.67,0.71-1.15,1.59-1.36,2.55c-0.28,1.08-0.28,1.9,0.04,2.49 c0.31,0.59,0.89,0.87,1.75,0.87c0.4,0.01,0.8-0.07,1.18-0.22s0.71-0.38,1-0.66c0.59-0.63,1.02-1.38,1.26-2.22l0.08-0.31 c0.3-1.11,0.29-1.96-0.03-2.53C103.33,12.44,102.76,12.14,101.92,12.14L101.92,12.14z M81.13,9.63l0.22,0.09l-0.86,3.19 c-0.49-0.26-1.03-0.39-1.57-0.39c-0.82-0.03-1.62,0.24-2.27,0.75c-0.56,0.48-0.97,1.12-1.18,1.82l-0.07,0.27l-1.6,6.11h-3.42 l3.1-11.7h3.37l-0.44,1.72c0.42-0.58,0.96-1.05,1.57-1.4c0.68-0.39,1.44-0.59,2.22-0.59C80.51,9.48,80.83,9.52,81.13,9.63 L81.13,9.63z M68.5,10.19c0.76,0.48,1.31,1.24,1.52,2.12c0.25,1.06,0.21,2.18-0.11,3.22c-0.3,1.18-0.83,2.28-1.58,3.22 c-0.71,0.91-1.61,1.63-2.64,2.12c-1.05,0.49-2.19,0.74-3.35,0.73c-1.22,0-2.22-0.24-3-0.73c-0.77-0.48-1.32-1.24-1.54-2.12 c-0.24-1.06-0.2-2.18,0.11-3.22c0.3-1.17,0.83-2.27,1.58-3.22c0.71-0.9,1.62-1.63,2.66-2.12c1.06-0.49,2.22-0.75,3.39-0.73 C66.57,9.41,67.6,9.67,68.5,10.19L68.5,10.19z M64.84,12.1c-0.81-0.01-1.59,0.3-2.18,0.86c-0.61,0.58-1.07,1.43-1.36,2.57 c-0.6,2.29-0.02,3.43,1.74,3.43c0.8,0.02,1.57-0.29,2.15-0.85c0.6-0.57,1.04-1.43,1.34-2.58c0.3-1.13,0.31-1.98,0.01-2.57 C66.25,12.37,65.68,12.1,64.84,12.1L64.84,12.1z M57.89,9.76l-0.6,2.32l-7.55,6.67h6.06l-0.72,2.73H45.05l0.63-2.41l7.43-6.57 h-5.65l0.72-2.73H57.89L57.89,9.76z M40.96,9.99c0.46,0.29,0.82,0.72,1.02,1.23l0.07,0.19l0.44-1.66h3.37l-3.07,11.7h-3.37 l0.45-1.73c-0.51,0.6-1.14,1.08-1.85,1.41s-1.48,0.5-2.27,0.5c-0.88,0.04-1.74-0.22-2.45-0.74c-0.66-0.52-1.1-1.28-1.24-2.11 c-0.18-1.06-0.12-2.14,0.19-3.17c0.29-1.15,0.8-2.24,1.49-3.21c0.63-0.89,1.44-1.64,2.37-2.18c0.86-0.5,1.84-0.76,2.83-0.76 C39.66,9.44,40.36,9.62,40.96,9.99L40.96,9.99z M39.23,12.14c-0.41,0-0.81,0.08-1.19,0.24c-0.38,0.16-0.72,0.39-1.01,0.68 c-0.68,0.71-1.15,1.59-1.36,2.55c-0.28,1.08-0.27,1.9,0.04,2.49c0.31,0.59,0.89,0.87,1.75,0.87c0.4,0.01,0.8-0.07,1.18-0.22 c0.37-0.15,0.72-0.38,1-0.66c0.59-0.62,1.03-1.38,1.26-2.22l0.08-0.31c0.29-1.11,0.26-1.94-0.03-2.53 C40.64,12.44,40.06,12.14,39.23,12.14L39.23,12.14z M26.85,7.81h-3.21l-1.13,4.28h3.21c1.01,0,1.81-0.17,2.35-0.52 c0.57-0.37,0.98-0.95,1.13-1.63c0.2-0.72,0.11-1.27-0.27-1.62C28.55,7.99,27.86,7.81,26.85,7.81L26.85,7.81z" />
                <polygon fill="#3395FF" points="18.4,0 12.76,21.47 8.89,21.47 12.7,6.93 6.86,10.78 7.9,6.95 18.4,0" />
              </svg>
            </div>
            <div className="h-6 px-2.5 bg-white border border-white/20 flex items-center justify-center">
              <span className="font-extrabold italic text-[11px] tracking-wider text-[#1A1F71]">VISA</span>
            </div>
            <div className="h-6 px-2.5 bg-white border border-white/20 flex items-center justify-center gap-1">
              <div className="flex items-center -space-x-1">
                <div className="w-2.5 h-2.5 rounded-full bg-[#EB001B]" />
                <div className="w-2.5 h-2.5 rounded-full bg-[#F79E1B] opacity-90" />
              </div>
              <span className="attiz-mono text-[8.5px] font-bold tracking-tight text-black">mastercard</span>
            </div>
            <div className="h-6 px-2.5 bg-white border border-white/20 flex items-center justify-center">
              <span className="attiz-mono text-[9.5px] font-black tracking-widest text-[#0F8A5F]">UPI</span>
            </div>
            <div className="h-6 px-2.5 bg-white border border-white/20 flex items-center justify-center">
              <span className="attiz-mono text-[9.5px] font-extrabold text-[#004B87] uppercase tracking-wider">RuPay</span>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
