// Falling snow that piles up at the bottom, slides off when it gets too much, and starts again.
// Flakes give way to a finger or the mouse, and the pile can be brushed aside. Some of them settle
// on a few titles, see rest.ts. Drawn on canvases, without any library.
//
// It only listens along: no tap, click or scroll is caught or slowed. It falls while somebody uses
// the page and for a while after, then everything stands still, so a screen that nobody touches
// does no work for it. again() lets it fall once more. It also stands still while a window is open on top, while its place is
// hidden, and on a device that can't keep up.

import { RESTING, restOnTitles } from "./rest";

const FALLS_FOR = 120; // seconds after the last tap, key or scroll
const FULL_AFTER = 40; // seconds until the pile slides off
const COLUMN = 3; // px, the pile is a row of heights
const STEEP = 1.6; // px from one column to the next, anything steeper trickles down
const AROUND = 85; // px around a finger or the mouse
const MOST_BITS = 110;
const FEW = 12; // flakes on a device that is slow just now

// Some windows stay in the page while they are closed, only hidden.
const WINDOWS = '[role="dialog"], [role="alertdialog"], .MuiModal-root, .MuiDrawer-root';
const windowIsOpen = (place: HTMLElement) =>
  Array.from(document.querySelectorAll(WINDOWS)).some(
    (one) => !one.contains(place) && one.getClientRects().length > 0 && getComputedStyle(one).visibility === "visible"
  );

