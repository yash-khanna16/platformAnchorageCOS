// The personal link of a message, /g/<code>. It signs the guest in, so the phone keeps the code and goes
// on to a page without it: whatever stands in the address of a page, Google Analytics reads.
//
// What stands behind it goes along, for example ?to=services. An email says there that it is one.
import { NextRequest, NextResponse } from "next/server";
import { keep } from "../../arrive/linkCookie";

export const dynamic = "force-dynamic";

const plain = (text: string) => {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
};

export function GET(req: NextRequest, { params }: { params: { code: string } }) {
  // WhatsApp puts the end of a button's address together, and may write the ? and what is behind it as signs of the code.
  const [code, behind] = plain(params.code).split("?");
  const more = new URLSearchParams(behind);
  req.nextUrl.searchParams.forEach((value, name) => more.set(name, value));
  if (!more.has("utm_source")) {
    more.set("utm_source", "whatsapp");
    more.set("utm_medium", "message");
  }
  // The app does not know the address it is reached at, so the browser gets only the path.
  const reply = new NextResponse(null, { status: 307, headers: { Location: `/arrive?${more}`, "Cache-Control": "no-store" } });
  keep(reply, code);
  return reply;
}
