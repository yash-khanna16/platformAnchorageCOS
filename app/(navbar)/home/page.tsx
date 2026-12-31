"use client";
import SnowText from "@/app/snow/SnowText";
import { useRouter } from "next/navigation";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { capital, Dish, greeting, isFood, isOpen, Menu, Order, plusGst, time } from "@/lib/ordering";
import { readTab, writeTab } from "@/lib/phone";
import { track } from "@/lib/track";
import { forGoogle, useShared } from "../OrderingProvider";
import { stepName } from "../orders/steps";
import {
  Anchorage, Button, CartBar, DidNotLoad, DishRow, FrontDesk, Good, Loading, Notice, OrderStrip, Page, Plates, PlusGst, RoomPill,
} from "../parts";
import { Offers } from "../offers";
import { SnackCard, snacksOf } from "../snacks";

const POPULAR = "Popular";

const byPopular = (a: Dish, b: Dish) => (a.popular || 99) - (b.popular || 99);

// At night the first list is everything that can be ordered. Otherwise it is the most ordered dishes.
function popularOf(menu: Menu): Dish[] {
  if (menu.phase === "night") return menu.dishes.filter((dish) => dish.orderable).sort(byPopular);
  const popular = menu.dishes.filter((dish) => dish.popular > 0).sort(byPopular);
  return popular.length ? popular : menu.dishes.slice(0, 6);
}

// The check-in leads here. The line is gone once the guest has looked at something else.
function CheckedIn() {
  const { room, menu } = useShared();
  const [shown, setShown] = useState(() => readTab<string>("checked-in") === room);
  useEffect(() => {
    const forget = () => writeTab("checked-in", null);
    const look = () => {
      if (document.visibilityState !== "hidden") return;
      forget();
      setShown(false);
    };
    document.addEventListener("visibilitychange", look);
    return () => {
      document.removeEventListener("visibilitychange", look);
      forget();
    };
  }, []);
  return shown ? (
    <Good title={`You're checked in to room ${room}`}>{!!menu?.services?.groups.length && "Need towels, cleaning or a car? Tap Services."}</Good>
  ) : null;
}

function Head({ menu }: { menu: Menu | null }) {
  const shut = menu?.phase === "buffet" || menu?.phase === "stopped";
  return (
    <header className="mx-auto flex max-w-xl items-center gap-2.5 px-4 pb-3 pt-4">
      <Anchorage />
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-lg font-bold leading-6"><SnowText>{menu?.name ? `Hello, ${menu.name}` : greeting()}</SnowText></h1>
        {menu && (
          <div className={`flex items-center gap-1.5 text-[13px] font-semibold leading-[18px] ${shut ? "text-amber-800" : "text-green-700"}`}>
            <span className={`h-2 w-2 shrink-0 rounded-full ${shut ? "bg-amber-800" : "bg-green-700"}`} />
            {menu.line}
          </div>
        )}
      </div>
      <RoomPill />
    </header>
  );
}

const dishesAgain = (menu: Menu, last?: Order) => menu.dishes.filter((dish) => dish.orderable && last?.items.some((item) => item.id === dish.id));

function LastOrderCard({ menu }: { menu: Menu }) {
  const { last, orderAgain } = useShared();
  const dishes = dishesAgain(menu, last);
  if (!last || dishes.length === 0) return null;
  const items = Object.fromEntries(dishes.map((dish) => [dish.id, last.items.find((item) => item.id === dish.id)!.qty]));
  const total = dishes.reduce((sum, dish) => sum + dish.menuPrice * items[dish.id], 0);
  return (
    <section className="mb-1.5 flex flex-col gap-3 rounded-2xl border border-offer bg-red-50 p-3.5">
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="text-[17px] font-bold leading-[22px]">Your last order</h2>
          <p className="text-sm leading-5 text-gray-600">{dishes.map((dish) => dish.name).join(", ")}</p>
        </div>
        <Plates ids={dishes.map((dish) => dish.id)} soft />
      </div>
      <Button low onClick={() => orderAgain(items)}>Order again · {plusGst(total)}</Button>
    </section>
  );
}

// Marks the meal without scanning the card at the buffet.
function AtBuffet() {
  const { link } = useShared();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const address = link("/checkin", "&at=buffet");
  useEffect(() => router.prefetch(address), [router, address]); // the page opens at once
  return (
    <Button
      low
      busy={busy}
      className="!min-h-11"
      onClick={() => {
        setBusy(true);
        track.tapped("menu button", "I'm at the buffet");
        router.push(address);
      }}
    >
      I&apos;m at the buffet
    </Button>
  );
}

const stripText = (order: Order) =>
  `${stepName(order)}${order.ready && order.ready > Date.now() ? ` · about ${time(order.ready)}` : ""}`;

export default function Food() {
  return (
    <>
      <CheckedIn />
      <Screen />
    </>
  );
}

