// Autumn: leaves of the peepal tree fall, lie, and a breeze takes them along when there are many.
import { any, between, picture, Scene, Sky, TURN, wash } from "./sky";

const SPOT = 8; // px, the ground is a row of heights
type Four = [number, number, number, number];
type Leaf = {
  x: number; y: number; vx: number; vy: number; art: number; size: number; speed: number; sway: number; pace: number; phase: number;
  turn: number; spin: number; tip: number; flips: number; age: number;
  gone: boolean; // taken along by the breeze or a hand, it may leave at the side
  laid: number; from: Four; to: Four; // from how it came down to how it lies
};

function leaf(isDark: boolean, [light, deep]: string[], isPeepal: boolean) {
  return picture(30, (pen) => {
    const fill = pen.createLinearGradient(-8, -10, 7, 12);
    fill.addColorStop(0, light);
    fill.addColorStop(1, deep);
    pen.globalAlpha = isDark ? 0.9 : 1;
    pen.fillStyle = fill;
    pen.strokeStyle = deep;
    pen.lineCap = "round";
    pen.lineWidth = 1;
    pen.beginPath();
    if (isPeepal) {
      pen.moveTo(0, -8.4);
      pen.bezierCurveTo(-2.2, -10.6, -9.4, -9, -9, -2.4);
      pen.bezierCurveTo(-8.7, 2.6, -2.6, 4, -1, 8.4);
      pen.quadraticCurveTo(-0.3, 11, 1.2, 14.6);
      pen.quadraticCurveTo(0.7, 11, 1, 8.4);
      pen.bezierCurveTo(2.6, 4, 8.7, 2.6, 9, -2.4);
      pen.bezierCurveTo(9.4, -9, 2.2, -10.6, 0, -8.4);
    } else {
      pen.moveTo(0, -11);
      pen.bezierCurveTo(-7.4, -6, -6.6, 4, 0, 11.5);
      pen.bezierCurveTo(6.6, 4, 7.4, -6, 0, -11);
    }
    pen.fill();
    pen.beginPath();
    pen.moveTo(0, isPeepal ? -7 : -11);
    pen.lineTo(-0.9, -14);
    pen.stroke();
    pen.strokeStyle = "rgba(255, 240, 214, 0.5)";
    pen.lineWidth = 0.65;
    pen.beginPath();
    pen.moveTo(0, -8);
    pen.lineTo(0, 9);
    const veins = isPeepal ? [[-5, 7, -2], [-1.5, 7.4, -2.4], [2.2, 4.6, -2]] : [[-5, 3.6, -2.4], [-1, 4, -2.6], [3, 3.2, -2.4]];
    for (const [y, x, up] of veins) {
      for (const side of [-1, 1]) {
        pen.moveTo(0, y + 1.5);
        pen.quadraticCurveTo(side * x * 0.5, y + 0.8, side * x, y + up + 0.6);
      }
    }
    pen.stroke();
  });
}

