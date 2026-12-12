import { useCallback, useState } from 'react';
import {
  CartContext,
  DEFAULT_SPICE_LEVEL,
  SPICE_LEVEL_OPTIONS,
  getCartKey,
  isSpiceSelectable,
} from './useCart';

const STORAGE_KEY = 'geprek-mahasiswa-cart';

function normalizeCartItem(item) {
  const needsSpice = isSpiceSelectable(item);
  const levelPedas = needsSpice
    ? (SPICE_LEVEL_OPTIONS.includes(item.level_pedas) ? item.level_pedas : DEFAULT_SPICE_LEVEL)
    : null;

  return {
    ...item,
    quantity: Math.max(1, Number(item.quantity) || 1),
    level_pedas: levelPedas,
    cartKey: getCartKey(item.id, levelPedas),
  };
}

function readStoredCart() {
  try {
    const savedCart = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    if (!Array.isArray(savedCart)) return [];
    return savedCart.map(normalizeCartItem);
  } catch {
    return [];
  }
}

export function CartProvider({ children }) {
  const [items, setItems] = useState(readStoredCart);

  function updateItems(nextItems) {
    setItems(nextItems);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(nextItems));
  }

  function addToCart(product) {
    const normalized = normalizeCartItem({ ...product, quantity: 1 });
    const existing = items.find((item) => item.cartKey === normalized.cartKey);

    const nextItems = existing
      ? items.map((item) => (
        item.cartKey === normalized.cartKey
          ? { ...item, quantity: item.quantity + 1 }
          : item
      ))
      : [...items, normalized];

    updateItems(nextItems);
  }

  function setQuantity(targetKey, quantity) {
    const keyStr = String(targetKey);
    const matchesTarget = (item) => item.cartKey === keyStr || String(item.id) === keyStr;

    const nextItems = quantity < 1
      ? items.filter((item) => !matchesTarget(item))
      : items.map((item) => (
        matchesTarget(item) ? { ...item, quantity } : item
      ));
    updateItems(nextItems);
  }

  function setSpiceLevel(targetKey, nextLevel) {
    if (!SPICE_LEVEL_OPTIONS.includes(nextLevel)) return;

    const keyStr = String(targetKey);
    const source = items.find((item) => item.cartKey === keyStr);
    if (!source || !isSpiceSelectable(source) || source.level_pedas === nextLevel) return;

    const updatedKey = getCartKey(source.id, nextLevel);
    const duplicate = items.find((item) => item.cartKey === updatedKey && item.cartKey !== keyStr);

    const nextItems = duplicate
      ? items
        .filter((item) => item.cartKey !== keyStr)
        .map((item) => (
          item.cartKey === updatedKey
            ? { ...item, quantity: item.quantity + source.quantity }
            : item
        ))
      : items.map((item) => (
        item.cartKey === keyStr
          ? { ...item, level_pedas: nextLevel, cartKey: updatedKey }
          : item
      ));

    updateItems(nextItems);
  }

  function removeFromCart(targetKey) {
    const keyStr = String(targetKey);
    updateItems(items.filter((item) => item.cartKey !== keyStr && String(item.id) !== keyStr));
  }

  function clearCart() {
    updateItems([]);
  }

  const syncCartProducts = useCallback((products) => {
    if (!Array.isArray(products) || !products.length) return;
    setItems((prevItems) => {
      if (!prevItems.length) return prevItems;
      let changed = false;
      const nextItems = prevItems.map((item) => {
        const matched = products.find((p) => String(p.id) === String(item.id));
        if (!matched) return item;
        const nextImage = matched.image || item.image;
        const nextCategory = matched.category || item.category;
        if (nextImage === item.image && nextCategory === item.category) return item;
        changed = true;
        return normalizeCartItem({ ...item, image: nextImage, category: nextCategory });
      });
      if (!changed) return prevItems;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextItems));
      return nextItems;
    });
  }, []);

  const itemCount = items.reduce((total, item) => total + item.quantity, 0);
  const subtotal = items.reduce((total, item) => total + Number(item.price) * item.quantity, 0);
  const value = {
    items,
    itemCount,
    subtotal,
    addToCart,
    setQuantity,
    setSpiceLevel,
    removeFromCart,
    clearCart,
    syncCartProducts,
  };

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
