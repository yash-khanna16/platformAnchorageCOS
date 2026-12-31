// The code of the guest's personal link, where scripts can't read it. The server ends it with the stay.
import type { NextResponse } from "next/server";

export const COOKIE = "link";
const LONGEST = 400 * 24 * 60 * 60;

export const keep = (reply: NextResponse, code: string) =>
  reply.cookies.set(COOKIE, code, { httpOnly: true, secure: true, sameSite: "lax", path: "/arrive", maxAge: LONGEST });
