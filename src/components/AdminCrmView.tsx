import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Check,
  Edit3,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Package,
  Plus,
  RefreshCw,
  Search,
  Send,
  Server,
  ShoppingCart,
  Trash2,
  Users,
} from 'lucide-react';
import type {
  AdminNotification,
  CustomerSummary,
  Order,
  OrderStatus,
  Product,
  QikinkStatusSummary,
} from '../types/commerce';
import { formatInr, PRINT_SIZE_SPECS } from '../utils/commerceRules';
import { ArtworkImage } from './ArtworkImage';
import { AdminProductModal } from './AdminProductModal';
import { AdminQikinkPanel } from './AdminQikinkPanel';

type AdminTab = 'overview' | 'orders' | 'products' | 'customers' | 'qikink';

interface DashboardPayload {
  metrics: {
    totalRevenueInr: number;
    deliveredRevenueInr: number;
    knownCostsInr: number;
    recordedContributionInr: number;
    costedOrders: number;
    paidOrders: number;
    totalOrders: number;
    pendingFulfillmentCount: number;
    syncedCount: number;
    activeProductsCount: number;
    inHousePercent: number;
    unreadNotifications: number;
  };
  products: Product[];
  orders: Order[];
  notifications: AdminNotification[];
  customers: CustomerSummary[];
  qikink: QikinkStatusSummary;
  paymentsLive: boolean;
}

interface AdminCrmViewProps {
  token: string;
  onLogout: () => void;
  onOpenStorefront: () => void;
  onCatalogMutated: () => void;
}

const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending: 'Pending',
  synced_to_qikink: 'Dispatched',
  in_production: 'In Production',
  shipped: 'Shipped',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

const ORDER_STATUS_COLORS: Record<OrderStatus, string> = {
  pending: 'text-amber-700',
  synced_to_qikink: 'text-blue-700',
  in_production: 'text-indigo-700',
  shipped: 'text-emerald-700',
  delivered: 'text-emerald-800',
  cancelled: 'text-red-700',
};

function displayLegacyNote(value: string): string {
  return value.replace(/Qikink Sandbox/gi, 'Legacy test fulfillment').replace(/sandbox/gi, 'test environment');
}

