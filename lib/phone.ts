// What stays on the guest's phone: the cart, the last order and the room. No names, no numbers.
import type { Kind } from "./ordering";

export type Items = Record<string, number>;
export type Basket = {
  items: Items;
  note: string;
  key: string; // the server never saves two orders with the same key
};
export type Baskets = Record<Kind, Basket>;

const CART = "ordering-cart";
const LAST = "ordering-last";
const OPEN = "ordering-open";
const ROOM = "ordering-room";
const CART_LIFE = 12 * 60 * 60 * 1000;

function read<T>(name: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(name) ?? "null");
  } catch {
    return null;
  }
}
function write(name: string, value: unknown) {
  try {
    if (value === null) localStorage.removeItem(name);
    else localStorage.setItem(name, JSON.stringify(value));
  } catch {
    // Private windows may refuse. The app works, it only forgets when it is closed.
  }
}

// Different guests check in on the front desk's phone (see Analytics.tsx), so it remembers no orders.
const isFrontDesk = () => (read<number>("checkIns") ?? 0) >= 5;

export const newKey = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
export const emptyBasket = (): Basket => ({ items: {}, note: "", key: newKey() });

export function readBaskets(): Baskets {
  const saved = read<{ at: number; baskets: Baskets }>(CART);
  const fresh = saved && Date.now() - saved.at < CART_LIFE ? saved.baskets : null;
  return { food: fresh?.food ?? emptyBasket(), essentials: fresh?.essentials ?? emptyBasket() };
}
export const saveBaskets = (baskets: Baskets) => write(CART, { at: Date.now(), baskets });
export const forgetBaskets = () => write(CART, null);

export type LastOrder = { id: string; items: Items };
export const readLast = () => (isFrontDesk() ? null : read<LastOrder>(LAST));
export const saveLast = (order: LastOrder | null) => write(LAST, isFrontDesk() ? null : order);

// Orders on their way. When the server does not know one any more, staff have rejected it.
export type OpenOrder = { id: string; kind: Kind; offer: string | null; at: number; rejected?: boolean };
export const readOpen = () => read<OpenOrder[]>(OPEN) ?? [];
export const saveOpen = (orders: OpenOrder[]) => write(OPEN, orders.length ? orders : null);

export const readRoom = () => read<string>(ROOM);
export const saveRoom = (room: string) => write(ROOM, room);
