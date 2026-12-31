// When a guest can have a service: the days and the hours to choose from.
//
// Always in India's time, and on the server's clock: many guests come from a ship, with the phone still
// set to the time on board.
import { Menu, Service, time, weekday } from "./ordering";

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;
const INDIA = 5.5 * HOUR; // India has no summer time, so this never changes

export const midnight = (at: number) => Math.floor((at + INDIA) / DAY) * DAY - INDIA;
const sinceMidnight = (clock: string) => (Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3))) * MINUTE; // of "04:30"

export const servicesOf = (menu: Menu | null): Service[] => menu?.services?.groups.flatMap((group) => group.services) ?? [];

type Hours = NonNullable<Service["hours"]>;

// From opening to closing. After midnight it is still the evening before.
function span({ from, to }: Hours, day: number): [number, number] {
  const [start, end] = [sinceMidnight(from), sinceMidnight(to)];
  return [day + start, day + (end > start ? end : end + DAY)];
}
const isDuring = (hours: Hours, at: number) =>
  [midnight(at), midnight(at) - DAY].some((day) => {
    const [start, end] = span(hours, day);
    return at >= start && at < end;
  });

// What the guest has tapped so far.
export type Picked = {
  later: boolean; // not "Now", for a service that is there day and night
  clock: string; // "04:30"
  next: number | null; // the day on which the clock shows that next, counted when it was typed
  day: number | null; // a tapped day wins. Days are their midnight.
  hour: number | null; // since that midnight
};
export const nothingPicked: Picked = { later: false, clock: "", next: null, day: null, hour: null };
export const typed = (clock: string, now: number): Pick<Picked, "clock" | "next"> => {
  const today = midnight(now);
  return { clock, next: !clock ? null : today + sinceMidnight(clock) > now ? today : today + DAY };
};

export type Times = {
  days: number[]; // each as its midnight
  day: number | null; // the one that is chosen
  hours: number[]; // hour by hour on that day, for a service with opening hours
  canNow: boolean;
  isNow: boolean;
  at: number | null; // the time that is chosen
};

// `until` is the latest time to choose.
export function timesOf(service: Pick<Service, "hours" | "now">, picked: Picked, now: number, until: number): Times {
  const today = midnight(now);
  const days: number[] = [];
  for (let day = today; day <= until; day += DAY) days.push(day);

  const { hours } = service;
  if (!hours) {
    const day = picked.day ?? picked.next;
    const isNow = service.now && !picked.later;
    return { days, day, hours: [], canNow: service.now, isNow, at: isNow || !picked.clock || day === null ? null : day + sinceMidnight(picked.clock) };
  }

  const open = service.now && isDuring(hours, now);
  const left = (day: number) => {
    const [start, end] = span(hours, day);
    const all: number[] = [];
    for (let at = start; at < end; at += HOUR) if (at > now && at <= until) all.push(at);
    return all;
  };
  const possible = days.filter((day) => left(day).length > 0 || (day === today && open));
  const day = possible.find((one) => one === picked.day) ?? possible[0] ?? null;
  const all = day === null ? [] : left(day);
  const canNow = open && day === today;
  // An hour that is gone meanwhile is not "Now". The guest chooses again.
  return { days: possible, day, hours: all, canNow, isNow: canNow && picked.hour === null, at: all.find((at) => at - day! === picked.hour) ?? null };
}

export const dayName = (day: number, now: number) =>
  day === midnight(now) ? "Today" : day === midnight(now) + DAY ? "Tomorrow" : weekday(day);
export const hourName = (at: number) => time(at).replace(":00", ""); // "9 am"

// "Fri 1 Jan, 4:30 am", so that nobody takes a night for the wrong day.
export const exactly = (at: number) => `${weekday(at)}, ${time(at)}`;

export function away(ms: number): string {
  const minutes = Math.max(1, Math.round(ms / MINUTE));
  if (minutes < 60) return `${minutes} ${minutes === 1 ? "minute" : "minutes"}`;
  const hours = Math.round(minutes / 60);
  return hours < 48 ? `${hours} ${hours === 1 ? "hour" : "hours"}` : `${Math.round(hours / 24)} days`;
}
