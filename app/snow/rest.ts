// Snow that settles on letters. Every <SnowText> gets a thin cap on top of its letters, never on
// them: the height of the letters is measured once, and the snow only lies above it. The cap is
// drawn inside the title itself, so it scrolls along without any delay. A <SnowLedge> is the same for
// the lower edge of a bar.

const FULL_AFTER = 24; // seconds until a cap slides off, about
export const RESTING = 0.4; // so many of the flakes settle on titles, all others fall past
const ON_LEDGES = 0.25; // and so many of the others on a ledge
const LEDGE = 5; // px of snow there

type Colors = { top: string; bottom: string; edge: string };
type Throw = (x: number, y: number, vx: number, vy: number) => void;
type Title = {
  host: HTMLElement; canvas: HTMLCanvasElement; pen: CanvasRenderingContext2D;
  text: string; width: number; height: number; // to see when it has changed
  dx: number; dy: number; // from the host's box to the canvas
  x: number; y: number; // of the canvas on the screen
  letters: Float32Array; // px from the canvas top to the first ink, -1 where nothing can lie
  part: Int16Array; // letters or parts of them that hold together
  limits: Float32Array; heights: Float32Array; aims: Float32Array;
  full: number; ink: number;
  slide: { at: number; way: number } | null;
  share: number; // how many of the flakes settle here
};

