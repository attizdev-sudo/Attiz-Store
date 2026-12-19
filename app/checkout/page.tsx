'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ChevronRight,
  ChevronDown,
  ShieldCheck,
  MapPin,
  Plus,
  CheckCircle2,
  AlertCircle,
  Edit2,
  Loader2,
  Tag,
  Truck,
  Check,
  X,
} from 'lucide-react';
import { SafeImage } from '@/app/components/SafeImage';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import AttizLoader from '@/app/components/AttizLoader';

const INDIAN_STATES = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
  'Andaman and Nicobar Islands',
  'Chandigarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi',
  'Jammu and Kashmir',
  'Ladakh',
  'Lakshadweep',
  'Puducherry',
];

interface SavedAddress {
  id: string;
  recipient_name: string;
  phone: string;
  address_line1: string;
  address_line2?: string | null;
  city: string;
  state: string;
  country: string;
  postal_code: string;
  is_default?: boolean;
}

type CheckoutStep = 'contact' | 'address' | 'payment';

export default function CheckoutPage() {
  const { cartItems, buyNowItem, clearCart, clearBuyNow, isHydrated } = useCart();
  const { user, sessionLoading, updateUserPhone } = useAuth();
  const router = useRouter();

  const checkoutItems = buyNowItem ? [buyNowItem] : cartItems;

  const [step, setStep] = useState<CheckoutStep>('contact');
  const [isSummaryExpanded, setIsSummaryExpanded] = useState(false);

  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string>('new');
  const [showAddressForm, setShowAddressForm] = useState(true);
  const [isAddressLoading, setIsAddressLoading] = useState(true);

  const [addressForm, setAddressForm] = useState({
    recipientName: '',
    phone: '',
    addressLine1: '',
    addressLine2: '',
    city: '',
    state: '',
    postalCode: '',
    country: 'India',
  });
  const [saveAddressToBook, setSaveAddressToBook] = useState(true);
  const [formError, setFormError] = useState('');
  const [isPincodeLoading, setIsPincodeLoading] = useState(false);

  // Payment State (Default & recommend Full Online UPI/Cards)
  const [paymentMethod, setPaymentMethod] = useState<'Partial_COD' | 'Online'>('Online');
  const [checkoutStage, setCheckoutStage] = useState<'idle' | 'opening' | 'verifying'>('idle');
  const isSubmitting = checkoutStage !== 'idle';
  const [checkoutError, setCheckoutError] = useState('');
  const [orderSuccess, setOrderSuccess] = useState<{ orderNumber: string } | null>(null);

  const stripCountryCode = (p?: string) => {
    if (!p) return '';
    return p.replace(/^\+?91[\s-]?/, '').replace(/\D/g, '').slice(0, 10);
  };

  // Pricing & Savings across all checkout items
  const subtotal = checkoutItems.reduce(
    (sum, item) => sum + (Number(item.price) || 0) * item.quantity,
    0
  );
  const totalMrp = checkoutItems.reduce((sum, item) => {
    const unitPrice = Number(item.price) || 0;
    const rawMrp = Number((item as any).original_mrp) || 0;
    const gst = Number((item as any).gst_rate) || 0;
    const mrpInclGst = rawMrp > 0 ? Math.round(rawMrp * (1 + gst / 100)) : unitPrice;
    return sum + Math.max(mrpInclGst, unitPrice) * item.quantity;
  }, 0);
  const totalSaved = Math.max(0, totalMrp - subtotal);

  const grandTotal = subtotal;
  const partialAdvanceAmount = Math.round(grandTotal * 0.3);
  const remainingCodAmount = grandTotal - partialAdvanceAmount;
  const dueNowAmount = paymentMethod === 'Partial_COD' ? partialAdvanceAmount : grandTotal;
  const totalUnits = checkoutItems.reduce((sum, item) => sum + item.quantity, 0);

  const deliveryRange = React.useMemo(() => {
    const today = new Date();
    const start = new Date(today);
    start.setDate(today.getDate() + 4);
    const end = new Date(today);
    end.setDate(today.getDate() + 8);
    const fmt = (d: Date) => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
    return { start: fmt(start), end: fmt(end) };
  }, []);

  const populateFormWithSavedAddress = (addr: SavedAddress) => {
    const cleanPhone = stripCountryCode(addr.phone) || stripCountryCode(user?.phone);
    setAddressForm({
      recipientName: addr.recipient_name,
      phone: cleanPhone,
      addressLine1: addr.address_line1,
      addressLine2: addr.address_line2 || '',
      city: addr.city,
      state: addr.state,
      postalCode: addr.postal_code,
      country: addr.country || 'India',
    });
  };

  const isPhoneValid = (p: string) => /^[6-9]\d{9}$/.test(p.trim());

  const isAddressValid = () =>
    addressForm.recipientName.trim().length >= 3 &&
    addressForm.addressLine1.trim().length >= 10 &&
    /^\d{6}$/.test(addressForm.postalCode.trim()) &&
    addressForm.city.trim().length > 0 &&
    addressForm.state.trim().length > 0;

  const fetchAddresses = async (initialPhone: string) => {
    setIsAddressLoading(true);
    try {
      const res = await fetch('/api/user/addresses');
      if (res.ok) {
        const json = await res.json();
        const addrs: SavedAddress[] = json.addresses || [];
        setSavedAddresses(addrs);

        if (addrs.length > 0) {
          const defaultAddr = addrs.find((a) => a.is_default) || addrs[0];
          setSelectedAddressId(defaultAddr.id);
          populateFormWithSavedAddress(defaultAddr);
          setShowAddressForm(false);

          const resolvedPhone = stripCountryCode(defaultAddr.phone) || initialPhone;
          const validSavedAddress = Boolean(
            defaultAddr.recipient_name?.trim().length >= 3 &&
              defaultAddr.address_line1?.trim().length >= 10 &&
              /^\d{6}$/.test(defaultAddr.postal_code || '') &&
              defaultAddr.city &&
              defaultAddr.state
          );

          if (isPhoneValid(resolvedPhone) && validSavedAddress) {
            setStep('payment');
          } else if (isPhoneValid(resolvedPhone)) {
            setStep('address');
            setShowAddressForm(!validSavedAddress);
          } else {
            setStep('contact');
          }
        } else {
          setSelectedAddressId('new');
          setShowAddressForm(true);
          if (isPhoneValid(initialPhone)) {
            setStep('address');
          } else {
            setStep('contact');
          }
        }
      }
    } catch {
      /* ignore */
    } finally {
      setIsAddressLoading(false);
    }
  };

  useEffect(() => {
    if (!sessionLoading) {
      if (!user) {
        router.push('/login?redirect=/checkout');
        return;
      }
      const cleanUserPhone = stripCountryCode(user.phone);
      setAddressForm((prev) => ({
        ...prev,
        recipientName:
          prev.recipientName ||
          `${user.first_name || ''} ${user.last_name || ''}`.trim(),
        phone: prev.phone || cleanUserPhone,
      }));
      fetchAddresses(cleanUserPhone);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, sessionLoading, router]);

  const handlePincodeChange = async (val: string) => {
    const numericVal = val.replace(/\D/g, '').slice(0, 6);
    setAddressForm((prev) => ({ ...prev, postalCode: numericVal }));
    if (formError) setFormError('');

    if (numericVal.length === 6) {
      setIsPincodeLoading(true);
      try {
        const res = await fetch(`https://api.postalpincode.in/pincode/${numericVal}`);
        const data = await res.json();
        if (data && data[0]?.Status === 'Success' && data[0]?.PostOffice?.length > 0) {
          const postOffice = data[0].PostOffice[0];
          const matchedState =
            INDIAN_STATES.find((s) => s.toLowerCase() === postOffice.State.toLowerCase()) ||
            postOffice.State;
          const resolvedCity = postOffice.District || postOffice.Name || '';

          setAddressForm((prev) => ({
            ...prev,
            city: resolvedCity || prev.city,
            state: matchedState || prev.state,
          }));
        }
      } catch (err) {
        console.warn('Pincode auto-lookup error:', err);
      } finally {
        setIsPincodeLoading(false);
      }
    }
  };

  const handleContactContinue = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const cleanPhone = addressForm.phone.trim();
    if (!isPhoneValid(cleanPhone)) {
      setFormError('Please enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (user && cleanPhone !== stripCountryCode(user.phone)) {
      await updateUserPhone(cleanPhone);
    }
    setStep('address');
  };

  const handleAddressContinue = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!/^\d{6}$/.test(addressForm.postalCode.trim())) {
      setFormError('Please enter a valid 6-digit PIN code.');
      return;
    }
    if (addressForm.recipientName.trim().length < 3) {
      setFormError('Full name must be at least 3 characters.');
      return;
    }
    if (addressForm.addressLine1.trim().length < 10) {
      setFormError('Please enter flat/house no., building & street (min 10 characters).');
      return;
    }
    if (!addressForm.city.trim() || !addressForm.state.trim()) {
      setFormError('Please enter your city and select a state.');
      return;
    }

    if (selectedAddressId !== 'new' && showAddressForm && user) {
      try {
        const res = await fetch('/api/user/addresses', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: selectedAddressId,
            recipient_name: addressForm.recipientName.trim(),
            phone: addressForm.phone.trim(),
            address_line1: addressForm.addressLine1.trim(),
            address_line2: addressForm.addressLine2.trim() || null,
            city: addressForm.city.trim(),
            state: addressForm.state.trim(),
            postal_code: addressForm.postalCode.trim(),
            country: addressForm.country.trim(),
          }),
        });
        if (res.ok) {
          const json = await res.json();
          if (json.address) {
            setSavedAddresses((prev) =>
              prev.map((a) => (a.id === selectedAddressId ? json.address : a))
            );
          }
        }
      } catch {
        /* ignore */
      }
      setShowAddressForm(false);
    }

    setStep('payment');
  };

  const loadRazorpayScript = (): Promise<boolean> => {
    return new Promise((resolve) => {
      if (typeof window === 'undefined') return resolve(false);
      if ((window as any).Razorpay) return resolve(true);
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  };

  const handlePayNow = async () => {
    if (!user || isSubmitting) return;
    setCheckoutError('');

    if (!isPhoneValid(addressForm.phone)) {
      setStep('contact');
      setFormError('Please enter a valid 10-digit mobile number.');
      return;
    }
    if (!isAddressValid()) {
      setStep('address');
      setShowAddressForm(true);
      setFormError('Please complete your delivery address.');
      return;
    }

    setCheckoutStage('opening');
    const cleanPhone = addressForm.phone.trim();

    const basePayload = {
      userId: user.id,
      phone: cleanPhone,
      updateUserPhone: true,
      saveAddress: selectedAddressId === 'new' && saveAddressToBook,
      paymentMethod,
      shippingDetails: {
        recipientName: addressForm.recipientName.trim(),
        phone: cleanPhone,
        addressLine1: addressForm.addressLine1.trim(),
        addressLine2: addressForm.addressLine2.trim(),
        city: addressForm.city.trim(),
        state: addressForm.state.trim(),
        postalCode: addressForm.postalCode.trim(),
        country: addressForm.country.trim(),
      },
      cartItems: checkoutItems.map((item) => ({
        id: item.id,
        product_id: item.product_id || (item.id.includes('-') ? item.id.split('-')[0] : item.id),
        variant_id: item.variant_id || null,
        sku: item.sku || null,
        title: item.title,
        price: Number(item.price) || 0,
        quantity: item.quantity,
        selectedSize: item.selectedSize || item.size || '',
        color: item.color || item.selectedColor || '',
        image: item.image || (item as any).colorSpecificImage || '',
      })),
      pricing: {
        subtotal,
        shippingCharge: 0,
        tax: 0,
        discount: 0,
        totalPrice: grandTotal,
      },
    };

    try {
      const isPartial = paymentMethod === 'Partial_COD';

      const scriptLoaded = await loadRazorpayScript();
      if (!scriptLoaded) {
        setCheckoutStage('idle');
        setCheckoutError('Unable to load payment window. Check your connection.');
        return;
      }

      const createRzpRes = await fetch('/api/razorpay/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cartItems: basePayload.cartItems,
          isPartialCod: isPartial,
        }),
      });

      const createRzpJson = await createRzpRes.json();
      if (!createRzpRes.ok || !createRzpJson.razorpayOrderId) {
        setCheckoutStage('idle');
        setCheckoutError(createRzpJson.error || 'Failed to initiate payment.');
        return;
      }

      const options = {
        key: createRzpJson.keyId,
        amount: createRzpJson.amount,
        currency: createRzpJson.currency || 'INR',
        name: 'ATTIZ®',
        description: isPartial
          ? `30% Advance (₹${partialAdvanceAmount}) • ₹${remainingCodAmount} on Delivery`
          : `Order Payment (${totalUnits} ${totalUnits === 1 ? 'item' : 'items'})`,
        order_id: createRzpJson.razorpayOrderId,
        prefill: {
          name: addressForm.recipientName.trim(),
          email: user.email || '',
          contact: cleanPhone,
        },
        theme: { color: '#0B1215' },
        handler: async function (response: any) {
          setCheckoutStage('verifying');
          try {
            const verifyRes = await fetch('/api/razorpay/verify', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                ...basePayload,
                paymentMethod: isPartial ? 'COD' : 'Prepaid',
                isPartialCod: isPartial,
                partial_cod_collected: isPartial ? partialAdvanceAmount : undefined,
                partial_cod_payment_mode: isPartial ? 'online' : undefined,
                razorpayOrderId: response.razorpay_order_id,
                razorpayPaymentId: response.razorpay_payment_id,
                razorpaySignature: response.razorpay_signature,
              }),
            });

            const verifyJson = await verifyRes.json();
            setCheckoutStage('idle');

            if (!verifyRes.ok) {
              setCheckoutError(
                verifyJson.error || 'Payment verification failed. Please contact support.'
              );
              return;
            }

            setOrderSuccess({ orderNumber: verifyJson.orderNumber || 'ATZ-ORDER' });
            if (buyNowItem) clearBuyNow();
            else clearCart();

            setTimeout(() => {
              router.push('/orders');
            }, 2200);
          } catch {
            setCheckoutStage('idle');
            setCheckoutError('Error verifying payment. Please contact customer support.');
          }
        },
        modal: {
          ondismiss: function () {
            setCheckoutStage('idle');
          },
        },
      };

      const razorpayWindow = new (window as any).Razorpay(options);
      razorpayWindow.on('payment.failed', function (failureData: any) {
        setCheckoutStage('idle');
        setCheckoutError(
          failureData.error?.description || 'Payment failed or cancelled. Please try again.'
        );
      });

      razorpayWindow.open();
    } catch (err: any) {
      setCheckoutStage('idle');
      setCheckoutError(err?.message || 'An error occurred launching payment.');
    }
  };

  if (sessionLoading || !isHydrated || isAddressLoading) {
    return (
      <div className="min-h-screen bg-[#EEF2F5] flex items-center justify-center py-20">
        <AttizLoader label="Loading Checkout..." badge="ATTIZ" />
      </div>
    );
  }

  if (checkoutItems.length === 0 && !orderSuccess) {
    return (
      <div className="min-h-screen bg-[#EEF2F5] flex items-center justify-center px-4 py-16">
        <div className="max-w-md w-full bg-white rounded-2xl p-8 text-center shadow-lg border border-black/5">
          <AlertCircle className="w-10 h-10 text-[#E63B2E] mx-auto mb-3" />
          <h2 className="text-xl font-bold text-slate-900 mb-2">Your cart is empty</h2>
          <p className="text-sm text-slate-500 mb-6">
            Add items to your bag before checking out.
          </p>
          <Link
            href="/#catalog-grid"
            className="inline-flex items-center justify-center w-full py-3.5 px-6 rounded-xl bg-[#0B1215] text-white text-sm font-semibold hover:bg-black transition-colors"
          >
            Continue Shopping
          </Link>
        </div>
      </div>
    );
  }

  const firstItem = checkoutItems[0];

  const canGoAddress = isPhoneValid(addressForm.phone);
  const canGoPayment = canGoAddress && isAddressValid();

  const handleExitCheckout = () => {
    if (buyNowItem?.id) {
      const target = (buyNowItem as any).slug || buyNowItem.product_id || buyNowItem.id;
      clearBuyNow();
      router.push(`/product/${target}`);
      return;
    }
    if (typeof window !== 'undefined' && window.history.length > 1) {
      router.back();
    } else {
      router.push('/#catalog-grid');
    }
  };

  return (
    <div className="min-h-dvh bg-[#EEF2F5] flex items-stretch sm:items-center justify-center sm:py-8 sm:px-4">
      {/* Centered Checkout Card */}
      <div className="w-full max-w-[440px] sm:rounded-3xl overflow-hidden sm:shadow-2xl bg-[#0F2429] text-white flex flex-col min-h-dvh sm:min-h-0">
        {/* Top Branded Header */}
        <div className="px-4 pt-4 pb-3 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => {
                  if (step === 'payment') setStep('address');
                  else if (step === 'address') setStep('contact');
                  else handleExitCheckout();
                }}
                className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-white/10 transition-colors cursor-pointer shrink-0"
                aria-label="Go back"
              >
                <ArrowLeft className="w-5 h-5 text-white" />
              </button>

              <div className="w-10 h-10 rounded-xl bg-white p-1 flex items-center justify-center shrink-0 overflow-hidden shadow-sm">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/logo.png" alt="ATTIZ" className="w-full h-full object-contain" />
              </div>

              <div className="min-w-0">
                <h1 className="text-base font-bold text-white leading-tight truncate">
                  ATTIZ® Official Store
                </h1>
                <div className="inline-flex items-center gap-1 mt-0.5 bg-white/15 px-2 py-0.5 rounded-full">
                  <ShieldCheck className="w-3 h-3 text-emerald-300 shrink-0" />
                  <span className="text-[10.5px] font-medium text-white/95">
                    100% Secure Checkout
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleExitCheckout}
              className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors cursor-pointer shrink-0"
              aria-label="Back to Store"
              title="Back to Store"
            >
              <X className="w-4 h-4 text-white" />
            </button>
          </div>

          {/* 3-Step Pill Breadcrumb (Contact > Address > Payment) */}
          <div className="flex items-center justify-center gap-1.5 text-xs pt-0.5">
            <button
              type="button"
              onClick={() => {
                setFormError('');
                setStep('contact');
              }}
              className={`px-3 py-1 rounded-full font-medium transition-all cursor-pointer flex items-center gap-1 ${
                step === 'contact'
                  ? 'bg-black/35 text-white font-semibold shadow-inner'
                  : 'text-white/80 hover:text-white'
              }`}
            >
              {step !== 'contact' && canGoAddress && (
                <Check className="w-3 h-3 text-emerald-300" />
              )}
              <span>Contact</span>
            </button>

            <ChevronRight className="w-3.5 h-3.5 text-white/60 shrink-0" />

            <button
              type="button"
              disabled={!canGoAddress}
              onClick={() => {
                if (canGoAddress) {
                  setFormError('');
                  setStep('address');
                }
              }}
              className={`px-3 py-1 rounded-full font-medium transition-all flex items-center gap-1 ${
                step === 'address'
                  ? 'bg-black/35 text-white font-semibold shadow-inner cursor-pointer'
                  : canGoAddress
                    ? 'text-white/85 hover:text-white cursor-pointer'
                    : 'text-white/45 cursor-not-allowed'
              }`}
            >
              {step === 'payment' && canGoPayment && (
                <Check className="w-3 h-3 text-emerald-300" />
              )}
              <span>Address</span>
            </button>

            <ChevronRight className="w-3.5 h-3.5 text-white/60 shrink-0" />

            <button
              type="button"
              disabled={!canGoPayment}
              onClick={() => {
                if (canGoPayment) {
                  setFormError('');
                  setStep('payment');
                }
              }}
              className={`px-3 py-1 rounded-full font-medium transition-all ${
                step === 'payment'
                  ? 'bg-black/35 text-white font-semibold shadow-inner cursor-pointer'
                  : canGoPayment
                    ? 'text-white/85 hover:text-white cursor-pointer'
                    : 'text-white/45 cursor-not-allowed'
              }`}
            >
              <span>Payment</span>
            </button>
          </div>
        </div>

        {/* Floating Cards Inside Header Area */}
        <div className="px-4 pb-4 space-y-2.5">
          <div className="bg-white text-slate-900 rounded-2xl overflow-hidden shadow-md">
            <div className="bg-emerald-50 border-b border-emerald-100 px-3.5 py-2 flex items-center justify-center gap-1.5 text-xs font-medium text-emerald-700">
              <Tag className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              {totalSaved > 0 ? (
                <span>You have saved ₹{totalSaved.toLocaleString('en-IN')} so far</span>
              ) : (
                <span>Free Pan-India delivery unlocked</span>
              )}
            </div>

            <button
              type="button"
              onClick={() => setIsSummaryExpanded((prev) => !prev)}
              className="w-full px-3.5 py-3 text-left hover:bg-slate-50/70 transition-colors cursor-pointer"
            >
              <div className={`flex items-center justify-between text-xs text-slate-500 ${!isSummaryExpanded ? 'mb-2' : ''}`}>
                <span className="font-semibold text-slate-800">
                  Order summary ({totalUnits} {totalUnits === 1 ? 'item' : 'items'})
                </span>
                {isSummaryExpanded ? (
                  <ChevronDown className="w-4 h-4 text-slate-500" />
                ) : (
                  <ChevronRight className="w-4 h-4 text-slate-500" />
                )}
              </div>

              {!isSummaryExpanded && firstItem && (
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="flex items-center -space-x-2 shrink-0">
                      {checkoutItems.slice(0, 3).map((item, idx) => (
                        <div
                          key={`thumb-${item.id}-${idx}`}
                          className="relative w-10 h-10 rounded-lg bg-slate-100 border-2 border-white ring-1 ring-slate-200 overflow-hidden shrink-0"
                        >
                          <SafeImage
                            src={item.image || (item as any).colorSpecificImage}
                            alt={item.title}
                            fill
                            className="object-cover"
                            sizes="40px"
                          />
                        </div>
                      ))}
                    </div>
                    <div className="min-w-0">
                      <p className="text-[13px] font-semibold text-slate-900 truncate">
                        {firstItem.title}
                      </p>
                      <p className="text-xs text-slate-500">
                        Qty. {firstItem.quantity}
                        {firstItem.selectedSize ? ` · ${firstItem.selectedSize}` : ''}
                        {checkoutItems.length > 1
                          ? ` (+${checkoutItems.length - 1} more)`
                          : ''}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    {totalMrp > grandTotal && (
                      <span className="text-[11px] text-slate-400 line-through block leading-none">
                        ₹{totalMrp.toLocaleString('en-IN')}
                      </span>
                    )}
                    <span className="text-base font-bold text-slate-900">
                      ₹{grandTotal.toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>
              )}
            </button>

            {isSummaryExpanded && (
              <div className="border-t border-slate-100 px-3.5 py-3 bg-slate-50/70 space-y-2.5">
                <div className="space-y-2.5 max-h-56 overflow-y-auto pr-0.5">
                  {checkoutItems.map((item, idx) => {
                    const unitPrice = Number(item.price) || 0;
                    const rawMrp = Number((item as any).original_mrp) || 0;
                    const gst = Number((item as any).gst_rate) || 0;
                    const mrpInclGst = rawMrp > 0 ? Math.round(rawMrp * (1 + gst / 100)) : unitPrice;
                    const lineMrp = Math.max(mrpInclGst, unitPrice) * item.quantity;
                    const lineTotal = unitPrice * item.quantity;

                    return (
                      <div
                        key={`${item.id}-${item.selectedSize}-${idx}`}
                        className="flex items-center justify-between gap-2.5 text-xs"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="relative w-10 h-10 rounded-lg bg-white border border-slate-200 overflow-hidden shrink-0">
                            <SafeImage
                              src={item.image || (item as any).colorSpecificImage}
                              alt={item.title}
                              fill
                              className="object-cover"
                              sizes="40px"
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-900 truncate">{item.title}</p>
                            <p className="text-[11px] text-slate-500">
                              {item.selectedSize ? `Size ${item.selectedSize} · ` : ''}
                              {item.color || item.selectedColor ? `${item.color || item.selectedColor} · ` : ''}
                              Qty {item.quantity}
                            </p>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          {lineMrp > lineTotal && (
                            <span className="text-[10px] text-slate-400 line-through block leading-none">
                              ₹{lineMrp.toLocaleString('en-IN')}
                            </span>
                          )}
                          <span className="font-bold text-slate-900">
                            ₹{lineTotal.toLocaleString('en-IN')}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="border-t border-slate-200 pt-2 space-y-1 text-xs">
                  <div className="flex justify-between text-slate-600">
                    <span>Shipping</span>
                    <span className="font-semibold text-emerald-700">FREE</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Est. Delivery</span>
                    <span className="font-medium text-slate-800">
                      {deliveryRange.start} – {deliveryRange.end}
                    </span>
                  </div>
                  <div className="flex justify-between font-bold text-slate-900 pt-1">
                    <span>Total (incl. taxes)</span>
                    <span>₹{grandTotal.toLocaleString('en-IN')}</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Bottom White Rounded Interactive Action Sheet */}
        <div className="flex-1 bg-white text-slate-900 rounded-t-3xl px-5 pt-5 pb-6 flex flex-col justify-between">
          {/* STEP 1: CONTACT DETAILS */}
          {step === 'contact' && (
            <form onSubmit={handleContactContinue} className="space-y-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Contact details</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Enter mobile number to continue
                </p>
              </div>

              <div>
                <div className="flex items-center border border-slate-300 focus-within:border-slate-900 rounded-xl bg-white overflow-hidden transition-colors">
                  <span className="px-3.5 py-3 bg-slate-50 border-r border-slate-200 text-sm font-semibold text-slate-700 select-none">
                    +91
                  </span>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    required
                    autoFocus
                    placeholder="Enter 10-digit mobile number"
                    value={addressForm.phone}
                    onChange={(e) => {
                      const clean = stripCountryCode(e.target.value);
                      setAddressForm((prev) => ({ ...prev, phone: clean }));
                      if (formError) setFormError('');
                    }}
                    className="w-full px-3.5 py-3 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none"
                  />
                </div>
                {user?.email && (
                  <p className="text-[11px] text-slate-500 mt-1.5">
                    Order updates will also be sent to {user.email}
                  </p>
                )}
              </div>

              {formError && (
                <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-600 text-xs font-medium">
                  {formError}
                </div>
              )}

              <button
                type="submit"
                className="w-full py-3.5 rounded-xl bg-[#0B1215] hover:bg-black text-white text-sm font-semibold transition-colors cursor-pointer shadow-sm"
              >
                Continue
              </button>
            </form>
          )}

          {/* STEP 2: DELIVERY ADDRESS */}
          {step === 'address' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">Delivery address</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Phone: +91 {addressForm.phone}
                  </p>
                </div>
                {savedAddresses.length > 0 && !showAddressForm && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedAddressId('new');
                      setShowAddressForm(true);
                      setAddressForm((prev) => ({
                        ...prev,
                        addressLine1: '',
                        addressLine2: '',
                        city: '',
                        state: '',
                        postalCode: '',
                      }));
                    }}
                    className="text-xs font-semibold text-teal-700 hover:text-teal-900 flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add new</span>
                  </button>
                )}
              </div>

              {savedAddresses.length > 0 && !showAddressForm && (
                <div className="space-y-2.5">
                  <div className="space-y-2 max-h-60 overflow-y-auto pr-0.5">
                    {savedAddresses.map((addr) => {
                      const isSelected = selectedAddressId === addr.id;
                      return (
                        <div
                          key={addr.id}
                          onClick={() => {
                            setSelectedAddressId(addr.id);
                            populateFormWithSavedAddress(addr);
                            setFormError('');
                          }}
                          className={`p-3.5 rounded-xl border-[1.5px] cursor-pointer transition-all ${
                            isSelected
                              ? 'border-[#0F2429] bg-[#0F2429]/[0.03] shadow-xs'
                              : 'border-slate-200 hover:border-slate-300 bg-white'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-semibold text-slate-900">
                              {addr.recipient_name}
                            </span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedAddressId(addr.id);
                                populateFormWithSavedAddress(addr);
                                setShowAddressForm(true);
                              }}
                              className="text-[11px] font-medium text-teal-700 hover:underline flex items-center gap-1 cursor-pointer"
                            >
                              <Edit2 className="w-3 h-3" />
                              <span>Edit</span>
                            </button>
                          </div>
                          <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                            {addr.address_line1}
                            {addr.address_line2 ? `, ${addr.address_line2}` : ''}, {addr.city},{' '}
                            {addr.state} - {addr.postal_code}
                          </p>
                        </div>
                      );
                    })}
                  </div>

                  {formError && (
                    <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-600 text-xs font-medium">
                      {formError}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      if (!isAddressValid()) {
                        setShowAddressForm(true);
                        setFormError('Please review and complete the address details.');
                        return;
                      }
                      setFormError('');
                      setStep('payment');
                    }}
                    className="w-full py-3.5 rounded-xl bg-[#0B1215] hover:bg-black text-white text-sm font-semibold transition-colors cursor-pointer"
                  >
                    Continue
                  </button>
                </div>
              )}

              {(showAddressForm || savedAddresses.length === 0) && (
                <form onSubmit={handleAddressContinue} className="space-y-3">
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        required
                        placeholder="PIN code *"
                        value={addressForm.postalCode}
                        onChange={(e) => handlePincodeChange(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-xl border border-slate-300 focus:border-slate-900 focus:outline-none text-sm text-slate-900 placeholder:text-slate-400"
                      />
                      {isPincodeLoading && (
                        <span className="text-[10px] text-teal-700 mt-0.5 block">
                          Checking area...
                        </span>
                      )}
                    </div>
                    <input
                      type="text"
                      required
                      placeholder="Full name *"
                      value={addressForm.recipientName}
                      onChange={(e) =>
                        setAddressForm({ ...addressForm, recipientName: e.target.value })
                      }
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-300 focus:border-slate-900 focus:outline-none text-sm text-slate-900 placeholder:text-slate-400"
                    />
                  </div>

                  <input
                    type="text"
                    required
                    placeholder="House / Flat No., Building & Street *"
                    value={addressForm.addressLine1}
                    onChange={(e) =>
                      setAddressForm({ ...addressForm, addressLine1: e.target.value })
                    }
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 focus:border-slate-900 focus:outline-none text-sm text-slate-900 placeholder:text-slate-400"
                  />

                  <input
                    type="text"
                    placeholder="Area / Landmark (optional)"
                    value={addressForm.addressLine2}
                    onChange={(e) =>
                      setAddressForm({ ...addressForm, addressLine2: e.target.value })
                    }
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 focus:border-slate-900 focus:outline-none text-sm text-slate-900 placeholder:text-slate-400"
                  />

                  <div className="grid grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      required
                      placeholder="City *"
                      value={addressForm.city}
                      onChange={(e) => setAddressForm({ ...addressForm, city: e.target.value })}
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-300 focus:border-slate-900 focus:outline-none text-sm text-slate-900 placeholder:text-slate-400"
                    />
                    <select
                      required
                      value={addressForm.state}
                      onChange={(e) => setAddressForm({ ...addressForm, state: e.target.value })}
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-300 focus:border-slate-900 focus:outline-none text-sm text-slate-900 bg-white cursor-pointer"
                    >
                      <option value="">State *</option>
                      {INDIAN_STATES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>

                  {savedAddresses.length > 0 && (
                    <div className="flex items-center justify-between pt-0.5">
                      {selectedAddressId === 'new' ? (
                        <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={saveAddressToBook}
                            onChange={(e) => setSaveAddressToBook(e.target.checked)}
                            className="w-3.5 h-3.5 accent-slate-900"
                          />
                          <span>Save this address</span>
                        </label>
                      ) : (
                        <span />
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setShowAddressForm(false);
                          const fallback = savedAddresses[0];
                          if (fallback) {
                            setSelectedAddressId(fallback.id);
                            populateFormWithSavedAddress(fallback);
                          }
                        }}
                        className="text-xs font-medium text-slate-500 hover:text-slate-900 cursor-pointer"
                      >
                        Use saved address
                      </button>
                    </div>
                  )}

                  {formError && (
                    <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-600 text-xs font-medium">
                      {formError}
                    </div>
                  )}

                  <button
                    type="submit"
                    className="w-full py-3.5 rounded-xl bg-[#0B1215] hover:bg-black text-white text-sm font-semibold transition-colors cursor-pointer"
                  >
                    Continue
                  </button>
                </form>
              )}
            </div>
          )}

          {/* STEP 3: PAYMENT OPTIONS */}
          {step === 'payment' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <MapPin className="w-3.5 h-3.5 text-teal-700 shrink-0" />
                  <span className="text-slate-700 truncate">
                    <strong className="text-slate-900">{addressForm.recipientName}</strong> ·{' '}
                    {addressForm.city} - {addressForm.postalCode}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setStep('address')}
                  className="text-teal-700 font-semibold hover:underline shrink-0 cursor-pointer"
                >
                  Change
                </button>
              </div>

              <div>
                <h2 className="text-lg font-bold text-slate-900">Payment options</h2>
                <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1">
                  <Truck className="w-3.5 h-3.5 text-emerald-600" />
                  <span>
                    Free delivery between {deliveryRange.start} – {deliveryRange.end}
                  </span>
                </p>
              </div>

              <div className="space-y-2.5">
                {/* 1. Pay Now — Full Online (Recommended) */}
                <label
                  onClick={() => setPaymentMethod('Online')}
                  className={`block p-3.5 rounded-xl border-[1.5px] cursor-pointer transition-all ${
                    paymentMethod === 'Online'
                      ? 'border-[#0F2429] bg-[#0F2429]/[0.03] shadow-xs'
                      : 'border-slate-200 hover:border-slate-300 bg-white'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <input
                      type="radio"
                      name="paymentMethod"
                      checked={paymentMethod === 'Online'}
                      onChange={() => setPaymentMethod('Online')}
                      className="mt-1 w-4 h-4 accent-slate-900 cursor-pointer"
                    />
                    <div className="grow">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-sm font-semibold text-slate-900">
                            Pay Now (UPI, Cards &amp; Wallets)
                          </span>
                          <span className="text-[10px] font-semibold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full shrink-0">
                            Recommended
                          </span>
                        </div>
                        <span className="text-sm font-bold text-slate-900 shrink-0">
                          ₹{grandTotal.toLocaleString('en-IN')}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-1">
                        Instant payment via GPay, PhonePe, Paytm, Cards, or NetBanking
                      </p>
                    </div>
                  </div>
                </label>

                {/* 2. Partial COD */}
                <label
                  onClick={() => setPaymentMethod('Partial_COD')}
                  className={`block p-3.5 rounded-xl border-[1.5px] cursor-pointer transition-all ${
                    paymentMethod === 'Partial_COD'
                      ? 'border-[#0F2429] bg-[#0F2429]/[0.03] shadow-xs'
                      : 'border-slate-200 hover:border-slate-300 bg-white'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <input
                      type="radio"
                      name="paymentMethod"
                      checked={paymentMethod === 'Partial_COD'}
                      onChange={() => setPaymentMethod('Partial_COD')}
                      className="mt-1 w-4 h-4 accent-slate-900 cursor-pointer"
                    />
                    <div className="grow">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-slate-900">
                          Cash on Delivery (30% Advance)
                        </span>
                        <span className="text-xs font-semibold text-slate-700 shrink-0">
                          ₹{partialAdvanceAmount.toLocaleString('en-IN')} now
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 mt-1">
                        Pay <strong>₹{partialAdvanceAmount.toLocaleString('en-IN')}</strong> now ·{' '}
                        Pay <strong>₹{remainingCodAmount.toLocaleString('en-IN')}</strong> on
                        delivery
                      </p>
                    </div>
                  </div>
                </label>
              </div>

              {checkoutError && (
                <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-600 text-xs font-medium">
                  {checkoutError}
                </div>
              )}

              <button
                type="button"
                disabled={isSubmitting}
                onClick={handlePayNow}
                className="w-full py-3.5 rounded-xl bg-[#0B1215] hover:bg-black text-white text-sm font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-sm disabled:opacity-50"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>
                      {checkoutStage === 'verifying'
                        ? 'Payment Received · Confirming Order...'
                        : 'Opening Razorpay...'}
                    </span>
                  </>
                ) : (
                  <span>
                    {paymentMethod === 'Partial_COD'
                      ? `Pay ₹${partialAdvanceAmount.toLocaleString('en-IN')} & Confirm COD`
                      : `Pay ₹${dueNowAmount.toLocaleString('en-IN')}`}
                  </span>
                )}
              </button>
            </div>
          )}

          <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-center gap-1.5 text-[11px] text-slate-500">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span>Payments powered by Razorpay</span>
          </div>
        </div>
      </div>

      {/* Order Confirmation Modal */}
      {orderSuccess && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-7 max-w-sm w-full text-center shadow-2xl">
            <div className="w-14 h-14 rounded-full bg-emerald-50 flex items-center justify-center mx-auto mb-4">
              <CheckCircle2 className="w-8 h-8 text-emerald-600" />
            </div>
            <h2 className="text-xl font-bold text-slate-900 mb-1">Order Confirmed!</h2>
            <p className="text-xs text-slate-600 mb-4">
              Order ID: <strong className="text-slate-900">{orderSuccess.orderNumber}</strong>
            </p>
            <p className="text-xs text-slate-500 mb-5">
              Redirecting you to your live order tracking page...
            </p>
            <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
              <div className="bg-[#0B1215] h-full animate-pulse w-full" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
