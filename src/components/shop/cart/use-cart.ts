'use client';

import { useSyncExternalStore } from 'react';
import { type Cart, EMPTY, openCart, packCart } from '@/lib/cart';

const KEY = 'cart';
const watchers = new Set<() => void>();
let text: string | null | undefined; // what the cart below was read from
let cart = EMPTY;
let isBlocked = false; // a private window may refuse to keep anything. Then the cart holds as long as this tab

/** The cart of this browser as it is now, also when another tab has changed it. */
export function readCart(): Cart {
  if (isBlocked) return cart;
  try {
    const stored = localStorage.getItem(KEY);
    if (stored !== text) {
      text = stored;
      cart = openCart(stored, Date.now());
    }
  } catch {
    isBlocked = true;
  }
  return cart;
}

export function changeCart(news: Partial<Cart>) {
  const next = { ...readCart(), ...news };
  try {
    const packed = packCart(next, Date.now());
    localStorage.setItem(KEY, packed);
    text = packed;
  } catch {
    isBlocked = true;
  }
  cart = next;
  for (const look of watchers) look();
}

function watch(look: () => void) {
  watchers.add(look);
  addEventListener('storage', look);
  addEventListener('pageshow', look); // with "Back" the page comes as it was left
  return () => {
    watchers.delete(look);
    removeEventListener('storage', look);
    removeEventListener('pageshow', look);
  };
}

/** Null until the browser has read it: the server does not know the cart. */
export const useCart = () => useSyncExternalStore(watch, readCart, () => null);
