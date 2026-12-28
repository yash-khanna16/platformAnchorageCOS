// Smoke test for a running guest app. Read-only: safe against the live system.
//
//   node scripts/smoke-guest-app.mjs http://localhost:3000
//
// Run it where the app's settings are, because it asks the same server the app uses.

import { createRequire } from "node:module";
const jwt = createRequire(import.meta.url)("jsonwebtoken");

const base = process.argv[2] ?? "http://localhost:3000";
const { BACKEND_URL, Secret_Key } = process.env;
let failed = 0;

const check = (name, ok, detail) => {
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok ? "" : `  (${detail})`}`);
};
const get = async (url, headers = {}) => {
  try {
    const res = await fetch(url, { headers, redirect: "manual", signal: AbortSignal.timeout(20_000) });
    const text = await res.text();
    let body;
    try { body = JSON.parse(text); } catch { body = null; }
    return { status: res.status, movedTo: res.headers.get("location") ?? "", text, body };
  } catch (error) {
    return { status: error.name, movedTo: "", text: "", body: null };
  }
};

const first = await get(`${base}/`);
check("the first page asks for the room number", first.text.includes("Enter your room number"), `got ${first.status}`);

const menu = await get(`${base}/home?room=check`);
check("the menu opens", menu.status === 200, `got ${menu.status}`);

if (!BACKEND_URL || !Secret_Key) {
  check("the app has its settings", false, "BACKEND_URL or Secret_Key is missing");
} else {
  const { status, body } = await get(`${BACKEND_URL}/api/cos/fetchAllItems`, { bookingid: "" });
  const priced = Array.isArray(body) && body.length > 0 && body.every((item) => typeof item.final_price === "number");
  check("the server sends final prices", priced, status === 200 ? "release the server part first" : `got ${status}`);

  const cookie = `customer=${jwt.sign({ room: "check" }, Secret_Key, { expiresIn: "3m" })}`;
  const back = await get(`${base}/`, { cookie });
  check("a guest who is logged in goes straight to the menu", back.movedTo.endsWith("/home?room=check"), `got ${back.status}`);
}

console.log(failed ? `\n${failed} check(s) failed. Do not swap this container in.` : "\nAll good.");
process.exit(failed ? 1 : 0);
