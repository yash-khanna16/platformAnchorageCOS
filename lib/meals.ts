// A guest marks a meal at the buffet and shows a green page at the counter. Whoever is not on
// the list asks the front desk from here.
import { ask, Person, Refused } from "./ordering";
import { phoneKey } from "./phone";

export type Meals = {
  now: { meal: string; hours: string } | null; // from half an hour before to half an hour after
  next: { meal: string; from: string } | null;
};
export type Eater = { id: string; name: string; planned: boolean; came: string | null };
export type Eating = { meal: string; people: Eater[] };
export type Kind = "veg" | "nonveg";

export type Green = { ok: true; meal: string; veg: number; nonveg: number; ago: number; offer?: string }; // offer: a free dish this guest can still order
export type Asked = { ok: true; id: string };

// What the guest sees after the names.
export type View =
  | { name: "choose" }
  | { name: "asking"; id: string }
  | { name: "refused" }
  | { name: "already"; meal: string; at: string }
  | { name: "green"; meal: string; veg: number; nonveg: number; since: number; offer?: string };

export function viewOf(answer: Green | Asked | Refused): View {
  if (answer.ok) {
    if ("id" in answer) return { name: "asking", id: answer.id };
    const { meal, veg, nonveg, ago, offer } = answer;
    return { name: "green", meal, veg, nonveg, since: Date.now() - ago, offer };
  }
  if (answer.reason === "already") return { name: "already", meal: answer.meal, at: answer.at };
  return { name: answer.reason === "not_planned" ? "choose" : "refused" };
}

// Somebody who still has to check in does that first, unless a plate is waiting already.
export const eatersOf = (people: Person[], eating: Eating | null): Eater[] =>
  eating?.people.filter((one) => one.planned || one.came || !people.some((person) => person.id === one.id)) ?? [];

// The hotel's line drops for a moment now and then, so this tries for ten seconds. Nothing counts
// twice, because the server knows the phone again.
export async function send<T>(room: string, path: string, body: object): Promise<T> {
  const end = Date.now() + 10_000;
  for (;;) {
    try {
      return await ask<T>(room, `meal/${path}`, { ...body, phone: phoneKey() }, 5_000);
    } catch (error) {
      if (Date.now() + 1_500 > end) throw error;
      await new Promise((done) => setTimeout(done, 1_500));
    }
  }
}
