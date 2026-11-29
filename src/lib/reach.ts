import { api, catalogApi, isOffline, shopApi } from './api';
import { outbox } from './offline/outbox';

export interface VendorProduct {
  id: string;
  name: string;
  price: number;
  description: string | null;
  inventoryQuantity: number;
  trackInventory: boolean;
  images: string[];
  isActive: boolean;
}

export interface Product {
  id: string;
  name: string;
  price: number;
  buyerPrice: number;
  images: string[];
  description: string | null;
  inStock: boolean;
  stockLeft: number | null; // null = not tracked / unlimited
  vendorId: string | null;
  vendorName: string;
  storeSlug: string | null; // the vendor's storefront, when it has one
  storeUrl: string | null;
}

export interface CartLine {
  product: Product;
  qty: number;
}

export interface ReachOrder {
  id: string;
  order_number: string;
  status: string;
  fulfillment_status: string;
  total: number;
  created_at: string;
  items: { title: string; quantity: number }[]; // only this vendor's items within the order
  // Where to take it and who to call. Only the vendors on the order ever receive this.
  deliver_to?: { area: string | null; address: string | null; phone: string | null };
  // Marked delivered on this phone while offline; sent when the connection is back.
  pendingSync?: boolean;
}

// What Reach holds for a store, owes it, and has paid it (all KES).
export interface VendorEarnings {
  held: number; // paid by buyers, waiting for you to mark delivered
  owed: number; // delivered: Reach pays this to your M-Pesa
  paidOut: number;
  lastPayout: { at: string; ref: string | null } | null;
}

// A town (no parentId) or an area inside one.
export interface Area {
  id: string;
  parent_id: string | null;
  name: string;
  slug: string;
  lat: number | null;
  lng: number | null;
  active?: boolean;
  sort?: number;
}

export type ApprovalStatus = 'draft' | 'pending' | 'approved' | 'rejected' | 'suspended';

// ---- store owners (WorkOS): stores they manage, and the merchant routes mcloud-mobile also uses ----
export interface ManagedStore {
  id: string;
  slug: string;
  name: string;
  listed: boolean;
  approvalStatus: ApprovalStatus;
  current: boolean; // this account is the store's Reach vendor right now
  settingsUrl: string | null; // the store's settings on the web
}

export interface VendorStoreDetails {
  blocked: string | null;
  listed: boolean;
  approvalStatus: ApprovalStatus;
  reviewNote: string | null;
  areaId: string | null;
  extraAreaIds: string[];
  payoutPhone: string | null;
  areas: Area[];
  productCount: number;
  description: string | null;
}

export interface StoreKey {
  id: string;
  key: string; // masked, except right after creation
  label: string;
  active: boolean;
  created_at: string;
  members: { name: string | null; email: string | null; joined_at: string }[];
}

export interface Branding {
  name: string;
  logo_url: string | null;
  description: string | null;
  canManage: boolean;
}

export interface WebOrder {
  id: string;
  order_number: string;
  status: string;
  fulfillment_status: string | null;
  total: number;
  currency: string;
  customer_phone: string | null;
  customer_email: string | null;
  items: { id: string; title: string; quantity: number; price: number; image_url: string | null }[];
  created_at: string | null;
}

export interface AnalyticsTotals {
  totals?: { revenue?: number; orders?: number; visitors?: number; views?: number };
  previous?: { revenue?: number; orders?: number; visitors?: number; views?: number };
}

// ---- admin ----
export interface AdminVendor {
  id: string;
  name: string;
  storeSlug: string | null;
  logoUrl: string | null;
  legacy: boolean;
  areaId: string | null;
  areaName: string | null;
  listed: boolean;
  active: boolean;
  approvalStatus: ApprovalStatus;
  requestedAt: string | null;
  reviewedAt: string | null;
  reviewNote: string | null;
  payoutPhone: string | null;
  activeProducts: number | null;
  activeKeys: number;
}

export interface FinanceTotals {
  orders: number;
  gross: number; // what buyers paid
  vendor_share: number; // what stores are owed for those orders
  reach_earned: number; // markup and service fees Reach keeps
  held: number; // paid, not yet delivered
  owed: number; // delivered, not yet paid out: send this
  paid_out: number;
}
export interface FinanceVendor {
  vendor_id: string;
  name: string;
  payout_phone: string | null;
  held: number;
  owed: number;
  paid_out: number;
}
export interface Finance {
  allTime: FinanceTotals & { vendors: FinanceVendor[] };
  thisMonth: FinanceTotals;
}

export interface CourierSession {
  vendorId: string;
  vendorName: string;
  label: string;
}

