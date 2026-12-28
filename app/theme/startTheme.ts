// Where a browser keeps the choice of whoever pressed the switch: "dark" or "light".
export const KEY = "anchorage-theme";

// The look follows the device (also when a phone turns dark in the evening) until someone presses
// the switch. From then on their choice counts, in every open tab. This runs in <head> before
// anything is drawn, so a dark screen never flashes white first.
//
// The last part puts the look back when React starts a page over, after a crash or because a
// browser extension changed the page: React then clears everything on <html> that isn't its own.
export const startTheme = `(function () {
  var page = document.documentElement, device = matchMedia("(prefers-color-scheme: dark)");
  function apply() {
    var choice = null;
    try { choice = localStorage.getItem("${KEY}"); } catch (e) {}
    page.setAttribute("data-theme", choice || (device.matches ? "dark" : "light"));
  }
  apply();
  if (device.addEventListener) device.addEventListener("change", apply);
  addEventListener("storage", function (e) { if (e.key === "${KEY}") apply(); });
  new MutationObserver(function (changes) {
    if (!page.hasAttribute("data-theme")) page.setAttribute("data-theme", changes[changes.length - 1].oldValue);
  }).observe(page, { attributeFilter: ["data-theme"], attributeOldValue: true });
})();`;
