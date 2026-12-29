// Runs in <head>: asks for the menu and the guest's orders while the app's scripts are still
// loading, so that both are there when the first screen starts. `ask` in lib/ordering.ts picks
// the answers up. Where this does not run or does not fit, `ask` asks by itself as always.
declare global {
  interface Window {
    earlyAnswers?: { room: string; at: number } & { [path: string]: any };
  }
}

export const startMenu = `(function () {
  try {
    var room = (new URLSearchParams(location.search).get("room") || "").trim();
    if (!room || !/^\\/(home|essentials|cart|stay|orders)$/.test(location.pathname)) return;
    var early = (window.earlyAnswers = { room: room, at: Date.now() });
    var stop = new AbortController();
    setTimeout(function () { stop.abort(); }, 25000);
    ["menu", "orders"].forEach(function (path) {
      early[path] = fetch("/api/ordering/" + path, {
        headers: { "Content-Type": "application/json", room: encodeURIComponent(room) },
        cache: "no-store",
        signal: stop.signal,
      });
      early[path].catch(function () {}); // ask() tells the guest
    });
  } catch (e) {}
})();`;
