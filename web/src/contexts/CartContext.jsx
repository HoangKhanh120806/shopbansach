import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { cartService } from '../services/cartService';
import { useAuth } from './AuthContext';

const CartContext = createContext({
  cartItems: [],
  cartCount: 0,
  loading: false,
  refreshCart: async () => {},
});

export function CartProvider({ children }) {
  const { firebaseUser } = useAuth();
  const [cartItems, setCartItems] = useState([]);
  const [loading, setLoading] = useState(false);

  const refreshCart = useCallback(async () => {
    if (!firebaseUser?.uid) {
      setCartItems([]);
      return;
    }
    setLoading(true);
    try {
      const items = await cartService.getCartItems();
      setCartItems(items);
    } catch {
      setCartItems([]);
    } finally {
      setLoading(false);
    }
  }, [firebaseUser?.uid]);

  useEffect(() => {
    refreshCart();
  }, [refreshCart]);

  const cartCount = cartItems.reduce((sum, item) => sum + Number(item.quantity || 0), 0);

  return (
    <CartContext.Provider value={{ cartItems, cartCount, loading, refreshCart }}>
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  return useContext(CartContext);
}
