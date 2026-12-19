'use client';

import React, { createContext, useState, useEffect, useContext } from 'react';
import { useAuth } from './AuthContext';
import type { CartItem, Product, ShippingDetails } from '@/lib/types';

export type { CartItem };

export interface QuickAddState {
  product: Product;
  preferredColor?: string;
}

interface CartContextValue {
  cartItems: CartItem[];
  buyNowItem: CartItem | null;
  isCartOpen: boolean;
  isHydrated: boolean;
  quickAddState: QuickAddState | null;
  setIsCartOpen: (open: boolean) => void;
  openQuickAdd: (product: Product, preferredColor?: string) => void;
  closeQuickAdd: () => void;
  addToCart: (product: CartItem, openDrawer?: boolean) => void;
  startBuyNow: (product: CartItem) => void;
  clearBuyNow: () => void;
  updateQuantity: (productId: string, selectedSize: string | undefined, quantity: number) => void;
  removeFromCart: (productId: string, selectedSize: string | undefined) => void;
  clearCart: () => void;
  checkout: (shippingDetails: ShippingDetails) => Promise<{ success: boolean; message: string }>;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const { user, sessionLoading } = useAuth();

  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [buyNowItem, setBuyNowItem] = useState<CartItem | null>(null);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isHydrated, setIsHydrated] = useState(false);
  const [quickAddState, setQuickAddState] = useState<QuickAddState | null>(null);

  const openQuickAdd = (product: Product, preferredColor?: string) => {
    setQuickAddState({ product, preferredColor });
  };

  const closeQuickAdd = () => {
    setQuickAddState(null);
  };

  // Hydrate cart items and buyNow item from storage on mount
  useEffect(() => {
    try {
      const saved = localStorage.getItem('cart_items');
      if (saved) setCartItems(JSON.parse(saved));
      const savedBuyNow = sessionStorage.getItem('buy_now_item');
      if (savedBuyNow) setBuyNowItem(JSON.parse(savedBuyNow));
    } catch { /* ignore */ }
    setIsHydrated(true);
  }, []);

  // Save cartItems to localStorage only after initial hydration
  useEffect(() => {
    if (isHydrated) {
      localStorage.setItem('cart_items', JSON.stringify(cartItems));
    }
  }, [cartItems, isHydrated]);

  const addToCart = (product: CartItem, openDrawer = true) => {
    setCartItems((prev) => {
      const existing = prev.find(
        (item) => item.id === product.id && item.selectedSize === product.selectedSize && item.color === product.color
      );
      if (existing) {
        return prev.map((item) =>
          item.id === product.id && item.selectedSize === product.selectedSize && item.color === product.color
            ? { ...item, quantity: item.quantity + (product.quantity || 1) }
            : item
        );
      }
      return [...prev, { ...product, quantity: product.quantity || 1 }];
    });
    if (openDrawer) {
      setIsCartOpen(true);
    }
  };

  const startBuyNow = (product: CartItem) => {
    const item: CartItem = { ...product, quantity: product.quantity || 1 };
    setBuyNowItem(item);
    try {
      sessionStorage.setItem('buy_now_item', JSON.stringify(item));
    } catch { /* ignore */ }
  };

  const clearBuyNow = () => {
    setBuyNowItem(null);
    try {
      sessionStorage.removeItem('buy_now_item');
    } catch { /* ignore */ }
  };

  const updateQuantity = (productId: string, selectedSize: string | undefined, quantity: number) => {
    if (quantity <= 0) { removeFromCart(productId, selectedSize); return; }
    setCartItems((prev) =>
      prev.map((item) =>
        item.id === productId && item.selectedSize === selectedSize
          ? { ...item, quantity }
          : item
      )
    );
  };

  const removeFromCart = (productId: string, selectedSize: string | undefined) => {
    setCartItems((prev) =>
      prev.filter((item) => !(item.id === productId && item.selectedSize === selectedSize))
    );
  };

  const clearCart = () => setCartItems([]);

  const checkout = async (_shippingDetails: ShippingDetails) => {
    if (!user) return { success: false, message: 'Please sign in to complete checkout.' };
    return {
      success: false,
      message: 'Please complete your order on the Express Checkout page (/checkout).',
    };
  };

  return (
    <CartContext.Provider value={{
      cartItems, buyNowItem, isCartOpen, isHydrated, quickAddState,
      setIsCartOpen, openQuickAdd, closeQuickAdd,
      addToCart, startBuyNow, clearBuyNow, updateQuantity, removeFromCart, clearCart, checkout,
    }}>
      {children}
    </CartContext.Provider>
  );
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within a CartProvider');
  return ctx;
}
