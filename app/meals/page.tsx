// A caretaker's personal link leads here.
import type { Metadata } from "next";
import { cookies } from "next/headers";
import CareList from "./CareList";
import DeadLink from "./DeadLink";

export const metadata: Metadata = { title: "Today's meals" };

const date = () => new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", weekday: "short", day: "numeric", month: "short" }).format().replace(",", "");

export default function Page() {
  return cookies().has("caretaker") ? <CareList date={date()} /> : <DeadLink />;
}