type Look = { flake: string; crystal: string; top: string; bottom: string; shade: string; edge: string; cap: { top: string; bottom: string; edge: string } };
const LOOKS: Record<"light" | "dark", Look> = {
  light: { flake: "164, 192, 224", crystal: "136, 168, 206", top: "#fbfdff", bottom: "#d6e4f3", shade: "rgba(176, 203, 232, 0.5)", edge: "rgba(140, 172, 208, 0.62)", cap: { top: "#f4f9fe", bottom: "#c3d8ee", edge: "rgba(132, 166, 204, 0.6)" } },
  dark: { flake: "226, 238, 250", crystal: "214, 230, 248", top: "#f3f7fc", bottom: "#aebfd3", shade: "rgba(132, 156, 186, 0.45)", edge: "rgba(255, 255, 255, 0.35)", cap: { top: "#eaf2fb", bottom: "#a8c0dc", edge: "rgba(214, 230, 248, 0.4)" } },
};
const lookNow = () => LOOKS[document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light"];
const between = (low: number, value: number, high: number) => Math.min(Math.max(value, low), high);

type Flake = {
  x: number; y: number; vx: number; vy: number; size: number; speed: number; alpha: number;
  sway: number; pace: number; phase: number; turn: number; spin: number; age: number; crystal: boolean; rests: boolean;
};
// Loose snow that is thrown up for a moment. `off` falls past the edge, the rest lies down again.
type Bit = { x: number; y: number; vx: number; vy: number; size: number; life: number; off: boolean };

export type Snowfall = { again: () => void; stop: () => void };

// `apron` lies in front of a bar below the pile: what slides off falls over it.
// An element with data-snow-low keeps the pile low where it reaches the bottom, so that its last
// line stays readable. The number is the height there.
export function letItSnow(place: HTMLElement, highest: number, apron: HTMLElement | null): Snowfall {
  const [air, ground] = [0, 1].map(() => {
    const canvas = document.createElement("canvas");
    canvas.style.cssText = "position:absolute;left:0;bottom:0;display:block";
    place.appendChild(canvas);
    return canvas;
  });
  const sky = air.getContext("2d");
  const floor = ground.getContext("2d");
  const front = document.createElement("canvas");
  front.style.cssText = "display:block;width:100%;height:100%";
  apron?.appendChild(front);
  const cloth = apron && front.getContext("2d");
  if (!sky || !floor) return { again() {}, stop() { place.textContent = ""; if (apron) apron.textContent = ""; } };

  let look = lookNow();
  let below = 0; // height of the apron
  let clothed = false; // something is drawn on it
  let wide = 0, high = 0, sharp = 1, edgeLeft = 0, edgeBottom = 0;
  let flakes: Flake[] = [];
  let bits: Bit[] = [];
  let wanted = 0; // how many flakes are in the air at once
  let heights = new Float32Array(0); // the pile as it is drawn
  let aims = new Float32Array(0); // where it is growing to, so that nothing jumps
  let drops = new Float32Array(0); // how fast a column is falling, while it slides off
  let limits = new Float32Array(0); // soft drifts instead of a flat line
  let grain = 0; // how much one flake adds
  let slide: { middle: number; reach: number } | null = null; // spreads from the highest place
  let left = FALLS_FOR;
  let tired = 0, tiredAt = 0, tiredTimes = 0; // 1: only a few flakes, 2: none
  let pressedAt = -1e9;
  let last = 0, frame = 0, timer = 0, slow = 0, frames = 0, stopped = false, frozen = false;
  const many = () => Math.round(between(32, wide / 13, 85));
  const hand = { x: 0, y: 0, vx: 0, vy: 0, at: -1e9 }; // the finger or the mouse
  let scrolled = 0, scrollAt = window.scrollY;

  // ---- Pictures of the flakes, made once
  let dot: HTMLCanvasElement, star: HTMLCanvasElement;
  const picture = (draw: (pen: CanvasRenderingContext2D) => void) => {
    const canvas = document.createElement("canvas");
    const size = 24 * Math.ceil(Math.min(window.devicePixelRatio || 1, 2)); // close to how it is shown, so that it stays clear
    canvas.width = canvas.height = size;
    const pen = canvas.getContext("2d")!;
    pen.scale(size / 48, size / 48);
    pen.translate(24, 24);
    draw(pen);
    return canvas;
  };
  function paint() {
    look = lookNow();
    dot = picture((pen) => {
      const soft = pen.createRadialGradient(0, 0, 0, 0, 0, 23);
      soft.addColorStop(0, `rgba(${look.flake}, 1)`);
      soft.addColorStop(0.4, `rgba(${look.flake}, 0.88)`);
      soft.addColorStop(0.72, `rgba(${look.flake}, 0.36)`);
      soft.addColorStop(1, `rgba(${look.flake}, 0)`);
      pen.fillStyle = soft;
      pen.fillRect(-24, -24, 48, 48);
    });
    star = picture((pen) => {
      pen.strokeStyle = `rgb(${look.crystal})`;
      pen.lineCap = "round";
      for (let arm = 0; arm < 6; arm++) {
        pen.beginPath();
        pen.lineWidth = 2;
        pen.moveTo(0, -4);
        pen.lineTo(0, -21);
        pen.stroke();
        pen.beginPath();
        pen.lineWidth = 1.6;
        for (const [at, long] of [[9, 4], [14, 5.5]]) {
          pen.moveTo(-long * 0.85, -at - long);
          pen.lineTo(0, -at);
          pen.lineTo(long * 0.85, -at - long);
        }
        pen.stroke();
        pen.rotate(Math.PI / 3);
      }
    });
  }

  // ---- Sizes
  // A phone's address bar comes and goes while scrolling. The canvas hangs from the bottom and keeps
  // the largest height, so that nothing is started over for it.
  function measure() {
    const width = place.clientWidth;
    const height = place.clientHeight;
    if (!width || !height) return;
    const box = place.getBoundingClientRect();
    edgeLeft = box.left;
    edgeBottom = box.bottom;
    roof = edgeBottom - Math.max(high, height);
    if (width === wide && height <= high) return;
    const before = heights;
    const newWidth = width !== wide;
    wide = width;
    high = newWidth ? height : Math.max(high, height);
    sharp = Math.min(window.devicePixelRatio || 1, 2, Math.max(0.75, Math.sqrt(3e6 / (wide * high))));
    air.width = Math.round(wide * sharp);
    air.height = Math.round(high * sharp);
    air.style.width = `${wide}px`;
    air.style.height = `${high}px`;
    wanted = tired ? FEW : many();
    if (!newWidth) return;

    const fine = Math.min(window.devicePixelRatio || 1, 2);
    ground.width = Math.round(wide * fine);
    ground.height = Math.round((highest + 4) * fine);
    ground.style.width = `${wide}px`;
    ground.style.height = `${highest + 4}px`;
    floor!.setTransform(fine, 0, 0, fine, 0, 0);
    if (apron) {
      below = apron.clientHeight;
      front.width = Math.round(wide * fine);
      front.height = Math.round(below * fine);
      cloth?.setTransform(fine, 0, 0, fine, 0, 0);
    }
    const low = document.querySelector<HTMLElement>("[data-snow-low]");
    const lowBox = low?.getBoundingClientRect();
    const lowUntil = lowBox && lowBox.bottom > edgeBottom - 5 ? lowBox.right - edgeLeft : 0;
    const count = Math.ceil(wide / COLUMN) + 1;
    const [a, b, c] = [Math.random() * 6.3, Math.random() * 6.3, Math.random() * 6.3];
    limits = Float32Array.from({ length: count }, (_, at) => {
      const x = at * COLUMN;
      const most = x < lowUntil ? Math.min(highest, Number(low?.dataset.snowLow)) : highest;
      return most * (0.74 + 0.15 * Math.sin(x / 97 + a) + 0.07 * Math.sin(x / 41 + b) + 0.04 * Math.sin(x / 19 + c));
    });
    heights = Float32Array.from({ length: count }, (_, at) => Math.min(before[at % (before.length || 1)] || 0, limits[at]));
    aims = heights.slice();
    drops = new Float32Array(count);
    slide = null;
    grain = (1.6 * wide * highest * 0.74 * 0.85) / FULL_AFTER / (many() / (high / 66));
    flakes.forEach((flake) => (flake.x %= wide));
    drawGround();
  }

  // ---- Flakes
  function send(flake: Partial<Flake>, anywhere: boolean): Flake {
    const near = Math.random(); // near ones are larger, faster and clearer
    const crystal = near > 0.86;
    return Object.assign(flake, {
      x: Math.random() * wide,
      y: anywhere ? Math.random() * high * 0.9 : -12 - Math.random() * 40,
      vx: 0,
      vy: 0,
      size: crystal ? 14 + near * 7 : 5 + near * 6,
      speed: 28 + near * 30,
      alpha: 0.45 + near * 0.45,
      sway: 6 + Math.random() * 14,
      pace: 0.3 + Math.random() * 0.5,
      phase: Math.random() * 6.3,
      turn: Math.random() * 6.3,
      spin: (Math.random() - 0.5) * 0.7,
      age: 0,
      crystal,
      rests: Math.random() < RESTING,
    }) as Flake;
  }

  const column = (x: number) => Math.round(between(0, x, wide) / COLUMN);

  // ---- The pile
  function land(x: number, amount: number, reach = 8) {
    const middle = x / COLUMN;
    for (let at = Math.max(0, Math.ceil(middle - reach)); at <= Math.min(aims.length - 1, middle + reach); at++) {
      const share = (1 + Math.cos((Math.PI * (at - middle)) / reach)) / 2 / reach; // adds up to 1
      aims[at] = Math.min(limits[at], aims[at] + (amount / COLUMN) * share);
    }
  }

  function throwUp(x: number, y: number, vx: number, vy: number, off = false) {
    if (bits.length >= MOST_BITS) return;
    bits.push({ x, y, vx, vy, size: (off ? 4 : 3) + Math.random() * 4.5, life: 1, off });
  }

  const titles = restOnTitles(place.closest(WINDOWS) ?? document, () => look.cap, (x, y, vx, vy) => throwUp(x - edgeLeft, y - roof, vx, vy));
  let roof = 0; // where the canvas begins on the screen

  // Brushes the pile aside, as a finger would. `way` is -1 or 1.
  function brush(x: number, way: number) {
    const middle = column(x);
    for (let at = Math.max(0, middle - 5); at <= Math.min(aims.length - 1, middle + 5); at++) {
      const taken = heights[at] * 0.45 * (1 - Math.abs(at - middle) / 6);
      heights[at] -= taken;
      aims[at] = heights[at];
      const to = at + way * 9;
      if (to >= 0 && to < aims.length) aims[to] = Math.min(limits[to], aims[to] + taken * 0.7);
    }
    const top = high - heights[middle];
    if (heights[middle] > 0.8) throwUp(x + way * 6, top - 2, way * (30 + Math.random() * 70), -40 - Math.random() * 70);
  }

  // A tap on the pile: it puffs up.
  function puff(x: number) {
    const middle = column(x);
    if (heights[middle] < 1) return;
    const many = Math.round(6 + heights[middle] * 0.6);
    for (let n = 0; n < many; n++) {
      const way = Math.random() * 2 - 1;
      throwUp(x + way * 16, high - heights[middle] - 1, way * 110, -70 - Math.random() * 120);
    }
    for (let at = Math.max(0, middle - 9); at <= Math.min(aims.length - 1, middle + 9); at++) {
      heights[at] *= 0.25 + 0.75 * (Math.abs(at - middle) / 10) ** 2;
      aims[at] = heights[at];
    }
  }

  // Too much: it breaks at its highest place and slides off to both sides.
  function breakOff() {
    let middle = 0;
    aims.forEach((one, at) => one > aims[middle] && (middle = at));
    slide = { middle, reach: 0 };
  }
  function slideOn(time: number) {
    if (!slide) return;
    const before = Math.floor(slide.reach);
    slide.reach += (time * Math.max(420, wide * 0.7)) / COLUMN;
    const now = Math.floor(slide.reach);
    for (let step = before; step < now; step++) {
      for (const way of step ? [-1, 1] : [1]) {
        const at = slide.middle + way * step;
        if (at < 0 || at >= aims.length) continue;
        aims[at] = Math.min(aims[at], highest * (0.07 + 0.05 * Math.sin(at / 9) + Math.random() * 0.02));
        drops[at] = 12;
        if (step % 2 === 0) {
          const y = high - heights[at] * (0.5 + Math.random() * 0.5);
          throwUp(at * COLUMN, y, way * (20 + Math.random() * 60), -25 - Math.random() * 65, Math.random() < 0.85);
        }
      }
    }
    if (now > aims.length) slide = null;
  }

  // The pile grows softly, falls faster and faster, and trickles down where it is too steep.
  function settle(time: number): boolean {
    let moves = false;
    const ease = Math.min(1, time * 3.5);
    for (let at = 0; at < heights.length; at++) {
      if (drops[at]) {
        drops[at] += 260 * time;
        heights[at] -= drops[at] * time;
        if (heights[at] <= aims[at]) {
          heights[at] = aims[at];
          drops[at] = 0;
        }
        moves = true;
      } else if (Math.abs(aims[at] - heights[at]) > 0.01) {
        heights[at] += (aims[at] - heights[at]) * ease;
        moves = true;
      }
      if (at && !slide && !drops[at] && !drops[at - 1]) {
        const over = Math.abs(aims[at] - aims[at - 1]) - STEEP;
        if (over > 0.05) {
          const share = over * 0.25 * Math.sign(aims[at] - aims[at - 1]);
          aims[at] = Math.min(limits[at], aims[at] - share);
          aims[at - 1] = Math.min(limits[at - 1], aims[at - 1] + share);
          moves = true;
        }
      }
    }
    return moves;
  }

  function drawGround() {
    const pen = floor!;
    const base = highest + 4;
    pen.clearRect(0, 0, wide, base);
    if (!heights.some((one) => one > 0.05)) return;
    pen.beginPath();
    heights.forEach((one, at) => (at ? pen.lineTo(at * COLUMN, base - one) : pen.moveTo(0, base - one)));
    pen.strokeStyle = look.edge;
    pen.lineWidth = 1;
    pen.stroke();
    pen.lineTo(wide + COLUMN, base);
    pen.lineTo(0, base);
    pen.closePath();
    const fill = pen.createLinearGradient(0, base - highest, 0, base);
    fill.addColorStop(0, look.top);
    fill.addColorStop(1, look.bottom);
    pen.fillStyle = fill;
    pen.fill();
    // A soft shadow further down, so that it looks round.
    pen.beginPath();
    heights.forEach((one, at) => pen.lineTo(at * COLUMN, base + 1.5 - one * (0.5 + 0.14 * Math.sin(at / 6.5))));
    pen.lineTo(wide + COLUMN, base);
    pen.lineTo(0, base);
    pen.closePath();
    const deep = pen.createLinearGradient(0, base - highest * 0.6, 0, base);
    deep.addColorStop(0, "rgba(255, 255, 255, 0)");
    deep.addColorStop(1, look.shade);
    pen.fillStyle = deep;
    pen.fill();
  }

  // ---- Every frame
  const wait = (work: () => void, ms: number) => {
    clearTimeout(timer);
    timer = window.setTimeout(work, ms);
  };
  const run = () => {
    if (stopped || frame || !wide) return;
    last = 0;
    frame = requestAnimationFrame(step);
  };

  function step(now: number) {
    frame = 0;
    if (stopped) return;
    frames++;
    // Nobody sees it now. Look again in a moment instead of in every frame.
    if (frames % 15 === 1) {
      frozen = !place.clientWidth || windowIsOpen(place);
      if (frozen) {
        frames = 0;
        return wait(run, 500);
      }
    }
    const passed = last ? (now - last) / 1000 : 1 / 60;
    last = now;
    // Under 22 pictures a second: fewer flakes, then none. Opening a long list may hold the page up
    // for a moment, that says nothing about the device.
    if (passed < 0.5 && now - pressedAt > 2000) slow = slow * 0.97 + Math.min(passed, 0.1) * 0.03;
    if (slow > 0.045) {
      slow = 0;
      tired++;
      tiredTimes++;
      tiredAt = now;
      if (tired === 1) flakes.length = Math.min((wanted = FEW), flakes.length);
      else left = flakes.length = bits.length = 0;
    }
    const time = Math.min(passed, 0.05);
    left -= time;

    const pen = sky!;
    pen.setTransform(1, 0, 0, 1, 0, 0);
    pen.clearRect(0, 0, air.width, air.height);
    pen.imageSmoothingQuality = "high";
    const calm = Math.exp(-2.2 * time);
    const touched = performance.now() - hand.at < 140;
    const lift = scrolled * 1.1; // the page moves up, the flakes are drawn along a little
    if (scrolled || frames % 10 === 0) titles.where();
    if (frames % 20 === 1) titles.look();
    const rate = (flakes.length * 67) / (wide * high); // see meets()
    scrolled = 0;

    for (let at = flakes.length - 1; at >= 0; at--) {
      const flake = flakes[at];
      flake.age += time;
      const swing = Math.sin(flake.age * flake.pace * 2 + flake.phase) * flake.sway;
      if (touched) {
        const dx = flake.x + swing - hand.x;
        const dy = flake.y - hand.y;
        const far = Math.sqrt(dx * dx + dy * dy) || 1;
        if (far < AROUND) {
          const force = (1 - far / AROUND) * time;
          flake.vx += ((dx / far) * 1100 + hand.vx * 3) * force;
          flake.vy += ((dy / far) * 1100 + hand.vy * 3) * force;
        }
      }
      flake.vx = between(-320, flake.vx * calm, 320);
      flake.vy = between(-320, flake.vy * calm - lift * (0.4 + flake.speed / 90), 320);
      flake.x += flake.vx * time;
      const before = flake.y;
      flake.y = Math.max(-60, flake.y + (flake.speed + flake.vy) * time);
      flake.turn += (flake.spin + flake.vx * 0.02) * time;
      if (flake.x < -20) flake.x += wide + 40;
      else if (flake.x > wide + 20) flake.x -= wide + 40;
      const x = flake.x + swing;
      if (titles.meets(x + edgeLeft, before + roof, flake.y + roof, rate, flake.rests)) {
        if (left > 0) send(flake, false);
        else flakes.splice(at, 1);
        continue;
      }
      if (flake.y > high - heights[column(x)]) {
        if (!slide) land(x, grain * (0.6 + flake.size / 16));
        if (left > 0) send(flake, false);
        else flakes.splice(at, 1);
        continue;
      }
      pen.globalAlpha = flake.alpha * Math.min(1, flake.age / 1.2);
      const cos = Math.cos(flake.turn) * sharp;
      const sin = Math.sin(flake.turn) * sharp;
      pen.setTransform(cos, sin, -sin, cos, x * sharp, flake.y * sharp);
      pen.drawImage(flake.crystal ? star : dot, -flake.size / 2, -flake.size / 2, flake.size, flake.size);
    }

    pen.setTransform(sharp, 0, 0, sharp, 0, 0);
    if (clothed) cloth?.clearRect(0, 0, wide, below);
    clothed = false;
    for (let at = bits.length - 1; at >= 0; at--) {
      const bit = bits[at];
      bit.vy += 300 * time;
      bit.vx *= calm;
      bit.x += bit.vx * time;
      bit.y += bit.vy * time;
      bit.life -= time * 0.7;
      const lies = bit.vy > 0 && !bit.off && bit.y > high - (heights[column(bit.x)] ?? 0);
      if (lies) land(bit.x, bit.size * 2, 5);
      if (lies || bit.life <= 0 || bit.y > high + below + 8) {
        bits.splice(at, 1);
        continue;
      }
      if (bit.y > high && cloth) {
        clothed = true;
        cloth.globalAlpha = Math.min(1, bit.life * 2) * 0.9;
        cloth.drawImage(dot, bit.x - bit.size / 2, bit.y - high - bit.size / 2, bit.size, bit.size);
        continue;
      }
      pen.globalAlpha = Math.min(1, bit.life * 2) * 0.9;
      pen.drawImage(dot, bit.x - bit.size / 2, bit.y - bit.size / 2, bit.size, bit.size);
    }

    if (!slide && left > 0) {
      let full = 0;
      for (let at = 0; at < aims.length; at++) full += aims[at] / limits[at];
      if (full > aims.length * 0.85) breakOff();
    }
    slideOn(time);
    const grows = settle(time);
    if (grows) drawGround();
    const moves = titles.step(time) || grows;
    if (flakes.length || bits.length || slide || moves || clothed) frame = requestAnimationFrame(step);
  }

  function again() {
    if (stopped) return;
    const since = performance.now() - tiredAt;
    if (since > 600_000) tiredTimes = 0; // a page may stay open for days
    if (tired && tiredTimes < 4 && since > 15000) { // it may have been one heavy page
      tired = 0;
      wanted = many();
    }
    if (tired > 1) return;
    left = FALLS_FOR;
    measure();
    if (!wide) return;
    while (flakes.length < wanted) flakes.push(send({}, true));
    run();
  }

  // Another tab, date or search is not a new page. Whoever uses the page keeps the snow falling.
  const used = () => {
    if (left < FALLS_FOR - 5) again();
  };
  const press = () => {
    pressedAt = performance.now();
    used();
  };

  // ---- A finger, the mouse, scrolling. All of it only listens, see `passive`.
  function moved(clientX: number, clientY: number) {
    if (frozen || !wide) return;
    const now = performance.now();
    const x = clientX - edgeLeft;
    const y = high - (edgeBottom - clientY);
    const since = (now - hand.at) / 1000;
    const known = since < 0.14;
    const dx = known ? x - hand.x : 0;
    hand.vx = known ? between(-1500, dx / Math.max(since, 0.008), 1500) : 0;
    hand.vy = known ? between(-1500, (y - hand.y) / Math.max(since, 0.008), 1500) : 0;
    const from = known ? hand.x : x;
    hand.x = x;
    hand.y = y;
    hand.at = now;
    if (y > high + 2 || x < 0 || x > wide || Math.abs(dx) < 1) return;
    titles.brush(clientX, clientY, Math.sign(dx));
    const steps = Math.min(12, Math.ceil(Math.abs(dx) / 14));
    for (let n = 1; n <= steps; n++) {
      const at = from + (dx * n) / steps;
      if (at >= 0 && at <= wide && y > high - heights[column(at)] - 4 && heights[column(at)] > 0.8) brush(at, Math.sign(dx));
    }
    if (y > high - highest - 20) run();
  }
  function pressed(clientX: number, clientY: number) {
    if (frozen || !wide) return;
    const x = clientX - edgeLeft;
    const y = high - (edgeBottom - clientY);
    if (x < 0 || x > wide || y > high + 4) return;
    if (y > high - highest - 14) {
      puff(x);
      return run();
    }
    // Elsewhere the flakes nearby jump away.
    for (const flake of flakes) {
      const dx = flake.x - x;
      const dy = flake.y - y;
      const far = Math.sqrt(dx * dx + dy * dy) || 1;
      if (far > 130) continue;
      flake.vx += (dx / far) * 240 * (1 - far / 130);
      flake.vy += (dy / far) * 240 * (1 - far / 130);
    }
  }
  const mouse = (event: PointerEvent) => event.pointerType === "mouse" && moved(event.clientX, event.clientY);
  const click = (event: PointerEvent) => event.pointerType === "mouse" && pressed(event.clientX, event.clientY);
  const finger = (event: TouchEvent) => event.touches[0] && moved(event.touches[0].clientX, event.touches[0].clientY);
  const touch = (event: TouchEvent) => event.touches[0] && pressed(event.touches[0].clientX, event.touches[0].clientY);
  // A row that slides by itself, such as the offers, is nobody using the page.
  const scroll = ({ target }: Event) => {
    if (target instanceof Element && target.clientHeight < window.innerHeight * 0.5) return;
    scrolled += between(-60, window.scrollY - scrollAt, 60);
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
  const sizes = new ResizeObserver(() => {
    if (!wide) return again();
    measure();
    if (!frozen) titles.look(); // a title may have got another line, also while the snow is at rest
  });
  sizes.observe(place);
  const theme = new MutationObserver(() => {
    paint();
    drawGround();
    titles.draw();
  });
  theme.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

  paint();
  again();
  return {
    again,
    stop() {
      stopped = true;
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      sizes.disconnect();
      theme.disconnect();
      titles.stop();
      window.removeEventListener("pointermove", mouse, only);
      window.removeEventListener("pointerdown", click, only);
      window.removeEventListener("touchmove", finger, only);
      window.removeEventListener("touchstart", touch, only);
      window.removeEventListener("scroll", scroll, only);
      window.removeEventListener("pointerdown", press, only);
      window.removeEventListener("keydown", press, only);
      place.textContent = "";
      if (apron) apron.textContent = "";
    },
  };
}
