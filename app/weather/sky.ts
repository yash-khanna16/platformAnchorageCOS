// What summer, monsoon and autumn have in common: one canvas at the bottom of its place, when it
// moves, when it stands still, and what a finger, the mouse and scrolling do to it. Snow has its own
// file, fall.ts, and keeps the same rules.
//
// It only listens along: no tap, click or scroll is caught or slowed. It moves while somebody uses the
// page and for a while after, then what is in the air comes down and everything stands still. It also
// stands still while a window is open on top, while its place is hidden, and on a device that can't keep up.
import autumn from "./autumn";
import monsoon from "./monsoon";
import type { Season } from "./seasons";
import summer from "./summer";

const MOVES_FOR = 120; // seconds after the last tap, key or scroll
const COMES_DOWN = 14; // seconds more, at most, until everything lies
const FADES = 20; // px
const FEW = 0.3; // so much is in the air on a device that is slow just now

// Some windows stay in the page while they are closed, only hidden.
const WINDOWS = '[role="dialog"], [role="alertdialog"], .MuiModal-root, .MuiDrawer-root';
const windowIsOpen = (place: HTMLElement) =>
  Array.from(document.querySelectorAll(WINDOWS)).some(
    (one) => !one.contains(place) && one.getClientRects().length > 0 && getComputedStyle(one).visibility === "visible"
  );

export const TURN = Math.PI * 2;
export const between = (low: number, value: number, high: number) => Math.min(Math.max(value, low), high);
export const any = (low: number, high: number) => low + Math.random() * (high - low);

export type Pen = CanvasRenderingContext2D;
// Something in the air that gives way to a finger or the mouse.
export type Loose = { x: number; y: number; vx: number; vy: number };

export type Sky = {
  wide: number;
  high: number; // the bottom, y grows downwards
  sharp: number;
  highest: number; // px, of what lies at the bottom
  lowUntil: number; // up to here, from the left, it has to stay lower
  low: number; // px, and this is how high it may be there
  small: boolean; // in a menu: only what falls and lies, nothing to play with
  corner: HTMLElement | null; // at the top right of the page, for the sun
  wind: number; // everything drifts together
  lift: number; // the page moves up, and draws what is in the air along
  share: number; // how much is in the air, 0 to 1
  ending: boolean; // nothing new comes, what is in the air comes down
  isDark: boolean;
  hand: { x: number; y: number; at: number; here: boolean };
  push: (one: Loose, time: number, around: number, force: number) => void;
  burst: (list: Loose[], x: number, y: number, around: number, force: number) => void;
  put: (pen: Pen, image: HTMLCanvasElement, x: number, y: number, size: number, turn: number, tip?: number) => void;
  at: (pen: Pen, x: number, y: number, turn: number, big?: number) => void;
};
export type Scene = {
  paint: () => void; // its pictures, again when light and dark change
  size: () => void; // a new width
  sink?: (by: number) => void; // the place got higher, the bottom moved down by so much
  step: (time: number, pen: Pen) => boolean; // draws one picture. Is anything still moving?
  moved: (x: number, y: number, dx: number) => void;
  pressed: (x: number, y: number, clientX: number, clientY: number) => void;
  scrolled?: (top: number) => void; // a list inside the page
  stop?: () => void;
};

export function picture(size: number, draw: (pen: Pen) => void) {
  const canvas = document.createElement("canvas");
  const sharp = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = canvas.height = Math.ceil(size * sharp);
  const pen = canvas.getContext("2d")!;
  pen.scale(sharp, sharp);
  pen.translate(size / 2, size / 2);
  draw(pen);
  return canvas;
}
// A dot without an edge.
export const soft = (size: number, colour: string, stops: [number, number][]) =>
  picture(size, (pen) => {
    const fill = pen.createRadialGradient(0, 0, 0, 0, 0, size / 2);
    stops.forEach(([at, alpha]) => fill.addColorStop(at, `rgba(${colour}, ${alpha})`));
    pen.fillStyle = fill;
    pen.fillRect(-size / 2, -size / 2, size, size);
  });
