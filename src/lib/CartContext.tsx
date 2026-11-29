import { createContext, useContext, useEffect, useMemo, useReducer, useRef } from 'react';
import { offlineStore } from './offline/store';
import { CartLine, Product } from './reach';
import { CART_KEY } from './shopper-auth';

type CartState = { lines: CartLine[] };

type CartAction =
  | { type: 'add'; product: Product }
  | { type: 'setQty'; productId: string; qty: number }
  | { type: 'clear' }
  | { type: 'restore'; lines: CartLine[] };

function cartReducer(state: CartState, action: CartAction): CartState {
  switch (action.type) {
    case 'add': {
      const existing = state.lines.find((l) => l.product.id === action.product.id);
      if (existing) {
        const max = action.product.stockLeft ?? Infinity;
        if (existing.qty >= max) return state;
        return {
          lines: state.lines.map((l) =>
            l.product.id === action.product.id ? { ...l, qty: l.qty + 1 } : l
          ),
        };
      }
      return { lines: [...state.lines, { product: action.product, qty: 1 }] };
    }
    case 'setQty': {
      if (action.qty <= 0) {
        return { lines: state.lines.filter((l) => l.product.id !== action.productId) };
      }
      return {
        lines: state.lines.map((l) =>
          l.product.id === action.productId ? { ...l, qty: Math.min(action.qty, l.product.stockLeft ?? Infinity) } : l
        ),
      };
    }
    case 'clear':
      return { lines: [] };
    case 'restore':
      // Lines added before the saved cart loaded win over saved ones for the same product.
      return { lines: [...state.lines, ...action.lines.filter((l) => !state.lines.some((x) => x.product.id === l.product.id))] };
    default:
      return state;
  }
}

type CartContextValue = {
  cart: CartLine[];
  count: number;
  addToCart: (product: Product) => void;
  setCartLine: (productId: string, qty: number) => void;
  clearCart: () => void;
};

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(cartReducer, { lines: [] });

  // The cart survives closing the app (and being offline). Prices shown may be old; the server
  // prices every order itself, so a stale saved line can never change what is charged.
  const restored = useRef(false);
  useEffect(() => {
    offlineStore.get<CartLine[]>(CART_KEY).then((lines) => {
      restored.current = true;
      dispatch({ type: 'restore', lines: lines ?? [] }); // always: also saves lines added meanwhile
    });
  }, []);
  useEffect(() => {
    if (restored.current) offlineStore.set(CART_KEY, state.lines);
  }, [state]);

  const value = useMemo<CartContextValue>(() => {
    const count = state.lines.reduce((n, l) => n + l.qty, 0);
    return {
      cart: state.lines,
      count,
      addToCart: (product) => dispatch({ type: 'add', product }),
      setCartLine: (productId, qty) => dispatch({ type: 'setQty', productId, qty }),
      clearCart: () => dispatch({ type: 'clear' }),
    };
  }, [state]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart() must be used inside a <CartProvider>. Wrap app/buy/_layout.tsx with it.');
  }
  return ctx;
}