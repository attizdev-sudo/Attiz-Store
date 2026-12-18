'use client';

import React, { useState, useMemo, useEffect } from 'react';
import Link from 'next/link';
import { useStore } from '@/context/StoreContext';
import { handlePrintInvoice } from '@/lib/invoice';
import type { Order } from '@/lib/types';
import {
  Search,
  Filter,
  Edit,
  Trash2,
  X,
  Save,
  Truck,
  DollarSign,
  PackageCheck,
  Clock,
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Plus,
  Printer,
  MapPin,
  User,
  Phone,
  CreditCard,
  Banknote,
  RotateCw,
  Check,
} from 'lucide-react';

const ORDER_STATUSES = [
  'Confirmed',
  'Processing',
  'Packed',
  'Dispatched',
  'Shipped',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
  'Returned',
  'Refunded',
];

const PAYMENT_STATUSES = ['Pending', 'Paid', 'Failed', 'Refunded'];

interface OrdersManagerProps {
  setErrorMsg: (msg: string) => void;
  setSuccessMsg: (msg: string) => void;
}

export default function OrdersManager({
  setErrorMsg,
  setSuccessMsg,
}: OrdersManagerProps) {
  const { orders, dbLoading, updateOrderStatus, updateOrderDetails, deleteOrder, refreshData, fetchOrders } = useStore();

  useEffect(() => {
    fetchOrders();
    fetch('/api/admin/shipping-settings', { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.settings) {
          setShippingFlags({
            ekart_api_enabled: Boolean(data.settings.ekart_api_enabled),
            shiprocket_api_enabled: Boolean(data.settings.shiprocket_api_enabled),
          });
        }
      })
      .catch(() => {
        /* ignore */
      });
  }, []);

  // Search & Filter State
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStatusFilter, setSelectedStatusFilter] = useState('All');
  const [selectedPaymentFilter, setSelectedPaymentFilter] = useState('All');

  // Inline updating state
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [pushingOrderId, setPushingOrderId] = useState<string | null>(null);
  const [pushingEkartOrderId, setPushingEkartOrderId] = useState<string | null>(null);
  const [shippingFlags, setShippingFlags] = useState({
    ekart_api_enabled: false,
    shiprocket_api_enabled: false,
  });

  // Quick View Drawer State
  const [viewingOrder, setViewingOrder] = useState<Order | null>(null);
  const [liveTracking, setLiveTracking] = useState<any>(null);
  const [isTrackingLoading, setIsTrackingLoading] = useState(false);

  const fetchLiveTrackingForOrder = async (orderId: string) => {
    setIsTrackingLoading(true);
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}/track`, { credentials: 'include' });
      const data = await res.json();
      if (data && data.success && data.tracking) {
        setLiveTracking(data.tracking);
      }
    } catch (e) {
      console.error('Error fetching live tracking:', e);
    } finally {
      setIsTrackingLoading(false);
    }
  };

  const handlePushToShiprocket = async (orderId: string) => {
    setPushingOrderId(orderId);
    try {
      const res = await fetch('/api/admin/shiprocket/push', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setSuccessMsg(`Order successfully pushed to Shiprocket! (ID: ${data.shiprocket?.shiprocket_order_id || 'Done'})`);
        if (refreshData) await refreshData();
      } else {
        setErrorMsg(data.error || 'Failed to push order to Shiprocket.');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Network error pushing to Shiprocket.');
    } finally {
      setPushingOrderId(null);
    }
  };

  const handlePushToEkart = async (orderId: string) => {
    const confirmed = window.confirm(
      'This will immediately book a paid shipment on Ekart and deduct shipping charges from your Ekart wallet. Continue?'
    );
    if (!confirmed) return;

    setErrorMsg('');
    setSuccessMsg('');
    setPushingEkartOrderId(orderId);
    try {
      const res = await fetch('/api/admin/ekart/push', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setSuccessMsg(`Order successfully pushed to Ekart! (Tracking ID: ${data.ekart?.tracking_id || 'Done'})`);
        if (refreshData) await refreshData();
      } else {
        setErrorMsg(data.error || 'Failed to push order to Ekart.');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Network error pushing to Ekart.');
    } finally {
      setPushingEkartOrderId(null);
    }
  };

  // Edit Modal State
  const [editingOrder, setEditingOrder] = useState<Order | null>(null);
  const [editForm, setEditForm] = useState<{
    status: string;
    payment_status: string;
    shipping_name: string;
    shipping_phone: string;
    shipping_address1: string;
    shipping_address2: string;
    shipping_city: string;
    shipping_state: string;
    shipping_postal_code: string;
    shipping_country: string;
    shipping_provider: string;
    ekart_tracking_id: string;
    awb_code: string;
    courier_name: string;
    tracking_url: string;
    discount: number;
    shipping_charge: number;
    items: Array<{
      id?: string;
      product_id?: string;
      variant_id?: string;
      title: string;
      size?: string;
      color?: string;
      quantity: number;
      price: number;
      image?: string;
    }>;
  } | null>(null);

  const [isSaving, setIsSaving] = useState(false);

  // Delete modal state
  const [deletingOrderId, setDeletingOrderId] = useState<string | null>(null);

  // Summary Metrics
  const metrics = useMemo(() => {
    const totalCount = orders.length;
    const totalRevenue = orders.reduce((sum, o) => sum + (o.total_price || 0), 0);
    const pendingCount = orders.filter(
      (o) => o.status === 'Waiting for confirmation' || o.status === 'Processing' || o.status === 'Confirmed'
    ).length;
    const deliveredCount = orders.filter((o) => o.status === 'Delivered').length;

    return { totalCount, totalRevenue, pendingCount, deliveredCount };
  }, [orders]);

  // Filtered Orders
  const filteredOrders = useMemo(() => {
    return orders.filter((order) => {
      // Status Filter
      if (selectedStatusFilter !== 'All' && order.status !== selectedStatusFilter) {
        return false;
      }
      // Payment Filter
      if (selectedPaymentFilter !== 'All' && order.payment_status !== selectedPaymentFilter) {
        return false;
      }
      // Search Query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const orderNum = (order.order_number || order.id || '').toLowerCase();
        const name = (order.shipping_name || order.customer_name || '').toLowerCase();
        const phone = (order.shipping_phone || order.customer_phone || '').toLowerCase();
        const city = (order.shipping_city || '').toLowerCase();
        const state = (order.shipping_state || '').toLowerCase();
        const addr = (order.shipping_address || '').toLowerCase();
        const itemTitles = (order.items || []).map((i) => i.title.toLowerCase()).join(' ');

        const matches =
          orderNum.includes(q) ||
          name.includes(q) ||
          phone.includes(q) ||
          city.includes(q) ||
          state.includes(q) ||
          addr.includes(q) ||
          itemTitles.includes(q);

        if (!matches) return false;
      }
      return true;
    });
  }, [orders, selectedStatusFilter, selectedPaymentFilter, searchQuery]);

  // Handle Quick Status Change
  const handleUpdateOrderStatus = async (orderId: string, nextStatus: string) => {
    setErrorMsg('');
    setSuccessMsg('');
    try {
      setUpdatingOrderId(orderId);
      const { error } = await updateOrderStatus(orderId, nextStatus);
      if (error) throw error;
      setSuccessMsg(`Order status updated to "${nextStatus}"!`);
    } catch {
      setErrorMsg('Failed to update order status.');
    } finally {
      setUpdatingOrderId(null);
    }
  };

  // Open Edit Modal
  const openEditModal = (order: Order) => {
    setEditingOrder(order);
    setEditForm({
      status: order.status || 'Confirmed',
      payment_status: order.payment_status || 'Pending',
      shipping_name: order.shipping_name || order.customer_name || '',
      shipping_phone: order.shipping_phone || order.customer_phone || '',
      shipping_address1: order.shipping_address1 || order.shipping_address || '',
      shipping_address2: order.shipping_address2 || '',
      shipping_city: order.shipping_city || '',
      shipping_state: order.shipping_state || '',
      shipping_postal_code: order.shipping_postal_code || '',
      shipping_country: order.shipping_country || 'India',
      shipping_provider: order.shipping_provider || (order.ekart_tracking_id ? 'ekart' : order.shiprocket_order_id ? 'shiprocket' : ''),
      ekart_tracking_id: order.ekart_tracking_id || '',
      awb_code: order.awb_code || '',
      courier_name: order.courier_name || '',
      tracking_url: order.tracking_url || '',
      discount: Number(order.discount) || 0,
      shipping_charge: Number(order.shipping_charge) || 0,
      items: (order.items || []).map((item) => ({
        id: item.id,
        product_id: item.product_id,
        variant_id: item.variant_id,
        title: item.title || 'Ordered Product',
        size: item.selectedSize || item.size || '',
        color: item.color || item.selectedColor || '',
        quantity: item.quantity || 1,
        price: Number(item.price) || 0,
        image: item.image,
      })),
    });
  };

  // Calculate Subtotal & Grand Total for edit form
  const editCalculatedSubtotal = useMemo(() => {
    if (!editForm) return 0;
    return editForm.items.reduce((sum, item) => sum + (item.price || 0) * (item.quantity || 1), 0);
  }, [editForm]);

  const editCalculatedTotal = useMemo(() => {
    if (!editForm) return 0;
    const sub = editCalculatedSubtotal;
    const disc = Number(editForm.discount) || 0;
    const ship = Number(editForm.shipping_charge) || 0;
    return Math.max(0, sub + ship - disc);
  }, [editForm, editCalculatedSubtotal]);

  // Handle Save Edit Form
  const handleSaveOrderEdits = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingOrder || !editForm) return;

    setErrorMsg('');
    setSuccessMsg('');
    setIsSaving(true);

    try {
      const cleanEkartId = editForm.ekart_tracking_id.trim();
      const cleanAwb = editForm.awb_code.trim();
      const resolvedTrackingUrl =
        editForm.tracking_url.trim() ||
        (editForm.shipping_provider === 'ekart' && (cleanEkartId || cleanAwb)
          ? `https://app.elite.ekartlogistics.in/track/${encodeURIComponent(cleanEkartId || cleanAwb)}`
          : '');

      const payload = {
        status: editForm.status,
        payment_status: editForm.payment_status,
        shipping_name: editForm.shipping_name,
        shipping_phone: editForm.shipping_phone,
        shipping_address1: editForm.shipping_address1,
        shipping_address2: editForm.shipping_address2,
        shipping_city: editForm.shipping_city,
        shipping_state: editForm.shipping_state,
        shipping_postal_code: editForm.shipping_postal_code,
        shipping_country: editForm.shipping_country,
        shipping_provider: editForm.shipping_provider || null,
        ekart_tracking_id: cleanEkartId || null,
        awb_code: cleanAwb || cleanEkartId || null,
        courier_name: editForm.courier_name.trim() || (editForm.shipping_provider === 'ekart' ? 'EKART' : null),
        tracking_url: resolvedTrackingUrl || null,
        items: editForm.items,
        subtotal: editCalculatedSubtotal,
        discount: Number(editForm.discount) || 0,
        shipping_charge: Number(editForm.shipping_charge) || 0,
        total_price: editCalculatedTotal,
      };

      const { error } = await updateOrderDetails(editingOrder.id, payload);
      if (error) throw error;

      setSuccessMsg(`Order #${editingOrder.order_number || editingOrder.id.slice(0, 8)} updated successfully!`);
      setEditingOrder(null);
      setEditForm(null);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to update order details.');
    } finally {
      setIsSaving(false);
    }
  };

  // Handle Delete Order
  const handleDeleteOrder = async (orderId: string) => {
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const { error } = await deleteOrder(orderId);
      if (error) throw error;
      setSuccessMsg('Order deleted successfully!');
      setDeletingOrderId(null);
      if (editingOrder?.id === orderId) {
        setEditingOrder(null);
        setEditForm(null);
      }
    } catch {
      setErrorMsg('Failed to delete order.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Metrics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border-2 border-black p-4 shadow-[3px_3px_0_0_#111111] space-y-1">
          <span className="attiz-mono text-[9px] font-bold text-black/60 uppercase tracking-widest block">
            Total Orders
          </span>
          <div className="flex items-center justify-between">
            <span className="attiz-display text-2xl font-bold text-black">{metrics.totalCount}</span>
            <PackageCheck className="w-6 h-6 text-black/40" />
          </div>
        </div>

        <div className="bg-white border-2 border-black p-4 shadow-[3px_3px_0_0_#111111] space-y-1">
          <span className="attiz-mono text-[9px] font-bold text-black/60 uppercase tracking-widest block">
            Total Revenue
          </span>
          <div className="flex items-center justify-between">
            <span className="attiz-display text-2xl font-bold text-[#E63B2E]">
              ₹{metrics.totalRevenue.toLocaleString('en-IN')}
            </span>
            <DollarSign className="w-6 h-6 text-[#E63B2E]/40" />
          </div>
        </div>

        <div className="bg-white border-2 border-black p-4 shadow-[3px_3px_0_0_#111111] space-y-1">
          <span className="attiz-mono text-[9px] font-bold text-black/60 uppercase tracking-widest block">
            Pending Processing
          </span>
          <div className="flex items-center justify-between">
            <span className="attiz-display text-2xl font-bold text-amber-600">{metrics.pendingCount}</span>
            <Clock className="w-6 h-6 text-amber-500/40" />
          </div>
        </div>

        <div className="bg-white border-2 border-black p-4 shadow-[3px_3px_0_0_#111111] space-y-1">
          <span className="attiz-mono text-[9px] font-bold text-black/60 uppercase tracking-widest block">
            Delivered Orders
          </span>
          <div className="flex items-center justify-between">
            <span className="attiz-display text-2xl font-bold text-green-700">{metrics.deliveredCount}</span>
            <CheckCircle2 className="w-6 h-6 text-green-600/40" />
          </div>
        </div>
      </div>

      {/* Control Panel: Search & Filter Options */}
      <div className="bg-white border-2 border-black p-4 shadow-[3px_3px_0_0_#111111] space-y-4">
        <div className="flex flex-col md:flex-row items-center justify-between gap-3">
          {/* Search Input */}
          <div className="relative w-full md:w-80">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-black/40" />
            <input
              type="text"
              placeholder="Search Order #, Name, Phone, City..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 border border-black/30 attiz-mono text-xs text-black placeholder:text-black/40 focus:outline-none focus:border-black uppercase font-bold"
            />
          </div>

          {/* Payment Status Filter */}
          <div className="flex items-center space-x-2 w-full md:w-auto">
            <span className="attiz-mono text-[10px] font-bold text-black/60 uppercase tracking-wider shrink-0">
              Payment:
            </span>
            <select
              value={selectedPaymentFilter}
              onChange={(e) => setSelectedPaymentFilter(e.target.value)}
              className="border border-black/30 p-2 attiz-mono text-xs font-bold text-black uppercase focus:outline-none bg-white cursor-pointer"
            >
              <option value="All">All Payments</option>
              {PAYMENT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Order Status Filter Pills */}
        <div className="flex items-center space-x-1.5 overflow-x-auto pb-1 scrollbar-thin">
          <button
            onClick={() => setSelectedStatusFilter('All')}
            className={`px-3 py-1.5 attiz-mono text-[10px] font-extrabold uppercase tracking-wider border border-black shrink-0 transition-colors ${
              selectedStatusFilter === 'All'
                ? 'bg-black text-[#FFCB05]'
                : 'bg-white text-black hover:bg-black/5'
            }`}
          >
            All Statuses ({orders.length})
          </button>
          {ORDER_STATUSES.map((status) => {
            const count = orders.filter((o) => o.status === status).length;
            return (
              <button
                key={status}
                onClick={() => setSelectedStatusFilter(status)}
                className={`px-3 py-1.5 attiz-mono text-[10px] font-extrabold uppercase tracking-wider border border-black shrink-0 transition-colors ${
                  selectedStatusFilter === status
                    ? 'bg-[#E63B2E] text-white'
                    : 'bg-white text-black hover:bg-black/5'
                }`}
              >
                {status} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* Orders List Container */}
      {dbLoading ? (
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className="bg-white border-2 border-black p-5 animate-pulse space-y-3"
            >
              <div className="h-4 bg-black/10 rounded w-1/3" />
              <div className="h-3 bg-black/10 rounded w-1/2" />
            </div>
          ))}
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="bg-white border-2 border-black p-10 text-center space-y-2">
          <AlertCircle className="w-8 h-8 text-black/30 mx-auto" />
          <p className="attiz-mono text-xs font-bold text-black/60 uppercase tracking-widest">
            No matching customer orders found.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredOrders.map((order) => {
            const isUpdating = updatingOrderId === order.id;
            const orderNum = order.order_number || `#${order.id.slice(0, 8).toUpperCase()}`;
            const customerName = order.shipping_name || order.customer_name || 'Customer';
            const customerPhone = order.shipping_phone || order.customer_phone || 'No phone';

            return (
              <div
                key={order.id}
                className="bg-white border-2 border-black shadow-[3.5px_3.5px_0_0_#111111] overflow-hidden"
              >
                {/* Order Top Bar */}
                <div className="px-4 py-3 bg-[#FAF8F5] border-b-2 border-black flex flex-wrap items-center justify-between gap-3 attiz-mono text-xs">
                  <div className="flex items-center space-x-3">
                    <button
                      onClick={() => {
                        setViewingOrder(order);
                        setLiveTracking(null);
                      }}
                      className="font-extrabold text-black hover:text-[#E63B2E] transition-colors uppercase tracking-wider text-sm flex items-center space-x-1 group cursor-pointer text-left"
                      title="Quick View Order Details"
                    >
                      <span>{orderNum}</span>
                      <ExternalLink className="w-3.5 h-3.5 text-black/40 group-hover:text-[#E63B2E] transition-colors" />
                    </button>
                    <span className="text-[10px] text-black/50 font-bold uppercase">
                      {new Date(order.created_at).toLocaleDateString('en-IN', {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    {/* Payment Status Pill */}
                    <span
                      className={`text-[9px] font-extrabold uppercase border border-black px-2 py-0.5 ${
                        order.payment_status === 'Paid'
                          ? 'bg-green-100 text-green-800'
                          : order.payment_status === 'Refunded'
                          ? 'bg-purple-100 text-purple-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      Payment: {order.payment_status || 'Pending'}
                    </span>

                    {/* Quick Status Select */}
                    <div className="flex items-center space-x-1">
                      {isUpdating && (
                        <div className="w-3.5 h-3.5 rounded-full border-2 border-black border-t-[#E63B2E] animate-spin" />
                      )}
                      <select
                        disabled={isUpdating}
                        value={order.status || 'Confirmed'}
                        onChange={(e) => handleUpdateOrderStatus(order.id, e.target.value)}
                        className="text-[10px] font-extrabold tracking-wider border-2 border-black px-2 py-1 bg-[#FFCB05] text-black outline-none cursor-pointer uppercase"
                      >
                        {order.status && !ORDER_STATUSES.includes(order.status) && (
                          <option value={order.status}>{order.status}</option>
                        )}
                        {ORDER_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* View Details Button */}
                    <button
                      onClick={() => {
                        setViewingOrder(order);
                        setLiveTracking(null);
                      }}
                      className="px-2.5 py-1 bg-white text-black hover:bg-black hover:text-[#FFCB05] transition-colors border border-black text-[10px] font-extrabold uppercase flex items-center space-x-1 cursor-pointer"
                      title="Open Order Quick View Drawer"
                    >
                      <ExternalLink className="w-3 h-3" />
                      <span>View Details</span>
                    </button>

                    {/* Action Buttons */}
                    {shippingFlags.ekart_api_enabled && (
                      order.ekart_tracking_id || (order.shipping_provider === 'ekart' && order.awb_code) ? (
                        <span
                          className="px-2.5 py-1 bg-emerald-100 text-emerald-900 border border-black text-[10px] font-extrabold uppercase flex items-center space-x-1"
                          title={`Ekart Tracking ID: ${order.ekart_tracking_id || order.awb_code}`}
                        >
                          <Check className="w-3 h-3" />
                          <span>Ekart Booked</span>
                        </span>
                      ) : (
                        <button
                          onClick={() => handlePushToEkart(order.id)}
                          disabled={pushingEkartOrderId === order.id}
                          className="px-2.5 py-1 bg-[#FFCB05] text-black hover:bg-[#E63B2E] hover:text-white transition-colors border border-black text-[10px] font-extrabold uppercase flex items-center space-x-1 cursor-pointer disabled:opacity-50"
                          title="Ship via Ekart (books shipment & deducts wallet charges)"
                        >
                          {pushingEkartOrderId === order.id ? (
                            <div className="w-3 h-3 border-2 border-black border-t-transparent rounded-full animate-spin" />
                          ) : (
                            <Truck className="w-3 h-3" />
                          )}
                          <span>Ship via Ekart</span>
                        </button>
                      )
                    )}

                    {shippingFlags.shiprocket_api_enabled && (
                      <button
                        onClick={() => handlePushToShiprocket(order.id)}
                        disabled={pushingOrderId === order.id}
                        className="px-2.5 py-1 bg-black text-[#FFCB05] hover:bg-[#E63B2E] hover:text-white transition-colors border border-black text-[10px] font-extrabold uppercase flex items-center space-x-1 cursor-pointer disabled:opacity-50"
                        title="Push draft order to Shiprocket"
                      >
                        {pushingOrderId === order.id ? (
                          <div className="w-3 h-3 border-2 border-[#FFCB05] border-t-transparent rounded-full animate-spin" />
                        ) : (
                          <Truck className="w-3 h-3" />
                        )}
                        <span>{order.shiprocket_order_id ? 'Re-Sync Shiprocket' : 'Shiprocket'}</span>
                      </button>
                    )}

                    <button
                      onClick={() => openEditModal(order)}
                      className="px-2.5 py-1 bg-black text-white hover:bg-[#E63B2E] transition-colors border border-black text-[10px] font-extrabold uppercase flex items-center space-x-1 cursor-pointer"
                      title="Edit Order Details"
                    >
                      <Edit className="w-3 h-3" />
                      <span>Edit Order</span>
                    </button>

                    <button
                      onClick={() => setDeletingOrderId(order.id)}
                      className="px-2 py-1 bg-red-100 text-[#E63B2E] hover:bg-[#E63B2E] hover:text-white transition-colors border border-black text-[10px] font-extrabold uppercase cursor-pointer"
                      title="Delete Order"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>

                {/* Order Main Content Grid */}
                <div className="p-4 grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                  {/* Customer & Address Details */}
                  <div className="md:col-span-4 space-y-1.5 attiz-mono text-xs">
                    <div className="font-extrabold text-black uppercase">
                      👤 {customerName}
                    </div>
                    <div className="text-black/70 text-[11px]">
                      📞 {customerPhone}
                    </div>
                    <div className="text-black/60 text-[10px] uppercase leading-tight pt-1">
                      📍 {order.shipping_address || 'No address specified'}
                    </div>
                  </div>

                  {/* Purchased Items List */}
                  <div className="md:col-span-5 border-t md:border-t-0 md:border-l border-black/10 pt-3 md:pt-0 md:pl-4 space-y-2">
                    <span className="attiz-mono text-[9px] font-bold text-black/50 uppercase tracking-widest block">
                      Purchased Items ({order.items?.length || 0})
                    </span>
                    <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                      {order.items?.map((item, i) => (
                        <div
                          key={`${item.id || i}`}
                          className="flex items-center space-x-2 text-xs attiz-mono bg-[#FAF8F5] p-1.5 border border-black/10"
                        >
                          {item.image && item.image !== '/placeholder.png' && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={item.image}
                              alt={item.title}
                              className="w-7 h-8 object-cover border border-black/10 shrink-0"
                            />
                          )}
                          <div className="min-w-0 grow">
                            <span className="font-bold text-black uppercase block truncate text-[11px]">
                              {item.title}
                            </span>
                            <div className="flex items-center gap-2 text-[9px] text-black/60">
                              {(item.selectedSize || item.size) && <span>Size: {item.selectedSize || item.size}</span>}
                              {(item.color || item.selectedColor) && <span>Color: {item.color || item.selectedColor}</span>}
                              <span>Qty: {item.quantity}</span>
                            </div>
                          </div>
                          <span className="font-bold text-[#E63B2E] text-[11px] shrink-0">
                            ₹{((Number(item.price) || 0) * item.quantity).toLocaleString('en-IN')}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Pricing Total Column */}
                  <div className="md:col-span-3 border-t md:border-t-0 md:border-l border-black/10 pt-3 md:pt-0 md:pl-4 text-right space-y-1 attiz-mono">
                    <span className="text-[9px] font-bold text-black/50 uppercase tracking-widest block">
                      Grand Total
                    </span>
                    <span className="attiz-display text-xl font-bold text-[#E63B2E] block">
                      ₹{(order.total_price || 0).toLocaleString('en-IN')}
                    </span>
                    <span className="text-[10px] font-bold text-black/70 block uppercase">
                      Payment: {order.payment_status || 'Pending'}
                    </span>
                  </div>
                </div>

                {/* Logistics Metadata Info Bar (If synced to Ekart or Shiprocket) */}
                {(order.ekart_tracking_id || order.shiprocket_order_id || order.awb_code) && (
                  <div className="px-4 py-2 bg-[#FFCB05]/15 border-t border-black/10 text-[10px] attiz-mono flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center space-x-2 flex-wrap gap-y-1">
                      {(order.ekart_tracking_id || order.shipping_provider === 'ekart') ? (
                        <>
                          <span className="font-extrabold text-black uppercase">📦 Ekart Tracking ID:</span>
                          <span className="font-extrabold text-[#E63B2E]">{order.ekart_tracking_id || order.awb_code || 'N/A'}</span>
                        </>
                      ) : (
                        <>
                          <span className="font-extrabold text-black uppercase">🚀 Shiprocket Order ID:</span>
                          <span className="font-extrabold text-[#E63B2E]">{order.shiprocket_order_id || 'N/A'}</span>
                          {order.shiprocket_shipment_id && (
                            <span className="text-black/60">(Shipment #{order.shiprocket_shipment_id})</span>
                          )}
                        </>
                      )}
                    </div>
                    {order.awb_code && (
                      <div className="flex items-center space-x-2">
                        <span className="font-bold text-black">AWB:</span>
                        <span className="font-extrabold text-black bg-white px-1.5 py-0.5 border border-black">{order.awb_code}</span>
                        {order.courier_name && <span className="text-black/70">via {order.courier_name}</span>}
                        {order.tracking_url && (
                          <a
                            href={order.tracking_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[#E63B2E] hover:underline font-bold flex items-center gap-0.5"
                          >
                            <span>Track</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* QUICK VIEW ORDER DRAWER */}
      {viewingOrder && (() => {
        const orderNo = viewingOrder.order_number || `#${viewingOrder.id.slice(0, 8).toUpperCase()}`;
        const items = Array.isArray(viewingOrder.items) ? viewingOrder.items : [];
        const discountAmount = Number(viewingOrder.discount || 0);
        const shippingCharge = Number(viewingOrder.shipping_charge || 0);
        const itemsSubtotal = items.reduce(
          (sum, it) => sum + Number(it.unit_price ?? it.price ?? 0) * Number(it.quantity || 1),
          0
        );
        const grandTotal = Number(viewingOrder.total_price ?? (itemsSubtotal - discountAmount + shippingCharge));
        const paidAmount = Number(
          (viewingOrder as any).payments?.[0]?.amount ??
          (viewingOrder as any).paid_amount ??
          (viewingOrder as any).amount_paid ??
          (viewingOrder.payment_status === 'Paid' ? grandTotal : 0)
        );
        const isPartialCod = viewingOrder.payment_status === 'Pending' && paidAmount > 0;
        const balanceAmount = isPartialCod ? Math.max(0, grandTotal - paidAmount) : 0;
        const activities: any[] = liveTracking?.activities || [];

        return (
          <div className="fixed inset-0 z-50 overflow-hidden">
            {/* Backdrop */}
            <div
              className="absolute inset-0 bg-black/60 backdrop-blur-xs transition-opacity"
              onClick={() => setViewingOrder(null)}
            />

            {/* Slide-over Panel from Right */}
            <div className="fixed inset-y-0 right-0 max-w-full flex pl-8 sm:pl-12">
              <div className="w-screen max-w-xl bg-white border-l-4 border-black shadow-[-8px_0_0_0_#111111] flex flex-col justify-between overflow-hidden">
                {/* Header */}
                <div className="p-5 bg-[#FAF8F5] border-b-2 border-black flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="attiz-mono text-[9px] font-black uppercase tracking-widest bg-black text-[#FFCB05] px-2 py-0.5">
                        Order Quick View
                      </span>
                      <Link
                        href={`/orders/${viewingOrder.id}`}
                        className="inline-flex items-center space-x-1 attiz-mono text-[10px] font-bold text-black/70 hover:text-[#E63B2E] transition-colors uppercase underline"
                        title="Open full page"
                      >
                        <span>Full Page</span>
                        <ExternalLink className="w-3 h-3" />
                      </Link>
                    </div>
                    <h3 className="attiz-display text-xl uppercase text-black font-black">
                      {orderNo}
                    </h3>
                    <p className="attiz-mono text-[11px] text-black/60 uppercase">
                      Placed: {new Date(viewingOrder.created_at).toLocaleDateString('en-IN', {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handlePrintInvoice(viewingOrder)}
                      className="px-3 py-1.5 bg-black text-[#FFCB05] hover:bg-[#E63B2E] hover:text-white transition-colors border-2 border-black text-xs font-bold uppercase attiz-mono flex items-center space-x-1.5 cursor-pointer shadow-[2px_2px_0_0_#111]"
                      title="Print Invoice"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>Print Bill</span>
                    </button>
                    <button
                      onClick={() => setViewingOrder(null)}
                      className="p-1.5 border-2 border-black bg-white hover:bg-black hover:text-white transition-colors cursor-pointer"
                      title="Close Drawer"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                </div>

                {/* Scrollable Content Body */}
                <div className="flex-1 overflow-y-auto p-5 space-y-5 attiz-mono text-xs">
                  {/* Status Badges Row */}
                  <div className="flex flex-wrap items-center justify-between gap-2 p-3 bg-[#FAF8F5] border border-black/15">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] text-black/60 font-bold uppercase">Status:</span>
                      <span className="px-2 py-0.5 bg-[#FFCB05] border border-black text-black font-extrabold uppercase text-[10px]">
                        {viewingOrder.status || 'Confirmed'}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] text-black/60 font-bold uppercase">Payment:</span>
                      <span
                        className={`px-2 py-0.5 border border-black font-extrabold uppercase text-[10px] ${
                          viewingOrder.payment_status === 'Paid'
                            ? 'bg-green-100 text-green-800'
                            : viewingOrder.payment_status === 'Refunded'
                            ? 'bg-purple-100 text-purple-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {viewingOrder.payment_status || 'Pending'}
                      </span>
                    </div>
                  </div>

                  {/* Partial COD Outstanding Notice */}
                  {isPartialCod && balanceAmount > 0 && (
                    <div className="p-3 bg-[#FFCB05]/20 border-2 border-black flex items-center justify-between gap-3 uppercase">
                      <div className="flex items-center space-x-2">
                        <Banknote className="w-5 h-5 text-[#E63B2E] shrink-0" />
                        <div>
                          <div className="text-[9px] font-bold text-black/70">Partial COD Balance Due</div>
                          <div className="text-xs font-black text-black">Collect on Delivery:</div>
                        </div>
                      </div>
                      <span className="text-sm font-black text-[#E63B2E] bg-white border border-black px-2.5 py-0.5 shadow-[1.5px_1.5px_0_0_#111]">
                        ₹{balanceAmount.toLocaleString('en-IN')}
                      </span>
                    </div>
                  )}

                  {/* Shipping & Customer Details */}
                  <div className="p-4 bg-[#FAF8F5] border border-black/15 space-y-2">
                    <h4 className="attiz-display text-xs uppercase text-black flex items-center space-x-1.5 font-bold">
                      <MapPin className="w-4 h-4 text-black/80" />
                      <span>Shipping Address</span>
                    </h4>
                    <div className="space-y-1 text-[11px] uppercase text-black/80">
                      <div className="font-extrabold text-black flex items-center space-x-1.5">
                        <User className="w-3.5 h-3.5 text-black/60" />
                        <span>{viewingOrder.shipping_name || viewingOrder.customer_name || 'Customer'}</span>
                      </div>
                      <div className="flex items-center space-x-1.5">
                        <Phone className="w-3.5 h-3.5 text-black/60" />
                        <span>{viewingOrder.shipping_phone || viewingOrder.customer_phone || 'No phone'}</span>
                      </div>
                      <p className="pt-1 text-black/70 leading-relaxed">
                        {viewingOrder.shipping_address ||
                          `${viewingOrder.shipping_address1 || ''} ${viewingOrder.shipping_address2 || ''}, ${viewingOrder.shipping_city || ''}, ${viewingOrder.shipping_state || ''} ${viewingOrder.shipping_postal_code || ''}`}
                      </p>
                    </div>
                  </div>

                  {/* Logistics / Courier Details */}
                  <div className="p-4 bg-[#FAF8F5] border border-black/15 space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="attiz-display text-xs uppercase text-black flex items-center space-x-1.5 font-bold">
                        <Truck className="w-4 h-4 text-[#E63B2E]" />
                        <span>Logistics & Courier</span>
                      </h4>
                      <button
                        onClick={() => fetchLiveTrackingForOrder(viewingOrder.id)}
                        disabled={isTrackingLoading}
                        className="inline-flex items-center space-x-1 px-2.5 py-1 bg-black text-[#FFCB05] hover:bg-[#E63B2E] hover:text-white transition-colors text-[10px] font-bold uppercase cursor-pointer"
                      >
                        <RotateCw className={`w-3 h-3 ${isTrackingLoading ? 'animate-spin text-[#E63B2E]' : ''}`} />
                        <span>{isTrackingLoading ? 'Fetching...' : liveTracking ? 'Refresh Track' : 'Live Tracking'}</span>
                      </button>
                    </div>

                    <div className="space-y-1.5 text-[11px] uppercase">
                      {viewingOrder.courier_name && (
                        <div>Courier: <strong className="text-black">{viewingOrder.courier_name}</strong></div>
                      )}
                      {viewingOrder.awb_code && (
                        <div className="flex items-center gap-2">
                          <span>AWB: <strong className="text-black">{viewingOrder.awb_code}</strong></span>
                          {viewingOrder.tracking_url && (
                            <a
                              href={viewingOrder.tracking_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[#E63B2E] font-bold flex items-center gap-0.5 underline"
                            >
                              <span>Courier Link</span>
                              <ExternalLink className="w-2.5 h-2.5" />
                            </a>
                          )}
                        </div>
                      )}
                      {viewingOrder.ekart_tracking_id && (
                        <div className="text-black/60 text-[10px]">
                          Ekart Tracking ID: {viewingOrder.ekart_tracking_id}
                        </div>
                      )}
                      {viewingOrder.shiprocket_order_id && (
                        <div className="text-black/60 text-[10px]">
                          Shiprocket Order ID: {viewingOrder.shiprocket_order_id}
                          {viewingOrder.shiprocket_shipment_id && ` | Shipment ID: ${viewingOrder.shiprocket_shipment_id}`}
                        </div>
                      )}
                    </div>

                    {/* Live Tracking Checkpoints */}
                    {liveTracking?.current_status && (
                      <div className="pt-2 border-t border-black/10">
                        <span className="text-[10px] font-bold text-black bg-[#FFCB05] px-2 py-0.5 uppercase border border-black inline-block mb-2">
                          Live Status: {liveTracking.current_status}
                        </span>
                        {activities.length > 0 && (
                          <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                            {activities.slice(0, 5).map((act: any, idx: number) => (
                              <div key={idx} className="p-1.5 bg-white border border-black/10 text-[10px]">
                                <div className="font-bold text-black">{act.activity || act.status}</div>
                                {act.location && <div className="text-black/60">📍 {act.location}</div>}
                                {act.date && <div className="text-black/40 text-[9px]">{act.date}</div>}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Ordered Items */}
                  <div className="space-y-2">
                    <h4 className="attiz-display text-xs uppercase text-black font-bold">
                      Items Ordered ({items.length})
                    </h4>
                    <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                      {items.map((item, idx) => {
                        const unitPrice = Number(item.unit_price ?? item.price ?? 0);
                        const qty = Number(item.quantity || 1);
                        return (
                          <div
                            key={idx}
                            className="flex items-center justify-between p-2.5 bg-[#FAF8F5] border border-black/10 text-xs"
                          >
                            <div className="flex items-center space-x-2.5">
                              {item.image && (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={item.image}
                                  alt={item.title}
                                  className="w-10 h-10 object-cover border border-black/10 bg-white"
                                />
                              )}
                              <div>
                                <h5 className="font-bold text-black uppercase leading-tight">{item.title}</h5>
                                <div className="text-[10px] text-black/60 uppercase">
                                  {item.selectedSize && `Size: ${item.selectedSize} · `}
                                  {item.color && `Color: ${item.color} · `}
                                  Qty: {qty}
                                </div>
                              </div>
                            </div>
                            <span className="font-extrabold text-[#E63B2E] text-xs">
                              ₹{(unitPrice * qty).toLocaleString('en-IN')}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Payment Breakdown */}
                  <div className="p-3 bg-[#FAF8F5] border border-black/15 space-y-1.5 text-xs">
                    <div className="flex justify-between text-black/70">
                      <span>Subtotal</span>
                      <span>₹{itemsSubtotal.toLocaleString('en-IN')}</span>
                    </div>
                    {discountAmount > 0 && (
                      <div className="flex justify-between text-[#E63B2E] font-bold">
                        <span>Discount</span>
                        <span>-₹{discountAmount.toLocaleString('en-IN')}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-black/70">
                      <span>Delivery Charges</span>
                      <span>{shippingCharge === 0 ? 'FREE' : `₹${shippingCharge.toLocaleString('en-IN')}`}</span>
                    </div>
                    <div className="flex justify-between border-t border-black/15 pt-1.5 font-black text-black text-sm">
                      <span>Total Amount</span>
                      <span className="text-[#E63B2E]">₹{grandTotal.toLocaleString('en-IN')}</span>
                    </div>
                  </div>
                </div>

                {/* Footer Actions */}
                <div className="p-4 bg-[#FAF8F5] border-t-2 border-black flex items-center justify-between gap-3">
                  <button
                    onClick={() => {
                      const toEdit = viewingOrder;
                      setViewingOrder(null);
                      openEditModal(toEdit);
                    }}
                    className="px-4 py-2 border-2 border-black bg-black text-white hover:bg-[#E63B2E] attiz-mono text-xs font-bold uppercase transition-colors cursor-pointer"
                  >
                    Edit This Order
                  </button>
                  <button
                    onClick={() => setViewingOrder(null)}
                    className="px-4 py-2 border-2 border-black bg-white text-black hover:bg-black hover:text-white attiz-mono text-xs font-bold uppercase transition-colors cursor-pointer"
                  >
                    Close Drawer
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* EDIT ORDER MODAL */}
      {editingOrder && editForm && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-xs z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border-4 border-black w-full max-w-3xl max-h-[90vh] overflow-y-auto p-6 shadow-[8px_8px_0_0_#111111] space-y-6 my-8">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b-2 border-black pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="attiz-mono text-[9px] font-extrabold uppercase tracking-widest bg-black text-[#FFCB05] px-2 py-0.5">
                    Admin Order Editor
                  </span>
                  <Link
                    href={`/orders/${editingOrder.id}`}
                    className="inline-flex items-center space-x-1 attiz-mono text-[10px] font-bold text-black/70 hover:text-[#E63B2E] transition-colors uppercase underline"
                    title="View Customer Order Details page"
                  >
                    <span>View Customer Page</span>
                    <ExternalLink className="w-3 h-3" />
                  </Link>
                </div>
                <h3 className="attiz-display text-xl uppercase text-black mt-1">
                  Modify Order #{editingOrder.order_number || editingOrder.id.slice(0, 8)}
                </h3>
              </div>

              <button
                onClick={() => {
                  setEditingOrder(null);
                  setEditForm(null);
                }}
                className="p-1 border-2 border-black hover:bg-black hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form Content */}
            <form onSubmit={handleSaveOrderEdits} className="space-y-6 attiz-mono text-xs">
              {/* Order & Payment Status Section */}
              <div className="bg-[#FAF8F5] border-2 border-black p-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold text-black uppercase tracking-wider mb-1">
                    Order Fulfillment Status <span className="text-[#E63B2E]">*</span>
                  </label>
                  <select
                    value={editForm.status}
                    onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
                    className="w-full border-2 border-black p-2 font-bold bg-white text-black focus:outline-none uppercase cursor-pointer"
                  >
                    {ORDER_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-black uppercase tracking-wider mb-1">
                    Payment Status <span className="text-[#E63B2E]">*</span>
                  </label>
                  <select
                    value={editForm.payment_status}
                    onChange={(e) => setEditForm({ ...editForm, payment_status: e.target.value })}
                    className="w-full border-2 border-black p-2 font-bold bg-white text-black focus:outline-none uppercase cursor-pointer"
                  >
                    {PAYMENT_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Customer & Delivery Address Information */}
              <div className="space-y-3">
                <h4 className="attiz-display text-sm uppercase text-black border-b border-black/10 pb-1">
                  Recipient & Shipping Details
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold text-black/80 uppercase mb-1">
                      Recipient Name
                    </label>
                    <input
                      type="text"
                      required
                      value={editForm.shipping_name}
                      onChange={(e) => setEditForm({ ...editForm, shipping_name: e.target.value })}
                      className="w-full border border-black/30 p-2 font-bold text-black uppercase focus:border-black focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-black/80 uppercase mb-1">
                      Contact Phone
                    </label>
                    <input
                      type="text"
                      required
                      value={editForm.shipping_phone}
                      onChange={(e) => setEditForm({ ...editForm, shipping_phone: e.target.value })}
                      className="w-full border border-black/30 p-2 font-bold text-black uppercase focus:border-black focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-black/80 uppercase mb-1">
                    Street Address Line 1
                  </label>
                  <input
                    type="text"
                    required
                    value={editForm.shipping_address1}
                    onChange={(e) => setEditForm({ ...editForm, shipping_address1: e.target.value })}
                    className="w-full border border-black/30 p-2 font-bold text-black uppercase focus:border-black focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-black/80 uppercase mb-1">
                    Address Line 2 (Optional)
                  </label>
                  <input
                    type="text"
                    value={editForm.shipping_address2}
                    onChange={(e) => setEditForm({ ...editForm, shipping_address2: e.target.value })}
                    className="w-full border border-black/30 p-2 font-bold text-black uppercase focus:border-black focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold text-black/80 uppercase mb-1">
                      City
                    </label>
                    <input
                      type="text"
                      required
                      value={editForm.shipping_city}
                      onChange={(e) => setEditForm({ ...editForm, shipping_city: e.target.value })}
                      className="w-full border border-black/30 p-2 font-bold text-black uppercase focus:border-black focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-black/80 uppercase mb-1">
                      State
                    </label>
                    <input
                      type="text"
                      required
                      value={editForm.shipping_state}
                      onChange={(e) => setEditForm({ ...editForm, shipping_state: e.target.value })}
                      className="w-full border border-black/30 p-2 font-bold text-black uppercase focus:border-black focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-black/80 uppercase mb-1">
                      PIN / Postal Code
                    </label>
                    <input
                      type="text"
                      required
                      value={editForm.shipping_postal_code}
                      onChange={(e) => setEditForm({ ...editForm, shipping_postal_code: e.target.value })}
                      className="w-full border border-black/30 p-2 font-bold text-black uppercase focus:border-black focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Order Items Table & Management */}
              <div className="space-y-3">
                <div className="flex items-center justify-between border-b border-black/10 pb-1">
                  <h4 className="attiz-display text-sm uppercase text-black">
                    Modify Purchased Items ({editForm.items.length})
                  </h4>
                  <button
                    type="button"
                    onClick={() => {
                      setEditForm({
                        ...editForm,
                        items: [
                          ...editForm.items,
                          {
                            title: 'New Product Item',
                            size: 'M',
                            color: '',
                            quantity: 1,
                            price: 999,
                          },
                        ],
                      });
                    }}
                    className="px-2 py-1 bg-black text-[#FFCB05] text-[10px] font-bold uppercase flex items-center space-x-1 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Add Item</span>
                  </button>
                </div>

                <div className="space-y-3 max-h-56 overflow-y-auto border border-black/15 p-2 bg-[#FAF8F5]">
                  {editForm.items.map((item, idx) => (
                    <div
                      key={idx}
                      className="bg-white border border-black/20 p-3 flex flex-wrap items-center justify-between gap-2"
                    >
                      <div className="grow space-y-2 min-w-[200px]">
                        <input
                          type="text"
                          value={item.title}
                          onChange={(e) => {
                            const newItems = [...editForm.items];
                            newItems[idx].title = e.target.value;
                            setEditForm({ ...editForm, items: newItems });
                          }}
                          placeholder="Item Title"
                          className="w-full border border-black/20 p-1 font-bold uppercase text-xs"
                        />
                        <div className="flex flex-wrap gap-2">
                          <input
                            type="text"
                            value={item.size || ''}
                            onChange={(e) => {
                              const newItems = [...editForm.items];
                              newItems[idx].size = e.target.value;
                              setEditForm({ ...editForm, items: newItems });
                            }}
                            placeholder="Size (e.g. M)"
                            className="w-24 border border-black/20 p-1 text-[10px] font-bold uppercase"
                          />
                          <input
                            type="text"
                            value={item.color || ''}
                            onChange={(e) => {
                              const newItems = [...editForm.items];
                              newItems[idx].color = e.target.value;
                              setEditForm({ ...editForm, items: newItems });
                            }}
                            placeholder="Color"
                            className="w-24 border border-black/20 p-1 text-[10px] font-bold uppercase"
                          />
                        </div>
                      </div>

                      <div className="flex items-center space-x-2 shrink-0">
                        <div>
                          <label className="block text-[8px] font-bold text-black/50 uppercase">Qty</label>
                          <input
                            type="number"
                            min="1"
                            value={item.quantity}
                            onChange={(e) => {
                              const newItems = [...editForm.items];
                              newItems[idx].quantity = Math.max(1, parseInt(e.target.value) || 1);
                              setEditForm({ ...editForm, items: newItems });
                            }}
                            className="w-14 border border-black/20 p-1 text-xs font-bold text-center"
                          />
                        </div>

                        <div>
                          <label className="block text-[8px] font-bold text-black/50 uppercase">Price (₹)</label>
                          <input
                            type="number"
                            min="0"
                            value={item.price}
                            onChange={(e) => {
                              const newItems = [...editForm.items];
                              newItems[idx].price = Math.max(0, parseFloat(e.target.value) || 0);
                              setEditForm({ ...editForm, items: newItems });
                            }}
                            className="w-20 border border-black/20 p-1 text-xs font-bold text-center"
                          />
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            const newItems = editForm.items.filter((_, i) => i !== idx);
                            setEditForm({ ...editForm, items: newItems });
                          }}
                          className="p-1 bg-red-100 text-[#E63B2E] hover:bg-[#E63B2E] hover:text-white transition-colors border border-black text-xs font-bold uppercase cursor-pointer"
                          title="Remove item"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Recalculated Total Footer with Discount & Shipping */}
                <div className="bg-[#FAF8F5] p-3 border border-black/20 space-y-2 text-xs attiz-mono">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[9px] font-bold text-black uppercase mb-1">
                        Discount (₹)
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={editForm.discount}
                        onChange={(e) =>
                          setEditForm({
                            ...editForm,
                            discount: Math.max(0, parseFloat(e.target.value) || 0),
                          })
                        }
                        className="w-full border border-black/30 p-1.5 font-bold text-black focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[9px] font-bold text-black uppercase mb-1">
                        Shipping Charge (₹)
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={editForm.shipping_charge}
                        onChange={(e) =>
                          setEditForm({
                            ...editForm,
                            shipping_charge: Math.max(0, parseFloat(e.target.value) || 0),
                          })
                        }
                        className="w-full border border-black/30 p-1.5 font-bold text-black focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="pt-2 border-t border-black/10 flex flex-wrap justify-between items-center text-black font-bold text-xs gap-2">
                    <div>
                      <span>Subtotal: ₹{editCalculatedSubtotal.toLocaleString('en-IN')}</span>
                      {Number(editForm.discount) > 0 && (
                        <span className="text-[#E63B2E] ml-2">(-₹{Number(editForm.discount).toLocaleString('en-IN')})</span>
                      )}
                      {Number(editForm.shipping_charge) > 0 && (
                        <span className="text-black/70 ml-2">(+₹{Number(editForm.shipping_charge).toLocaleString('en-IN')})</span>
                      )}
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] text-black/50 block uppercase">Final Payable Total</span>
                      <span className="attiz-display text-lg font-bold text-[#E63B2E]">
                        ₹{editCalculatedTotal.toLocaleString('en-IN')}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Manual Logistics & Tracking Assignment (for Ekart Admin Portal / Shiprocket) */}
              <div className="bg-[#FAF8F5] border border-black/20 p-4 space-y-3">
                <h4 className="attiz-display text-sm uppercase text-black border-b border-black/10 pb-1">
                  Logistics &amp; Tracking (Optional Manual Entry)
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold text-black/80 uppercase mb-1">
                      Shipping Provider
                    </label>
                    <select
                      value={editForm.shipping_provider}
                      onChange={(e) => setEditForm({ ...editForm, shipping_provider: e.target.value })}
                      className="w-full border border-black/30 p-2 font-bold bg-white text-black uppercase focus:border-black focus:outline-none cursor-pointer"
                    >
                      <option value="">Not Assigned</option>
                      <option value="ekart">Ekart</option>
                      <option value="shiprocket">Shiprocket</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-black/80 uppercase mb-1">
                      Ekart Tracking ID
                    </label>
                    <input
                      type="text"
                      value={editForm.ekart_tracking_id}
                      onChange={(e) => setEditForm({ ...editForm, ekart_tracking_id: e.target.value })}
                      placeholder="e.g. LUAC0001885806"
                      className="w-full border border-black/30 p-2 font-bold text-black focus:border-black focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-black/80 uppercase mb-1">
                      AWB / Waybill Code
                    </label>
                    <input
                      type="text"
                      value={editForm.awb_code}
                      onChange={(e) => setEditForm({ ...editForm, awb_code: e.target.value })}
                      placeholder="Waybill number"
                      className="w-full border border-black/30 p-2 font-bold text-black focus:border-black focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-black/80 uppercase mb-1">
                      Courier Name
                    </label>
                    <input
                      type="text"
                      value={editForm.courier_name}
                      onChange={(e) => setEditForm({ ...editForm, courier_name: e.target.value })}
                      placeholder="e.g. EKART"
                      className="w-full border border-black/30 p-2 font-bold text-black uppercase focus:border-black focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-black/80 uppercase mb-1">
                    Tracking URL (Optional — auto-filled for Ekart if blank)
                  </label>
                  <input
                    type="text"
                    value={editForm.tracking_url}
                    onChange={(e) => setEditForm({ ...editForm, tracking_url: e.target.value })}
                    placeholder="https://app.elite.ekartlogistics.in/track/..."
                    className="w-full border border-black/30 p-2 font-bold text-black focus:border-black focus:outline-none"
                  />
                </div>
              </div>

              {/* Modal Buttons */}
              <div className="flex justify-end space-x-3 pt-3 border-t-2 border-black">
                <button
                  type="button"
                  onClick={() => {
                    setEditingOrder(null);
                    setEditForm(null);
                  }}
                  className="px-5 py-2.5 border-2 border-black bg-white text-black hover:bg-black/5 font-bold uppercase transition-colors cursor-pointer"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-6 py-2.5 border-2 border-black bg-[#E63B2E] text-white hover:bg-black font-bold uppercase transition-colors flex items-center space-x-2 cursor-pointer disabled:opacity-50"
                >
                  {isSaving ? (
                    <span>Saving Changes...</span>
                  ) : (
                    <>
                      <Save className="w-4 h-4" />
                      <span>Save Order Modifications</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DELETE CONFIRMATION MODAL */}
      {deletingOrderId && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white border-4 border-black p-6 max-w-md w-full shadow-[8px_8px_0_0_#111111] space-y-4">
            <div className="flex items-center space-x-2 text-[#E63B2E]">
              <AlertCircle className="w-6 h-6 shrink-0" />
              <h3 className="attiz-display text-lg uppercase font-bold text-black">
                Confirm Delete Order
              </h3>
            </div>
            <p className="attiz-mono text-xs text-black/70 leading-relaxed uppercase">
              Are you sure you want to permanently delete this order? This action cannot be undone.
            </p>
            <div className="flex justify-end space-x-3 pt-2">
              <button
                onClick={() => setDeletingOrderId(null)}
                className="px-4 py-2 border-2 border-black bg-white text-black attiz-mono text-xs font-bold uppercase cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={() => handleDeleteOrder(deletingOrderId)}
                className="px-4 py-2 border-2 border-black bg-[#E63B2E] text-white hover:bg-black attiz-mono text-xs font-bold uppercase cursor-pointer"
              >
                Delete Permanently
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
