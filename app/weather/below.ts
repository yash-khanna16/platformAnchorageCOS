// Safari on an iPhone shows the page behind its floating buttons, but the page doesn't know how far
// down the screen goes on: this says it. 98 px with the large buttons, 58 px when they have shrunk
// while scrolling. Everywhere else nothing lies below the page, and that is also the answer when the
// numbers don't fit, for example on a phone held sideways or with Safari's bars set to the top.
function behindSafari() {
  const safari = /iPhone.*Version\/(\d+).*Safari/.exec(navigator.userAgent);
  if (!safari || Number(safari[1]) < 26 || innerWidth > innerHeight) return 0;
  const bars = screen.height - innerHeight; // the clock's strip (44 to 68 px) and the one at the bottom
  if (bars >= 140 && bars <= 168) return 98;
  if (bars >= 100 && bars <= 128) return 58;
  return 0;
}

export const goesBelow = () => behindSafari() > 0;

// Lets the snow end at the edge of the screen. Safari draws nothing below the end of the page, so at the
// end of a long page the snow comes up with it, as if it lay on it. A short page is made just long enough.
// Returns how to stop it.
export function reachBelow(place: HTMLElement) {
  const reach = () => {
    const left = document.documentElement.scrollHeight - innerHeight - scrollY;
    const most = behindSafari();
    const below = Math.max(0, Math.min(most, left));
    place.style.bottom = `${-below}px`;
    place.dataset.bare = String(most - below); // px, below it, where nothing can be drawn
  };
  const page = new ResizeObserver(reach); // rows that load later
  page.observe(document.body);
  document.body.style.minHeight = "calc(100svh + 98px)";
  addEventListener("scroll", reach, { passive: true });
  addEventListener("resize", reach);
  reach();
  return () => {
    page.disconnect();
    document.body.style.minHeight = "";
    removeEventListener("scroll", reach);
    removeEventListener("resize", reach);
  };
}
