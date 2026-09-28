import { REACH_STORE_ID, priceForBuyer } from './storeConfig';
import { supabase } from './supabase';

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

export const ReachAPI = {
  // ---- buyer: browse ----
  async getProducts(storeId: string = REACH_STORE_ID): Promise<Product[]> {
    const { data: products, error } = await supabase
  .from('products')
  .select('id, name, price, images, description, inventory_quantity, track_inventory')
  .eq('store_id', storeId)
  .eq('is_active', true)
  .order('name');
    if (error) throw error;

    const { data: vendorLinks, error: vErr } = await supabase
      .from('reach_product_vendors')
      .select('product_id, vendor_id, reach_vendors(name)');
    if (vErr) throw vErr;

    const vendorByProduct = new Map(
      (vendorLinks ?? []).map((v: any) => [v.product_id, { id: v.vendor_id, name: v.reach_vendors?.name ?? 'Unassigned' }])
    );

    return (products ?? []).map((p) => {
      const vendor = vendorByProduct.get(p.id);
      const tracked = p.track_inventory ?? true;
const qty = p.inventory_quantity ?? 0;
return {
  id: p.id,
  name: p.name,
  price: Number(p.price),
  buyerPrice: priceForBuyer(Number(p.price), storeId),
  images: (p.images as string[]) ?? [],
  description: p.description ?? null,
  inStock: !tracked || qty > 0,
  stockLeft: tracked ? qty : null,
  vendorId: vendor?.id ?? null,
  vendorName: vendor?.name ?? 'Unassigned',
};
    });
  },

  // ---- buyer: checkout ----
  async createOrder(params: {
    storeId?: string;
    phone: string;
    cart: CartLine[];
  }): Promise<{ orderId: string; orderNumber: string }> {
    const storeId = params.storeId ?? REACH_STORE_ID;
    const subtotal = params.cart.reduce((sum, l) => sum + l.product.buyerPrice * l.qty, 0);
    const orderNumber = `RCH-${Date.now().toString(36).toUpperCase()}`;

    const { data: order, error: orderErr } = await supabase
      .from('orders')
      .insert({
        store_id: storeId,
        order_number: orderNumber,
        status: 'paid', // STK push already confirmed by the time we insert
        fulfillment_status: 'unfulfilled',
        subtotal,
        total: subtotal,
        currency: 'KES',
        customer_phone: params.phone,
        source: 'reach',
      })
      .select('id, order_number')
      .single();
    if (orderErr) throw orderErr;

    const items = params.cart.map((l) => ({
      order_id: order.id,
      product_id: l.product.id,
      quantity: l.qty,
      price: l.product.buyerPrice,
      total: l.product.buyerPrice * l.qty,
      title: l.product.name,
    }));
    const { error: itemsErr } = await supabase.from('order_items').insert(items);
    if (itemsErr) throw itemsErr;

    return { orderId: order.id, orderNumber: order.order_number };
  },

  // ---- courier: auth ----
  async verifyCourierKey(key: string): Promise<CourierSession | null> {
    const { data, error } = await supabase.rpc('reach_verify_courier_key', { p_key: key });
    if (error) throw error;
    const row = data?.[0];
    if (!row) return null;
    return { vendorId: row.vendor_id, vendorName: row.vendor_name, label: row.label };
  },

  // ---- courier: dashboard ----
  // Reach is a single mcloud store, so couriers are scoped by vendor, not
  // store. An order can in principle mix items from several vendors (one
  // cart, one checkout); this only surfaces the items belonging to *this*
  // vendor within each order — see the README caveat on mixed-vendor carts.
  async getProductsForVendor(vendorId: string): Promise<VendorProduct[]> {
    const { data: links, error: linkErr } = await supabase
      .from('reach_product_vendors')
      .select('product_id')
      .eq('vendor_id', vendorId);
    if (linkErr) throw linkErr;
    const productIds = (links ?? []).map((l) => l.product_id);
    if (!productIds.length) return [];

    const { data, error } = await supabase
      .from('products')
      .select('id, name, price, description, inventory_quantity, track_inventory, images, is_active')
      .in('id', productIds)
      .order('name');
    if (error) throw error;

    return (data ?? []).map((p) => ({
      id: p.id,
      name: p.name,
      price: Number(p.price),
      description: p.description ?? null,
      inventoryQuantity: p.inventory_quantity ?? 0,
      trackInventory: p.track_inventory ?? true,
      images: Array.isArray(p.images) ? (p.images as string[]) : [],
      isActive: p.is_active,
    }));
  },

  async updateVendorProduct(
    vendorId: string,
    productId: string,
    patch: {
      price?: number;
      description?: string;
      inventoryQuantity?: number;
      trackInventory?: boolean;
      images?: string[];
    }
  ): Promise<void> {
    const { error } = await supabase.rpc('reach_update_vendor_product', {
      p_vendor_id: vendorId,
      p_product_id: productId,
      p_price: patch.price ?? null,
      p_description: patch.description ?? null,
      p_inventory_quantity: patch.inventoryQuantity ?? null,
      p_track_inventory: patch.trackInventory ?? null,
      p_images: patch.images ?? null, // supabase-js serializes the array to jsonb
    });
    if (error) throw error;
  },

  async getOrdersForVendor(vendorId: string): Promise<ReachOrder[]> {
    const { data: links, error: linkErr } = await supabase
      .from('reach_product_vendors')
      .select('product_id')
      .eq('vendor_id', vendorId);
    if (linkErr) throw linkErr;
    const productIds = (links ?? []).map((l) => l.product_id);
    if (!productIds.length) return [];

    const { data, error } = await supabase
      .from('order_items')
      .select(
        'title, quantity, order_id, orders!inner(id, order_number, status, fulfillment_status, total, created_at, source)'
      )
      .in('product_id', productIds)
      .eq('orders.source', 'reach')
      .order('created_at', { ascending: false, referencedTable: 'orders' });
    if (error) throw error;

    const byOrder = new Map<string, ReachOrder>();
    for (const row of (data ?? []) as any[]) {
      const o = row.orders;
      if (!byOrder.has(o.id)) {
        byOrder.set(o.id, {
          id: o.id,
          order_number: o.order_number,
          status: o.status,
          fulfillment_status: o.fulfillment_status,
          total: Number(o.total),
          created_at: o.created_at,
          items: [],
        });
      }
      byOrder.get(o.id)!.items.push({ title: row.title, quantity: row.quantity });
    }
    return Array.from(byOrder.values());
  },

  async markDelivered(orderId: string): Promise<void> {
    const { error } = await supabase
      .from('orders')
      .update({ fulfillment_status: 'fulfilled' })
      .eq('id', orderId);
    if (error) throw error;
  },
};
