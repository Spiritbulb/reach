import { createContext, useContext, useMemo, useReducer } from 'react';
import { CartLine, Product } from '../lib/reach';

type CartState = { lines: CartLine[] };

type CartAction =
  | { type: 'add'; product: Product }
  | { type: 'setQty'; productId: string; qty: number }
  | { type: 'clear' };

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