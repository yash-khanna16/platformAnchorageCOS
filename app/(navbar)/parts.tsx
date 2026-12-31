"use client";
import SnowText, { SnowLedge } from "@/app/snow/SnowText";
// The building blocks of the guest screens.
import {
  AccessTime, Add, ArrowBack, ArrowForward, CheckCircle, ErrorOutline, Info, LocalOffer, Phone, Remove, Restaurant, WifiOff,
} from "@mui/icons-material";
import { CircularProgress } from "@mui/joy";
import Image from "next/image";
import { useRouter } from "next/navigation";
import React, { useEffect, useState } from "react";
import Logo from "../favicon.png";
import { FRONT_DESK, FRONT_DESK_LINK, Item, pieces, plusGst, rupees } from "@/lib/ordering";
import { pictureOf } from "@/lib/pictures";
import { useShared } from "./OrderingProvider";

// The time on this phone, for what changes while a page stays open.
export function useNow() {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 20_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

// ---- Page

export const Page = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => (
  <main className={`min-h-screen ${className}`}>
    <div className="mx-auto max-w-xl">{children}</div>
  </main>
);

export const Pill = ({ grey, children }: { grey?: boolean; children: React.ReactNode }) => (
  <div className={`max-w-[45%] shrink-0 truncate rounded-2xl border px-2.5 py-1.5 text-sm font-semibold leading-[18px] ${grey ? "border-gray-300 text-gray-600" : "border-red-600 text-red-600"}`}>
    {children}
  </div>
);
export const RoomPill = () => <Pill>Room: {useShared().room}</Pill>;

export const Anchorage = () => <Image src={Logo} alt="Anchorage" width={36} height={36} className="h-9 w-9 shrink-0 object-contain" />;

type TopBarProps = { title: string; back?: string | (() => void); pill?: React.ReactNode; children?: React.ReactNode };
export function TopBar({ title, back, pill = <RoomPill />, children }: TopBarProps) {
  const router = useRouter();
  return (
    <header className="sticky top-0 z-30 border-b border-gray-200 bg-white">
      <div className="mx-auto flex h-16 max-w-xl items-center gap-2.5 px-4">
        {back ? (
          <button
            type="button"
            aria-label="Back"
            onClick={() => (typeof back === "string" ? router.push(back) : back())}
            className="-ml-2.5 -mr-1 flex h-11 w-11 items-center justify-center text-gray-800"
          >
            <ArrowBack />
          </button>
        ) : (
          <Anchorage />
        )}
        <h1 className="flex-1 text-xl font-bold leading-[26px]"><SnowText>{title}</SnowText></h1>
        {pill}
        {children}
      </div>
      <SnowLedge />
    </header>
  );
}

export const Card = ({ children, className = "p-4" }: { children: React.ReactNode; className?: string }) => (
  <section className={`rounded-2xl bg-white shadow-[0_1px_3px_rgba(31,41,55,.12)] ${className}`}>{children}</section>
);

// ---- Buttons

const looks = {
  red: "bg-red-600 text-white",
  line: "border border-red-600 bg-white text-red-700",
  text: "text-red-700",
  off: "bg-gray-200 text-gray-600",
};
type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & { look?: keyof typeof looks; low?: boolean; busy?: boolean };
const shape = (look: keyof typeof looks, low?: boolean) =>
  `flex w-full items-center justify-center gap-2 rounded-full px-4 text-base font-bold ${look === "text" ? "min-h-11" : low ? "min-h-12" : "min-h-[54px]"} ${looks[look]}`;

export const Button = ({ look = "red", low, busy, children, className = "", ...rest }: ButtonProps) => (
  <button type="button" aria-busy={busy || undefined} {...rest} disabled={rest.disabled || busy} className={`${shape(rest.disabled ? "off" : look, low)} ${className}`}>
    {busy && <CircularProgress size="sm" variant="plain" color="neutral" />}
    {children}
  </button>
);

export const CallButton = ({ look = "text", low, children = "Call the front desk" }: { look?: "red" | "line" | "text"; low?: boolean; children?: string }) => (
  <a href={FRONT_DESK_LINK} className={shape(look, low)}>
    <Phone sx={{ fontSize: 20 }} />
    {children}
  </a>
);

type StepperProps = { qty: number; name: string; onChange: (by: number) => void; soft?: boolean; least?: number };
export function Stepper({ qty, name, onChange, soft, least = 0 }: StepperProps) {
  const button = "flex h-11 flex-1 items-center justify-center";
  return (
    <div className={`flex h-11 w-full items-center ${soft ? "bg-red-50 text-red-700" : "bg-red-600 text-white"}`}>
      <button type="button" aria-label={`One ${name} less`} disabled={qty <= least} onClick={() => onChange(-1)} className={`${button} disabled:opacity-40`}>
        <Remove sx={{ fontSize: 20 }} />
      </button>
      <span aria-live="polite" className="min-w-5 text-center text-base font-bold">{qty}</span>
      <button type="button" aria-label={`One ${name} more`} disabled={qty >= 20} onClick={() => onChange(1)} className={`${button} disabled:opacity-40`}>
        <Add sx={{ fontSize: 20 }} />
      </button>
    </div>
  );
}

// ---- Dishes

export const Mark = ({ veg, size = 15, className = "mt-1" }: { veg: boolean; size?: number; className?: string }) => (
  <svg role="img" aria-label={veg ? "Veg" : "Non-veg"} viewBox="0 0 16 16" width={size} height={size} fill="currentColor" className={`${className} shrink-0 ${veg ? "text-green-700" : "text-nonveg"}`}>
    <rect x="1" y="1" width="14" height="14" rx="2" fill="none" stroke="currentColor" strokeWidth="1.6" />
    {veg ? <circle cx="8" cy="8" r="3.4" /> : <path d="M8 4.2 12 11.4H4z" />}
  </svg>
);

export const Picture = ({ id, className }: { id: string; className: string }) => {
  const src = pictureOf(id);
  // eslint-disable-next-line @next/next/no-img-element
  return src ? <img src={src} alt="" loading="lazy" className={`object-cover ${className}`} /> : null;
};

export const Plates = ({ ids, soft }: { ids: string[]; soft?: boolean }) => (
  <div className="flex shrink-0">
    {ids.filter(pictureOf).slice(0, 2).map((id, index) => (
      <Picture key={id} id={id} className={`h-[58px] w-[58px] rounded-full border-[3px] ${soft ? "border-transparent" : "border-white"} ${index ? "-ml-[18px]" : ""}`} />
    ))}
  </div>
);

// One line of the menu. `closed` stands in place of the button.
export function DishRow({ item, closed, where = "Menu" }: { item: Item; closed?: string | null; where?: string }) {
  const { basket, add } = useShared();
  const qty = closed ? 0 : basket.items[item.id] ?? 0;
  const pictured = pictureOf(item.id) !== null;
  return (
    <li className={`flex gap-3.5 border-b border-dashed border-gray-300 py-3.5 last:border-b-0 ${pictured ? "items-start" : "items-center"}`}>
      <div className={`flex min-w-0 flex-1 flex-col gap-1 ${closed ? "text-gray-600" : ""}`}>
        <div className="flex items-start gap-[7px]">
          <Mark veg={item.veg} />
          <h3 className="min-w-0 break-words text-base font-semibold leading-[22px]">{item.name}</h3>
        </div>
        <div className="text-[15px] font-semibold leading-5">{rupees(item.menuPrice)}</div>
        {item.text && <p className="whitespace-pre-line text-[13px] leading-[18px] text-gray-600">{item.text}</p>}
      </div>
      <div className={`w-[116px] shrink-0 overflow-hidden rounded-[14px] border ${closed ? "border-gray-200" : qty ? "border-red-600" : "border-offer"}`}>
        <Picture id={item.id} className={`block h-[82px] w-full ${closed ? "opacity-55 grayscale" : ""}`} />
        {closed ? (
          <div className="flex min-h-11 items-center justify-center bg-gray-100 text-center text-sm font-semibold text-gray-600">{closed}</div>
        ) : qty ? (
          <Stepper qty={qty} name={item.name} onChange={(by) => add(item, by, where)} />
        ) : (
          <button type="button" aria-label={`Add ${item.name}`} onClick={() => add(item, 1, where)} className="block h-11 w-full bg-white text-[15px] font-bold text-red-600">
            ADD
          </button>
        )}
      </div>
    </li>
  );
}

export const PlusGst = () => <p className="text-[13px] leading-[18px] text-gray-600">Prices are before GST. Your cart adds it.</p>;

// One line of a bill.
export const Row = ({ left, right, className = "text-sm font-medium" }: { left: string; right: string; className?: string }) => (
  <div className={`flex justify-between gap-3 leading-[22px] ${className}`}>
    <span className="min-w-0 break-words">{left}</span>
    <span className="shrink-0">{right}</span>
  </div>
);

// ---- Messages

const signs = { info: Info, food: Restaurant, clock: AccessTime, offline: WifiOff };
type NoticeProps = { sign?: keyof typeof signs; title: string; action?: React.ReactNode; children?: React.ReactNode };
export const Notice = ({ sign = "info", title, action, children }: NoticeProps) => {
  const Sign = signs[sign];
  return (
    <div role="status" className="flex items-start gap-3 rounded-2xl border border-notice bg-notice p-3.5">
      <Sign className="text-amber-800" />
      <div className="min-w-0 flex-1">
        <h2 className="break-words text-base font-bold leading-[22px]">{title}</h2>
        {children && <p className="mt-0.5 text-sm leading-5">{children}</p>}
        {action && <div className="mt-3">{action}</div>}
      </div>
    </div>
  );
};

export const Failure = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <div role="alert" className="flex items-start gap-3 rounded-2xl bg-red-900 p-3.5 text-white">
    <ErrorOutline />
    <div className="flex-1">
      <h2 className="text-base font-bold leading-[22px]">{title}</h2>
      <p className="mt-0.5 text-sm leading-5">{children}</p>
    </div>
  </div>
);