export default function autumn(sky: Sky): Scene {
  let air: Leaf[] = [], lying: Leaf[] = [], ground: number[] = [], breeze = 0;
  let pictures: HTMLCanvasElement[] = [], haze: HTMLCanvasElement;
  const many = () => Math.round(between(7, sky.wide / 62, 20) * sky.share);
  const spot = (x: number) => between(0, Math.floor(x / SPOT), ground.length - 1);

  const send = (anywhere: boolean): Leaf => ({
    x: any(-30, sky.wide + 10), y: anywhere ? any(0, sky.high * 0.9) : any(-90, -20), vx: 0, vy: 0, art: Math.floor(any(0, pictures.length)), size: any(24, 34),
    speed: any(20, 34), sway: any(18, 42), pace: any(0.5, 0.95), phase: any(0, TURN), turn: any(0, TURN), spin: any(-0.7, 0.7), tip: any(0, TURN), flips: any(0.5, 1.5),
    age: 0, gone: false, laid: 0, from: [1, 0, 0, 1], to: [1, 0, 0, 1],
  });
  function lie(one: Leaf, x: number) {
    const at = spot(x);
    one.x = x;
    one.y = sky.high - ground[at] - one.size * 0.17;
    one.laid = 0;
    const cos = Math.cos(one.turn), sin = Math.sin(one.turn), tip = Math.cos(one.tip), flat = any(0.38, 0.58);
    one.from = [cos, sin, -sin * tip, cos * tip];
    one.to = [cos, sin * flat, -sin, cos * flat]; // flat on the ground, seen from the side
    const most = (x < sky.lowUntil ? sky.low : sky.highest) * 0.55;
    for (let n = Math.max(0, at - 1); n <= Math.min(ground.length - 1, at + 1); n++) ground[n] = Math.min(most, ground[n] + one.size * (n === at ? 0.13 : 0.06));
    lying.push(one);
  }
  function rise(one: Leaf, vx: number, vy: number) {
    Object.assign(one, { vx, vy, tip: 1, gone: true, age: 3, sway: one.sway * 0.4 });
    air.push(one);
  }
  const level = () => {
    ground.fill(0);
    for (const one of lying) ground[spot(one.x)] = Math.max(ground[spot(one.x)], sky.high - one.y - one.size * 0.1);
  };
  function take(x: number, y: number, reach: number, push: (one: Leaf) => number) {
    const before = lying.length;
    lying = lying.filter((one) => {
      if (Math.abs(one.x - x) > reach || one.y < y - reach * 1.4) return true;
      rise(one, push(one), any(-120, -45));
      return false;
    });
    if (lying.length < before) level();
  }

  return {
    paint() {
      const { isDark } = sky;
      pictures = [
        leaf(isDark, ["#eab15c", "#cf7f2c"], true), leaf(isDark, ["#dc8450", "#b04f2c"], true), leaf(isDark, ["#f0c977", "#d99a3a"], false),
        leaf(isDark, ["#c9674b", "#8f3a2e"], false), leaf(isDark, ["#c3ab62", "#93803f"], true),
      ];
      haze = wash(320, 320, isDark ? "226,134,72" : "240,170,104", (x, y) => (isDark ? 0.13 : 0.22) * Math.max(0, 1 - Math.hypot(x, y)) ** 2.2);
    },
    size() {
      ground = new Array(Math.ceil(sky.wide / SPOT) + 1).fill(0);
      lying = [];
      air = Array.from({ length: many() }, () => send(true));
      for (let n = 0; n < sky.wide / 26; n++) {
        const one = send(true);
        lie(one, any(0, sky.wide));
        one.laid = 1;
      }
    },
    sink(by) {
      for (const one of air.concat(lying)) one.y += by;
    },
    step(time, pen) {
      const { sharp } = sky;
      const wide = Math.min(sky.wide * 1.25, 760);
      pen.setTransform(sharp, 0, 0, sharp, 0, 0);
      pen.drawImage(haze, 0, 0, wide, wide);
      if (!breeze && !sky.ending && lying.length > sky.wide / 12) breeze = 0.001;
      if (breeze) {
        breeze += time;
        const front = breeze * Math.max(190, sky.wide / 3.4);
        lying = lying.filter((one) => {
          if (one.x > front) return true;
          rise(one, any(90, 190), any(-70, -18));
          return false;
        });
        if (front > sky.wide + 40) {
          breeze = 0;
          level();
        }
      }
      let moves = breeze > 0;
      for (const one of lying) {
        if (one.laid < 1) moves = true;
        one.laid = Math.min(1, one.laid + time * 2.2);
        const ease = 1 - (1 - one.laid) ** 2;
        const [a, b, c, d] = one.from.map((from, n) => (from + (one.to[n] - from) * ease) * sharp);
        pen.setTransform(a, b, c, d, one.x * sharp, one.y * sharp);
        pen.drawImage(pictures[one.art], -one.size / 2, -one.size / 2, one.size, one.size);
      }
      if (!sky.ending && air.length < many()) air.push(send(false));
      for (let at = air.length - 1; at >= 0; at--) {
        const one = air[at];
        one.age += time;
        sky.push(one, time, 90, 900);
        const swing = Math.sin(one.age * one.pace * 1.9 + one.phase);
        one.x += (one.vx + sky.wind * 1.6) * time;
        one.y += (one.speed * (0.72 + 0.5 * (1 - Math.abs(swing))) + one.vy - sky.lift * 9) * time;
        one.turn += (one.spin + swing * 0.5 + one.vx * 0.018) * time;
        one.tip += (one.flips + Math.abs(one.vx) * 0.02) * time;
        const x = one.x + swing * one.sway;
        if (one.gone && (x > sky.wide + 30 || x < -30)) {
          air.splice(at, 1);
          continue;
        }
        if (one.x > sky.wide + 50) one.x = -30;
        if (one.x < -50) one.x = sky.wide + 30;
        if (one.y > sky.high - ground[spot(x)] - one.size * 0.2 && one.vy >= -8) {
          air.splice(at, 1);
          if (x > 0 && x < sky.wide) lie(one, x);
          continue;
        }
        const tip = Math.cos(one.tip);
        pen.globalAlpha = Math.min(1, one.age / 1.5) * 0.95;
        sky.put(pen, pictures[one.art], x, one.y, one.size, one.turn, Math.abs(tip) < 0.16 ? 0.16 : tip);
      }
      return moves || air.length > 0;
    },
    moved(x, y, dx) {
      if (y > sky.high - 40 && Math.abs(dx) > 1) take(x, y, 20, () => Math.sign(dx) * any(30, 110));
    },
    pressed(x, y) {
      if (y > sky.high - 46) take(x, y, 44, (one) => (one.x - x) * 2.4);
      else sky.burst(air, x, y, 150, 190);
    },
  };
}
