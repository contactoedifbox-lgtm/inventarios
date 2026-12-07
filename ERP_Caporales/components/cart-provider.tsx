"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export type CartItem = {
  id: string;
  costumeId: string;
  costumeLabel: string;
  kind: "arriendo" | "venta";
  modality: "reserva" | "total";
  eventId: string | null;
  eventLabel: string | null;
  deliveryDate: string | null;
  returnDate: string | null;
  total: number;
  abono: number;
};

export type CartItemInput = Omit<CartItem, "id">;

type CartContextValue = {
  items: CartItem[];
  ready: boolean;
  count: number;
  addItem: (item: CartItemInput) => void;
  removeItem: (id: string) => void;
  clear: () => void;
};

const CartContext = createContext<CartContextValue | null>(null);

function newId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function itemKey(item: CartItemInput) {
  return [
    item.costumeId,
    item.kind,
    item.eventId ?? "",
    item.deliveryDate ?? "",
    item.returnDate ?? "",
  ].join("|");
}

function isCartItem(value: unknown): value is CartItem {
  if (!value || typeof value !== "object") return false;
  const item = value as Partial<CartItem>;
  return (
    typeof item.id === "string" &&
    typeof item.costumeId === "string" &&
    typeof item.costumeLabel === "string" &&
    (item.kind === "arriendo" || item.kind === "venta") &&
    (item.modality === "reserva" || item.modality === "total") &&
    typeof item.total === "number" &&
    typeof item.abono === "number"
  );
}

export function CartProvider({
  userId,
  children,
}: {
  userId: string;
  children: ReactNode;
}) {
  const storageKey = `caporales-cart:${userId}`;
  const [items, setItems] = useState<CartItem[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setReady(false);
    setItems([]);

    try {
      const raw = window.localStorage.getItem(storageKey);
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setItems(parsed.filter(isCartItem));
        }
      }
    } catch {
      // El carrito local puede no estar disponible; se sigue con vacío.
    }

    setReady(true);
  }, [storageKey]);

  useEffect(() => {
    if (!ready) return;
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(items));
    } catch {
      // Si el almacenamiento está bloqueado, el carrito dura solo la sesión.
    }
  }, [items, ready, storageKey]);

  const addItem = useCallback((input: CartItemInput) => {
    setItems((current) => {
      const key = itemKey(input);
      const existing = current.find((item) => itemKey(item) === key);

      if (existing) {
        return current.map((item) =>
          itemKey(item) === key ? { ...input, id: existing.id } : item,
        );
      }

      return [...current, { ...input, id: newId() }];
    });
  }, []);

  const removeItem = useCallback((id: string) => {
    setItems((current) => current.filter((item) => item.id !== id));
  }, []);

  const clear = useCallback(() => setItems([]), []);

  const value = useMemo(
    () => ({
      items,
      ready,
      count: items.length,
      addItem,
      removeItem,
      clear,
    }),
    [items, ready, addItem, removeItem, clear],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error("useCart debe usarse dentro de CartProvider");
  }
  return context;
}
