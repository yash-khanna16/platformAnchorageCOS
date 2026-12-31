"use client";
import { AccessTime, CheckCircle, Info, Star, StarBorder } from "@mui/icons-material";
import { useRouter } from "next/navigation";
import React, { useEffect, useState } from "react";
import { ask, counted, dayAndTime, Declined, isFood, isOpen, Order, Refused, rupees, time, weekday } from "@/lib/ordering";
import type { OpenOrder } from "@/lib/phone";
import { exactly, midnight, servicesOf } from "@/lib/services";
import { track } from "@/lib/track";
import ConfirmSheet from "../ConfirmSheet";
import { useShared } from "../OrderingProvider";
import { Button, CallButton, Card, CartBar, DidNotLoad, DishRow, Loading, Nothing, Page, Plates, TopBar, useNow } from "../parts";
import ServiceIcon from "../ServiceIcon";
import { stepName, stepNames, stepOf } from "./steps";
import Video from "../Video";

const MINUTE = 60 * 1000;
const NO_ANSWER = 10 * MINUTE;
const JUST_NOW = 2 * 60 * MINUTE; // how long a delivered order keeps the whole page, and a "Not possible" its card

const itemsOf = (order: Order) => Object.fromEntries(order.items.map((item) => [item.id, item.qty]));
const whatOf = (order: Order) => order.items.map(counted).join(", ");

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
  if (step === 0 && now - order.steps.placed > NO_ANSWER) {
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

  const late = step < 2 && order.ready !== null && now > order.ready + 5 * MINUTE;
  const { above, big, below } =
    step === 2
      ? { above: order.steps.delivered ? `Delivered at ${time(order.steps.delivered)}` : "Delivered", big: "Enjoy your food", below: "" }
      : {
          above: late ? "It takes a little longer" : "With you by about",
          big: late ? "With you soon" : time(order.ready ?? order.steps.placed),
          below: step === 0 ? "Waiting for the kitchen to accept it." : "The kitchen is making it now.",
        };
  return (
    <Card className="flex flex-col gap-4 p-[18px]">
      <div className="flex items-center justify-between gap-3">
        <div aria-live="polite" className="min-w-0">
          <div className="text-sm font-semibold leading-5 text-gray-600">{above}</div>
          <h2 className={`font-bold ${step < 2 && !late ? "text-4xl leading-[42px]" : "text-2xl leading-8"}`}>{big}</h2>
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
        <div key={at} className={row}><span>{isFood(order) ? `${item.name} × ${item.qty}` : counted(item)}</span><span>{rupees(item.menuPrice * item.qty)}</span></div>
      ))}
      {order.gst > 0 && <div className={row}><span>GST</span><span>{rupees(order.gst)}</span></div>}
      {order.fee > 0 && <div className={row}><span>Platform fee</span><span>{rupees(order.fee)}</span></div>}
      {order.saving > 0 && <div className={`${row} font-semibold text-green-700`}><span>{order.offer ?? "Offer"}</span><span>{rupees(-order.saving)}</span></div>}
      <div className={`${row} text-base font-bold`}><span>Total</span><span>{rupees(order.total)}</span></div>
      <p className="text-[13px] leading-5 text-gray-600">Pay at the front desk</p>
      {isFood(order) && order.note && <p className="mt-1 break-words border-t border-dashed border-gray-300 pt-2 text-[13px] leading-5 text-gray-600">{order.note}</p>}
    </Card>
  );
}

// Something the front desk was asked for.
function Request({ order, now }: { order: Order; now: number }) {
  const { room } = useShared();
  const step = stepOf(order);
  const slow = step === 0 && now - order.steps.placed > NO_ANSWER;
  const late = order.by !== null && now > order.by + 5 * MINUTE;
  const what = whatOf(order);
  let above = late ? "It takes a little longer" : `Room ${room}`;
  let big = what;
  if (order.wanted) {
    above = what;
    big = midnight(order.wanted) === midnight(now) ? `Today, ${time(order.wanted)}` : exactly(order.wanted);
  } else if (order.by && !late) {
    above = what;
    big = `By about ${time(order.by)}`;
  }
  return (
    <>
      {slow && (
        <Card className="flex flex-col gap-2 p-[18px]">
          <AccessTime sx={{ fontSize: 34 }} className="text-amber-800" />
          <h2 className="text-[22px] font-bold leading-7">Nobody has answered yet</h2>
          <p className="text-[15px] leading-[22px] text-gray-600">It still rings at the front desk. If it can&apos;t wait, please call.</p>
          <div className="mt-1.5"><CallButton look="red" low /></div>
        </Card>
      )}
      <Card className="flex flex-col gap-4 p-[18px]">
        <div className="flex items-center justify-between gap-3">
          <div aria-live="polite" className="min-w-0">
            <div className="break-words text-[15px] font-semibold leading-[21px] text-gray-600">{above}</div>
            {/* "am" or "pm" never stands alone on a second line. */}
            <h2 className={`break-words font-bold ${big.length > 15 ? "text-2xl leading-8" : "text-[28px] leading-9"}`}>{big.replace(/ (?=[ap]m$)/, "\u00a0")}</h2>
          </div>
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-red-50 text-red-600"><ServiceIcon name={order.items[0].icon} size={30} /></span>
        </div>
        <Steps order={order} />
        {order.note && <p className="break-words text-sm leading-5 text-gray-600">{order.note}</p>}
        {step === 0 && !slow && <p className="text-[15px] font-medium leading-[22px]">It rings at the front desk until somebody answers.</p>}
        {step === 1 && (order.wanted ? <CallButton look="line" low>Call to change it</CallButton> : <p className="text-[15px] font-medium leading-[22px]">The front desk is on it.</p>)}
      </Card>
      {order.total > 0 && <Bill order={order} />}
    </>
  );
}