// A green line across the top of the page.
export const Good = ({ title, children }: { title: string; children?: React.ReactNode }) => (
  <div role="status" className="bg-green-700 text-white">
    <div className="mx-auto flex min-h-14 max-w-xl items-center gap-3 px-4 py-3">
      <CheckCircle sx={{ fontSize: 26 }} />
      <div className="min-w-0 flex-1">
        <div className="break-words text-[17px] font-bold leading-[22px]">{title}</div>
        {children && <div className="text-sm leading-5">{children}</div>}
      </div>
    </div>
  </div>
);

export const Offer = ({ title, text }: { title: string; text: string }) => (
  <div className="flex items-center gap-3 rounded-2xl border border-offer bg-red-50 px-3.5 py-[11px]">
    <LocalOffer className="text-red-600" />
    <div className="min-w-0 flex-1">
      <div className="text-[15px] font-bold leading-5">{title}</div>
      {text && <div className="text-[13px] leading-[18px] text-gray-600">{text}</div>}
    </div>
  </div>
);

// Fills the page when there is nothing to show.
export const Nothing = ({ title, children }: { title: string; children?: React.ReactNode }) => (
  <div className="flex flex-col items-center gap-3.5 px-8 pt-28 text-center">
    <h2 className="text-[22px] font-bold leading-7">{title}</h2>
    {children}
  </div>
);