export function restOnTitles(scope: ParentNode, colors: () => Colors, throwUp: Throw) {
  let titles: Title[] = [];

  // Draws the words again, unseen, to find out where their ink begins.
  function build(host: HTMLElement, canvas: HTMLCanvasElement): Title | null {
    const box = host.getBoundingClientRect();
    if (!box.width) return null;
    const pen = canvas.getContext("2d");
    const ink = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
    if (!pen || !ink) return null;
    const style = getComputedStyle(host);
    const size = parseFloat(style.fontSize);
    const most = Math.min(Math.max(size * 0.14, 2.2), 5); // px of snow
    const above = Math.ceil(most) + 2;
    const wide = Math.ceil(box.width);
    const high = Math.ceil(box.height) + above;
    const fine = 2;
    ink.canvas.width = wide * fine;
    ink.canvas.height = high * fine;
    ink.scale(fine, fine);
    ink.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    if ("letterSpacing" in ink) ink.letterSpacing = style.letterSpacing === "normal" ? "0px" : style.letterSpacing;
    const lines = new Float32Array(wide).fill(-1); // the baseline of the word above each column
    const walker = document.createTreeWalker(host, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    while (walker.nextNode()) {
      const node = walker.currentNode as Text;
      for (const word of Array.from(node.data.matchAll(/\S+/g))) {
        range.setStart(node, word.index!);
        range.setEnd(node, word.index! + word[0].length);
        const place = range.getBoundingClientRect();
        const { fontBoundingBoxAscent: up, fontBoundingBoxDescent: down } = ink.measureText(word[0]);
        const left = place.left - box.left;
        const base = place.top - box.top + above + (place.height - up - down) / 2 + up;
        ink.fillText(word[0], left, base);
        for (let at = Math.max(0, Math.floor(left)); at < Math.min(wide, left + place.width); at++) if (lines[at] < 0) lines[at] = base;
      }
    }
    const { data } = ink.getImageData(0, 0, ink.canvas.width, ink.canvas.height);
    const letters = new Float32Array(wide).fill(-1);
    for (let at = 0; at < wide; at++) {
      // Only the upper part of a letter, not the foot of an L.
      const lowest = Math.min(high, lines[at] - size * 0.35) * fine;
      for (let row = 0; row < lowest; row++) {
        if (data[(row * ink.canvas.width + at * fine + 1) * 4 + 3] < 110) continue;
        letters[at] = row / fine;
        break;
      }
    }
    const part = new Int16Array(wide).fill(-1);
    const limits = new Float32Array(wide);
    const wave = Math.random() * 6.3;
    let full = 0, inked = 0;
    for (let from = 0, name = 0; from < wide; name++) {
      let to = from + 1;
      if (letters[from] >= 0) {
        while (to < wide && letters[to] >= 0 && Math.abs(letters[to] - letters[to - 1]) <= 1.5) to++;
        for (let at = from; at < to; at++) {
          const edge = Math.min(at - from, to - 1 - at) + 0.5;
          part[at] = name;
          limits[at] = most * (1 - Math.exp(-edge / (most * 0.75))) * (0.86 + 0.14 * Math.sin(at / 7 + wave));
          full += limits[at];
          inked++;
        }
      }
      from = to;
    }

    const sharp = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = wide * sharp;
    canvas.height = high * sharp;
    canvas.style.cssText = `display:block;left:0;top:0;width:${wide}px;height:${high}px`;
    const now = canvas.getBoundingClientRect();
    canvas.style.left = `${box.left - now.left}px`;
    canvas.style.top = `${box.top - above - now.top}px`;
    pen.setTransform(sharp, 0, 0, sharp, 0, 0);
    return {
      host, canvas, pen, text: host.textContent ?? "", width: box.width, height: box.height, dx: 0, dy: -above, x: box.left, y: box.top - above,
      letters, part, limits, heights: new Float32Array(wide), aims: new Float32Array(wide), full, ink: inked, slide: null, share: RESTING,
    };
  }

  // The lower edge of a bar: one straight line to lie on.
  function ledge(host: HTMLElement, canvas: HTMLCanvasElement): Title | null {
    const pen = canvas.getContext("2d");
    if (getComputedStyle(canvas).display === "none") canvas.style.display = "block";
    const box = canvas.getBoundingClientRect();
    if (!pen || !box.width) return null;
    const wide = Math.ceil(box.width);
    const sharp = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = wide * sharp;
    canvas.height = Math.round(box.height * sharp);
    pen.setTransform(sharp, 0, 0, sharp, 0, 0);
    const [a, b] = [Math.random() * 6.3, Math.random() * 6.3];
    const limits = Float32Array.from({ length: wide }, (_, at) => LEDGE * (0.72 + 0.18 * Math.sin(at / 37 + a) + 0.1 * Math.sin(at / 15 + b)));
    const outer = host.getBoundingClientRect();
    return {
      host, canvas, pen, text: "", width: outer.width, height: outer.height, dx: box.left - outer.left, dy: box.top - outer.top, x: box.left, y: box.top,
      letters: new Float32Array(wide).fill(box.height), part: new Int16Array(wide), limits, heights: new Float32Array(wide), aims: new Float32Array(wide),
      full: limits.reduce((sum, one) => sum + one, 0), ink: wide, slide: null, share: (1 - RESTING) * ON_LEDGES,
    };
  }

  // Finds new titles, forgets old ones, measures changed ones again.
  function look() {
    const next: Title[] = [];
    scope.querySelectorAll<HTMLCanvasElement>("[data-snow-rest] > canvas, canvas[data-snow-ledge]").forEach((canvas) => {
      const host = canvas.parentElement!;
      const flat = "snowLedge" in canvas.dataset;
      const known = titles.find((one) => one.canvas === canvas);
      const box = host.getBoundingClientRect();
      const same = known && known.text === (flat ? "" : host.textContent) && Math.abs(known.width - box.width) < 0.5 && Math.abs(known.height - box.height) < 0.5;
      const title = same ? known : (flat ? ledge : build)(host, canvas);
      if (title) next.push(title);
    });
    titles = next;
    where();
  }
  function where() {
    for (const one of titles) {
      const box = one.host.getBoundingClientRect();
      one.x = box.left + one.dx;
      one.y = box.top + one.dy;
    }
  }

  const add = (one: Title, middle: number, amount: number) => {
    const reach = one.share === RESTING ? 7 : 24; // on a ledge it spreads out
    for (let at = Math.max(0, middle - reach); at <= Math.min(one.aims.length - 1, middle + reach); at++) {
      if (one.part[at] !== one.part[middle]) continue;
      one.aims[at] = Math.min(one.limits[at], one.aims[at] + (amount * (1 + Math.cos((Math.PI * (at - middle)) / reach))) / 2 / reach);
    }
  };

  // Does a flake that fell from one height to another meet a letter there? Then it stays.
  // `rate`: how many flakes pass one px of width in a second. `rests`: is it one for titles?
  function meets(x: number, from: number, to: number, rate: number, rests: boolean): boolean {
    for (const one of titles) {
      const at = Math.floor(x - one.x);
      if (rests !== (one.share === RESTING) || at < 0 || at >= one.letters.length || one.letters[at] < 0 || one.slide) continue;
      const surface = one.y + one.letters[at] - one.heights[at];
      if (from > surface || to < surface) continue;
      if (!rests && Math.random() > ON_LEDGES) return false;
      add(one, at, Math.min(60, one.full / (rate * one.share * one.ink * FULL_AFTER)) * (0.7 + Math.random() * 0.6));
      return true;
    }
    return false;
  }

  // A finger or the mouse brushes it off.
  function brush(x: number, y: number, way: number) {
    for (const one of titles) {
      const middle = Math.floor(x - one.x);
      if (y < one.y - 6 || y > one.y + one.canvas.clientHeight || middle < -8 || middle > one.aims.length + 8) continue;
      for (let at = Math.max(0, middle - 9); at <= Math.min(one.aims.length - 1, middle + 9); at++) {
        if (one.heights[at] < 0.4) continue;
        if (at % 4 === 0) throwUp(one.x + at, one.y + one.letters[at] - 2, way * (20 + Math.random() * 60), -20 - Math.random() * 50);
        one.aims[at] = 0;
        one.heights[at] *= 0.3;
      }
    }
  }

  function draw(one: Title) {
    const { pen, letters, heights, part } = one;
    pen.clearRect(0, 0, letters.length, one.canvas.height);
    const { top, bottom, edge } = colors();
    for (let from = 0; from < letters.length; ) {
      let to = from + 1;
      while (to < letters.length && part[to] === part[from]) to++;
      let highest = 0;
      for (let at = from; at < to; at++) highest = Math.max(highest, heights[at]);
      if (part[from] >= 0 && highest > 0.25) {
        const fill = pen.createLinearGradient(0, letters[from] - highest, 0, letters[from] + 1);
        fill.addColorStop(0, top);
        fill.addColorStop(1, bottom);
        pen.beginPath();
        for (let at = from; at < to; at++) pen.lineTo(at + 0.5, letters[at] - heights[at]);
        pen.strokeStyle = edge;
        pen.lineWidth = 1;
        pen.stroke();
        for (let at = to - 1; at >= from; at--) pen.lineTo(at + 0.5, letters[at] + 0.25);
        pen.closePath();
        pen.fillStyle = fill;
        pen.fill();
      }
      from = to;
    }
  }

  function step(time: number): boolean {
    let busy = false;
    for (const one of titles) {
      let moves = false;
      let lies = 0;
      if (one.slide) {
        const before = Math.floor(one.slide.at);
        one.slide.at += time * 190;
        for (let n = before; n < Math.min(one.aims.length, Math.floor(one.slide.at)); n++) {
          const at = one.slide.way > 0 ? n : one.aims.length - 1 - n;
          if (n % 6 === 0 && one.heights[at] > 0.8) throwUp(one.x + at, one.y + one.letters[at] - one.heights[at], one.slide.way * (8 + Math.random() * 30), -8 - Math.random() * 30);
          one.aims[at] *= 0.08;
        }
        moves = true;
        if (one.slide.at > one.aims.length + 40) one.slide = null;
      }
      const ease = Math.min(1, time * (one.slide ? 9 : 3.5));
      for (let at = 0; at < one.aims.length; at++) {
        lies += one.aims[at];
        const rest = one.aims[at] - one.heights[at];
        if (Math.abs(rest) < 0.01) continue;
        one.heights[at] += rest * ease;
        moves = true;
      }
      if (!one.slide && one.full && lies > one.full * 0.6) one.slide = { at: 0, way: Math.random() < 0.5 ? 1 : -1 };
      if (moves) draw(one);
      busy = busy || moves;
    }
    return busy;
  }

  return { look, where, meets, brush, step, draw: () => titles.forEach(draw), stop: () => titles.forEach((one) => (one.canvas.style.display = "")) };
}
