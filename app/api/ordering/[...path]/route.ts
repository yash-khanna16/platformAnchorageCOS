// Passes the guest screens' calls on to the server, under the same names.
//
// The guest's token stays in a cookie that scripts can't read. It is added here on the way
// in and taken out of the answer on the way back.
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const COOKIE = "guest";
const COOKIE_PATH = "/api/ordering";
const READS = ["menu", "orders", "stay", "checkin", "meal", "snow"];
const WRITES = [
  "cart", "order", "request", "confirm", "code", "code/check", "rate", "checkin", "link", "link/checkin",
  "meal/came", "meal/undo", "meal/ask", "meal/answer", "meal/stop",
];

async function pass(req: NextRequest, path: string, body?: string) {
  let answer: any;
  let status = 502;
  try {
    const response = await fetch(`${process.env.BACKEND_URL}/api/ordering/${path}`, {
      method: req.method,
      headers: {
        "Content-Type": "application/json",
        room: decodeURIComponent(req.headers.get("room") ?? ""),
        token: cookies().get(COOKIE)?.value ?? "",
      },
      body,
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    });
    status = response.status;
    answer = await response.json();
  } catch (error) {
    console.error(`${req.method} ${path} did not reach the server:`, error);
    return NextResponse.json({ message: "Something went wrong, please try again!" }, { status: 502 });
  }

  const { token, ...rest } = answer;
  const reply = NextResponse.json(rest, { status, headers: { "Cache-Control": "no-store" } });
  if (token) {
    reply.cookies.set(COOKIE, token, {
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      path: COOKIE_PATH,
      maxAge: 60 * 24 * 60 * 60, // the server ends it with the stay
    });
  }
  // Somebody checked in who is not signed in here: the guest before has to be signed out.
  if (path === "checkin" && answer.ok && !token) reply.cookies.set(COOKIE, "", { path: COOKIE_PATH, maxAge: 0 });
  return reply;
}

type Params = { params: { path: string[] } };
const unknown = () => NextResponse.json({ message: "Not found" }, { status: 404 });

export async function GET(req: NextRequest, { params }: Params) {
  const path = params.path.join("/");
  return READS.includes(path) ? pass(req, path) : unknown();
}

export async function POST(req: NextRequest, { params }: Params) {
  const path = params.path.join("/");
  if (path === "forget") {
    const reply = NextResponse.json({ ok: true });
    reply.cookies.set(COOKIE, "", { path: COOKIE_PATH, maxAge: 0 });
    return reply;
  }
  return WRITES.includes(path) ? pass(req, path, await req.text()) : unknown();
}
