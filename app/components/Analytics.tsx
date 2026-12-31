"use client";
import { usePathname } from "next/navigation";
import Script from "next/script";

const GOOGLE_ID = "G-QSS2JV53GT";

// Google's own snippet, plus what it has to know before it counts the visit:
// - the stay rating link holds the booking id, which must not reach Google
// - the QR codes in the rooms and at the front desk have no campaign tag, so their visits would be nameless
// - the tag of an email is read at once, because the cart may leave its address before Google's script is there
// - a device that did five check-ins in 30 days belongs to the front desk (as in lib/phone.ts),
//   and localhost is a test
const start = `
window.dataLayer = window.dataLayer || [];
window.gtag = function () { dataLayer.push(arguments); };
(function () {
  var page = new URL(location.href), known = {};
  if (page.searchParams.has("booking_id")) {
    page.searchParams.delete("booking_id");
    known.page_location = page.href;
  }
  var source = page.searchParams.get("utm_source"), medium = page.searchParams.get("utm_medium");
  var code = page.searchParams.has("room") ? "room_qr" : page.pathname === "/checkin" ? "front_desk_card" : "";
  if (source && medium) {
    known.campaign_source = source;
    known.campaign_medium = medium;
  } else if (code && !source && !document.referrer) {
    known.campaign_source = code;
    known.campaign_medium = "qr";
  }
  try {
    var days = JSON.parse(localStorage.getItem("checkInDays"));
    var desk = days ? days.length === 5 && days[0] > Date.now() - 30 * 864e5 : localStorage.getItem("checkIns") >= 5;
    if (desk || location.hostname === "localhost") known.traffic_type = "internal";
  } catch (e) {}
  gtag("set", known);
})();
gtag("js", new Date());
gtag("config", "${GOOGLE_ID}");
`;

export default function Analytics() {
  if (usePathname().startsWith("/meals")) return null; // caretakers are not guests
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: start }} />
      {/* After the page has loaded, so that it never holds up the menu. Until then every step waits in dataLayer. */}
      <Script strategy="lazyOnload" src={`https://www.googletagmanager.com/gtag/js?id=${GOOGLE_ID}`} />
    </>
  );
}
