// Keeps the snow off whatever has data-snow-off, such as a playing video: YouTube allows nothing on top of
// its player. The flakes then fall behind it. Works only when something moves, not in every frame.
// Returns how to stop it.
const BAR = 64; // px, the bar at the top lies above the page, and there it may snow

export function keepOff(place: HTMLElement) {
  const look = () => {
    const from = place.getBoundingClientRect();
    const holes = Array.from(document.querySelectorAll("[data-snow-off]")).map((one) => {
      const box = one.getBoundingClientRect();
      const top = Math.max(box.top, BAR);
      return box.bottom > top ? `M${box.left - from.left} ${top - from.top}h${box.width}V${box.bottom - from.top}h${-box.width}Z` : "";
    }).join("");
    place.style.clipPath = holes && `path(evenodd, "M-9999 -9999H9999V9999H-9999Z${holes}")`;
  };
  const size = new ResizeObserver(look); // cards that load later
  size.observe(document.body);
  const change = new MutationObserver(look);
  change.observe(document.body, { subtree: true, childList: true, attributeFilter: ["data-snow-off"] });
  addEventListener("scroll", look, { passive: true });
  addEventListener("resize", look);
  look();
  return () => {
    size.disconnect();
    change.disconnect();
    place.style.clipPath = "";
    removeEventListener("scroll", look);
    removeEventListener("resize", look);
  };
}