export const DidNotLoad = ({ what, again }: { what: string; again: () => void }) => (
  <div className="flex flex-col items-center gap-3.5 px-8 pt-28 text-center">
    <WifiOff sx={{ fontSize: 44 }} className="text-gray-600" />
    <h2 className="text-[22px] font-bold leading-7">{what} did not load</h2>
    <p className="mb-1.5 text-[15px] leading-[22px] text-gray-600">Check your internet and try again.</p>
    <Button onClick={again}>Try again</Button>
    <CallButton />
  </div>
);

export const Loading = ({ rows = 5, pictures = true }: { rows?: number; pictures?: boolean }) => (
  <div role="status" aria-label="Loading" className="animate-pulse">
    {Array.from({ length: rows }, (_, row) => (
      <div key={row} className="flex gap-3.5 border-b border-dashed border-gray-300 py-3.5">
        <div className="flex-1 space-y-2.5 pt-1">
          <div className="h-4 w-3/5 rounded bg-gray-200" />
          <div className="h-4 w-1/5 rounded bg-gray-200" />
          <div className="h-3 w-4/5 rounded bg-gray-200" />
        </div>
        <div className={`w-[116px] rounded-[14px] bg-gray-200 ${pictures ? "h-[126px]" : "h-11 self-center"}`} />
      </div>
    ))}
  </div>
);

// ---- Above the tabs

const barShape = "mx-auto flex min-h-14 w-full max-w-xl items-center justify-between gap-3 rounded-2xl px-[18px] py-2 text-left font-bold text-white";
const Floating = ({ children }: { children: React.ReactNode }) => (
  <div className="pointer-events-none fixed inset-x-0 bottom-16 z-[32] px-3 pb-3 [&>*]:pointer-events-auto">{children}</div>
);

export function CartBar() {
  const { basket, find, link } = useShared();
  const router = useRouter();
  const items = Object.entries(basket.items);
  const cart = link("/cart");
  const filled = items.length > 0;
  useEffect(() => {
    if (filled) router.prefetch(cart); // the cart opens at once
  }, [filled, router, cart]);
  if (items.length === 0) return null;
  const count = items.reduce((sum, [, qty]) => sum + qty, 0);
  const total = items.reduce((sum, [id, qty]) => sum + (find(id)?.menuPrice ?? 0) * qty, 0);
  return (
    <Floating>
      <button type="button" onClick={() => router.push(cart)} className={`${barShape} bg-red-600`}>
        <span>{pieces(count)} · {plusGst(total)}</span>
        <span className="flex shrink-0 items-center gap-2">View cart<ArrowForward sx={{ fontSize: 22 }} /></span>
      </button>
    </Floating>
  );
}

export function OrderStrip({ text, stopped }: { text: string; stopped?: boolean }) {
  const { link } = useShared();
  const router = useRouter();
  return (
    <Floating>
      <button type="button" onClick={() => router.push(link("/orders"))} className={`${barShape} text-[15px] ${stopped ? "bg-red-900" : "bg-green-700"}`}>
        <span>{text}</span>
        <span className="flex shrink-0 items-center gap-2">View<ArrowForward sx={{ fontSize: 22 }} /></span>
      </button>
    </Floating>
  );
}

export const FrontDesk = () => (
  <a href={FRONT_DESK_LINK} className="whitespace-nowrap font-semibold underline">{FRONT_DESK}</a>
);
