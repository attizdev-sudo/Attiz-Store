'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import { useCart } from '@/context/CartContext';
import Navbar from '@/app/components/Navbar';
import Footer from '@/app/components/Footer';
import CartDrawer from '@/app/components/CartDrawer';
import QuickAddModal from '@/app/components/QuickAddModal';
import FloatingWidgets from '@/app/components/FloatingWidgets';
import RouteProgressBar from '@/app/components/RouteProgressBar';

export default function StoreLayoutShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { isCartOpen } = useCart();
  const isAdminPath = pathname.startsWith('/admin');
  const isCheckoutPath = pathname.startsWith('/checkout');
  const hideChrome = isAdminPath || isCheckoutPath;
  const dockCartDesktop = !hideChrome && isCartOpen;

  return (
    <div
      className={`flex flex-col min-h-screen bg-[#FAF8F5] transition-[padding-right] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
        dockCartDesktop ? 'lg:pr-[380px] xl:pr-[400px]' : 'lg:pr-0'
      }`}
    >
      <RouteProgressBar />
      {!hideChrome && <Navbar />}
      <main className="flex-grow">{children}</main>
      {!hideChrome && <Footer />}
      {!hideChrome && <CartDrawer />}
      {!hideChrome && <QuickAddModal />}
      {!hideChrome && <FloatingWidgets />}
    </div>
  );
}
