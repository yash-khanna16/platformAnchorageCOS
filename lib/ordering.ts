// The server's answers, and how the screens ask for them.
export type Kind = "food" | "essentials"; // "essentials" is a request to the front desk: towels, a cleaning, a car

// `menuPrice` is before GST, as the menu shows it. `price` is with GST, what the guest pays.
export type Item = { id: string; name: string; text: string; price: number; menuPrice: number; veg: boolean; group: string; minutes: number };
export type Dish = Item & {
  popular: number; // 1 is the most ordered, 0 is not popular
  orderable: boolean;
  from: string | null; // when it can be ordered next
};
export type Buffet = { name: string; from: string; to: string; days: string };
export type Phase = "open" | "night" | "buffet" | "stopped";
export type MenuOffer = {
  id: string;
  title: string;
  text: string;
  free?: { id: string; qty: number }[]; // the dishes it gives away
  snacks?: string[]; // what brings them along and can be ordered now, the most ordered first
};

// What a guest can ask the front desk for, and what the guest is asked.
export type Service = {
  id: string;
  name: string;
  text: string;
  price: number; // as of a dish, and 0 is free
  menuPrice: number;
  icon: string;
  many: boolean; // how many
  ask: string; // the question above the choices
  choices: string[];
  time: boolean; // when
  now: boolean; // beside a time there is also "Now"
  hours: { from: string; to: string } | null; // null is day and night
  from: string | null; // closed at the moment, and open again from then
};
export type Services = {
  now: number; // the server's clock
  until: number | null; // the latest time to choose, once the guest is confirmed
  groups: { name: string; services: Service[] }[];
};

export type Menu = {
  phase: Phase;
  line: string;
  buffet: string | null; // the one being served now, also when food can be ordered beside it
  meal?: string | null; // the one a guest can mark at this buffet
  until: string | null;
  name: string | null; // the guest's first name, once confirmed
  dishes: Dish[];
  services?: Services;
  offers: MenuOffer[];
  buffets: Buffet[];
  snow?: boolean; // all that servers from before January 2027 say about the weather
  weather?: string | null; // the look of the season, chosen by the staff
};

export type Cart = {
  confirmed: boolean;
  phase: Phase;
  line: string | null;
  buffet: string | null;
  canOrder: boolean;
  from: string | null;
  lines: { id: string; name: string; veg: boolean; price: number; menuPrice: number; qty: number; total: number }[];
  out: { id: string; name: string | null; reason: "sold_out" | "later"; from: string | null }[];
  offers: {
    id: string;
    title: string;
    text: string;
    state: "applied" | "other" | "add_more" | "add_free" | "not_yet";
    add?: { id: string; name: string; qty: number };
  }[];
  offer: { id: string; title: string; free: { id: string; qty: number }[] } | null;
  beforeGst: number;
  gst: number;
  sum: number;
  saving: number;
  total: number;
  minutes: number | null;
};

export type Order = {
  id: string;
  kind: Kind;
  status: string; // Placed, Accepted or Delivered
  steps: { placed: number; accepted: number | null; delivered: number | null };
  ready: number | null; // food
  wanted: number | null; // when the guest wants a service
  by: number | null; // when it will be done, once the front desk has accepted it
  items: { id: string; name: string; qty: number; price: number; menuPrice: number; veg: boolean; icon: string | null; many: boolean }[];
  note: string;
  beforeGst: number;
  gst: number;
  sum: number;
  saving: number;
  offer: string | null;
  fee: number;
  total: number;
  stars: number | null;
};

// On its way. Staff can forget to press "Delivered", so three hours after it should have been
// ready an order counts as done.
export const isOpen = (order: Order) =>
  order.status !== "Delivered" && Date.now() < (order.ready ?? order.wanted ?? order.by ?? order.steps.placed) + 3 * 60 * 60 * 1000;
export const isFood = (order: Order) => order.kind === "food";

// A request that the front desk could not do, and why.
export type Declined = {
  id: string;
  service: string;
  name: string;
  qty: number;
  icon: string | null;
  many: boolean;
  wanted: number | null;
  reason: string; // can be empty
  at: number;
};

export type Stay = {
  name: string | null;
  room: string;
  checkin: number;
  checkout: number;
  cars: { at: number; from: string; to: string }[];
};

// Somebody who can check in to a room now. The email is partly hidden, or null if there is none. `done`
// means that the ID came on the way.
export type Person = { id: string; name: string; rank: string; email: string | null; done?: boolean };

export type Refused = { ok: false; reason: string; [more: string]: any };

