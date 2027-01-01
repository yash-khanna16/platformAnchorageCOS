// Summer: the sun in the corner, warm air, sand with a parasol and mangoes, and a ball to kick.
import { any, between, Pen, Scene, Sky, soft, TURN, wash } from "./sky";

const SUN = 340; // px, the picture of the sun with its glow
const STEP = 6; // px, along the sand
type Mote = { x: number; y: number; vx: number; vy: number; size: number; speed: number; phase: number; alpha: number };

const ease = (value: number) => {
  const part = between(0, value, 1);
  return part * part * (3 - 2 * part);
};

export default function summer(sky: Sky): Scene {
  let heat: HTMLCanvasElement, mote: HTMLCanvasElement;
  let motes: Mote[] = [], hills = [0, 0];
  let age = 0, awake = 1, turned = 0, grow = 0, drawn = 0; // `grow`: somebody touched the sun
  const ball = { x: -1, y: 0, vx: 0, vy: 0, turn: 0, r: 11 };

  // ---- The sun belongs to the top of the page and scrolls away with it. It only colours what is below,
  // as light does, so every word stays as dark as it was.
  const sun = document.createElement("canvas");
  const ink = sky.corner && sun.getContext("2d");
  const fine = Math.min(window.devicePixelRatio || 1, 2);
  sun.width = sun.height = SUN * fine;
  sun.style.cssText = `display:block;width:${SUN}px;height:${SUN}px`;
  sky.corner?.appendChild(sun);
  sky.corner?.animate?.([{ opacity: 0 }, { opacity: 1 }], 900);

  function drawSun() {
    if (!ink) return;
    const { isDark } = sky;
    const big = 1 + 0.018 * Math.sin(age * 1.1) + grow * 0.12;
    const x = SUN - 22, y = 8, r = 58 * big;
    ink.setTransform(fine, 0, 0, fine, 0, 0);
    ink.clearRect(0, 0, SUN, SUN);
    const light = isDark ? "255, 138, 40" : "255, 198, 62";
    const glow = ink.createRadialGradient(x, y, r * 0.8, x, y, SUN * 0.9);
    glow.addColorStop(0, `rgba(${light}, ${isDark ? 0.34 : 0.42})`);
    glow.addColorStop(0.35, `rgba(${light}, ${isDark ? 0.13 : 0.17})`);
    glow.addColorStop(1, `rgba(${light}, 0)`);
    ink.fillStyle = glow;
    ink.fillRect(0, 0, SUN, SUN);
    ink.lineCap = "round";
    ink.strokeStyle = isDark ? "#6e3d14" : "#ffcb58";
    for (let n = 0; n < 18; n++) {
      const turn = (n / 18) * TURN + age * 0.05 + turned;
      const from = r + 12, long = (n % 2 ? 13 : 25) * (1 + 0.1 * Math.sin(age * 1.5 + n * 2.1)) * big;
      ink.lineWidth = n % 2 ? 3.4 : 4.4;
      ink.beginPath();
      ink.moveTo(x + Math.cos(turn) * from, y + Math.sin(turn) * from);
      ink.lineTo(x + Math.cos(turn) * (from + long), y + Math.sin(turn) * (from + long));
      ink.stroke();
    }
    const disc = ink.createRadialGradient(x - r * 0.25, y + r * 0.1, r * 0.1, x, y, r);
    disc.addColorStop(0, isDark ? "rgba(214, 122, 36, 0.45)" : "#ffe387");
    disc.addColorStop(1, isDark ? "rgba(178, 80, 24, 0.45)" : "#ffc344");
    ink.fillStyle = disc;
    ink.beginPath();
    ink.arc(x, y, r, 0, TURN);
    ink.fill();
  }

  // ---- The sand. Beside the menu it has to lie lower.
  const room = (x: number) => (sky.lowUntil ? sky.low + (sky.highest - sky.low) * ease((x - sky.lowUntil) / 70) : sky.highest);
  const ground = (x: number) => sky.high - room(x) * (0.46 + 0.2 * Math.sin(x / 88 + hills[0]) + 0.07 * Math.sin(x / 37 + hills[1]));
  const behind = (x: number) => sky.high - room(x) * (0.64 + 0.16 * Math.sin(x / 105 + hills[1] + 1.4));
  const along = (part: number) => sky.lowUntil + (sky.wide - sky.lowUntil) * part;
  const isWide = () => sky.wide > 700;

  function sand(pen: Pen, line: (x: number) => number, colours: string[]) {
    pen.setTransform(sky.sharp, 0, 0, sky.sharp, 0, 0);
    pen.beginPath();
    pen.moveTo(0, sky.high + 2);
    for (let x = 0; x <= sky.wide + STEP; x += STEP) pen.lineTo(x, line(x));
    pen.lineTo(sky.wide + STEP, sky.high + 2);
    pen.closePath();
    const fill = pen.createLinearGradient(0, sky.high - sky.highest, 0, sky.high);
    fill.addColorStop(0, colours[0]);
    fill.addColorStop(1, colours[1]);
    pen.fillStyle = fill;
    pen.fill();
  }
  function shadow(pen: Pen, x: number, wide: number) {
    sky.at(pen, x, ground(x) + 3, 0);
    pen.fillStyle = sky.isDark ? "rgba(20, 10, 4, 0.3)" : "rgba(150, 98, 30, 0.22)";
    pen.beginPath();
    pen.ellipse(0, 0, wide, 2.4, 0, 0, TURN);
    pen.fill();
  }
  function parasol(pen: Pen, x: number) {
    shadow(pen, x - 10, 21);
    sky.at(pen, x, ground(x) + 5, 0.16 + 0.018 * Math.sin(age * 0.9), 0.84);
    pen.strokeStyle = sky.isDark ? "#b9a48a" : "#a98a63";
    pen.lineWidth = 1.8;
    pen.lineCap = "round";
    pen.beginPath();
    pen.moveTo(0, 0);
    pen.lineTo(0, -49);
    pen.stroke();
    // Five panels from the tip to the rim.
    const rim = [-27, -18, -8, 8, 18, 27];
    const low = (x: number) => -27 - 2.4 * (1 - (x / 27) ** 2);
    for (let n = 0; n < 5; n++) {
      const a = rim[n], b = rim[n + 1];
      pen.beginPath();
      pen.moveTo(0, -47);
      pen.bezierCurveTo(a * 0.6, -47, a * 0.97, -38, a, low(a));
      pen.quadraticCurveTo((a + b) / 2, low((a + b) / 2) - 2.2, b, low(b));
      pen.bezierCurveTo(b * 0.97, -38, b * 0.6, -47, 0, -47);
      pen.fillStyle = n % 2 ? (sky.isDark ? "#e9dfd2" : "#fff8ec") : n === 4 ? "#d8453a" : "#ec5f4e";
      pen.fill();
    }
    pen.fillStyle = "#c93f35";
    pen.beginPath();
    pen.arc(0, -48, 1.7, 0, TURN);
    pen.fill();
  }
  function mango(pen: Pen, x: number, turn: number, big: number, side: number) {
    sky.at(pen, x, ground(x) - 4.5 * big, turn, big);
    pen.scale(side, 1);
    const fill = pen.createLinearGradient(-8, -7, 8, 7);
    fill.addColorStop(0, "#ff9a4d");
    fill.addColorStop(0.45, "#ffc13c");
    fill.addColorStop(1, "#eda51f");
    pen.fillStyle = fill;
    pen.beginPath();
    pen.moveTo(-8, -3);
    pen.bezierCurveTo(-6, -8.6, 4, -8.4, 8.6, -2.6);
    pen.bezierCurveTo(12, 2, 8, 7, 1.6, 6.8);
    pen.bezierCurveTo(-5, 6.6, -10.4, 2.6, -8, -3);
    pen.fill();
    pen.fillStyle = "rgba(255, 255, 255, 0.42)";
    pen.beginPath();
    pen.ellipse(-2, -4, 3.4, 1.3, -0.2, 0, TURN);
    pen.fill();
    pen.strokeStyle = "#7a5a2c";
    pen.lineWidth = 1.2;
    pen.beginPath();
    pen.moveTo(-7, -4.4);
    pen.lineTo(-8.6, -7.4);
    pen.stroke();
    pen.fillStyle = "#5f9a4a";
    pen.beginPath();
    pen.moveTo(-8.4, -7);
    pen.quadraticCurveTo(-3, -13, 4, -10.6);
    pen.quadraticCurveTo(-1, -6.4, -8.4, -7);
    pen.fill();
  }
  function drawBall(pen: Pen) {
    const { r } = ball;
    shadow(pen, ball.x, r * 0.85 * (1 - between(0, ground(ball.x) - ball.y - r, 90) / 130));
    sky.at(pen, ball.x, ball.y, ball.turn);
    ["#ec5f4e", "#fff8ec", "#3fa7c9", "#fff8ec", "#ffc53d", "#fff8ec"].forEach((colour, n) => {
      const a = (n / 6) * TURN, b = ((n + 1) / 6) * TURN, bend = 0.34;
      pen.beginPath();
      pen.moveTo(0, 0);
      pen.quadraticCurveTo(Math.cos(a + bend) * r * 0.6, Math.sin(a + bend) * r * 0.6, Math.cos(a) * r, Math.sin(a) * r);
      pen.arc(0, 0, r, a, b);
      pen.quadraticCurveTo(Math.cos(b + bend) * r * 0.6, Math.sin(b + bend) * r * 0.6, 0, 0);
      pen.fillStyle = colour;
      pen.fill();
    });
    sky.at(pen, ball.x, ball.y, 0);
    const shade = pen.createRadialGradient(r * 0.3, -r * 0.4, r * 0.2, 0, 0, r);
    shade.addColorStop(0, "rgba(255, 255, 255, 0.34)");
    shade.addColorStop(0.5, "rgba(255, 255, 255, 0)");
    shade.addColorStop(1, sky.isDark ? "rgba(40, 16, 8, 0.4)" : "rgba(130, 62, 24, 0.26)");
    pen.fillStyle = shade;
    pen.beginPath();
    pen.arc(0, 0, r, 0, TURN);
    pen.fill();
  }
  // It rolls down the sand, jumps when it is kicked, and comes back from the sides. Is it still moving?
  function roll(time: number) {
    const { r } = ball;
    const first = sky.lowUntil + r, end = sky.wide - r;
    const slope = (ground(ball.x + 3) - ground(ball.x - 3)) / 6;
    ball.vy += 620 * time;
    ball.y += ball.vy * time;
    const floor = ground(ball.x) - r + 1;
    if (ball.y >= floor) {
      ball.y = floor;
      ball.vy = ball.vy > 60 ? -ball.vy * 0.55 : 0;
      ball.vx = (ball.vx + slope * 130 * time) * Math.exp(-0.75 * time);
    }
    ball.x += ball.vx * time;
    if (ball.x < first || ball.x > end) {
      ball.x = between(first, ball.x, end);
      ball.vx *= -0.7;
    }
    ball.turn += (ball.vx / r) * time;
    return Math.abs(ball.vx) > 1.5 || ball.y < floor - 1;
  }
  function kick(way: number, strong: number) {
    ball.vx += way * strong;
    ball.vy = Math.min(ball.vy, -strong * 1.15);
  }

  const many = () => Math.round(between(9, sky.wide / 42, 24) * sky.share);
  const rise = (anywhere: boolean): Mote => ({
    x: any(0, sky.wide), y: anywhere ? any(0, sky.high) : sky.high + 20, vx: 0, vy: 0,
    size: any(7, 24), speed: any(7, 16), phase: any(0, TURN), alpha: any(0.25, 0.6),
  });

  return {
    paint() {
      const { isDark } = sky;
      if (sky.corner) sky.corner.style.mixBlendMode = isDark ? "screen" : "multiply";
      mote = soft(28, isDark ? "255, 168, 84" : "255, 206, 96", [[0, 0.75], [0.5, 0.5], [0.78, 0.16], [1, 0]]);
      heat = wash(64, 200, isDark ? "206,104,34" : "255,190,90", (_, y) => (isDark ? 0.15 : 0.2) * y ** 2);
      drawSun();
    },
    size() {
      hills = [any(0, TURN), any(0, TURN)];
      motes = Array.from({ length: many() }, () => rise(true));
      if (ball.x < 0) ball.x = along(0.26);
      ball.x = between(sky.lowUntil + ball.r, ball.x, sky.wide - ball.r);
      ball.y = ground(ball.x) - ball.r + 1;
    },
    sink(by) {
      ball.y += by;
      for (const one of motes) one.y += by;
    },
    step(time, pen) {
      const { sharp, isDark } = sky;
      awake = between(0, awake + (sky.ending ? -time / 5 : time), 1); // everything slows down before it stops
      age += time * awake;
      grow *= Math.exp(-2.4 * time);
      turned += grow * time * 1.6;
      // Not while the page is being moved, that comes first, and not when nobody sees it.
      drawn += time;
      if (drawn > 0.03 && Math.abs(sky.lift) < 0.3 && window.scrollY < SUN) {
        drawn = 0;
        drawSun();
      }
      pen.setTransform(sharp, 0, 0, sharp, 0, 0);
      pen.drawImage(heat, 0, sky.high - 150, sky.wide, 150);
      if (!sky.ending && motes.length < many()) motes.push(rise(false));
      for (let n = motes.length - 1; n >= 0; n--) {
        const one = motes[n];
        sky.push(one, time, 80, 500);
        one.y -= (one.speed - one.vy + sky.lift * 6) * time;
        one.x += (one.vx + sky.wind) * time;
        if (one.y < -20 || one.x < -30 || one.x > sky.wide + 30) {
          if (motes.length > many()) motes.splice(n, 1);
          else motes[n] = rise(false);
          continue;
        }
        pen.globalAlpha = awake * one.alpha * between(0, one.y / 120, 1) * (0.7 + 0.3 * Math.sin(age * 0.8 + one.phase));
        sky.put(pen, mote, one.x + Math.sin(age * 0.5 + one.phase) * 8, one.y, one.size, 0);
      }
      pen.globalAlpha = 1;
      const rolls = !sky.small && roll(time);
      sand(pen, behind, isDark ? ["#6a4a2c", "#5a3d24"] : ["#fbe7bd", "#f5d79c"]);
      if (!sky.small) parasol(pen, along(isWide() ? 0.9 : 0.6));
      sand(pen, ground, isDark ? ["#a57746", "#7c5630"] : ["#f8dca2", "#edc279"]);
      if (!sky.small) {
        const x = along(isWide() ? 0.05 : 0.46);
        mango(pen, x, -0.12, 0.95, 1);
        mango(pen, x + 17, 0.2, 0.82, -1);
        drawBall(pen);
      }
      return awake > 0 || rolls;
    },
    moved(x, y, dx) {
      if (!sky.small && Math.abs(dx) > 1 && Math.hypot(x - ball.x, y - ball.y) < 30 && ball.vy > -40) kick(Math.sign(dx), between(50, Math.abs(dx) * 9, 200));
    },
    pressed(x, y, clientX, clientY) {
      if (!sky.small && Math.hypot(x - ball.x, y - ball.y) < 40) kick(Math.sign(ball.x - x) || 1, 200);
      else if (sky.corner && Math.hypot(clientX - innerWidth + 22, clientY + window.scrollY - 8) < 95) grow = 1;
      else sky.burst(motes, x, y, 140, 90);
    },
    scrolled(top) {
      if (!sky.corner) return;
      sky.corner.style.transition = "opacity .3s";
      sky.corner.style.opacity = top > 30 ? "0" : "";
    },
    stop() {
      if (!sky.corner) return;
      sky.corner.textContent = "";
      sky.corner.style.cssText = "";
    },
  };
}
