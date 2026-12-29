// The code on the cards at the front desk and at the buffet opens this page.
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { Meals } from "@/lib/meals";
import CheckIn from "./CheckIn";

// A check-in must not wait long for the times of the meals.
const readMeals = (): Promise<Meals | null> =>
  fetch(`${process.env.BACKEND_URL}/api/ordering/meal`, { cache: "no-store", signal: AbortSignal.timeout(1_500) })
    .then((response) => (response.ok ? response.json() : null))
    .catch(() => null);

export default async function Page({ searchParams }: { searchParams: Record<string, string | string[] | undefined> }) {
  // The cards have a tag, and a button in the app brings the room. Without either it is the front desk's phone.
  const tagged = "utm_source" in searchParams || "room" in searchParams;
  if (tagged && cookies().has("caretaker")) redirect("/meals"); // the same code opens the list on a caretaker's phone
  return <CheckIn tagged={tagged} meals={tagged ? await readMeals() : null} />;
}