// A breath of colour over a part of the page. Such a pale colour shows steps, a little noise hides them.
export function wash(wide: number, high: number, colour: string, alphaAt: (x: number, y: number) => number) {
  const canvas = document.createElement("canvas");
  canvas.width = wide;
  canvas.height = high;
  const pen = canvas.getContext("2d")!;
  const image = pen.createImageData(wide, high);
  const [red, green, blue] = colour.split(",").map(Number);
  for (let at = 0, y = 0; y < high; y++) {
    for (let x = 0; x < wide; x++, at += 4) {
      image.data[at] = red;
      image.data[at + 1] = green;
      image.data[at + 2] = blue;
      image.data[at + 3] = Math.max(0, alphaAt(x / wide, y / high) * 255 + Math.random() - 0.5);
    }
  }
  pen.putImageData(image, 0, 0);
  return canvas;
}

const SCENES = { summer, monsoon, autumn };

export function startSeason(place: HTMLElement, season: Exclude<Season, "snow">, highest: number, corner: HTMLElement | null) {
  const canvas = document.createElement("canvas");
  canvas.style.cssText = "position:absolute;left:0;bottom:0;display:block";
  place.appendChild(canvas);
  const pen = canvas.getContext("2d");
  if (!pen) return { again() {}, stop() { place.textContent = ""; } };

  const small = !corner;
  const hand = { x: 0, y: 0, at: -1e9, here: false };
  const sky: Sky = {
    wide: 0, high: 0, sharp: 1, highest, lowUntil: 0, low: highest, small, corner, wind: 0, lift: 0, share: 1, ending: false, isDark: false, hand,
    push(one, time, around, force) {
      const calm = Math.exp(-1.7 * time);
      one.vx *= calm;
      one.vy *= calm;
      if (!hand.here) return;
      const dx = one.x - hand.x, dy = one.y - hand.y;
      const far = Math.hypot(dx, dy) || 1;
      if (far > around) return;
      const strong = (1 - far / around) * force * time;
      one.vx += (dx / far) * strong;
      one.vy += (dy / far) * strong;
    },
    burst(list, x, y, around, force) {
      for (const one of list) {
        const dx = one.x - x, dy = one.y - y;
        const far = Math.hypot(dx, dy) || 1;
        if (far > around) continue;
        one.vx += (dx / far) * force * (1 - far / around);
        one.vy += (dy / far) * force * (1 - far / around);
      }
    },
    // Puts a picture down, turned, and tipped over as if it had a front and a back.
    put(pen, image, x, y, size, turn, tip = 1) {
      const cos = Math.cos(turn) * sky.sharp, sin = Math.sin(turn) * sky.sharp;
      pen.setTransform(cos, sin, -sin * tip, cos * tip, x * sky.sharp, y * sky.sharp);
      pen.drawImage(image, -size / 2, -size / 2, size, size);
    },
    at(pen, x, y, turn, big = 1) {
      const cos = Math.cos(turn) * sky.sharp * big, sin = Math.sin(turn) * sky.sharp * big;
      pen.setTransform(cos, sin, -sin, cos, x * sky.sharp, y * sky.sharp);
    },
  };
  const scene: Scene = SCENES[season](sky);

  let edgeLeft = 0, edgeBottom = 0;
  let left = MOVES_FOR;
  let tired = 0, tiredAt = 0, tiredTimes = 0; // 1: only a little, 2: nothing moves
  let pressedAt = -1e9;
  let last = 0, frame = 0, timer = 0, slow = 0, frames = 0, stopped = false, frozen = false;
  let age = any(0, 99);
  let scrollAt = window.scrollY;

  function where() {
    const box = place.getBoundingClientRect();
    edgeLeft = box.left;
    edgeBottom = box.bottom;
  }
  // A phone's address bar comes and goes while scrolling. The canvas hangs from the bottom and keeps
  // the largest height, so that nothing is started over for it.
  function measure() {
    const width = place.clientWidth, height = place.clientHeight;
    if (!width || !height) return;
    where();
    if (width === sky.wide && height <= sky.high) return;
    const isNew = width !== sky.wide;
    const grown = height - sky.high;
    sky.wide = width;
    sky.high = isNew ? height : Math.max(sky.high, height);
    sky.sharp = Math.min(window.devicePixelRatio || 1, 2, Math.max(0.75, Math.sqrt(3e6 / (sky.wide * sky.high))));
    canvas.width = Math.round(sky.wide * sky.sharp);
    canvas.height = Math.round(sky.high * sky.sharp);
    canvas.style.width = `${sky.wide}px`;
    canvas.style.height = `${sky.high}px`;
    if (isNew) {
      const low = small ? null : document.querySelector<HTMLElement>("[data-snow-low]");
      const box = low?.getBoundingClientRect();
      sky.lowUntil = box && box.bottom > edgeBottom - 5 ? box.right - edgeLeft : 0;
      sky.low = sky.lowUntil ? Math.min(highest, Number(low?.dataset.snowLow)) : highest;
      scene.size();
    } else scene.sink?.(grown);
    draw(0); // a new size empties the canvas
  }

  function draw(time: number): boolean {
    age += time;
    hand.here = performance.now() - hand.at < 400;
    sky.wind = 5 * Math.sin(age * 0.19) + 4 * Math.sin(age * 0.083 + 2);
    pen!.setTransform(1, 0, 0, 1, 0, 0);
    pen!.globalAlpha = 1;
    pen!.clearRect(0, 0, canvas.width, canvas.height);
    pen!.imageSmoothingQuality = "high";
    const moves = scene.step(time, pen!);
    // At the end of a page on an iPhone it lies above Safari's buttons, so it ends softly there.
    const soften = Math.min(FADES, Number(place.dataset.bare) || 0);
    if (soften) {
      pen!.setTransform(sky.sharp, 0, 0, sky.sharp, 0, 0);
      pen!.globalAlpha = 1;
      pen!.globalCompositeOperation = "destination-out";
      const fade = pen!.createLinearGradient(0, sky.high - soften, 0, sky.high);
      fade.addColorStop(0, "rgba(0, 0, 0, 0)");
      fade.addColorStop(1, "#000");
      pen!.fillStyle = fade;
      pen!.fillRect(0, sky.high - soften, sky.wide, soften);
      pen!.globalCompositeOperation = "source-over";
    }
    sky.lift *= Math.exp(-5 * time);
    return moves;
  }

  const wait = (work: () => void, ms: number) => {
    clearTimeout(timer);
    timer = window.setTimeout(work, ms);
  };
  const run = () => {
    if (stopped || frame || !sky.wide) return;
    last = 0;
    frame = requestAnimationFrame(step);
  };

  function step(now: number) {
    frame = 0;
    if (stopped) return;
    frames++;
    // Nobody sees it now. Look again in a moment instead of in every frame.
    if (frames % 15 === 1) {
      const hidden = !place.clientWidth;
      frozen = hidden || windowIsOpen(place);
      if (frozen) {
        frames = 0;
        return wait(run, 500);
      }
      where();
    }
    const passed = last ? (now - last) / 1000 : 1 / 60;
    last = now;
    // Under 22 pictures a second: less in the air, then nothing moves. Opening a long list may hold the
    // page up for a moment, that says nothing about the device.
    if (passed < 0.5 && now - pressedAt > 2000) slow = slow * 0.97 + Math.min(passed, 0.1) * 0.03;
    if (slow > 0.045) {
      slow = 0;
      tired++;
      tiredTimes++;
      tiredAt = now;
      sky.share = tired === 1 ? FEW : 0;
      if (tired > 1) left = Math.min(left, 0);
    }
    const time = Math.min(passed, 0.05);
    left -= time;
    sky.ending = left <= 0;
    const moves = draw(time);
    if (!sky.ending || (moves && left > -COMES_DOWN)) frame = requestAnimationFrame(step);
  }

  function again() {
    if (stopped) return;
    const since = performance.now() - tiredAt;
    if (since > 600_000) tiredTimes = 0; // a page may stay open for days
    if (tired && tiredTimes < 4 && since > 15000) { // it may have been one heavy page
      tired = 0;
      sky.share = 1;
    }
    if (tired > 1) return;
    left = MOVES_FOR;
    measure();
    run();
  }
  // Another tab, date or search is not a new page. Whoever uses the page keeps it moving.
  const used = () => {
    if (left < MOVES_FOR - 5) again();
  };
  const press = () => {
    pressedAt = performance.now();
    used();
  };

  // ---- A finger, the mouse, scrolling. All of it only listens, see `passive`.
  const local = (clientX: number, clientY: number) => [clientX - edgeLeft, sky.high - (edgeBottom - clientY)];
  function moved(clientX: number, clientY: number) {
    if (frozen || !sky.wide) return;
    const [x, y] = local(clientX, clientY);
    if (y > sky.high + 2 || x < 0 || x > sky.wide) {
      hand.at = -1e9;
      return;
    }
    const now = performance.now();
    const dx = now - hand.at < 200 ? x - hand.x : 0;
    Object.assign(hand, { x, y, at: now });
    scene.moved(x, y, dx);
  }
  function pressed(clientX: number, clientY: number) {
    if (frozen || !sky.wide) return;
    const [x, y] = local(clientX, clientY);
    if (x >= 0 && x <= sky.wide && y <= sky.high + 4) scene.pressed(x, y, clientX, clientY);
  }
  const mouse = (event: PointerEvent) => event.pointerType === "mouse" && moved(event.clientX, event.clientY);
  const click = (event: PointerEvent) => event.pointerType === "mouse" && pressed(event.clientX, event.clientY);
  const finger = (event: TouchEvent) => event.touches[0] && moved(event.touches[0].clientX, event.touches[0].clientY);
  const touch = (event: TouchEvent) => event.touches[0] && pressed(event.touches[0].clientX, event.touches[0].clientY);
  const scroll = (event: Event) => {
    const box = event.target;
    // A row that slides by itself, such as the offers, is nobody using the page.
    if (box instanceof Element && box.clientHeight < window.innerHeight * 0.5) return;
    if (box instanceof Element) scene.scrolled?.(box.scrollTop);
    sky.lift = between(-12, sky.lift + (window.scrollY - scrollAt) * 0.25, 12);
    scrollAt = window.scrollY;
    used();
  };
  const only = { passive: true, capture: true }; // also when the page keeps an event to itself
  window.addEventListener("pointermove", mouse, only);
  window.addEventListener("pointerdown", click, only);
  window.addEventListener("touchmove", finger, only);
  window.addEventListener("touchstart", touch, only);
  window.addEventListener("scroll", scroll, only);
  window.addEventListener("pointerdown", press, only);
  window.addEventListener("keydown", press, only);

  // ---- What happens around it
  const sizes = new ResizeObserver(() => (sky.wide ? measure() : again()));
  sizes.observe(place);
  const look = () => {
    sky.isDark = document.documentElement.getAttribute("data-theme") === "dark";
    scene.paint();
  };
  const theme = new MutationObserver(() => {
    look();
    if (sky.wide) draw(0);
  });
  theme.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

  look();
  again();
  canvas.animate?.([{ opacity: 0 }, { opacity: 1 }], 900);
  return {
    again,
    stop() {
      stopped = true;
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      sizes.disconnect();
      theme.disconnect();
      scene.stop?.();
      window.removeEventListener("pointermove", mouse, only);
      window.removeEventListener("pointerdown", click, only);
      window.removeEventListener("touchmove", finger, only);
      window.removeEventListener("touchstart", touch, only);
      window.removeEventListener("scroll", scroll, only);
      window.removeEventListener("pointerdown", press, only);
      window.removeEventListener("keydown", press, only);
      place.textContent = "";
    },
  };
}
