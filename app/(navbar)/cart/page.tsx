"use client";
// The cart of food, or of essentials with ?kind=essentials. The server prices it after every
// change; this page only shows the answer.
import { AccessTime, Add, CheckCircle, EditNote } from "@mui/icons-material";
import { useRouter, useSearchParams } from "next/navigation";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { ask, Cart, Item, Kind, listed, Refused, rupees } from "@/lib/ordering";
import { track } from "@/lib/track";
import ConfirmSheet from "../ConfirmSheet";
import { forGoogle, useShared } from "../OrderingProvider";
import { Button, Card, DidNotLoad, Failure, FrontDesk, Loading, Mark, Nothing, Notice, Page, Picture, Stepper, TopBar } from "../parts";
import { giftOf, snacksOf, SnackTiles } from "../snacks";

// With the total as it is now, because a guest may go on changing the cart under the message.
type Message = (total: number) => { title: string; text: string; out?: boolean };

const Row = ({ left, right, className = "text-sm font-medium" }: { left: string; right: string; className?: string }) => (
  <div className={`flex justify-between gap-3 leading-[22px] ${className}`}>
    <span className="min-w-0 break-words">{left}</span>
    <span className="shrink-0">{right}</span>
  </div>
);

// What was taken out, for example "French fries just sold out".
function takenOut(cart: Cart): Message {
  const soldOut = cart.out.filter((one) => one.reason === "sold_out");
  const later = cart.out.filter((one) => one.reason === "later");
  const names = (list: Cart["out"]) => {
    const known = list.flatMap((one) => (one.name ? [one.name] : []));
    return listed(known.length < list.length ? [...known, known.length ? "another dish" : "a dish"] : known);
  };
  const titles = [
    soldOut.length && `${names(soldOut)} just sold out`,
    later.length && `${names(later)} can be ordered ${later[0].from ? `from ${later[0].from}` : "later"}`,
  ].filter(Boolean) as string[];
  const title = titles.join(". ");
  const it = cart.out.length === 1 ? "it" : "them";
  return (total) => ({
    title: title.charAt(0).toUpperCase() + title.slice(1),
    text: `We took ${it} out of your cart.${total ? ` Your new total is ${rupees(total)}.` : ""}`,
    out: true,
  });
}

// The cart as Google Analytics wants it. A free dish has a line of its own.
function linesForGoogle(cart: Cart, find: (id: string) => Item | undefined) {
  return cart.lines.flatMap((line) => {
    const item = { ...line, group: find(line.id)?.group };
    const free = cart.offer?.free.find((one) => one.id === line.id)?.qty ?? 0;
    return [
      ...(line.qty > free ? [forGoogle(item, line.qty - free)] : []),
      ...(free ? [forGoogle({ ...item, price: 0 }, free)] : []),
    ];
  });
}