// The store a vendor works for (from /reach/vendor/me and /reach/confirm-vendor).
export interface VendorProfile {
  id: string;
  name: string;
  storeId: string | null;
  storeSlug: string | null;
  storeUrl: string | null;
  listed: boolean; // whether the owner has the store on the marketplace
  approvalStatus: ApprovalStatus; // buyers only see approved stores
  reviewNote: string | null; // why a request was sent back, or the store paused
  areaId: string | null;
  areaName: string | null; // "Westlands, Nairobi"
}

// ---- shopper (Supabase account) ----
export interface ShopperProfile {
  name: string | null;
  email: string;
  mpesaPhone: string | null;
  linked: boolean; // an old Google (WorkOS) buyer account was linked by email
}

export interface ShopStore {
  slug: string;
  name: string;
  logoUrl: string | null;
  bannerUrl: string | null;
  accent: string | null;
  description: string | null;
  areas: string[];
  categories: { slug: string; name: string }[];
}

export interface ShopOrder {
  id: string;
  orderNumber: string;
  status: string;
  fulfillmentStatus: string;
  total: number;
  createdAt: string;
  deliverTo: { area: string | null; address: string | null } | null;
  items: { title: string; quantity: number; price: number; imageUrl: string | null }[];
}

export type PaymentStatus = 'pending' | 'success' | 'failed' | 'cancelled' | 'expired';

function sendDelivered(orderId: string): Promise<unknown> {
  return api(`/reach/vendor/orders/${orderId}`, {
    method: 'PATCH',
    body: JSON.stringify({ fulfillment_status: 'fulfilled' }),
  });
}

/** Sends actions saved while offline. Safe to call often: it does nothing when the queue is empty. */
export function syncOutbox(): Promise<void> {
  return outbox.flush(async (item) => {
    if (item.kind === 'deliver') await sendDelivered(item.orderId);
    // Signed out meanwhile: keep it too, it goes out after they sign back in.
  }, (e) => isOffline(e) || (e instanceof Error && e.message === 'unauthenticated'));
}

// The server returns data already shaped like the types above (camelCase,
// buyerPrice computed server-side), and works out the vendor from the token,
// so vendorId / storeId args are kept only so existing screens don't break.
export type ReachProfile = { name: string | null; avatarUrl: string | null; email: string; marketingOptOut: boolean };

