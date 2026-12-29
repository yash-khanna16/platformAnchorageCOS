// Keeps today's list on a caretaker's phone. A tick shows at once. While there is no internet it
// waits on the phone, also when the page is closed, and then goes out by itself.
import { isDayOf, time } from "@/lib/ordering";
import { readList, saveList } from "@/lib/phone";

export type Eater = {
  id: string;
  room: string;
  name: string;
  veg: number;
  nonveg: number;
  came: string | null;
  waits?: boolean; // ticked here and not sent yet
};
export type MealList = {
  meal: string;
  served: boolean;
  ready: boolean; // the front desk is done with it
  starts: string | null; // while it is still to come
  open: boolean; // guests can come
  people: Eater[];
};
export type Today = { at: number; day: string; date: string; now: string | null; meals: MealList[] };
export type Shown = { today: Today | null; offline: boolean; dead?: boolean };

type Tick = { meal: string; id: string; came: boolean; at: number };
type Kept = { today: Today; ahead: number; ticks: Tick[] }; // the server's clock is `ahead` of this one

const LOOK_EVERY = 15_000; // guests with a phone mark themselves
const TRY_AGAIN_AFTER = 4_000;
const SAME_CLOCK = 30_000;
const HOUR = 60 * 60 * 1000;

function withTick(today: Today, tick: Tick, waits: boolean): Today {
  const change = (one: Eater) => (one.id === tick.id ? { ...one, came: tick.came ? time(tick.at) : null, waits } : one);
  return { ...today, meals: today.meals.map((list) => (list.meal === tick.meal ? { ...list, people: list.people.map(change) } : list)) };
}

// Null when the link does not count any more. Throws when there is no answer to work with.
async function askServer(body?: object): Promise<Today | null> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 6_000);
  try {
    const response = await fetch("/api/meals", {
      method: body ? "POST" : "GET",
      headers: { "Content-Type": "application/json" },
      body: body && JSON.stringify(body),
      cache: "no-store",
      signal: stop.signal,
    });
    if (response.status === 401) return null;
    if (!response.ok) throw new Error(`meals: ${response.status}`);
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

export type ListKeeper = ReturnType<typeof keepList>;

export function keepList(show: (shown: Shown) => void) {
  let kept = readList<Kept>();
  let failing = 0; // since when nothing gets through
  let offline = false;
  let busy = false;
  let again = false;
  let stopped = false;
  let timer: ReturnType<typeof setTimeout>;
  const now = () => Date.now() + (kept?.ahead ?? 0);

  function tell() {
    if (stopped) return;
    // Yesterday's list only counts for a dinner that goes past midnight.
    const counts = kept && (isDayOf(kept.today.day, now()) || now() - kept.today.at < 3 * HOUR);
    show({ today: kept && counts ? kept.ticks.reduce((today, tick) => withTick(today, tick, offline), kept.today) : null, offline });
  }

  // One request at a time, so that an older answer never replaces a newer one.
  async function look() {
    again = true;
    if (busy) return;
    busy = true;
    while (again && !stopped) {
      again = false;
      clearTimeout(timer);
      const started = Date.now();
      const sent = kept?.ticks ?? [];
      try {
        const today = await askServer(kept && sent.length > 0 ? { day: kept.today.day, ticks: sent } : undefined);
        if (!today) {
          stopped = true;
          saveList(null);
          return show({ today: null, offline: false, dead: true });
        }
        // A phone can be minutes off. Seconds stay as they are, or two taps could change places.
        const [before, ahead] = [kept?.ahead ?? 0, today.at - Date.now()];
        const ticks = (kept?.ticks ?? []).filter((tick) => !sent.some((one) => one.id === tick.id && one.at === tick.at));
        kept = { today, ahead: Math.abs(ahead - before) < SAME_CLOCK ? before : ahead, ticks };
        failing = 0;
        again ||= ticks.length > 0;
      } catch (error) {
        console.log(error);
        failing ||= started;
        again = false;
      }
      offline = failing > 0 && Date.now() - failing > 900; // not at the first try after the phone wakes up
      saveList(kept);
      tell();
      timer = setTimeout(look, offline ? TRY_AGAIN_AFTER : failing ? 1_000 : LOOK_EVERY);
    }
    busy = false;
  }

  const wakeUp = () => {
    if (document.visibilityState !== "visible") return;
    kept = readList<Kept>() ?? kept; // the list can be open in a second tab
    look();
  };

  tell();
  look();
  document.addEventListener("visibilitychange", wakeUp);
  window.addEventListener("online", look);
  window.addEventListener("offline", look);

  return {
    tick(meal: string, one: Eater) {
      if (!kept) return;
      const others = kept.ticks.filter((tick) => tick.meal !== meal || tick.id !== one.id); // the last tap counts
      kept = { ...kept, ticks: [...others, { meal, id: one.id, came: one.came === null, at: now() }] };
      saveList(kept);
      tell();
      look();
    },
    tryAgain() {
      failing = 0;
      offline = false;
      tell();
      look();
    },
    stop() {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", wakeUp);
      window.removeEventListener("online", look);
      window.removeEventListener("offline", look);
    },
  };
}
