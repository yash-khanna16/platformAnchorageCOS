// Smoke test for a running guest app. Read-only: safe against the live system.
//
//   node scripts/smoke-guest-app.mjs http://localhost:3000
//
// Run it where the app's settings are, because it asks the same server the app uses.

const base = process.argv[2] ?? "http://localhost:3000";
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
    return { status: res.status, text, body };
  } catch (error) {
    return { status: error.name, text: "", body: null };
  }
};

const first = await get(`${base}/`);
check("the first page asks for the room number", first.text.includes("Enter your room number"), `got ${first.status}`);

const menu = await get(`${base}/home?room=check`);
check("the menu opens", menu.status === 200, `got ${menu.status}`);

// Through the app to the server and back, as a guest's phone does it.
const answer = await get(`${base}/api/ordering/menu`, { room: "check" });
const priced = answer.body?.dishes?.length > 0 && answer.body.dishes.every((dish) => Number.isInteger(dish.price) && Number.isInteger(dish.menuPrice));
check("the server sends the new menu", priced, answer.status === 200 ? "no dishes, or no prices" : `got ${answer.status}: release the server part first`);

const services = answer.body?.services?.groups?.flatMap((group) => group.services) ?? [];
check(`guests can ask for ${services.length} services`, services.length > 0, "none: release the server part first");
const page = await get(`${base}/services?room=check`);
check("Services opens", page.status === 200, `got ${page.status}`);

const picture = await get(`${base}/dishes/with-chai/veg-maggi.png`);
check("the pictures for the emails are there", picture.status === 200, `got ${picture.status}`);

const orders = await get(`${base}/api/ordering/orders`, { room: "check" });
check("a stranger sees no orders", orders.body?.reason === "confirm", `got ${orders.status}`);

// The check-in, up to the point where it would change something.
const checkIn = await get(`${base}/checkin`);
check("the check-in opens", checkIn.text.includes("Your room number"), `got ${checkIn.status}`);
const waiting = await get(`${base}/api/ordering/checkin`, { room: "check" });
check("the server knows who waits to check in", waiting.body?.people?.length === 0, `got ${waiting.status}: release the server part first`);

// The meals: which one is on, or the next one. And the card's page opens with them.
const meals = await get(`${base}/api/ordering/meal`);
check("the server knows which meal is on", !!meals.body && "now" in meals.body && "next" in meals.body, `got ${meals.status}: release the server part first`);
check("nobody has a meal in a room that does not exist", !waiting.body?.eating?.people?.length, "somebody is listed");
const card = await get(`${base}/checkin?utm_source=front_desk_card&utm_medium=qr`);
check("the card at the buffet opens", card.text.includes("Your room number"), `got ${card.status}`);

const photo = await fetch(`${base}/api/ordering/checkin/photo?person=check`, { method: "POST", headers: { "content-type": "image/jpeg", room: "check" }, body: "x" }).then((res) => res.json()).catch(() => null);
check("a photo from a stranger is refused", photo?.reason === "gone", JSON.stringify(photo));

// The personal link of a message: the phone keeps the code and goes on to a page without it.
const link = await fetch(`${base}/g/check`, { redirect: "manual" }).catch(() => null);
check("a personal link goes on without its code", link?.status === 307 && link.headers.get("location").startsWith("/arrive?"), `got ${link?.status}`);
const over = await get(`${base}/arrive`, { cookie: "link=check" });
check("a link that is over says so", over.text.includes("This link no longer works"), `got ${over.status}: release the server part first`);

console.log(failed ? `\n${failed} check(s) failed. Do not swap this container in.` : "\nAll good.");
process.exit(failed ? 1 : 0);
