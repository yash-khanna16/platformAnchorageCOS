// What a guest's personal link opens, see app/g. The server says how far the guest is.
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import favicon from "@/app/favicon.png";
import { greeting } from "@/lib/ordering";
import Arrive, { type Opened } from "./Arrive";
import { COOKIE } from "./linkCookie";

// The second part is what WhatsApp shows of the link in the chat, on the way and after the arrival.
export const metadata: Metadata = {
  title: "Check in",
  robots: { index: false },
  metadataBase: new URL("https://orders.platformanchorage.com"),
  openGraph: { title: "Anchorage, Delhi", description: "Your check-in, and everything for your stay", images: [favicon.src] },
};

async function ask(path: string, code: string) {
  const response = await fetch(`${process.env.BACKEND_URL}/api/ordering/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ code }),
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
  });
  if (response.status === 400) return { ok: false }; // this can't be a code
  if (!response.ok) throw new Error(`the server said ${response.status}`);
  return response.json();
}

async function open(code: string): Promise<Opened | null> {
  if (!code) return { ok: false };
  try {
    const { token, ...rest } = await ask("link", code); // the page must not hold the token
    return rest;
  } catch (error) {
    console.error("A personal link was not opened:", error);
    return null;
  }
}

type Props = { searchParams: { [name: string]: string | string[] | undefined } };

export default async function Page({ searchParams }: Props) {
  const code = cookies().get(COOKIE)?.value ?? "";
  const { to, snack, free, utm_source, utm_medium } = searchParams;
  if (to === "feedback") {
    // Also after the stay, when the link opens nothing else any more.
    const stay = await ask("link/feedback", code).catch(() => null);
    if (stay?.ok) redirect(`/feedback?${new URLSearchParams({ booking_id: stay.booking_id, utm_source: String(utm_source), utm_medium: String(utm_medium) })}`);
  }
  return <Arrive code={code} start={await open(code)} hello={greeting()} to={{ to, snack, free }} />;
}
