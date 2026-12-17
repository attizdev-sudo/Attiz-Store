'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import Navbar from '@/app/components/Navbar';
import Footer from '@/app/components/Footer';
import CartDrawer from '@/app/components/CartDrawer';
import FloatingWidgets from '@/app/components/FloatingWidgets';
import RouteProgressBar from '@/app/components/RouteProgressBar';

export default function StoreLayoutShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isAdminPath = pathname.startsWith('/admin');
  const isCheckoutPath = pathname.startsWith('/checkout');
  const hideChrome = isAdminPath || isCheckoutPath;

  return (
    <div className="flex flex-col min-h-screen bg-[#FAF8F5]">
      <RouteProgressBar />
      {!hideChrome && <Navbar />}
      <main className="flex-grow">{children}</main>
      {!hideChrome && <Footer />}
      {!hideChrome && <CartDrawer />}
      {!hideChrome && <FloatingWidgets />}
    </div>
  );
}