function Screen() {
  const { menu, menuFailed, loadMenu, basket, orders, rejected, last } = useShared();
  const [group, setGroup] = useState(POPULAR);
  const cartEmpty = Object.keys(basket.items).length === 0;
  const [cameEmpty] = useState(cartEmpty); // so that the snack card does not go away under a finger that adds a dish
  const [vegOnly, setVegOnly] = useState(false);

  const groups = useMemo(() => [POPULAR, ...Array.from(new Set(menu?.dishes.map((dish) => dish.group)))], [menu]);
  const chosen = groups.includes(group) ? group : POPULAR; // staff may switch off a whole group

  // Once per visit to the menu.
  const told = useRef(false);
  useEffect(() => {
    if (!menu || told.current) return;
    told.current = true;
    const ready = menu.dishes.filter((dish) => dish.orderable);
    if (ready.length) track.menuShown(ready.map((dish) => forGoogle(dish)), "Menu");
    else track.menuClosed({ buffet: "Buffet", stopped: "Stopped by staff", night: "Night", open: "No dishes" }[menu.phase]);
  }, [menu]);

  if (!menu) {
    return (
      <Page>
        <Head menu={null} />
        <div className="px-4">{menuFailed ? <DidNotLoad what="The menu" again={loadMenu} /> : <Loading />}</div>
      </Page>
    );
  }

  const shut = menu.phase === "buffet" || menu.phase === "stopped";
  const open = orders?.find((order) => isFood(order) && isOpen(order));
  const showLast =
    !shut && cartEmpty && !open && chosen === POPULAR && dishesAgain(menu, last).length > 0;
  const inGroup =
    chosen === POPULAR ? popularOf(menu) : menu.dishes.filter((dish) => dish.group === chosen).sort((a, b) => Number(b.orderable) - Number(a.orderable));
  const shown = inGroup.filter((dish) => !vegOnly || dish.veg);
  const heading = chosen !== POPULAR ? capital(chosen) : shut ? "Popular" : menu.phase === "night" ? "Ready to order" : "Popular now";
  const treat = menu.offers.find((one) => one.snacks?.length);
  const snacks = treat && cameEmpty && !menu.buffet ? snacksOf(menu, treat).filter((dish) => !vegOnly || dish.veg) : [];
  const atBuffet = menu.meal && <AtBuffet />;

  return (
    <Page className="pb-40">
      <Head menu={menu} />
      <div className="flex flex-col gap-3 px-4 pb-3">
        {menu.phase === "buffet" && (
          <Notice sign="food" title={`${menu.buffet} is served now`} action={atBuffet}>
            Join the buffet.{menu.until && ` You can order here again from ${menu.until}.`}
          </Notice>
        )}
        {!shut && menu.buffet && (
          <Notice sign="food" title={`${menu.buffet} is served now`} action={atBuffet}>Join the buffet or order here.</Notice>
        )}
        {menu.phase === "stopped" && (
          <Notice title="Ordering is closed right now">
            Please call the front desk: <FrontDesk />.
          </Notice>
        )}
        {!shut && !showLast && (treat && snacks.length > 1 ? (
          <SnackCard offer={treat} snacks={snacks} others={menu.offers.filter((one) => one !== treat)} />
        ) : (
          menu.offers.length > 0 && <Offers offers={menu.offers} />
        ))}
      </div>

      <div className="sticky top-0 z-20 bg-page py-1.5">
        <div role="group" aria-label="Menu groups" className="hide-scrollbar flex gap-2 overflow-x-auto px-4">
          {groups.map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={name === chosen}
              onClick={(event) => {
                setGroup(name);
                event.currentTarget.scrollIntoView({ inline: "center", block: "nearest" });
                track.tapped("menu category", capital(name));
              }}
              className={`h-11 shrink-0 rounded-full border px-[15px] text-sm font-semibold ${
                name === chosen ? "border-red-600 bg-red-50 text-red-700" : "border-gray-300 bg-white text-gray-600"
              }`}
            >
              {capital(name)}
            </button>
          ))}
        </div>
      </div>

      <div className="px-4 pt-1.5">
        {showLast && <LastOrderCard menu={menu} />}
        <div className="flex min-h-11 items-center justify-between">
          <h2 className="text-xl font-bold leading-[26px]"><SnowText>{heading}</SnowText></h2>
          <button
            type="button"
            role="switch"
            aria-checked={vegOnly}
            onClick={() => {
              setVegOnly(!vegOnly);
              track.tapped("veg only", vegOnly ? "Off" : "On");
            }}
            className="flex h-11 items-center gap-2 text-[13px] font-semibold text-green-700"
          >
            Veg Only
            <span className={`relative block h-[22px] w-[38px] rounded-full ${vegOnly ? "bg-green-700" : "bg-gray-400"}`}>
              <span className={`absolute top-0.5 h-[18px] w-[18px] rounded-full bg-paper ${vegOnly ? "left-[18px]" : "left-0.5"}`} />
            </span>
          </button>
        </div>
        {shown.length > 0 && <PlusGst />}
        {shown.length === 0 && (
          <p className="py-8 text-center text-[15px] text-gray-600">
            {vegOnly && inGroup.length ? "Nothing veg in this group." : "Nothing here right now."}
          </p>
        )}
        <ul>
          {shown.map((dish) => (
            <DishRow key={dish.id} item={dish} closed={dish.orderable ? null : dish.from ? `From ${dish.from}` : "Closed"} />
          ))}
        </ul>
      </div>

      {!cartEmpty ? (
        <CartBar />
      ) : rejected ? (
        <OrderStrip text="Your order was cancelled" stopped />
      ) : (
        open && <OrderStrip text={stripText(open)} />
      )}
    </Page>
  );
}