function CartOf({ kind, start }: { kind: Kind; start: Message | null }) {
  const { room, link, menu, find, baskets, add, putAll, setNote, placed, loadMenu } = useShared();
  const router = useRouter();
  const basket = baskets[kind];
  const wanted = JSON.stringify(Object.entries(basket.items).map(([id, qty]) => ({ id, qty })));
  const empty = wanted === "[]";
  const food = kind === "food";

  const [cart, setCart] = useState<Cart | null>(null);
  const [fits, setFits] = useState(""); // the cart that the answer on the screen belongs to
  const [failed, setFailed] = useState<"" | "total" | "order">("");
  const [message, setMessage] = useState<Message | null>(() => start);
  const [asking, setAsking] = useState(false);
  const [placing, setPlacing] = useState(false);
  const [noteOpen, setNoteOpen] = useState(basket.note !== "");
  const [round, setRound] = useState(0); // raised to ask again for the same cart
  const busy = useRef(false);
  const left = useRef(false); // the order is in, this page is on its way out
  const shown = useRef(false);
  const offer = useRef("");

  // Shows an answer, takes out what can't be ordered and tells Google Analytics about the offer.
  const show = useCallback(
    (answer: Cart, asked: string) => {
      setCart(answer);
      setFits(asked);
      if (answer.out.length) {
        track.orderNotAvailable(answer.out.map((one) => ({ name: one.name ?? "A deleted dish" })));
        const message = takenOut(answer);
        setMessage(() => message);
        putAll(kind, Object.fromEntries(answer.out.map((one) => [one.id, 0])));
        loadMenu();
      }
      const title = answer.offer?.title ?? "";
      if (title !== offer.current) {
        if (title) track.offerApplied(title);
        else if (answer.lines.length) track.offerRefused(offer.current, "The cart changed");
        offer.current = title;
      }
      if (!shown.current && answer.lines.length) {
        shown.current = true;
        track.cartShown(linesForGoogle(answer, find), answer.total, title);
      }
    },
    [find, kind, loadMenu, putAll]
  );
  const showNow = useRef(show);
  showNow.current = show;

  // A new phase of the day changes what can be ordered, so the cart is asked for again.
  const phase = food ? `${menu?.phase} ${menu?.until}` : "";
  const first = useRef(true);
  useEffect(() => {
    if (empty) return;
    let old = false;
    const timer = setTimeout(
      async () => {
        try {
          const answer = await ask<Cart>(room, "cart", { kind, items: JSON.parse(wanted) });
          if (old || busy.current) return;
          setFailed((was) => (was === "total" ? "" : was));
          showNow.current(answer, wanted);
        } catch (error) {
          console.log(error);
          if (!old) setFailed("total");
        }
      },
      first.current ? 0 : 200 // several quick taps become one question
    );
    first.current = false;
    return () => {
      old = true;
      clearTimeout(timer);
    };
  }, [room, kind, wanted, empty, phase, round]);

  // Coming back to the app after a while.
  useEffect(() => {
    const look = () => document.visibilityState === "visible" && setRound((n) => n + 1);
    document.addEventListener("visibilitychange", look);
    return () => document.removeEventListener("visibilitychange", look);
  }, []);

  const ready = cart !== null && fits === wanted;
  const toPlace = cart ? `Place Order · ${rupees(cart.total)}` : "Place Order";

  async function place(justConfirmed = false) {
    if (!cart || busy.current) return;
    busy.current = true;
    setPlacing(true);
    setFailed("");
    setMessage(null);
    const dishes = linesForGoogle(cart, find);
    try {
      const answer = await ask<{ ok: true; order: string } | Refused>(room, "order", {
        kind,
        items: cart.lines.map(({ id, qty }) => ({ id, qty })),
        key: basket.key,
        note: food || !basket.note.trim() ? basket.note : `When: ${basket.note.trim()}`,
        expect: cart.total,
      });
      if (answer.ok) {
        left.current = true;
        track.orderPlaced(answer.order, dishes, cart.total, cart.offer?.title ?? "");
        placed(kind, answer.order, cart);
        router.replace(link("/orders"));
        return;
      }
      if (answer.reason === "confirm" && !justConfirmed) setAsking(true);
      else if (answer.reason === "confirm") {
        track.orderRefused("Not confirmed");
        setFailed("order");
      } else {
        const next = answer.cart as Cart;
        if (answer.reason === "closed") {
          track.orderRefused(next.phase === "buffet" ? "Buffet" : "Stopped by staff");
          loadMenu();
        } else if (next.out.length === 0) {
          track.orderRefused("The total changed");
          const other = next.offer?.id !== cart.offer?.id;
          setMessage(() => (total: number) => ({
            title: `Your new total is ${rupees(total)}`,
            text:
              other && next.offer && next.total < cart.total // one that only this guest has
                ? `Your offer “${next.offer.title}” is applied.`
                : other && cart.offer
                  ? `“${cart.offer.title}” can't be used for this order.`
                  : "A price changed while you were ordering. Please check your cart.",
          }));
          loadMenu();
        }
        show(next, wanted);
      }
    } catch (error) {
      console.log(error);
      track.orderRefused("Something went wrong");
      setFailed("order");
    } finally {
      busy.current = false;
      setPlacing(false);
    }
  }

  const press = () => {
    if (!cart) return;
    track.placeOrderPressed(linesForGoogle(cart, find), cart.total, cart.offer?.title ?? "");
    if (cart.confirmed) return place();
    setAsking(true);
  };

  const back = link(food ? "/home" : "/essentials");
  const top = <TopBar title="Your Cart" back={back} />;
  const say = message?.(empty ? 0 : cart?.total ?? 0);
  const note = say && <Notice title={say.title}>{say.text}</Notice>;

  if (empty) {
    if (left.current) return <>{top}<Page className="bg-shell"><div className="px-4"><Loading rows={3} /></div></Page></>;
    return (
      <>
        {top}
        <Page className="bg-shell">
          {note && <div className="p-3">{note}</div>}
          <Nothing title="Your cart is empty">
            <Button onClick={() => router.push(back)}>{food ? "See the menu" : "See the essentials"}</Button>
          </Nothing>
        </Page>
      </>
    );
  }
  if (!cart) {
    return (
      <>
        {top}
        <Page className="bg-shell">
          <div className="px-4">
            {failed ? <DidNotLoad what="Your cart" again={() => { setFailed(""); setRound(round + 1); }} /> : <Loading rows={3} />}
          </div>
        </Page>
      </>
    );
  }

  const closed = food && (cart.phase === "buffet" || cart.phase === "stopped");
  const lines = Object.entries(basket.items).flatMap(([id, qty]) => {
    // The server's line first, so that its price always belongs to the total below.
    const item = cart.lines.find((line) => line.id === id) ?? find(id);
    return item ? [{ id, qty, name: item.name, veg: item.veg, price: item.price, menuPrice: item.menuPrice }] : [];
  });
  // The snack is gone and its free dish is left: other snacks bring it along as well.
  const treat = food && !closed && say?.out && !cart.offer ? menu?.offers.find((one) => one.free?.some(({ id }) => basket.items[id])) : undefined;
  const others = menu && treat ? snacksOf(menu, treat).filter((dish) => !basket.items[dish.id]) : [];
  const gift = lines.find((line) => treat?.free?.some(({ id }) => id === line.id))?.name.toLowerCase();
  // Something from a group that isn't in the cart yet comes first.
  const groups = lines.map((line) => find(line.id)?.group);
  const more =
    food && !closed
      ? (menu?.dishes ?? [])
          .filter((dish) => dish.orderable && !basket.items[dish.id])
          .sort((a, b) => Number(groups.includes(a.group)) - Number(groups.includes(b.group)) || (a.popular || 99) - (b.popular || 99))
          .slice(0, 4)
      : [];

  return (
    <>
      {top}
      <Page className="bg-shell pb-48">
        <div className="flex flex-col gap-3 p-3">
          {failed === "order" && (
            <Failure title="Your order did not go through">
              Check your internet and try again. Your cart is saved, and nothing is ordered twice.
            </Failure>
          )}
          {failed === "total" && <Failure title="Your total did not load">Check your internet and try again. Your cart is saved.</Failure>}
          {closed && cart.phase === "buffet" && (
            <Notice sign="food" title={`${cart.buffet} is served now`}>
              {cart.from ? `You can place this order from ${cart.from}. ` : ""}Your cart is saved.
            </Notice>
          )}
          {closed && cart.phase === "stopped" && (
            <Notice title="Ordering is closed right now">Please call the front desk: <FrontDesk />. Your cart is saved.</Notice>
          )}
          {say && treat && others.length > 0 ? (
            <>
              <Notice title={say.title}>Pick another snack. The {gift} stays free.</Notice>
              <Card className="p-3">
                <SnackTiles
                  offer={treat}
                  snacks={others}
                  onPick={(snack) => {
                    setMessage(null);
                    add("food", snack, 1, "Sold out");
                  }}
                />
              </Card>
            </>
          ) : (
            note
          )}

          <Card className="px-3.5 py-1">
            <ul>
              {lines.map((line) => (
                <li key={line.id} className="flex items-center gap-3 border-b border-dashed border-gray-300 py-2.5 last:border-b-0">
                  <Picture id={line.id} className="h-14 w-14 shrink-0 rounded-xl" />
                  <div className="min-w-0 flex-1">
                    <div className="flex gap-1.5">
                      {food && <Mark veg={line.veg} />}
                      <span className="min-w-0 break-words text-[15px] font-semibold leading-5">{line.name}</span>
                    </div>
                    <div className="text-sm font-semibold leading-5 text-gray-600">{rupees(line.menuPrice)}</div>
                  </div>
                  <div className="w-[104px] shrink-0 overflow-hidden rounded-xl border border-offer">
                    <Stepper
                      soft
                      qty={line.qty}
                      name={line.name}
                      onChange={(by) => {
                        if (failed === "order") setFailed("");
                        add(kind, { group: "", minutes: 0, text: "", ...line, ...find(line.id) }, by, "Cart");
                      }}
                    />
                  </div>
                </li>
              ))}
            </ul>
            {more.length > 0 && (
              <div className="hide-scrollbar -mx-3.5 flex gap-2 overflow-x-auto border-t border-dashed border-gray-300 px-3.5 pb-1.5 pt-3">
                {more.map((dish) => (
                  <button
                    key={dish.id}
                    type="button"
                    aria-label={`Add ${dish.name}, ${rupees(dish.menuPrice)}`}
                    onClick={() => add("food", dish, 1, "Bestsellers in the cart")}
                    className="flex h-11 shrink-0 items-center gap-1.5 rounded-full border border-gray-300 bg-white pl-2.5 pr-3.5 text-sm font-semibold"
                  >
                    <Add sx={{ fontSize: 20 }} className="text-red-600" />
                    {dish.name} {rupees(dish.menuPrice)}
                  </button>
                ))}
              </div>
            )}
            {food && !noteOpen && (
              <button type="button" onClick={() => setNoteOpen(true)} className="flex h-11 items-center gap-2 text-sm font-semibold text-gray-600">
                <EditNote sx={{ fontSize: 22 }} />
                Add a note for the kitchen
              </button>
            )}
            {(!food || noteOpen) && (
              <label className="block border-t border-dashed border-gray-300 py-3 text-sm font-semibold leading-5 text-gray-600">
                {food ? "Note for the kitchen" : "When do you need it?"}
                <input
                  type="text"
                  autoFocus={food && basket.note === ""}
                  maxLength={400}
                  value={basket.note}
                  onChange={(event) => setNote(kind, event.target.value)}
                  placeholder={food ? "Less sugar, please" : "Tomorrow at 5:30 am"}
                  className="mt-1.5 h-12 w-full rounded-xl border border-gray-500 bg-white px-3.5 text-base font-medium text-gray-800 placeholder:text-gray-500"
                />
              </label>
            )}
          </Card>

          {cart.offers.length > 0 && (
            <Card className="px-3.5 pb-1 pt-3.5">
              <h2 className="text-[15px] font-bold leading-5">Offers</h2>
              {cart.offers.map((one) => (
                <div key={one.id} className="flex items-center gap-3 border-b border-dashed border-gray-300 py-2.5 last:border-b-0">
                  <div className="min-w-0 flex-1">
                    <div className="text-[15px] font-semibold leading-5">{one.title}</div>
                    <div className="text-[13px] leading-[18px] text-gray-600">{one.text}</div>
                  </div>
                  {one.state === "applied" && (
                    <span className="flex items-center gap-[5px] text-sm font-bold text-green-700"><CheckCircle sx={{ fontSize: 20 }} />Applied</span>
                  )}
                  {one.state === "add_free" && one.add && (
                    <button
                      type="button"
                      onClick={() => {
                        const { id, qty, name } = one.add!;
                        const item = find(id);
                        if (item) add("food", item, qty - (basket.items[id] ?? 0), "Cart");
                        track.tapped("add free", name);
                      }}
                      className="h-11 shrink-0 rounded-xl border border-red-600 bg-white px-4 text-sm font-bold text-red-600"
                    >
                      Add free
                    </button>
                  )}
                </div>
              ))}
            </Card>
          )}

          <Card className={`flex flex-col gap-1 p-3.5 ${ready ? "" : "opacity-60"}`}>
            <Row left="Items" right={rupees(cart.beforeGst)} />
            <Row left="GST (5%)" right={rupees(cart.gst)} />
            {cart.offer && <Row left={cart.offer.title} right={rupees(-cart.saving)} className="text-sm font-semibold text-green-700" />}
            <div className="my-1 border-t border-gray-200" />
            <Row left="Total" right={rupees(cart.total)} className="text-lg font-bold" />
            <p className="text-[13px] leading-[18px] text-gray-600">No other charges.<br />Pay at the front desk.</p>
          </Card>
        </div>
      </Page>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-gray-200 bg-white font-montserrat">
        <div className="mx-auto flex max-w-xl flex-col gap-2.5 px-4 pb-5 pt-3">
          {(closed || (food && !!cart.minutes)) && (
            <div className="flex items-center justify-center gap-1.5 text-sm font-semibold leading-[18px] text-gray-600">
              <AccessTime sx={{ fontSize: 18 }} />
              {closed ? cart.line : `Ready in about ${cart.minutes} minutes`}
            </div>
          )}
          {failed === "total" ? (
            <Button onClick={() => { setFailed(""); setRound(round + 1); }}>Try again</Button>
          ) : closed ? (
            <Button disabled>{cart.from ? `Place Order from ${cart.from}` : "Ordering is closed"}</Button>
          ) : (
            <Button onClick={press} busy={!ready || placing}>{failed === "order" ? `Try again · ${rupees(cart.total)}` : toPlace}</Button>
          )}
        </div>
      </div>

      {asking && (
        <ConfirmSheet
          button={toPlace}
          onClose={() => setAsking(false)}
          onConfirmed={async () => {
            setCart((now) => now && { ...now, confirmed: true }); // "Try again" need not ask once more
            await place(true);
            setAsking(false);
          }}
        />
      )}
    </>
  );
}

