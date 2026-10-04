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
}

export interface CourierSession {
  vendorId: string;
  vendorName: string;
  label: string;
}

export type PaymentStatus = 'pending' | 'success' | 'failed' | 'cancelled' | 'expired';

// The server returns data already shaped like the types above (camelCase,
// buyerPrice computed server-side), and works out the vendor from the token,
// so vendorId / storeId args are kept only so existing screens don't break.
export const ReachAPI = {
  // ---- buyer ----
  async getProducts(_storeId?: string): Promise<Product[]> {
    const { products } = await api<{ products: Product[] }>('/reach/products');
    return products;
  },

  async createOrder(params: {
    storeId?: string;
    phone: string;
    cart: CartLine[];
  }): Promise<{ orderId: string; orderNumber: string }> {
    return api('/reach/orders', {
      method: 'POST',
      body: JSON.stringify({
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
};