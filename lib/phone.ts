// What stays on the guest's phone: the cart, orders on their way, the room, a random key, and when and to
// which rooms somebody checked in on it. No names, no numbers. On a caretaker's phone it is today's
// list.
import type { Kind } from "./ordering";

export type Items = Record<string, number>;
export type Basket = {
  items: Items;
  note: string;
  key: string; // the server never saves two orders with the same key
};

const CART = "ordering-cart";
const LAST = "ordering-last";
const OPEN = "ordering-open";
const ROOM = "ordering-room";
const CART_LIFE = 12 * 60 * 60 * 1000;

type Place = "localStorage" | "sessionStorage"; // the second one lasts until the tab is closed

function read<T>(name: string, place: Place = "localStorage"): T | null {
  try {
    return JSON.parse(window[place].getItem(name) ?? "null");
  } catch {
    return null;
  }
}
function write(name: string, value: unknown, place: Place = "localStorage") {
  try {
    if (value === null) window[place].removeItem(name);
    else window[place].setItem(name, JSON.stringify(value));
  } catch {
    // Private windows may refuse. The app works, it only forgets when it is closed.
  }
}
export const readTab = <T>(name: string) => read<T>(name, "sessionStorage");
export const writeTab = (name: string, value: unknown) => write(name, value, "sessionStorage");

// ---- Whose phone is it
//
// The code at the front desk opens the same page on every phone. Guest after guest checks in on the
// desk's own phone, so it gives itself away and nothing has to be set up on it. Analytics.tsx looks
// at the same days.
const CHECK_INS = "checkInDays";
const ROOMS = "checkInRooms"; // of the last day, each with the time of its last check-in
const DAY = 24 * 60 * 60 * 1000;

// The last five. An earlier version only counted them.
const checkIns = () => read<number[]>(CHECK_INS) ?? Array<number>(Math.min(read<number>("checkIns") ?? 0, 5)).fill(Date.now());
const checkInsWithin = (time: number) => checkIns().filter((at) => at > Date.now() - time).length;
const checkInRooms = () => Object.entries(read<Record<string, number>>(ROOMS) ?? {}).filter(([, at]) => at > Date.now() - DAY);

export function countCheckIn(room: string) {
  write(CHECK_INS, [...checkIns(), Date.now()].slice(-5));
  write(ROOMS, Object.fromEntries([...checkInRooms(), [room, Date.now()]]));
}
export const isFrontDesk = () => checkInsWithin(30 * DAY) >= 5;
export const isShared = () => checkInsWithin(DAY) > 0; // somebody else checked in here just before
export const isForManyRooms = () => checkInRooms().length > 1; // a new phone at the desk, or a guest who helps others

export const newKey = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;

// So that the server knows at the buffet that it is the same phone again.
let key = "";
export function phoneKey() {
  if (!key) {
    key = read<string>("phone-key") ?? newKey();
    write("phone-key", key);
  }
  return key;
}

// A caretaker's list, with the ticks that are not sent yet.
export const readList = <T>() => read<T>("caretaker-list");
export const saveList = (list: unknown) => write("caretaker-list", list);

// ---- The cart and the orders

export const emptyBasket = (): Basket => ({ items: {}, note: "", key: newKey() });

// Saved as "food", because an earlier version had a second one for the essentials.
export function readBasket(): Basket {
  const saved = read<{ at: number; baskets: { food?: Basket } }>(CART);
  return (saved && Date.now() - saved.at < CART_LIFE && saved.baskets.food) || emptyBasket();
}
export const saveBasket = (food: Basket) => write(CART, { at: Date.now(), baskets: { food } });

// An earlier version kept the last order here, also after the stay. It comes from the server now.
export const forgetLast = () => write(LAST, null);

// Orders of food on their way. When the server does not know one any more, the kitchen has rejected it.
// About a request the server itself says that it was not possible. After a day it is one of an earlier stay.
export type OpenOrder = { id: string; kind: Kind; offer: string | null; at: number; rejected?: boolean };
export const readOpen = () => (read<OpenOrder[]>(OPEN) ?? []).filter((order) => order.kind === "food" && order.at > Date.now() - DAY);
export const saveOpen = (orders: OpenOrder[]) => write(OPEN, orders.length ? orders : null);

export const readRoom = () => read<string>(ROOM);
export const saveRoom = (room: string) => write(ROOM, room);

// After a check-in, so that the guest finds nothing of the one before. A cart may already be
// their own.
export function forgetGuest({ cart }: { cart: boolean }) {
  [LAST, OPEN, ROOM].forEach((name) => write(name, null));
  if (cart) write(CART, null);
}
