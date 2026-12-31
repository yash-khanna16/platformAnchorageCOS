"use client";
// What all guest screens share: the room, the menu, the cart and the guest's orders.
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { ask, Cart, Declined, isFood, isOpen, Item, Menu, Order, Refused } from "@/lib/ordering";
import {
  Basket, emptyBasket, forgetLast, isFrontDesk, Items, newKey, OpenOrder,
  readBasket, readOpen, readRoom, saveBasket, saveOpen, saveRoom,
} from "@/lib/phone";
import { track } from "@/lib/track";

const MAX = 20; // of one dish, as on the server
const MENU_AGE = 2 * 60 * 1000;
const ORDERS_AGE = 10 * 1000;

function useOrdering() {
  const params = useSearchParams();
  const router = useRouter();
  const room = params.get("room")?.trim() ?? "";
  const [menu, setMenu] = useState<Menu | null>(null);
  const [menuFailed, setMenuFailed] = useState(false);
  const [ahead, setAhead] = useState(0); // the server's clock against this phone's, in ms
  const [basket, setBasket] = useState<Basket>(readBasket);
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [declined, setDeclined] = useState<Declined[]>([]);
  const [ordersState, setOrdersState] = useState<"loading" | "confirm" | "failed" | "ready">("loading");
  const [open, setOpen] = useState<OpenOrder[]>(readOpen);
  const [ends, setEnds] = useState<number | null>(null); // the check-out, on this phone's clock
  useEffect(forgetLast, []);

  // Inside the app only the room goes along, never the tags of a QR code or an email.
  const link = useCallback((path: string, more = "") => `${path}?room=${encodeURIComponent(room)}${more}`, [room]);

  // The room is in every QR code and email. Without it: the last room on this phone, or ask.
  useEffect(() => {
    if (room) return saveRoom(room);
    const known = readRoom();
    router.replace(known ? `${window.location.pathname}?room=${encodeURIComponent(known)}` : "/");
  }, [room, router]);

  const loadMenu = useCallback(async () => {
    if (!room) return;
    setMenuFailed(false);
    try {
      const answer = await ask<Menu>(room, "menu");
      setMenu(answer);
      if (answer.services) setAhead(answer.services.now - Date.now());
    } catch (error) {
      console.log(error);
      setMenuFailed(true);
    }
  }, [room]);

  const remember = useCallback((list: OpenOrder[]) => {
    setOpen(list);
    saveOpen(list);
  }, []);

  const loadOrders = useCallback(async () => {
    if (!room) return;
    const asked = Date.now();
    try {
      const answer = await ask<{ ok: true; orders: Order[]; refused?: Declined[]; left: number } | Refused>(room, "orders");
      if (!answer.ok) {
        // Nobody is confirmed, or the stay is over. Then nothing of an earlier order counts any more.
        setOrders(null);
        setDeclined([]);
        if (readOpen().some((one) => one.at < asked)) remember(readOpen().filter((one) => one.at >= asked));
        return setOrdersState("confirm");
      }
      setOrders(answer.orders);
      setDeclined(answer.refused ?? []);
      setEnds(Date.now() + answer.left);
      setOrdersState("ready");

      // An answer that was asked for before an order was placed can't know that order.
      const saved = readOpen();
      const gone = (one: OpenOrder) => one.at < asked && !answer.orders.some((order) => order.id === one.id);
      const next = saved
        .filter((one) => gone(one) || !answer.orders.some((order) => order.id === one.id && !isOpen(order)))
        .map((one) => (gone(one) ? { ...one, rejected: true } : one));
      if (JSON.stringify(next) !== JSON.stringify(saved)) remember(next);
    } catch (error) {
      console.log(error);
      setOrdersState((state) => (state === "loading" ? "failed" : state)); // later misses: keep what is on the screen
    }
  }, [room, remember]);

  useEffect(() => {
    setMenu(null);
    loadMenu();
    loadOrders();
  }, [loadMenu, loadOrders]);

  // The menu changes with the hours, an open order with every step. Only while someone is looking.
  const waiting = orders?.some(isOpen) ?? false;
  // For "Order again": the newest food order of this stay. The server only knows orders that were not
  // rejected, and only answers while the stay is on. The front desk's phone is nobody's.
  const last = useMemo(() => (isFrontDesk() ? undefined : orders?.find(isFood)), [orders]);
  useEffect(() => {
    const look = (work: () => void) => () => document.visibilityState === "visible" && work();
    const menuTimer = setInterval(look(loadMenu), MENU_AGE);
    const orderTimer = waiting ? setInterval(look(loadOrders), ORDERS_AGE) : undefined;
    const back = look(() => {
      loadMenu();
      loadOrders();
    });
    document.addEventListener("visibilitychange", back);
    return () => {
      clearInterval(menuTimer);
      clearInterval(orderTimer);
      document.removeEventListener("visibilitychange", back);
    };
  }, [loadMenu, loadOrders, waiting]);

  // A page can stay open past the check-out. Then everything of the stay goes at once, also on a slow
  // line, and the server is asked if it goes on after all.
  useEffect(() => {
    if (!ends) return;
    const look = () => {
      if (Date.now() < ends) return;
      setEnds(null);
      setOrders(null);
      setDeclined([]);
      setOrdersState("loading");
      loadOrders();
      loadMenu();
    };
    const timer = setInterval(look, 20 * 1000);
    document.addEventListener("visibilitychange", look);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", look);
    };
  }, [ends, loadMenu, loadOrders]);

  const change = useCallback((work: (basket: Basket) => Basket) => {
    setBasket((before) => {
      const after = work(before);
      saveBasket(after);
      return after;
    });
  }, []);

  // A changed cart is a new order, so it gets a new key.
  const putAll = useCallback(
    (wanted: Items) =>
      change((basket) => {
        const items = { ...basket.items, ...wanted };
        Object.keys(items).forEach((id) => {
          if (items[id] < 1) delete items[id];
          else items[id] = Math.min(items[id], MAX);
        });
        return { ...basket, items, key: newKey() };
      }),
    [change]
  );
  const setNote = useCallback((note: string) => change((basket) => ({ ...basket, note })), [change]);

  const find = useCallback((id: string): Item | undefined => menu?.dishes.find((dish) => dish.id === id), [menu]);

  // `where` is for Google Analytics: "Menu", "Cart", "Bestsellers in the cart", "Order again", "Snack card",
  // "Sold out" or "Email".
  const add = useCallback(
    (item: Item, by: number, where: string) => {
      const now = basket.items[item.id] ?? 0;
      const next = Math.max(0, Math.min(now + by, MAX));
      if (next === now) return;
      putAll({ [item.id]: next });
      if (next > now) track.dishAdded(forGoogle(item), where, next - now);
      else track.dishRemoved(forGoogle(item), where, now - next);
    },
    [basket, putAll]
  );

  // At least so many of each in the cart.
  const fill = useCallback(
    (items: Items, where: string) => {
      const wanted: Items = {};
      Object.entries(items).forEach(([id, qty]) => {
        const have = basket.items[id] ?? 0;
        const item = find(id);
        if (qty <= have) return;
        wanted[id] = qty;
        if (item) track.dishAdded(forGoogle(item), where, qty - have);
      });
      putAll(wanted);
    },
    [basket, find, putAll]
  );
  const orderAgain = useCallback(
    (items: Items) => {
      fill(items, "Order again");
      router.push(link("/cart"));
    },
    [fill, link, router]
  );

  const placed = useCallback(
    (id: string, cart: Cart) => {
      remember([...readOpen().filter((one) => !one.rejected), { id, kind: "food", offer: cart.offer?.title ?? null, at: Date.now() }]);
      change(emptyBasket);
      loadOrders();
      loadMenu(); // an offer may be used up now
    },
    [change, loadMenu, loadOrders, remember]
  );

  // A request is on its way. The page with the orders waits for it, so that nobody sends it again.
  const requested = useCallback(() => {
    setOrdersState("loading");
    loadOrders();
  }, [loadOrders]);

  // Somebody was confirmed on this phone. An order of whoever used it before is not theirs.
  const confirmed = useCallback(() => {
    remember([]);
    setOrdersState("loading");
    loadOrders();
    loadMenu();
  }, [loadMenu, loadOrders, remember]);

  return useMemo(
    () => ({
      room, link, menu, menuFailed, loadMenu, ahead, find, basket, add, putAll, fill, setNote, orderAgain,
      orders, declined, ordersState, loadOrders, last, placed, requested, confirmed,
      rejected: (orders && open.find((one) => one.rejected)) ?? null, // only once the server says that the stay is on
      forgetRejected: () => remember(readOpen().filter((one) => !one.rejected)),
    }),
    [room, link, menu, menuFailed, loadMenu, ahead, find, basket, add, putAll, fill, setNote, orderAgain, orders, declined, ordersState, loadOrders, last, placed, requested, confirmed, open, remember]
  );
}

export const forGoogle = (item: Pick<Item, "id" | "name" | "price"> & { group?: string }, qty?: number) => ({
  item_id: item.id,
  name: item.name,
  category: item.group ?? "",
  final_price: item.price,
  qty,
});

const Ordering = createContext<ReturnType<typeof useOrdering> | null>(null);

export function useShared() {
  const shared = useContext(Ordering);
  if (!shared) throw new Error("Only inside OrderingProvider");
  return shared;
}

export default function OrderingProvider({ children }: { children: React.ReactNode }) {
  const shared = useOrdering();
  const path = usePathname();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [path]);
  return <Ordering.Provider value={shared}>{shared.room ? children : null}</Ordering.Provider>;
}
