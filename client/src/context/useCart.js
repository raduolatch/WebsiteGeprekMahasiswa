import { createContext, useContext } from 'react';

export const CartContext = createContext(null);

export const SPICE_LEVEL_OPTIONS = [
  'Level 1 (Sedikit)',
  'Level 2 (Sedang)',
  'Level 3 (Banyak)',
];

export const DEFAULT_SPICE_LEVEL = SPICE_LEVEL_OPTIONS[0];

export function isSpiceSelectable(item) {
  return String(item?.category || '').trim().toLowerCase() === 'paket geprek';
}

export function getCartKey(productId, levelPedas) {
  return `${String(productId)}::${levelPedas || 'none'}`;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error('useCart harus digunakan di dalam CartProvider.');
  return context;
}
