"use client";
import { AccessTime, Info, Star, StarBorder } from "@mui/icons-material";
import { useRouter } from "next/navigation";
import React, { useEffect, useState } from "react";
import { ask, dayAndTime, isOpen, Order, Refused, rupees, time } from "@/lib/ordering";
import type { OpenOrder } from "@/lib/phone";
import { track } from "@/lib/track";
import ConfirmSheet from "../ConfirmSheet";
import { useShared } from "../OrderingProvider";
import { Button, CallButton, Card, CartBar, DidNotLoad, DishRow, Loading, Nothing, Page, Plates, TopBar } from "../parts";
import { stepNames, stepOf } from "./steps";
import Video from "../Video";

const MINUTE = 60 * 1000;
const NO_ANSWER = 10 * MINUTE;
const JUST_DELIVERED = 2 * 60 * MINUTE; // how long a delivered order keeps the whole page

const itemsOf = (order: Order) => Object.fromEntries(order.items.map((item) => [item.id, item.qty]));

function useNow() {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 20_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

function Steps({ order }: { order: Order }) {
  const step = stepOf(order);
  const times = [order.steps.placed, order.steps.accepted, order.steps.delivered];
  return (
    <ol className="grid grid-cols-3 gap-2">
      {stepNames(order).map((name, at) => (
        <li key={name} aria-current={at === step ? "step" : undefined} className="flex flex-col gap-2">
          <div className={`h-2 rounded ${at <= step ? "bg-green-700" : "bg-gray-200"}`} />
          <div>
            <div className={`text-sm leading-[18px] ${at === step ? "font-bold" : "font-semibold"} ${at <= step ? "" : "text-gray-500"}`}>{name}</div>
            <div className="min-h-[18px] text-[13px] leading-[18px] text-gray-600">{at <= step && times[at] ? time(times[at]!) : ""}</div>
          </div>
        </li>
      ))}
    </ol>
  );
}

function Status({ order, now }: { order: Order; now: number }) {
  const step = stepOf(order);
  const food = order.kind === "food";
  if (food && step === 0 && now - order.steps.placed > NO_ANSWER) {
    return (
      <>
        <Card className="flex flex-col gap-2 p-[18px]">
          <AccessTime sx={{ fontSize: 34 }} className="text-amber-800" />
          <h2 className="text-[22px] font-bold leading-7">The kitchen has not answered yet</h2>
          <p className="text-[15px] leading-[22px] text-gray-600">
            Your order is in, but nobody has accepted it for {Math.floor((now - order.steps.placed) / MINUTE)} minutes. The front desk can check it for you.
          </p>
          <div className="mt-1.5"><CallButton look="red" low /></div>
        </Card>
        <Card className="p-[18px]"><Steps order={order} /></Card>
      </>
    );
  }

  const late = food && step < 2 && order.ready !== null && now > order.ready + 5 * MINUTE;
  const { above, big, below } = food
    ? step === 2
      ? { above: order.steps.delivered ? `Delivered at ${time(order.steps.delivered)}` : "Delivered", big: "Enjoy your food", below: "" }
      : {
          above: late ? "It takes a little longer" : "With you by about",
          big: late ? "With you soon" : time(order.ready ?? order.steps.placed),
          below: step === 0 ? "Waiting for the kitchen to accept it." : "The kitchen is making it now.",
        }
    : [
        { above: "The front desk is on it", big: "Order placed", below: "Waiting for the front desk to confirm it." },
        { above: "The front desk is on it", big: "Confirmed", below: "The front desk has confirmed it." },
        { above: "Done", big: "Thank you", below: "" },
      ][step];
  return (
    <Card className="flex flex-col gap-4 p-[18px]">
      <div className="flex items-center justify-between gap-3">
        <div aria-live="polite" className="min-w-0">
          <div className="text-sm font-semibold leading-5 text-gray-600">{above}</div>
          <h2 className={`font-bold ${food && step < 2 && !late ? "text-4xl leading-[42px]" : "text-2xl leading-8"}`}>{big}</h2>
        </div>
        <Plates ids={order.items.map((item) => item.id)} />
      </div>
      <Steps order={order} />
      {below && <p className="text-[15px] font-medium leading-[22px]">{below}</p>}
    </Card>
  );
}

function Bill({ order }: { order: Order }) {
  const row = "flex justify-between gap-3 leading-[22px]";
  return (
    <Card className="flex flex-col gap-1 p-4 text-sm font-medium">
      {order.items.map((item, at) => (
        <div key={at} className={row}><span>{item.name} × {item.qty}</span><span>{rupees(item.menuPrice * item.qty)}</span></div>
      ))}
      {order.gst > 0 && <div className={row}><span>GST</span><span>{rupees(order.gst)}</span></div>}
      {order.fee > 0 && <div className={row}><span>Platform fee</span><span>{rupees(order.fee)}</span></div>}
      {order.saving > 0 && <div className={`${row} font-semibold text-green-700`}><span>{order.offer ?? "Offer"}</span><span>{rupees(-order.saving)}</span></div>}
      <div className={`${row} text-base font-bold`}><span>Total</span><span>{rupees(order.total)}</span></div>
      <p className="text-[13px] leading-5 text-gray-600">Pay at the front desk</p>
      {order.note && <p className="mt-1 break-words border-t border-dashed border-gray-300 pt-2 text-[13px] leading-5 text-gray-600">{order.note}</p>}
    </Card>
  );
}

function Rate({ order }: { order: Order }) {
  const { room, loadOrders } = useShared();
  const [stars, setStars] = useState(order.stars ?? 0);
  const [failed, setFailed] = useState(false);
  const pick = async (count: number) => {
    const before = stars;
    setStars(count);
    setFailed(false);
    try {
      const answer = await ask<{ ok: true } | Refused>(room, "rate", { order: order.id, stars: count });
      if (!answer.ok) throw new Error(answer.reason);
      track.tapped("order rating", `${count} stars`);
      loadOrders();
    } catch (error) {
      console.log(error);
      setStars(before);
      setFailed(true);
    }
  };
  return (
    <div className="flex flex-col gap-2">
      <h2 className="text-lg font-bold leading-6">{stars ? "Thank you" : "How was it?"}</h2>
      <div className="flex max-w-sm justify-between">
        {[1, 2, 3, 4, 5].map((count) => (
          <button
            key={count}
            type="button"
            aria-label={`${count} ${count === 1 ? "star" : "stars"}`}
            aria-pressed={count <= stars}
            onClick={() => pick(count)}
            className={`flex h-12 w-[52px] items-center justify-center ${count <= stars ? "text-star-on" : "text-gray-500"}`}
          >
            {count <= stars ? <Star sx={{ fontSize: 38 }} /> : <StarBorder sx={{ fontSize: 38 }} />}
          </button>
        ))}
      </div>
      {failed && <p role="alert" className="text-sm font-semibold text-red-700">That did not work. Please try again.</p>}
    </div>
  );
}

function Earlier({ order }: { order: Order }) {
  const { orderAgain } = useShared();
  const [rating, setRating] = useState(false);
  const canRate = order.status === "Delivered" && order.kind === "food" && (order.stars === null || rating);
  return (
    <Card className="flex flex-col gap-3 p-4">
      <div className="flex justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[13px] leading-[18px] text-gray-600">{dayAndTime(order.steps.placed)}</div>
          <div className="break-words text-base font-semibold leading-[22px]">
            {order.items.map((item) => (item.qty > 1 ? `${item.name} × ${item.qty}` : item.name)).join(", ")}
          </div>
        </div>
        <div className="shrink-0 pt-[18px] text-base font-bold leading-[22px]">{rupees(order.total)}</div>
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        <Button low onClick={() => orderAgain(order.kind, itemsOf(order))}>Order again</Button>
        {canRate && !rating && <Button look="line" low onClick={() => setRating(true)}>Rate it</Button>}
      </div>
      {canRate && rating && <Rate order={order} />}
    </Card>
  );
}

function Rejected({ order }: { order: OpenOrder }) {
  const { menu, forgetRejected, link } = useShared();
  const router = useRouter();
  const food = order.kind === "food";
  const others = food
    ? (menu?.dishes ?? []).filter((dish) => dish.orderable).sort((a, b) => (a.popular || 99) - (b.popular || 99)).slice(0, 2)
    : [];
  return (
    <>
      <Card className="flex flex-col gap-2 p-[18px]">
        <Info sx={{ fontSize: 34 }} className="text-amber-800" />
        <h2 className="text-[22px] font-bold leading-7">{food ? "The kitchen can't make your order now" : "The front desk can't do this now"}</h2>
        <p className="text-[15px] leading-[22px] text-gray-600">
          It is cancelled, so there is nothing to pay.{order.offer && ` Your offer is still yours: ${order.offer}.`}
        </p>
      </Card>
      {others.length > 0 && (
        <Card className="px-4 pb-0.5 pt-2">
          <h2 className="mt-1.5 text-[17px] font-bold leading-[22px]">You can still have</h2>
          <ul>{others.map((dish) => <DishRow key={dish.id} item={dish} kind="food" />)}</ul>
        </Card>
      )}
      <Button
        look="line"
        onClick={() => {
          forgetRejected();
          router.push(link(food ? "/home" : "/essentials"));
        }}
      >
        {food ? "See the menu" : "See the essentials"}
      </Button>
      {!food && <CallButton />}
    </>
  );
}

export default function Orders() {
  const { orders, ordersState, loadOrders, rejected, orderAgain, link, baskets } = useShared();
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const now = useNow();
  useEffect(() => { loadOrders(); }, [loadOrders]);

  const all = orders ?? [];
  const open = all.filter(isOpen);
  const newest = all[0];
  const justDone =
    !rejected && open.length === 0 && newest && now - (newest.steps.delivered ?? newest.steps.placed) < JUST_DELIVERED ? newest : undefined;
  const current = justDone ? [justDone] : open;
  const earlier = all.filter((order) => !current.includes(order));
  const seeMenu = <Button onClick={() => router.push(link("/home"))}>See the menu</Button>;

  let body: React.ReactNode;
  if (ordersState === "loading") body = <Loading rows={3} />;
  else if (ordersState === "failed") body = <DidNotLoad what="Your orders" again={loadOrders} />;
  else if (!rejected && all.length === 0) {
    body = (
      <Nothing title="No orders yet">
        {seeMenu}
        {ordersState === "confirm" && <Button look="text" onClick={() => setAsking(true)}>Ordered on another phone?</Button>}
      </Nothing>
    );
  } else {
    body = (
      <>
        {rejected && <Rejected key={rejected.id} order={rejected} />}
        {current.map((order, at) => (
          <React.Fragment key={order.id}>
            <Status order={order} now={now} />
            {order === justDone && order.kind === "food" && <Card className="p-4"><Rate order={order} /></Card>}
            <Bill order={order} />
            {order !== justDone && at === current.length - 1 && (
              <Card className="flex flex-col gap-2.5 p-3.5">
                <h2 className="text-[15px] font-bold leading-5">While you wait</h2>
                <Video />
              </Card>
            )}
          </React.Fragment>
        ))}
        {justDone && (
          <>
            <Button onClick={() => orderAgain(justDone.kind, itemsOf(justDone))}>Order again</Button>
            <Button look="line" onClick={() => router.push(link("/home"))}>Back to the menu</Button>
          </>
        )}
        {earlier.length > 0 && (current.length > 0 || rejected) && <h2 className="px-1 pt-2 text-lg font-bold leading-6">Earlier orders</h2>}
        {earlier.map((order) => <Earlier key={order.id} order={order} />)}
      </>
    );
  }

  return (
    <>
      <TopBar title={current.length === 1 || rejected ? "Your order" : "Your orders"} />
      <Page className="bg-shell pb-40">
        <div className="flex flex-col gap-3 p-3">{body}</div>
      </Page>
      {rejected && Object.keys(baskets.food.items).length > 0 && <CartBar kind="food" />}
      {asking && <ConfirmSheet button="Show my orders" onClose={() => setAsking(false)} onConfirmed={() => setAsking(false)} />}
    </>
  );
}
