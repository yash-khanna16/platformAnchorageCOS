// The code at the front desk and at the buffet opens this page.
import { cookies } from "next/headers";
import type { Meals } from "@/lib/meals";
import { COOKIE } from "../meals/caretakerCookie";
import CheckIn from "./CheckIn";

// A check-in must not wait long for the times of the meals.
const readMeals = (): Promise<Meals | null> =>
  fetch(`${process.env.BACKEND_URL}/api/ordering/meal`, { cache: "no-store", signal: AbortSignal.timeout(1_500) })
    .then((response) => (response.ok ? response.json() : null))
    .catch(() => null);

export default async function Page() {
  return <CheckIn caretaker={cookies().has(COOKIE)} meals={await readMeals()} />;
}
