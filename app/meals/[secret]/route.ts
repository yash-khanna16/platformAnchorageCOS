// A caretaker's personal link. The phone keeps it and goes on to the list, so that the link does
// not stay on the screen.
import { NextRequest, NextResponse } from "next/server";
import { keep } from "../caretakerCookie";

export const dynamic = "force-dynamic";

// An old link, still in a chat, must not sign out a phone that has a newer one.
async function isDead(link: string) {
  try {
    const response = await fetch(`${process.env.BACKEND_URL}/api/staff/meallink`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ link }),
      cache: "no-store",
      signal: AbortSignal.timeout(5_000),
    });
    return response.ok && (await response.json()).ok === false;
  } catch (error) {
    console.error("Could not ask about a caretaker's link:", error);
    return false; // most likely it is good, and the list finds out
  }
}

export async function GET(_req: NextRequest, { params }: { params: { secret: string } }) {
  // The app does not know the address it is reached at, so the browser gets only the path.
  const reply = new NextResponse(null, { status: 307, headers: { Location: "/meals", "Cache-Control": "no-store" } });
  if (!(await isDead(params.secret))) keep(reply, params.secret);
  return reply;
}
