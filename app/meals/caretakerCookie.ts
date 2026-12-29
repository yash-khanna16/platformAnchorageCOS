// Keeps a caretaker's link on their phone, where scripts can't read it. The server decides how
// long the link is good, so the cookie stays as long as browsers allow.
import type { NextResponse } from "next/server";

export const COOKIE = "caretaker";
const LONGEST = 400 * 24 * 60 * 60;

export const keep = (reply: NextResponse, link: string) =>
  reply.cookies.set(COOKIE, link, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: LONGEST });
export const forget = (reply: NextResponse) => reply.cookies.set(COOKIE, "", { path: "/", maxAge: 0 });