export const ReachAPI = {
  async getProfile(): Promise<ReachProfile> {
    const { profile } = await api<{ profile: ReachProfile }>('/reach/me/profile');
    return profile;
  },

  async updateProfile(p: Partial<{ name: string | null; marketingOptOut: boolean }>): Promise<ReachProfile> {
    const { profile } = await api<{ profile: ReachProfile }>('/reach/me/profile', { method: 'PATCH', body: JSON.stringify(p) });
    return profile;
  },

  // ---- buyer ----
  // Only stores that deliver to `areaId` (and are approved) come back.
  async getProducts(areaId?: string | null): Promise<Product[]> {
    const qs = areaId ? `?area=${encodeURIComponent(areaId)}` : '';
    const { products } = await shopApi<{ products: Product[] }>(`/reach/products${qs}`);
    return products;
  },

  async getAreas(): Promise<Area[]> {
    const { areas } = await catalogApi<{ areas: Area[] }>('/reach/areas');
    return areas;
  },

  async createOrder(params: {
    areaId: string;
    address: string;
    phone: string;
    cart: CartLine[];
  }): Promise<{ orderId: string; orderNumber: string; total: number }> {
    return shopApi('/reach/shop/orders', {
      method: 'POST',
      body: JSON.stringify({
        areaId: params.areaId,
        address: params.address,
        phone: params.phone,
        lines: params.cart.map((l) => ({ product_id: l.product.id, quantity: l.qty })),
      }),
    });
  },

  // createOrder fires the STK push and returns immediately. Call this next: it polls
  // until the customer pays or the request fails, and returns the final status.
  // 'pending' means we gave up waiting (they may still pay; the order will update).
  async waitForPayment(orderNumber: string, timeoutMs = 90_000): Promise<PaymentStatus> {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      await new Promise((r) => setTimeout(r, 3000));
      try {
        // Always live: a saved answer here would show a stale payment status.
        const { status } = await shopApi<{ status: PaymentStatus | null }>(`/reach/shop/orders/${encodeURIComponent(orderNumber)}`, { cache: 'no-store' });
        if (status && status !== 'pending') return status;
      } catch (e) {
        if (!isOffline(e)) throw e; // a dropped connection mid-wait: keep polling
      }
    }
    return 'pending';
  },

  async shopMe(): Promise<ShopperProfile> {
    const { shopper } = await shopApi<{ shopper: ShopperProfile }>('/reach/shop/me');
    return shopper;
  },

  async updateShopMe(patch: { name?: string; mpesaPhone?: string }): Promise<ShopperProfile> {
    const { shopper } = await shopApi<{ shopper: ShopperProfile }>('/reach/shop/me', { method: 'PATCH', body: JSON.stringify(patch) });
    return shopper;
  },

  async getShopStore(slug: string): Promise<ShopStore> {
    const { store } = await shopApi<{ store: ShopStore }>(`/reach/shop/stores/${encodeURIComponent(slug)}`);
    return store;
  },

  async getShopStoreProducts(slug: string, filter: { q?: string; category?: string | null } = {}): Promise<Product[]> {
    const qs = new URLSearchParams();
    if (filter.q?.trim()) qs.set('q', filter.q.trim());
    if (filter.category) qs.set('category', filter.category);
    const suffix = qs.toString() ? `?${qs}` : '';
    const { products } = await shopApi<{ products: Product[] }>(`/reach/shop/stores/${encodeURIComponent(slug)}/products${suffix}`);
    return products;
  },

  async getShopOrders(): Promise<ShopOrder[]> {
    const { orders } = await shopApi<{ orders: ShopOrder[] }>('/reach/shop/orders');
    return orders;
  },

  async getShopOrder(orderNumber: string): Promise<{ order: ShopOrder; status: PaymentStatus | null }> {
    return shopApi(`/reach/shop/orders/${encodeURIComponent(orderNumber)}`);
  },

  // ---- vendor ----
  // Expects 200 { session: CourierSession | null } (null = wrong key).
  async verifyCourierKey(key: string): Promise<CourierSession | null> {
    const { session } = await api<{ session: CourierSession | null }>('/reach/vendor/verify-key', {
      method: 'POST',
      body: JSON.stringify({ key }),
    });
    return session;
  },

  // Join a store with a key from its dashboard. Throws with the server's message for a wrong or
  // revoked key, so the screen can show it.
  async joinStore(key: string): Promise<VendorProfile> {
    const { vendor } = await api<{ role: string; vendor: VendorProfile | null }>('/reach/confirm-vendor', {
      method: 'POST',
      body: JSON.stringify({ storeKey: key }),
    });
    if (!vendor) throw new Error('Could not open your store. Try again.');
    return vendor;
  },

  // null = not a vendor (never joined, or the store key was revoked).
  async getVendorProfile(): Promise<VendorProfile | null> {
    try {
      const { vendor } = await api<{ vendor: VendorProfile }>('/reach/vendor/me');
      return vendor;
    } catch (e) {
      if (e instanceof Error && e.message === 'Not a vendor') return null;
      throw e;
    }
  },

  async getProductsForVendor(_vendorId?: string): Promise<VendorProduct[]> {
    const { products } = await api<{ products: VendorProduct[] }>('/reach/vendor/products');
    return products;
  },

  async updateVendorProduct(
    _vendorId: string | undefined,
    productId: string,
    patch: {
      price?: number;
      description?: string;
      inventoryQuantity?: number;
      trackInventory?: boolean;
      images?: string[];
    },
  ): Promise<void> {
    await api(`/reach/vendor/products/${productId}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  },

  async getVendorEarnings(): Promise<VendorEarnings> {
    return api<VendorEarnings>('/reach/vendor/earnings');
  },

  // Orders marked delivered offline show as delivered (pendingSync) until they are sent.
  async getOrdersForVendor(_vendorId?: string): Promise<ReachOrder[]> {
    const [{ orders }, queued] = await Promise.all([api<{ orders: ReachOrder[] }>('/reach/vendor/orders'), outbox.deliveredIds()]);
    return orders.map((o) => (queued.has(o.id) && o.fulfillment_status !== 'fulfilled' ? { ...o, fulfillment_status: 'fulfilled', pendingSync: true } : o));
  },

  /** 'queued': no connection, so it was saved and is sent by syncOutbox() once back online. */
  async markDelivered(orderId: string): Promise<'sent' | 'queued'> {
    try {
      await sendDelivered(orderId);
      return 'sent';
    } catch (e) {
      if (!isOffline(e)) throw e;
      await outbox.add({ kind: 'deliver', orderId, at: Date.now() });
      return 'queued';
    }
  },

  // ---- store owners ----
  async vendorStores(): Promise<ManagedStore[]> {
    const { stores } = await api<{ stores: ManagedStore[] }>('/reach/vendor/stores');
    return stores;
  },

  // Creates an org (if needed) and a store, asks Reach to list it, and makes this account its vendor.
  async createVendorStore(input: { name: string; areaId: string; payoutPhone?: string }): Promise<string> {
    const { slug } = await api<{ slug: string }>('/reach/vendor/stores', { method: 'POST', body: JSON.stringify(input) });
    return slug;
  },

  // Lists a store this account manages and makes it the current one. areaId is needed the first time.
  async listVendorStore(slug: string, input: { areaId?: string; payoutPhone?: string } = {}): Promise<void> {
    await api(`/reach/vendor/stores/${encodeURIComponent(slug)}/list`, { method: 'POST', body: JSON.stringify(input) });
  },

  async getVendorStore(): Promise<VendorStoreDetails> {
    const { store } = await api<{ store: VendorStoreDetails }>('/reach/vendor/store');
    return store;
  },

  async updateVendorStore(patch: { description?: string; areaId?: string; extraAreaIds?: string[]; payoutPhone?: string | null }): Promise<void> {
    await api('/reach/vendor/store', { method: 'PATCH', body: JSON.stringify(patch) });
  },

  async vendorKeys(): Promise<{ keys: StoreKey[]; activeKeyCount: number; maxKeys: number }> {
    return api('/reach/vendor/keys');
  },

  async createVendorKey(label: string): Promise<string> {
    const { key } = await api<{ key: string }>('/reach/vendor/keys', { method: 'POST', body: JSON.stringify({ label }) });
    return key;
  },

  async revokeVendorKey(id: string): Promise<void> {
    await api(`/reach/vendor/keys/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  // The merchant routes mcloud-mobile uses (store access checked on the server).
  store: {
    async createProduct(slug: string, input: { name: string; price: number; description?: string | null; inventory_quantity?: number | null; track_inventory?: boolean }): Promise<{ id: string }> {
      const { product } = await api<{ product: { id: string } }>(`/stores/${encodeURIComponent(slug)}/products`, { method: 'POST', body: JSON.stringify(input) });
      return product;
    },
    async updateProduct(slug: string, id: string, patch: { images?: string[]; is_active?: boolean }): Promise<void> {
      await api(`/stores/${encodeURIComponent(slug)}/products/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(patch) });
    },
    async deleteProduct(slug: string, id: string): Promise<void> {
      await api(`/stores/${encodeURIComponent(slug)}/products/${encodeURIComponent(id)}`, { method: 'DELETE' });
    },
    async branding(slug: string): Promise<Branding> {
      const { branding } = await api<{ branding: Branding }>(`/stores/${encodeURIComponent(slug)}/branding`);
      return branding;
    },
    async updateBranding(slug: string, patch: { name?: string; logo_url?: string | null; description?: string | null }): Promise<void> {
      await api(`/stores/${encodeURIComponent(slug)}/branding`, { method: 'PATCH', body: JSON.stringify(patch) });
    },
    async orders(slug: string): Promise<WebOrder[]> {
      const { orders } = await api<{ orders: WebOrder[] }>(`/stores/${encodeURIComponent(slug)}/orders`);
      return orders;
    },
    async analytics(slug: string, days = 30): Promise<AnalyticsTotals> {
      const { analytics } = await api<{ analytics: AnalyticsTotals }>(`/stores/${encodeURIComponent(slug)}/analytics?days=${days}`);
      return analytics ?? {};
    },
  },

  // ---- admin (platform admins only; the server re-checks every call) ----
  async adminVendors(status?: ApprovalStatus): Promise<AdminVendor[]> {
    const qs = status ? `?status=${status}` : '';
    const { vendors } = await api<{ vendors: AdminVendor[] }>(`/reach/admin/vendors${qs}`);
    return vendors;
  },

  async adminDecide(
    vendorId: string,
    decision: 'approve' | 'reject' | 'suspend' | 'reinstate',
    extra?: { note?: string; areaId?: string },
  ): Promise<void> {
    await api(`/reach/admin/vendors/${vendorId}`, { method: 'PATCH', body: JSON.stringify({ decision, ...extra }) });
  },

  async adminSetVendorArea(vendorId: string, areaId: string): Promise<void> {
    await api(`/reach/admin/vendors/${vendorId}`, { method: 'PATCH', body: JSON.stringify({ areaId }) });
  },

  async adminFinance(): Promise<Finance> {
    return api<Finance>('/reach/admin/finance');
  },

  async adminMarkPaid(vendorId: string, ref: string): Promise<number> {
    const { paid } = await api<{ paid: number }>('/reach/admin/payouts', {
      method: 'POST',
      body: JSON.stringify({ vendorId, ref }),
    });
    return paid;
  },

  async adminAreas(): Promise<Area[]> {
    const { areas } = await api<{ areas: Area[] }>('/reach/admin/areas');
    return areas;
  },

  async adminAddArea(input: { name: string; parentId?: string | null; lat?: number | null; lng?: number | null }): Promise<Area> {
    const { area } = await api<{ area: Area }>('/reach/admin/areas', { method: 'POST', body: JSON.stringify(input) });
    return area;
  },

  async adminUpdateArea(id: string, patch: { name?: string; lat?: number | null; lng?: number | null; active?: boolean }): Promise<void> {
    await api(`/reach/admin/areas/${id}`, { method: 'PATCH', body: JSON.stringify(patch) });
  },
};
