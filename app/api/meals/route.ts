// Today's meals for the caretakers. Their personal link left the cookie, and the server says if it
// still counts.
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const COOKIE = "caretaker";

async function pass(path: string, body?: string) {
  try {
    const response = await fetch(`${process.env.BACKEND_URL}/api/meals/${path}`, {
      method: body ? "POST" : "GET",
      headers: { "Content-Type": "application/json", caretaker: cookies().get(COOKIE)?.value ?? "" },
      body,
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    });
    const reply = NextResponse.json(await response.json(), { status: response.status, headers: { "Cache-Control": "no-store" } });
    // Then this is an ordinary phone again, also at the front desk's code.
    if (response.status === 401) reply.cookies.set(COOKIE, "", { path: "/", maxAge: 0 });
    return reply;
  } catch (error) {
    console.error(`meals/${path} did not reach the server:`, error);
    return NextResponse.json({ message: "Something went wrong, please try again!" }, { status: 502 });
  }
}

export const GET = () => pass("today");
export const POST = async (req: NextRequest) => pass("came", await req.text());
