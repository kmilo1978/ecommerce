"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import {
  applyCartPromotion,
  CartData,
  createOrAddCart,
  fetchCart,
  sendAbandonedHeartbeat,
  updateCartItemQty,
} from "@/lib/medusa";

type CartContextValue = {
  cart: CartData | null;
  cartId: string | null;
  loading: boolean;
  error: string | null;
  itemCount: number;
  addVariant: (variantId: string, quantity?: number) => Promise<void>;
  updateQuantity: (lineItemId: string, quantity: number) => Promise<void>;
  applyPromoCode: (code: string) => Promise<void>;
  removePromoCode: (code: string) => Promise<void>;
  refreshCart: (overrideId?: string) => Promise<void>;
  syncCartId: (newCartId: string | null) => Promise<void>;
  clearCart: () => void;
};

const CartContext = createContext<CartContextValue | null>(null);
const CART_STORAGE_KEY = "aura_jewelry_cart_id";

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [cartId, setCartId] = useState<string | null>(null);
  const [cart, setCart] = useState<CartData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refreshCart = useCallback(async (overrideId?: string) => {
    const idToFetch = overrideId ?? localStorage.getItem(CART_STORAGE_KEY);
    if (!idToFetch) {
      setCart(null);
      setCartId(null);
      return;
    }
    try {
      const data = await fetchCart(idToFetch);
      if (!data || data.completed_at) {
        localStorage.removeItem(CART_STORAGE_KEY);
        setCartId(null);
        setCart(null);
        return;
      }
      setCartId(data.id);
      setCart(data);
    } catch {
      setError("No pudimos sincronizar tu carrito con Medusa.");
    }
  }, []);

  useEffect(() => {
    void refreshCart();
  }, [refreshCart]);

  const syncCartId = useCallback(
    async (newCartId: string | null) => {
      if (!newCartId) {
        localStorage.removeItem(CART_STORAGE_KEY);
        setCartId(null);
        setCart(null);
        return;
      }
      localStorage.setItem(CART_STORAGE_KEY, newCartId);
      setCartId(newCartId);
      await refreshCart(newCartId);
    },
    [refreshCart]
  );

  const addVariant = useCallback(
    async (variantId: string, quantity = 1) => {
      setLoading(true);
      setError(null);
      try {
        const updated = await createOrAddCart({
          cartId,
          variantId,
          quantity,
        });
        localStorage.setItem(CART_STORAGE_KEY, updated.id);
        setCartId(updated.id);
        setCart(updated);
        void sendAbandonedHeartbeat({ cartId: updated.id }).catch(() => {});
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Error al agregar la pieza al carrito."
        );
      } finally {
        setLoading(false);
      }
    },
    [cartId]
  );

  const updateQuantity = useCallback(
    async (lineItemId: string, quantity: number) => {
      if (!cartId) return;
      setLoading(true);
      setError(null);
      try {
        const updated = await updateCartItemQty(cartId, lineItemId, quantity);
        if (updated) {
          setCart(updated);
        } else {
          await refreshCart(cartId);
        }
        void sendAbandonedHeartbeat({ cartId }).catch(() => {});
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Error al actualizar cantidad en el carrito."
        );
      } finally {
        setLoading(false);
      }
    },
    [cartId, refreshCart]
  );

  const applyPromoCode = useCallback(
    async (code: string) => {
      if (!cartId) return;
      setLoading(true);
      setError(null);
      try {
        const updated = await applyCartPromotion(cartId, code, "add");
        setCart(updated);
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : "No se pudo aplicar el código promocional.";
        setError(msg);
        throw err;
      } finally {
        setLoading(false);
      }
    },
    [cartId]
  );

  const removePromoCode = useCallback(
    async (code: string) => {
      if (!cartId) return;
      setLoading(true);
      setError(null);
      try {
        const updated = await applyCartPromotion(cartId, code, "remove");
        setCart(updated);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "No se pudo quitar la promoción del carrito."
        );
      } finally {
        setLoading(false);
      }
    },
    [cartId]
  );

  const clearCart = useCallback(() => {
    localStorage.removeItem(CART_STORAGE_KEY);
    setCartId(null);
    setCart(null);
  }, []);

  const itemCount =
    cart?.items?.reduce((sum, item) => sum + Number(item.quantity || 0), 0) || 0;

  return (
    <CartContext.Provider
      value={{
        cart,
        cartId,
        loading,
        error,
        itemCount,
        addVariant,
        updateQuantity,
        applyPromoCode,
        removePromoCode,
        refreshCart,
        syncCartId,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error("useCart debe usarse dentro de CartProvider");
  }
  return ctx;
}