export const HOUSE = "Anchorage";
export const FRONT_DESK = "+91 8287340468";
export const FRONT_DESK_LINK = "tel:+918287340468";

// The first questions of a page, asked by lib/startMenu.ts. Each answer is good once.
function takeEarly(room: string, path: string, body?: object | Blob): Promise<Response> | undefined {
  const early = typeof window === "undefined" ? undefined : window.earlyAnswers;
  if (!early || body || early.room !== room || !early[path]) return undefined;
  const answer = early[path];
  delete early[path];
  return Date.now() - early.at < 25_000 ? answer : undefined;
}

// Throws when there is no answer to work with: no internet, or our own failure. Everything a
// guest can cause comes back as an answer with `ok: false` and a `reason`.
export async function ask<T>(room: string, path: string, body?: object | Blob, limit = 25_000, unwanted?: AbortSignal): Promise<T> {
  const file = body instanceof Blob;
  const stop = new AbortController();
  unwanted?.addEventListener("abort", () => stop.abort());
  const timer = setTimeout(() => stop.abort(), file ? 15_000 + body.size / 30 : limit); // a photo gets through at 0.24 Mbit/s
  try {
    const response = await (takeEarly(room, path, body) ?? fetch(`/api/ordering/${path}`, {
      method: body ? "POST" : "GET",
      headers: { "Content-Type": file ? body.type : "application/json", room: encodeURIComponent(room) },
      body: file ? body : body && JSON.stringify(body),
      cache: "no-store",
      signal: stop.signal,
    }));
    if (!response.ok) throw Object.assign(new Error(`${path}: ${response.status}`), { status: response.status });
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

// Whether it was the internet and not our own failure.
export const noAnswer = (error: unknown) => !(error instanceof Error && "status" in error);

// ---- Texts

export const rupees = (amount: number) => `${amount < 0 ? "−" : ""}₹${Math.abs(amount).toLocaleString("en-IN")}`;
export const plusGst = (amount: number) => `${rupees(amount)} + GST`;
export const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
export const pieces = (count: number) => `${count} ${count === 1 ? "item" : "items"}`;
// "Fresh towels × 2". Where the guest was asked how many, also "× 1".
export const counted = ({ name, qty, many }: { name: string; qty: number; many?: boolean }) => (many || qty > 1 ? `${name} × ${qty}` : name);
export const listed = (names: string[]) =>
  names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;

// Always the time at Anchorage, whatever the phone is set to.
const india = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", ...options });
const timeFormat = india({ hour: "numeric", minute: "2-digit", hour12: true });
const secondsFormat = india({ hour: "numeric", minute: "2-digit", second: "2-digit", hour12: true });
const dayFormat = india({ day: "numeric", month: "short" });
const weekdayFormat = india({ weekday: "short" });
const dateFormat = india({ year: "numeric", month: "numeric", day: "numeric" });
const hourFormat = india({ hour: "numeric", hourCycle: "h23" });
const DAY = 24 * 60 * 60 * 1000;

export const time = (at: number) => timeFormat.format(at).toLowerCase();
export const timeWithSeconds = (at: number) => secondsFormat.format(at).toLowerCase();
export const isDayOf = (day: string, at: number) => dateFormat.format(Date.parse(day)) === dateFormat.format(at); // "2026-12-29"
export const weekday = (at: number) => `${weekdayFormat.format(at)} ${dayFormat.format(at)}`; // "Fri 1 Jan"
export function dayAndTime(at: number): string {
  const day = dateFormat.format(at);
  const near = [["Today", 0], ["Tomorrow", DAY], ["Yesterday", -DAY]].find(([, shift]) => dateFormat.format(Date.now() + Number(shift)) === day);
  return `${near ? near[0] : dayFormat.format(at)}, ${time(at)}`;
}
export function greeting(): string {
  const hour = Number(hourFormat.format(Date.now()));
  return hour >= 4 && hour < 12 ? "Good morning" : hour >= 12 && hour < 17 ? "Good afternoon" : "Good evening";
}

// "07:00" and "10:00" become "7 to 10 am".
export function hours({ from, to, days }: Buffet): string {
  const [start, end] = [from, to].map((clock) => {
    const [hour, minute] = clock.split(":").map(Number);
    return { text: `${hour % 12 || 12}${minute ? `:${clock.slice(3)}` : ""}`, half: hour < 12 ? "am" : "pm" };
  });
  const when = days === "weekends" ? ", weekends" : days === "weekdays" ? ", weekdays" : "";
  return `${start.text}${start.half === end.half ? "" : ` ${start.half}`} to ${end.text} ${end.half}${when}`;
}
