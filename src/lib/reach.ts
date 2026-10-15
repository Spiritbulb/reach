import { api } from './api';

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

export type PaymentStatus = 'pending' | 'success' | 'failed' | 'cancelled' | 'expired';

// The server returns data already shaped like the types above (camelCase,
// buyerPrice computed server-side), and works out the vendor from the token,
// so vendorId / storeId args are kept only so existing screens don't break.
export const ReachAPI = {
  // ---- buyer ----
  // Only stores that deliver to `areaId` (and are approved) come back.
  async getProducts(areaId?: string | null): Promise<Product[]> {
    const qs = areaId ? `?area=${encodeURIComponent(areaId)}` : '';
    const { products } = await api<{ products: Product[] }>(`/reach/products${qs}`);
    return products;
  },

  async getAreas(): Promise<Area[]> {
    const { areas } = await api<{ areas: Area[] }>('/reach/areas');
    return areas;
  },

  async createOrder(params: {
    areaId: string;
    address: string;
    phone: string;
    cart: CartLine[];
  }): Promise<{ orderId: string; orderNumber: string; total: number }> {
    return api('/reach/orders', {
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
  async waitForPayment(orderId: string, timeoutMs = 90_000): Promise<PaymentStatus> {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      await new Promise((r) => setTimeout(r, 3000));
      const { status } = await api<{ status: PaymentStatus }>(`/reach/orders/${orderId}`);
      if (status !== 'pending') return status;
    }
    return 'pending';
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

  async getOrdersForVendor(_vendorId?: string): Promise<ReachOrder[]> {
    const { orders } = await api<{ orders: ReachOrder[] }>('/reach/vendor/orders');
    return orders;
  },

  async markDelivered(orderId: string): Promise<void> {
    await api(`/reach/vendor/orders/${orderId}`, {
      method: 'PATCH',
      body: JSON.stringify({ fulfillment_status: 'fulfilled' }),
    });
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