// An email leads here with a snack and the dish that is free with it. Both go into the cart, and out of
// the address, so that going back or a reload never adds them again.
function FromEmail({ snack, free, onReady }: { snack: string; free: string; onReady: (message: Message | null) => void }) {
  const { link, menu, menuFailed, loadMenu, find, fill, orders, ordersState } = useShared();
  const router = useRouter();
  const done = useRef(false);

  useEffect(() => {
    if (!menu || done.current) return;
    const offer = menu.offers.find((one) => one.free?.some(({ id }) => id === free));
    const paid = offer ? undefined : find(free); // on the menu, but not free for this guest any more
    if (paid && ordersState === "loading") return;
    done.current = true;
    // A free dish that is not on the menu at all goes along: then the cart says that it is sold out.
    fill("food", { [snack]: 1, ...(offer ? giftOf(offer) : free && !paid ? { [free]: 1 } : {}) }, "Email");
    router.replace(link("/cart"));
    const name = find(snack)?.name;
    onReady(
      paid
        ? () => ({
            title: orders?.some((order) => order.offer) ? `Your free ${paid.name.toLowerCase()} is already used` : `The free ${paid.name.toLowerCase()} is no longer available`,
            text: name ? `We put only the ${name} in your cart.` : "",
          })
        : null
    );
  }, [menu, orders, ordersState, find, fill, link, router, onReady, snack, free]);

  return (
    <>
      <TopBar title="Your Cart" back={link("/home")} />
      <Page className="bg-shell">
        <div className="px-4">{menuFailed && !menu ? <DidNotLoad what="Your cart" again={loadMenu} /> : <Loading rows={3} />}</div>
      </Page>
    </>
  );
}

export default function CartPage() {
  const params = useSearchParams();
  const kind = params.get("kind") === "essentials" ? "essentials" : "food";
  const [picked, setPicked] = useState(() => ({ snack: params.get("snack") ?? "", free: params.get("free") ?? "" }));
  const [start, setStart] = useState<Message | null>(null);
  if (picked.snack) {
    return (
      <FromEmail
        {...picked}
        onReady={(message) => {
          setStart(() => message);
          setPicked({ snack: "", free: "" });
        }}
      />
    );
  }
  return <CartOf key={kind} kind={kind} start={start} />;
}
