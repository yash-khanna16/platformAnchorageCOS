// Falling snow that gathers at the bottom. Drawn on two canvases, without any library.
//
// It falls for a while, then the last flakes land and everything stands still, so a screen that
// stays open all day does no work for it. again() lets it fall once more. It also stands still
// while a window is open on top, while its place is hidden, and on a device that can't keep up.

const FALLS_FOR = 90; // seconds
const FULL_AFTER = 60; // seconds until the snow at the bottom has most of its height
const COLUMN = 3; // px, the snow at the bottom is a row of heights

// Some windows stay in the page while they are closed, only hidden.
const windowIsOpen = () =>
  Array.from(document.querySelectorAll('[role="dialog"], [role="alertdialog"], .MuiModal-root, .MuiDrawer-root')).some(
    (one) => one.getClientRects().length > 0 && getComputedStyle(one).visibility === "visible"
  );

type Look = { flake: string; crystal: string; top: string; bottom: string; edge: string };
const LOOKS: Record<"light" | "dark", Look> = {
  light: { flake: "150, 184, 220", crystal: "128, 166, 208", top: "#cfe2f4", bottom: "#eef5fc", edge: "rgba(140, 176, 212, 0.55)" },
  dark: { flake: "226, 238, 250", crystal: "214, 230, 248", top: "#dce7f3", bottom: "#a9bbcf", edge: "rgba(255, 255, 255, 0.5)" },
};
const lookNow = () => LOOKS[document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light"];

type Flake = {
  x: number; y: number; size: number; speed: number; alpha: number;
  sway: number; pace: number; phase: number; turn: number; spin: number; age: number; crystal: boolean;
};

export type Snowfall = { again: () => void; stop: () => void };

export function letItSnow(place: HTMLElement, highest: number): Snowfall {
  const [air, ground] = [0, 1].map(() => {
    const canvas = document.createElement("canvas");
    canvas.style.cssText = "position:absolute;left:0;bottom:0;display:block";
    place.appendChild(canvas);
    return canvas;
  });
  const sky = air.getContext("2d");
  const floor = ground.getContext("2d");
  if (!sky || !floor) return { again() {}, stop() { place.textContent = ""; } };

  let look = lookNow();
  let wide = 0, high = 0, sharp = 1;
  let flakes: Flake[] = [];
  let wanted = 0; // how many flakes are in the air at once
  let heights = new Float32Array(0); // what lies at the bottom, as it is drawn
  let aims = new Float32Array(0); // where it is growing to, so that nothing jumps
  let limits = new Float32Array(0); // soft drifts instead of a flat line
  let grain = 0; // how much one flake adds
  let left = FALLS_FOR;
  let last = 0, frame = 0, timer = 0, slow = 0, frames = 0, stopped = false;

  // ---- Pictures of the flakes, made once
  let dot: HTMLCanvasElement, star: HTMLCanvasElement;
  const picture = (draw: (pen: CanvasRenderingContext2D) => void) => {
    const canvas = document.createElement("canvas");
    const size = 16 * Math.ceil(Math.min(window.devicePixelRatio || 1, 2)); // close to how it is shown, so that it stays clear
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
      soft.addColorStop(0.55, `rgba(${look.flake}, 0.9)`);
      soft.addColorStop(1, `rgba(${look.flake}, 0)`);
      pen.fillStyle = soft;
      pen.fillRect(-24, -24, 48, 48);
    });
    star = picture((pen) => {
      pen.strokeStyle = `rgb(${look.crystal})`;
      pen.lineWidth = 3.4;
      pen.lineCap = "round";
      pen.beginPath();
      for (let arm = 0; arm < 6; arm++) {
        pen.moveTo(0, 0);
        pen.lineTo(0, -21);
        pen.moveTo(-6, -19);
        pen.lineTo(0, -13);
        pen.lineTo(6, -19);
        pen.rotate(Math.PI / 3);
      }
      pen.stroke();
    });
  }

  // ---- Sizes
  // A phone's address bar comes and goes while scrolling. The canvas hangs from the bottom and keeps
  // the largest height, so that nothing is started over for it.
  function measure() {
    const width = place.clientWidth;
    const height = place.clientHeight;
    if (!width || !height || (width === wide && height <= high)) return;
    const before = heights;
    const newWidth = width !== wide;
    wide = width;
    high = newWidth ? height : Math.max(high, height);
    sharp = Math.min(window.devicePixelRatio || 1, 2, Math.max(0.75, Math.sqrt(3e6 / (wide * high))));
    air.width = Math.round(wide * sharp);
    air.height = Math.round(high * sharp);
    air.style.width = `${wide}px`;
    air.style.height = `${high}px`;
    wanted = Math.round(Math.min(80, Math.max(24, wide / 14)));
    if (!newWidth) return;

    const fine = Math.min(window.devicePixelRatio || 1, 2);
    ground.width = Math.round(wide * fine);
    ground.height = Math.round((highest + 4) * fine);
    ground.style.width = `${wide}px`;
    ground.style.height = `${highest + 4}px`;
    floor!.setTransform(fine, 0, 0, fine, 0, 0);
    const count = Math.ceil(wide / COLUMN) + 1;
    const [a, b, c] = [Math.random() * 6.3, Math.random() * 6.3, Math.random() * 6.3];
    limits = Float32Array.from({ length: count }, (_, at) => {
      const x = at * COLUMN;
      return highest * (0.68 + 0.17 * Math.sin(x / 83 + a) + 0.1 * Math.sin(x / 37 + b) + 0.05 * Math.sin(x / 17 + c));
    });
    heights = Float32Array.from({ length: count }, (_, at) => Math.min(before[at % (before.length || 1)] || 0, limits[at]));
    aims = heights.slice();
    grain = (wide * highest * 0.68 * 1.5) / FULL_AFTER / (wanted / (high / 62));
    flakes.forEach((flake) => (flake.x %= wide));
    drawGround();
  }

  // ---- Flakes
  function send(flake: Partial<Flake>, anywhere: boolean): Flake {
    const near = Math.random(); // near ones are larger, faster and clearer
    const crystal = near > 0.82;
    return Object.assign(flake, {
      x: Math.random() * wide,
      y: anywhere ? Math.random() * high * 0.9 : -12 - Math.random() * 40,
      size: crystal ? 9 + near * 6 : 4 + near * 4,
      speed: 40 + near * 44,
      alpha: 0.45 + near * 0.45,
      sway: 6 + Math.random() * 14,
      pace: 0.3 + Math.random() * 0.5,
      phase: Math.random() * 6.3,
      turn: Math.random() * 6.3,
      spin: (Math.random() - 0.5) * 0.7,
      age: 0,
      crystal,
    }) as Flake;
  }

  function land(x: number) {
    const middle = x / COLUMN;
    const reach = 7; // columns to each side
    for (let at = Math.max(0, Math.ceil(middle - reach)); at <= Math.min(aims.length - 1, middle + reach); at++) {
      const share = (1 + Math.cos((Math.PI * (at - middle)) / reach)) / 2 / reach; // adds up to 1
      aims[at] += (grain / COLUMN) * share * Math.max(0, 1 - aims[at] / limits[at]);
      if (aims[at] > limits[at]) aims[at] = limits[at];
    }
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
  }

  // ---- Every frame
  const wait = (work: () => void, ms: number) => {
    clearTimeout(timer);
    timer = window.setTimeout(work, ms);
  };
  const run = () => {
    if (stopped || frame || !flakes.length) return;
    last = 0;
    frame = requestAnimationFrame(step);
  };

  function step(now: number) {
    frame = 0;
    if (stopped) return;
    frames++;
    // Nobody sees it now. Look again in a moment instead of in every frame.
    if (frames % 15 === 1 && (!place.clientWidth || windowIsOpen())) {
      frames = 0;
      return wait(run, 500);
    }
    const passed = last ? (now - last) / 1000 : 1 / 60;
    last = now;
    if (passed < 0.5) slow = slow * 0.97 + passed * 0.03;
    if (slow > 0.045) { // under 22 pictures a second: fewer flakes, then none
      slow = 0;
      if (wanted > 12) flakes.length = wanted = Math.min(12, flakes.length);
      else left = 0;
      if (!left) flakes.length = 0;
    }
    const time = Math.min(passed, 0.05);
    left -= time;

    const pen = sky!;
    pen.setTransform(1, 0, 0, 1, 0, 0);
    pen.clearRect(0, 0, air.width, air.height);
    pen.imageSmoothingQuality = "high";
    for (let at = flakes.length - 1; at >= 0; at--) {
      const flake = flakes[at];
      flake.age += time;
      flake.y += flake.speed * time;
      flake.turn += flake.spin * time;
      const x = flake.x + Math.sin(flake.age * flake.pace * 2 + flake.phase) * flake.sway;
      const under = heights[Math.round(Math.min(Math.max(x, 0), wide) / COLUMN)] ?? 0;
      if (flake.y > high - under) {
        land(x);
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

    let grows = false;
    const ease = Math.min(1, time * 3);
    for (let at = 0; at < heights.length; at++) {
      const more = aims[at] - heights[at];
      if (more < 0.01) continue;
      heights[at] += more * ease;
      grows = true;
    }
    if (grows) drawGround();
    if (flakes.length || grows) frame = requestAnimationFrame(step);
  }

  function again() {
    if (stopped) return;
    left = FALLS_FOR;
    measure();
    if (!wide) return;
    while (flakes.length < wanted) flakes.push(send({}, true));
    run();
  }

  // ---- What happens around it
  const sizes = new ResizeObserver(() => (wide ? measure() : again()));
  sizes.observe(place);
  const theme = new MutationObserver(() => {
    paint();
    drawGround();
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
      place.textContent = "";
    },
  };
}