function formatDateShort(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function AdminCrmView({
  token,
  onLogout,
  onOpenStorefront,
  onCatalogMutated,
}: AdminCrmViewProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Orders view state
  const [orderStatusFilter, setOrderStatusFilter] = useState<'all' | OrderStatus>('all');
  const [orderSearch, setOrderSearch] = useState('');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [syncingOrderId, setSyncingOrderId] = useState<string | null>(null);
  const [syncNotice, setSyncNotice] = useState<{ ok: boolean; text: string } | null>(null);

  // Products view state
  const [productSearch, setProductSearch] = useState('');
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  const fetchDashboard = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/dashboard', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        onLogout();
        return;
      }
      if (!res.ok) {
        throw new Error('Failed to load dashboard');
      }
      const payload = (await res.json()) as DashboardPayload;
      setData(payload);
      setError(null);
    } catch {
      setError('Unable to refresh CRM data from server.');
    } finally {
      setLoading(false);
    }
  }, [token, onLogout]);

  useEffect(() => {
    fetchDashboard();
    const timer = window.setInterval(fetchDashboard, 8000);
    return () => window.clearInterval(timer);
  }, [fetchDashboard]);

  const filteredOrders = useMemo(() => {
    if (!data) return [];
    const q = orderSearch.trim().toLowerCase();
    return data.orders.filter((order) => {
      const statusOk = orderStatusFilter === 'all' || order.status === orderStatusFilter;
      const queryOk =
        !q ||
        order.orderNumber.toLowerCase().includes(q) ||
        `${order.shippingAddress.firstName} ${order.shippingAddress.lastName}`
          .toLowerCase()
          .includes(q) ||
        order.shippingAddress.city.toLowerCase().includes(q);
      return statusOk && queryOk;
    });
  }, [data, orderStatusFilter, orderSearch]);

  const selectedOrder = useMemo(() => {
    if (!data) return null;
    return data.orders.find((o) => o.id === selectedOrderId) || filteredOrders[0] || null;
  }, [data, selectedOrderId, filteredOrders]);

  const filteredProducts = useMemo(() => {
    if (!data) return [];
    const q = productSearch.trim().toLowerCase();
    return data.products.filter(
      (p) =>
        !q ||
        p.title.toLowerCase().includes(q) ||
        p.zodiacSign.toLowerCase().includes(q) ||
        p.variants['20x30'].qikinkSku.toLowerCase().includes(q)
    );
  }, [data, productSearch]);

  const handleMarkAllRead = async () => {
    await fetch('/api/admin/notifications/read', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({}),
    });
    fetchDashboard();
  };

  const handleUpdateOrderStatus = async (orderId: string, status: OrderStatus) => {
    await fetch(`/api/admin/orders/${encodeURIComponent(orderId)}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ status }),
    });
    fetchDashboard();
  };

  const handleQikinkSync = async (orderId: string) => {
    setSyncingOrderId(orderId);
    setSyncNotice(null);
    try {
      const res = await fetch(`/api/admin/orders/${encodeURIComponent(orderId)}/qikink-sync`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: '{}',
      });
      const result = (await res.json()) as { ok: boolean; message: string };
      setSyncNotice({ ok: result.ok, text: result.message });
      fetchDashboard();
    } catch {
      setSyncNotice({ ok: false, text: 'Network error while dispatching to print fulfillment.' });
    } finally {
      setSyncingOrderId(null);
    }
  };

  const handleDeleteProduct = async (product: Product) => {
    const res = await fetch(`/api/admin/products/${encodeURIComponent(product.id)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      fetchDashboard();
      onCatalogMutated();
    }
  };

  const handleSignOut = async () => {
    try {
      await fetch('/api/admin/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
    } finally {
      onLogout();
    }
  };

  const navItems: Array<{ id: AdminTab; label: string; icon: typeof LayoutDashboard; count?: number }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    {
      id: 'orders',
      label: 'Orders',
      icon: ShoppingCart,
      count: data?.metrics.pendingFulfillmentCount,
    },
    { id: 'products', label: 'Products', icon: Package, count: data?.products.length },
    { id: 'customers', label: 'Customers', icon: Users, count: data?.customers.length },
    { id: 'qikink', label: 'Fulfillment API', icon: Server },
  ];

  const tabTitles: Record<AdminTab, string> = {
    overview: 'Overview',
    orders: 'Orders & Fulfillment',
    products: 'Products & Pricing',
    customers: 'Customers',
    qikink: 'Print Fulfillment API',
  };

  return (
    <div className="min-h-screen bg-[#F5F5F4] text-neutral-950 flex flex-col lg:flex-row">
      {/* Fixed 252px Left Sidebar */}
      <aside className="lg:w-[252px] shrink-0 bg-[#141210] text-white flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-neutral-800">
        <div>
          <div className="px-5 h-16 flex items-center justify-between border-b border-white/10">
            <div>
              <span className="font-display text-lg font-extrabold tracking-tight text-white">
                BagaBay
              </span>
              <span className="text-xs font-mono text-[#FFD426] ml-2">CRM</span>
            </div>
            <span className="text-[11px] font-mono text-white/60">admin</span>
          </div>

          <nav aria-label="Admin CRM navigation" className="p-3 flex lg:flex-col gap-1 overflow-x-auto">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#D91F26] text-white'
                      : 'text-neutral-300 hover:bg-white/8 hover:text-white'
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </span>
                  {typeof item.count === 'number' && item.count > 0 && (
                    <span className="font-mono text-xs tabular-nums text-[#FFD426]">
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-3 border-t border-white/10 flex lg:flex-col gap-2">
          <button
            type="button"
            onClick={onOpenStorefront}
            className="flex-1 lg:w-full h-10 px-3.5 rounded-xl bg-white/8 hover:bg-white/14 text-xs font-semibold text-white inline-flex items-center justify-center lg:justify-start gap-2 whitespace-nowrap"
          >
            <ExternalLink className="w-3.5 h-3.5 text-[#FFD426]" />
            <span>View Live Storefront</span>
          </button>
          <button
            type="button"
            onClick={handleSignOut}
            className="flex-1 lg:w-full h-10 px-3.5 rounded-xl border border-white/15 hover:bg-white/8 text-xs font-semibold text-neutral-300 inline-flex items-center justify-center lg:justify-start gap-2 whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract: Breadcrumb Left — 1–2 Actions Right */}
        <header className="h-16 bg-white border-b border-neutral-200 px-6 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-2 text-sm min-w-0">
            <span className="text-neutral-500 whitespace-nowrap">admin@bagabay.in</span>
            <span className="text-neutral-300">/</span>
            <h1 className="font-display font-bold text-neutral-950 truncate">
              {tabTitles[activeTab]}
            </h1>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={fetchDashboard}
              aria-label="Refresh CRM data"
              className="h-9 px-3 rounded-lg border border-neutral-200 text-xs font-semibold text-neutral-700 hover:bg-neutral-50 inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setEditingProduct(null);
                setProductModalOpen(true);
              }}
              className="h-9 px-4 rounded-lg bg-[#D91F26] hover:bg-[#B81920] text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Artwork</span>
            </button>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 p-6 max-w-[1400px] w-full mx-auto space-y-6">
          {error && (
            <div role="alert" className="p-4 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
              {error}
            </div>
          )}

          {loading || !data ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="h-28 rounded-xl bg-white border border-neutral-200 animate-pulse" />
              ))}
            </div>
          ) : (
            <>
              {/* OVERVIEW TAB */}
              {activeTab === 'overview' && (
                <div className="space-y-6">
                  {/* 4 Tabular KPI Metrics */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="bg-white rounded-xl border border-neutral-200 p-5">
                      <p className="text-xs font-medium text-neutral-500">Captured revenue</p>
                      <p className="font-mono text-2xl font-bold text-neutral-950 mt-2 tabular-nums">
                        {formatInr(data.metrics.totalRevenueInr)}
                      </p>
                      <p className="text-xs text-neutral-500 mt-1">
                        {data.metrics.paidOrders} paid orders · Delivered {formatInr(data.metrics.deliveredRevenueInr)}
                      </p>
                    </div>

                    <div className="bg-white rounded-xl border border-neutral-200 p-5">
                      <p className="text-xs font-medium text-neutral-500">Pending Dispatch</p>
                      <p className="font-mono text-2xl font-bold text-[#BC1E22] mt-2 tabular-nums">
                        {data.metrics.pendingFulfillmentCount}
                      </p>
                      <p className="text-xs text-neutral-500 mt-1">
                        {data.metrics.syncedCount} orders dispatched for printing
                      </p>
                    </div>

                    <div className="bg-white rounded-xl border border-neutral-200 p-5">
                      <p className="text-xs font-medium text-neutral-500">Active Artworks</p>
                      <p className="font-mono text-2xl font-bold text-neutral-950 mt-2 tabular-nums">
                        {data.metrics.activeProductsCount}
                      </p>
                      <p className="text-xs text-neutral-500 mt-1">
                        {data.metrics.inHousePercent}% exclusive in-house designs
                      </p>
                    </div>

                    <div className="bg-white rounded-xl border border-neutral-200 p-5">
                      <p className="text-xs font-medium text-neutral-500">Unread Alerts</p>
                      <p className="font-mono text-2xl font-bold text-neutral-950 mt-2 tabular-nums">
                        {data.metrics.unreadNotifications}
                      </p>
                      <p className="text-xs text-neutral-500 mt-1">
                        Fulfillment mode: <span className="font-mono uppercase">{data.qikink.env}</span>
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="bg-white rounded-xl border p-5"><p className="text-xs text-neutral-600">Recorded costs (including refunds)</p><p className="font-bold text-2xl">{formatInr(data.metrics.knownCostsInr)}</p></div>
                    <div className="bg-white rounded-xl border p-5"><p className="text-xs text-neutral-600">Contribution on costed orders (not net profit)</p><p className="font-bold text-2xl">{formatInr(data.metrics.recordedContributionInr)}</p><p className="text-xs">{data.metrics.costedOrders} of {data.metrics.paidOrders} paid orders costed</p></div>
                  </div>
                  {/* Two-Column Split: Recent Orders + Live Notification Feed */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    <div className="lg:col-span-7 bg-white rounded-xl border border-neutral-200 overflow-hidden">
                      <div className="px-5 py-4 border-b border-neutral-200 flex items-center justify-between">
                        <h2 className="font-display text-sm font-extrabold text-neutral-950">
                          Recent Storefront Orders
                        </h2>
                        <button
                          type="button"
                          onClick={() => setActiveTab('orders')}
                          className="text-xs font-semibold text-[#D91F26] hover:underline"
                        >
                          Manage All Orders
                        </button>
                      </div>

                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-neutral-50 border-b border-neutral-200 text-neutral-500">
                            <tr>
                              <th className="px-4 py-2.5 font-semibold">Order</th>
                              <th className="px-4 py-2.5 font-semibold">Customer</th>
                              <th className="px-4 py-2.5 font-semibold">Status</th>
                              <th className="px-4 py-2.5 font-semibold text-right">Total</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-neutral-100">
                            {data.orders.slice(0, 6).map((order) => (
                              <tr
                                key={order.id}
                                className="hover:bg-neutral-50 cursor-pointer"
                                onClick={() => {
                                  setSelectedOrderId(order.id);
                                  setActiveTab('orders');
                                }}
                              >
                                <td className="px-4 py-3 font-mono font-semibold text-neutral-900">
                                  #{order.orderNumber}{order.isTest ? ' · Test order' : ''}
                                </td>
                                <td className="px-4 py-3 text-neutral-700">
                                  {order.shippingAddress.firstName} {order.shippingAddress.lastName}
                                  <span className="text-neutral-400"> · {order.shippingAddress.city}</span>
                                </td>
                                <td className={`px-4 py-3 font-semibold ${ORDER_STATUS_COLORS[order.status]}`}>
                                  {ORDER_STATUS_LABELS[order.status]}
                                </td>
                                <td className="px-4 py-3 font-mono font-semibold text-right tabular-nums">
                                  {formatInr(order.totalInr)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* Live Notifications Feed */}
                    <div className="lg:col-span-5 bg-white rounded-xl border border-neutral-200 overflow-hidden flex flex-col">
                      <div className="px-5 py-4 border-b border-neutral-200 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Bell className="w-4 h-4 text-[#D91F26]" />
                          <h2 className="font-display text-sm font-extrabold text-neutral-950">
                            Order Notifications
                          </h2>
                        </div>
                        {data.metrics.unreadNotifications > 0 && (
                          <button
                            type="button"
                            onClick={handleMarkAllRead}
                            className="text-xs font-semibold text-neutral-600 hover:text-neutral-950 inline-flex items-center gap-1"
                          >
                            <Check className="w-3.5 h-3.5" />
                            Mark all read
                          </button>
                        )}
                      </div>

                      <div className="divide-y divide-neutral-100 max-h-[380px] overflow-y-auto">
                        {data.notifications.length === 0 ? (
                          <p className="p-6 text-xs text-neutral-500 text-center">
                            No notifications yet. New customer orders appear here automatically.
                          </p>
                        ) : (
                          data.notifications.map((notif) => (
                            <div
                              key={notif.id}
                              className={`p-4 text-xs transition-colors ${
                                notif.read ? 'bg-white' : 'bg-[#FFFBEF]'
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <p className="font-bold text-neutral-950">{displayLegacyNote(notif.title)}</p>
                                <span className="font-mono text-[11px] text-neutral-400 shrink-0 tabular-nums">
                                  {formatDateShort(notif.createdAt)}
                                </span>
                              </div>
                              <p className="text-neutral-600 mt-1 leading-relaxed">{displayLegacyNote(notif.message)}</p>
                              {notif.orderId && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedOrderId(notif.orderId || null);
                                    setActiveTab('orders');
                                  }}
                                  className="mt-2 text-[#D91F26] font-semibold hover:underline"
                                >
                                  Inspect Order & Dispatch →
                                </button>
                              )}
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* ORDERS & QIKINK DISPATCH TAB */}
              {activeTab === 'orders' && (
                <div className="space-y-4">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-white border border-neutral-200 rounded-xl">
                      {(['all', 'pending', 'synced_to_qikink', 'shipped', 'delivered'] as const).map(
                        (st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => setOrderStatusFilter(st)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                              orderStatusFilter === st
                                ? 'bg-[#141210] text-[#FFD426]'
                                : 'text-neutral-600 hover:text-neutral-950'
                            }`}
                          >
                            {st === 'all' ? 'All Orders' : ORDER_STATUS_LABELS[st]}
                          </button>
                        )
                      )}
                    </div>

                    <div className="relative">
                      <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <label htmlFor="order-search" className="sr-only">
                        Search orders
                      </label>
                      <input
                        id="order-search"
                        type="search"
                        value={orderSearch}
                        onChange={(e) => setOrderSearch(e.target.value)}
                        placeholder="Search #BB order, customer, city..."
                        className="h-9 pl-9 pr-3 w-full md:w-64 rounded-xl bg-white border border-neutral-200 text-xs focus:outline-none focus:border-[#D91F26]"
                      />
                    </div>
                  </div>

                  {syncNotice && (
                    <div
                      role="status"
                      className={`p-4 rounded-xl border text-xs font-medium ${
                        syncNotice.ok
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                          : 'bg-amber-50 border-amber-200 text-amber-900'
                      }`}
                    >
                      {displayLegacyNote(syncNotice.text)}
                    </div>
                  )}

                  <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                    {/* Orders Table */}
                    <div className="xl:col-span-7 bg-white rounded-xl border border-neutral-200 overflow-hidden">
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-neutral-50 border-b border-neutral-200 text-neutral-500">
                            <tr>
                              <th className="px-4 py-3 font-semibold">Order #</th>
                              <th className="px-4 py-3 font-semibold">Customer</th>
                              <th className="px-4 py-3 font-semibold">Sizes</th>
                              <th className="px-4 py-3 font-semibold">Fulfillment</th>
                              <th className="px-4 py-3 font-semibold text-right">Total</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-neutral-100">
                            {filteredOrders.length === 0 ? (
                              <tr>
                                <td colSpan={5} className="px-4 py-10 text-center text-neutral-500">
                                  No orders match this filter.
                                </td>
                              </tr>
                            ) : (
                              filteredOrders.map((order) => {
                                const active = selectedOrder?.id === order.id;
                                return (
                                  <tr
                                    key={order.id}
                                    onClick={() => {
                                      setSelectedOrderId(order.id);
                                      setSyncNotice(null);
                                    }}
                                    className={`cursor-pointer transition-colors ${
                                      active ? 'bg-[#FFF8E1]' : 'hover:bg-neutral-50'
                                    }`}
                                  >
                                    <td className="px-4 py-3 font-mono font-semibold text-neutral-950 whitespace-nowrap">
                                      #{order.orderNumber}{order.isTest ? ' · Test order' : ''}
                                      <div className="text-[11px] font-normal text-neutral-500">
                                        {order.gateway}{order.paymentStatus ? ' · ' + order.paymentStatus : ''}
                                      </div>
                                    </td>
                                    <td className="px-4 py-3">
                                      <div className="font-medium text-neutral-950">
                                        {order.shippingAddress.firstName} {order.shippingAddress.lastName}
                                      </div>
                                      <div className="text-[11px] text-neutral-500">
                                        {order.shippingAddress.city}, {order.shippingAddress.province}
                                      </div>
                                    </td>
                                    <td className="px-4 py-3 font-mono text-neutral-700">
                                      {order.items.map((i) => `${i.quantity}×${i.size}"`).join(', ')}
                                    </td>
                                    <td className="px-4 py-3">
                                      <div className={`font-semibold ${ORDER_STATUS_COLORS[order.status]}`}>
                                        {ORDER_STATUS_LABELS[order.status]}
                                      </div>
                                      <div className="text-[11px] text-neutral-500 font-mono">
                                        {order.qikinkOrderId || 'Not pushed'}
                                      </div>
                                    </td>
                                    <td className="px-4 py-3 font-mono font-semibold text-right tabular-nums">
                                      {formatInr(order.totalInr)}
                                    </td>
                                  </tr>
                                );
                              })
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* Selected Order Detail & Print Dispatch Panel */}
                    <div className="xl:col-span-5 bg-white rounded-xl border border-neutral-200 p-5 space-y-5">
                      {!selectedOrder ? (
                        <p className="text-xs text-neutral-500 text-center py-8">
                          Select an order from the list to inspect shipping details and dispatch for print fulfillment.
                        </p>
                      ) : (
                        <>
                          <div className="flex items-start justify-between gap-3 pb-4 border-b border-neutral-200">
                            <div>
                              <p className="text-xs font-mono text-neutral-500">
                                {formatDateShort(selectedOrder.createdAt)} · {selectedOrder.gateway}
                                {selectedOrder.paymentStatus ? ' · Payment ' + selectedOrder.paymentStatus : ''}
                                {selectedOrder.razorpayPaymentId ? ' · ' + selectedOrder.razorpayPaymentId : ''}
                              </p>
                              <h2 className="font-display text-xl font-extrabold text-neutral-950 mt-0.5">
                                Order #{selectedOrder.orderNumber}{selectedOrder.isTest ? ' · Test order' : ''}
                              </h2>
                            </div>

                            <select
                              aria-label={`Update status for order ${selectedOrder.orderNumber}`}
                              value={selectedOrder.status}
                              onChange={(e) =>
                                handleUpdateOrderStatus(selectedOrder.id, e.target.value as OrderStatus)
                              }
                              className="h-9 px-2.5 rounded-lg border border-neutral-300 bg-white text-xs font-semibold"
                            >
                              {Object.entries(ORDER_STATUS_LABELS).map(([val, label]) => (
                                <option key={val} value={val}>
                                  {label}
                                </option>
                              ))}
                            </select>
                          </div>

                          {/* Items */}
                          <div className="space-y-2.5">
                            <p className="text-xs font-bold text-neutral-700">Line Items</p>
                            {selectedOrder.items.map((item) => (
                              <div
                                key={`${item.productId}-${item.size}`}
                                className="flex items-center justify-between gap-3 text-xs bg-neutral-50 p-2.5 rounded-lg"
                              >
                                <div className="min-w-0">
                                  <p className="font-semibold text-neutral-950 truncate">{item.title}</p>
                                  <p className="text-[11px] font-mono text-neutral-500">
                                    {PRINT_SIZE_SPECS[item.size].label} × {item.quantity} · SKU {item.sku}
                                  </p>
                                </div>
                                <span className="font-mono font-semibold tabular-nums shrink-0">
                                  {formatInr(item.lineTotalInr)}
                                </span>
                              </div>
                            ))}
                            <div className="flex justify-between text-sm font-bold pt-2 border-t border-neutral-200">
                              <span>Order Total</span>
                              <span className="font-mono tabular-nums">
                                {formatInr(selectedOrder.totalInr)}
                              </span>
                            </div>
                          </div>

                          {/* Customer Shipping */}
                          <div className="text-xs space-y-1 pt-3 border-t border-neutral-200">
                            <p className="font-bold text-neutral-700">Shipping Address</p>
                            <p className="font-semibold text-neutral-950">
                              {selectedOrder.shippingAddress.firstName}{' '}
                              {selectedOrder.shippingAddress.lastName}
                            </p>
                            <p className="text-neutral-600">
                              {selectedOrder.shippingAddress.address1}
                              {selectedOrder.shippingAddress.address2
                                ? `, ${selectedOrder.shippingAddress.address2}`
                                : ''}
                            </p>
                            <p className="text-neutral-600">
                              {selectedOrder.shippingAddress.city},{' '}
                              {selectedOrder.shippingAddress.province} —{' '}
                              <span className="font-mono">{selectedOrder.shippingAddress.zip}</span>
                            </p>
                            <p className="text-neutral-500 font-mono">
                              {selectedOrder.shippingAddress.phone} · {selectedOrder.shippingAddress.email}
                            </p>
                          </div>

                          <form key={selectedOrder.id} className="pt-4 border-t space-y-2" onSubmit={async e => {
                            e.preventDefault();
                            const form = new FormData(e.currentTarget);
                            const amount = (name: string) => String(form.get(name) ?? '').trim() === '' ? null : Number(form.get(name));
                            try {
                              const response = await fetch('/api/admin/orders/' + encodeURIComponent(selectedOrder.id) + '/operations', {
                                method: 'PATCH', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
                                body: JSON.stringify({ carrier: form.get('carrier'), trackingNumber: form.get('trackingNumber'),
                                  fulfillmentCostInr: amount('fulfillmentCostInr'), paymentFeeInr: amount('paymentFeeInr'), refundInr: amount('refundInr'), otherCostInr: amount('otherCostInr') })
                              });
                              const result = await response.json() as { error?: string };
                              setSyncNotice({ ok: response.ok, text: response.ok ? 'Shipment and cost records saved.' : result.error || 'Could not save records.' });
                              if (response.ok) fetchDashboard();
                            } catch { setSyncNotice({ ok: false, text: 'Could not save records.' }); }
                          }}>
                            <p className="font-bold text-sm">Shipment and actual order costs</p>
                            <p className="text-xs text-neutral-500">Enter all four actual INR amounts (zero where applicable), or leave all blank for uncosted orders.</p>
                            {([
                              ['carrier', 'Carrier', selectedOrder.shipment?.carrier],
                              ['trackingNumber', 'Tracking / AWB', selectedOrder.shipment?.trackingNumber],
                              ['fulfillmentCostInr', 'Fulfilment cost incl. shipping (₹)', selectedOrder.finance?.fulfillmentCostInr],
                              ['paymentFeeInr', 'Payment fee (₹)', selectedOrder.finance?.paymentFeeInr],
                              ['refundInr', 'Actual refund (₹)', selectedOrder.finance?.refundInr],
                              ['otherCostInr', 'Other variable costs (₹)', selectedOrder.finance?.otherCostInr],
                            ] as const).map(([name, label, value]) => <label key={name} className="block text-xs">{label}<input name={name} type={name.endsWith('Inr') ? 'number' : 'text'} min={0} step="0.01" defaultValue={value ?? ''} className="block border rounded-md p-2 w-full"/></label>)}
                            <button type="submit" className="rounded-md border p-2 text-xs font-bold">Save shipment and costs</button>
                          </form>
                          {/* Print Fulfillment Controls */}
                          <div className="pt-4 border-t border-neutral-200 space-y-3">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-bold text-neutral-900">Print Fulfillment</span>
                              <span className="font-mono text-neutral-600">
                                {selectedOrder.qikinkOrderId || 'Pending Dispatch'}
                              </span>
                            </div>
                            {selectedOrder.qikinkLastResponse && (
                              <p className="text-[11px] text-neutral-600 bg-neutral-50 p-2.5 rounded-lg border border-neutral-200">
                                {displayLegacyNote(selectedOrder.qikinkLastResponse)}
                              </p>
                            )}

                            <button
                              type="button"
                              disabled={syncingOrderId === selectedOrder.id || !data.paymentsLive || !data.qikink.configured
                                || !!selectedOrder.isTest || selectedOrder.paymentProvider !== 'razorpay'
                                || selectedOrder.paymentStatus !== 'paid' || selectedOrder.status !== 'pending'
                                || !selectedOrder.razorpayOrderId || !selectedOrder.razorpayPaymentId}
                              onClick={() => handleQikinkSync(selectedOrder.id)}
                              className="w-full h-10 px-3 rounded-xl bg-[#BC1E22] hover:bg-[#9C161A] disabled:opacity-60 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
                            >
                              <Send className="w-3.5 h-3.5" />
                              {syncingOrderId === selectedOrder.id ? 'Sending...' : 'Send Paid Order to Qikink Live'}
                            </button>
                            {!data.paymentsLive && <p className="text-xs text-amber-800">Live dispatch requires Razorpay live payments. Test payments cannot be sent.</p>}
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* PRODUCTS TAB */}
              {activeTab === 'products' && (
                <div className="space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="relative">
                      <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <label htmlFor="admin-product-search" className="sr-only">
                        Search catalog products
                      </label>
                      <input
                        id="admin-product-search"
                        type="search"
                        value={productSearch}
                        onChange={(e) => setProductSearch(e.target.value)}
                        placeholder="Search artwork, sign, or SKU..."
                        className="h-9 pl-9 pr-3 w-full sm:w-72 rounded-xl bg-white border border-neutral-200 text-xs focus:outline-none focus:border-[#D91F26]"
                      />
                    </div>
                    <p className="text-xs text-neutral-500">
                      Showing {filteredProducts.length} artworks · Prices sync live to bagabay.in
                    </p>
                  </div>

                  <div className="bg-white rounded-xl border border-neutral-200 overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-neutral-50 border-b border-neutral-200 text-neutral-500">
                          <tr>
                            <th className="px-4 py-3 font-semibold">Artwork</th>
                            <th className="px-4 py-3 font-semibold">Collection</th>
                            <th className="px-4 py-3 font-semibold text-right">8×12 in</th>
                            <th className="px-4 py-3 font-semibold text-right">16×20 in</th>
                            <th className="px-4 py-3 font-semibold text-right">20×30 in</th>
                            <th className="px-4 py-3 font-semibold">Status</th>
                            <th className="px-4 py-3 font-semibold text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-neutral-100">
                          {filteredProducts.map((product) => (
                            <tr key={product.id} className="hover:bg-neutral-50">
                              <td className="px-4 py-3">
                                <div className="flex items-center gap-3">
                                  <div className="w-12 h-12 bg-transparent shrink-0 flex items-center justify-center">
                                    <ArtworkImage
                                      src={product.imageUrl}
                                      alt={product.title}
                                      category={product.category}
                                      className="w-full h-full object-contain"
                                    />
                                  </div>
                                  <div>
                                    <p className="font-semibold text-neutral-950">{product.title}</p>
                                    <p className="text-[11px] text-neutral-500">
                                      {product.zodiacSign}
                                      {product.isBestSeller ? ' · Best Seller' : ''}
                                      {product.isHotSelling ? ' · Hot Selling' : ''}
                                    </p>
                                  </div>
                                </div>
                              </td>
                              <td className="px-4 py-3 text-neutral-700">{product.category}</td>
                              <td className="px-4 py-3 font-mono text-right tabular-nums">
                                {formatInr(product.variants['8x12'].priceInr)}
                              </td>
                              <td className="px-4 py-3 font-mono text-right tabular-nums">
                                {formatInr(product.variants['16x20'].priceInr)}
                              </td>
                              <td className="px-4 py-3 font-mono text-right tabular-nums">
                                {formatInr(product.variants['20x30'].priceInr)}
                              </td>
                              <td className="px-4 py-3 font-semibold">
                                <span
                                  className={
                                    product.status === 'active'
                                      ? 'text-emerald-700'
                                      : 'text-neutral-500'
                                  }
                                >
                                  {product.status === 'active' ? 'Active' : 'Draft'}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-right whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingProduct(product);
                                    setProductModalOpen(true);
                                  }}
                                  aria-label={`Edit ${product.title}`}
                                  className="p-1.5 rounded-lg text-neutral-600 hover:bg-neutral-100 hover:text-neutral-950 mr-1"
                                >
                                  <Edit3 className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteProduct(product)}
                                  aria-label={`Delete ${product.title}`}
                                  className="p-1.5 rounded-lg text-neutral-600 hover:bg-red-50 hover:text-[#D91F26]"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* CUSTOMERS TAB */}
              {activeTab === 'customers' && (
                <div className="bg-white rounded-xl border border-neutral-200 overflow-hidden">
                  <div className="px-5 py-4 border-b border-neutral-200 flex items-center justify-between">
                    <h2 className="font-display text-sm font-extrabold text-neutral-950">
                      Customer Directory
                    </h2>
                    <span className="text-xs font-mono text-neutral-500 tabular-nums">
                      {data.customers.length} customers
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-neutral-50 border-b border-neutral-200 text-neutral-500">
                        <tr>
                          <th className="px-4 py-3 font-semibold">Customer</th>
                          <th className="px-4 py-3 font-semibold">Contact</th>
                          <th className="px-4 py-3 font-semibold">Location</th>
                          <th className="px-4 py-3 font-semibold text-right">Orders</th>
                          <th className="px-4 py-3 font-semibold text-right">Total Spent</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-100">
                        {data.customers.map((customer) => (
                          <tr key={customer.email} className="hover:bg-neutral-50">
                            <td className="px-4 py-3 font-semibold text-neutral-950">
                              {customer.name}
                            </td>
                            <td className="px-4 py-3 text-neutral-600 font-mono">
                              <div>{customer.email}</div>
                              <div className="text-[11px] text-neutral-500">{customer.phone}</div>
                            </td>
                            <td className="px-4 py-3 text-neutral-700">
                              {customer.city}, {customer.province}
                            </td>
                            <td className="px-4 py-3 font-mono text-right tabular-nums">
                              {customer.ordersCount}
                            </td>
                            <td className="px-4 py-3 font-mono font-semibold text-right tabular-nums">
                              {formatInr(customer.totalSpentInr)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* QIKINK API TAB */}
              {activeTab === 'qikink' && (
                <AdminQikinkPanel
                  token={token}
                  qikink={data.qikink}
                  products={data.products}
                  orders={data.orders}
                  onRefresh={fetchDashboard}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Add / Edit Artwork Modal */}
      <AdminProductModal
        open={productModalOpen}
        editingProduct={editingProduct}
        token={token}
        onClose={() => setProductModalOpen(false)}
        onSaved={() => {
          fetchDashboard();
          onCatalogMutated();
        }}
      />
    </div>
  );
}