function NotPossible({ one }: { one: Declined }) {
  const { menu, link } = useShared();
  const router = useRouter();
  const service = servicesOf(menu).find(({ id }) => id === one.service);
  return (
    <Card className="flex flex-col gap-2 p-[18px]">
      <Info sx={{ fontSize: 34 }} className="text-amber-800" />
      <h2 className="text-[22px] font-bold leading-7">{one.wanted ? `Not possible at ${time(one.wanted)}` : "Not possible now"}</h2>
      {one.reason && <p className="break-words text-base font-medium leading-6">“{one.reason}”</p>}
      <p className="break-words text-sm leading-5 text-gray-600">
        {counted(one)}{one.wanted && `, ${weekday(one.wanted)}`}.{!!service?.price && " Nothing to pay."}
      </p>
      <div className="mt-2 flex flex-col gap-1.5">
        {service?.time && <Button low onClick={() => router.push(link("/services", `&ask=${service.id}`))}>Pick another time</Button>}
        <CallButton look={service?.time ? "text" : "line"} low />
      </div>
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
  const canRate = order.status === "Delivered" && (order.stars === null || rating);
  return (
    <Card className="flex flex-col gap-3 p-4">
      <div className="flex justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[13px] leading-[18px] text-gray-600">{dayAndTime(order.steps.placed)}</div>
          <div className="break-words text-base font-semibold leading-[22px]">{whatOf(order)}</div>
        </div>
        <div className="shrink-0 pt-[18px] text-base font-bold leading-[22px]">{rupees(order.total)}</div>
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        <Button low onClick={() => orderAgain(itemsOf(order))}>Order again</Button>
        {canRate && !rating && <Button look="line" low onClick={() => setRating(true)}>Rate it</Button>}
      </div>
      {canRate && rating && <Rate order={order} />}
    </Card>
  );
}

// A request that is over, in one line.
function EarlierRequest({ at, what, wanted, total, end }: { at: number; what: string; wanted: number | null; total?: number; end: string }) {
  return (
    <Card className="flex items-center justify-between gap-3 p-4">
      <div className="min-w-0">
        <div className="text-[13px] leading-[18px] text-gray-600">{dayAndTime(at)}</div>
        <div className="break-words text-base font-semibold leading-[22px]">{what}</div>
        {wanted && <div className="text-sm leading-5 text-gray-600">{exactly(wanted)}</div>}
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1">
        {!!total && <span className="text-base font-bold leading-[22px]">{rupees(total)}</span>}
        <span className={`flex items-center gap-1.5 text-sm font-bold ${end === "Done" ? "text-green-700" : "text-gray-600"}`}>
          {end === "Done" && <CheckCircle sx={{ fontSize: 20 }} />}
          {end}
        </span>
      </div>
    </Card>
  );
}

function Rejected({ order }: { order: OpenOrder }) {
  const { menu, forgetRejected, link } = useShared();
  const router = useRouter();
  const others = (menu?.dishes ?? []).filter((dish) => dish.orderable).sort((a, b) => (a.popular || 99) - (b.popular || 99)).slice(0, 2);
  return (
    <>
      <Card className="flex flex-col gap-2 p-[18px]">
        <Info sx={{ fontSize: 34 }} className="text-amber-800" />
        <h2 className="text-[22px] font-bold leading-7">The kitchen can&apos;t make your order now</h2>
        <p className="text-[15px] leading-[22px] text-gray-600">
          It is cancelled, so there is nothing to pay.{order.offer && ` Your offer is still yours: ${order.offer}.`}
        </p>
      </Card>
      {others.length > 0 && (
        <Card className="px-4 pb-0.5 pt-2">
          <h2 className="mt-1.5 text-[17px] font-bold leading-[22px]">You can still have</h2>
          <ul>{others.map((dish) => <DishRow key={dish.id} item={dish} />)}</ul>
        </Card>
      )}
      <Button
        look="line"
        onClick={() => {
          forgetRejected();
          router.push(link("/home"));
        }}
      >
        See the menu
      </Button>
    </>
  );
}

const newestFirst = (a: { at: number }, b: { at: number }) => b.at - a.at;

export default function Orders() {
  const { orders, declined, ordersState, loadOrders, rejected, orderAgain, link, basket, menu } = useShared();
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const now = useNow();
  useEffect(() => { loadOrders(); }, [loadOrders]);

  const all = orders ?? [];
  const open = all.filter(isOpen);
  const food = all.find(isFood); // the newest
  const justDone = !rejected && food && !open.some(isFood) && now - (food.steps.delivered ?? food.steps.placed) < JUST_NOW ? food : undefined;
  const waitsFor = open.filter(isFood).pop(); // the video goes below the last order that is being made

  const current = [
    ...all
      .filter((order) => order === justDone || open.includes(order))
      .map((order) => ({
        id: order.id,
        at: order.steps.placed,
        view: isFood(order) ? (
          <>
            <Status order={order} now={now} />
            {order === justDone && <Card className="p-4"><Rate order={order} /></Card>}
            <Bill order={order} />
            {order === waitsFor && (
              <Card className="flex flex-col gap-2.5 p-3.5">
                <h2 className="text-[15px] font-bold leading-5">While you wait</h2>
                <Video />
              </Card>
            )}
            {order === justDone && (
              <>
                <Button onClick={() => orderAgain(itemsOf(order))}>Order again</Button>
                <Button look="line" onClick={() => router.push(link("/home"))}>Back to the menu</Button>
              </>
            )}
          </>
        ) : (
          <Request order={order} now={now} />
        ),
      })),
    ...declined.filter((one) => now - one.at < JUST_NOW).map((one) => ({ id: `no ${one.id}`, at: one.at, view: <NotPossible one={one} /> })),
  ].sort(newestFirst);

  const earlier = [
    ...all
      .filter((order) => order !== justDone && !open.includes(order))
      .map((order) => ({
        id: order.id,
        at: order.steps.placed,
        view: isFood(order) ? (
          <Earlier order={order} />
        ) : (
          <EarlierRequest at={order.steps.placed} what={whatOf(order)} wanted={order.wanted} total={order.total} end={stepName(order)} />
        ),
      })),
    ...declined
      .filter((one) => now - one.at >= JUST_NOW)
      .map((one) => ({ id: `no ${one.id}`, at: one.at, view: <EarlierRequest at={one.at} what={counted(one)} wanted={one.wanted} end="Not possible" /> })),
  ].sort(newestFirst);

  let body: React.ReactNode;
  if (ordersState === "loading") body = <Loading rows={3} />;
  else if (ordersState === "failed") body = <DidNotLoad what="Your orders" again={loadOrders} />;
  else if (!rejected && current.length + earlier.length === 0) {
    body = (
      <Nothing title="No orders yet">
        <Button onClick={() => router.push(link("/home"))}>See the menu</Button>
        {servicesOf(menu).length > 0 && <Button look="line" onClick={() => router.push(link("/services"))}>See the services</Button>}
        {ordersState === "confirm" && <Button look="text" onClick={() => setAsking(true)}>Ordered on another phone?</Button>}
      </Nothing>
    );
  } else {
    body = (
      <>
        {rejected && <Rejected key={rejected.id} order={rejected} />}
        {current.map((one) => <React.Fragment key={one.id}>{one.view}</React.Fragment>)}
        {earlier.length > 0 && (current.length > 0 || rejected) && <h2 className="px-1 pt-2 text-lg font-bold leading-6">Earlier</h2>}
        {earlier.map((one) => <React.Fragment key={one.id}>{one.view}</React.Fragment>)}
      </>
    );
  }

  const requests = !rejected && !food && all.length + declined.length > 0;
  return (
    <>
      <TopBar title={`Your ${requests ? "request" : "order"}${current.length === 1 || rejected ? "" : "s"}`} />
      <Page className="bg-shell pb-40">
        <div className="flex flex-col gap-3 p-3">{body}</div>
      </Page>
      {rejected && Object.keys(basket.items).length > 0 && <CartBar />}
      {asking && <ConfirmSheet button="Show my orders" onClose={() => setAsking(false)} onConfirmed={() => setAsking(false)} />}
    </>
  );
}
