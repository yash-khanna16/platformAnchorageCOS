// Monsoon: fine rain, water at the bottom that really moves, and a paper boat.
import { any, between, Pen, Scene, Sky, soft, TURN, wash } from "./sky";

const COLUMN = 4; // px, the water is a row of heights
const SLANT = 0.11;
type Drop = { x: number; y: number; vx: number; vy: number; depth: number; long: number; wide: number; speed: number; alpha: number };
type Ring = { x: number; y: number; most: number; alpha: number; age: number; wait: number };
type Splash = { x: number; y: number; vx: number; vy: number; life: number };

const LIGHT = { water: ["rgba(164,204,226,.55)", "rgba(112,166,200,.72)"], back: "rgba(170,206,228,.38)", edge: "rgba(96,150,188,.5)", ring: "92,146,186", rain: "104,150,190", mist: "158,190,212", paper: ["#ffffff", "#dde7f0", "#eef3f8"], fold: "rgba(96,130,162,.75)" };
const DARK: typeof LIGHT = { water: ["rgba(112,158,194,.42)", "rgba(58,98,136,.72)"], back: "rgba(96,140,178,.24)", edge: "rgba(190,222,246,.55)", ring: "190,222,246", rain: "168,204,234", mist: "70,110,150", paper: ["#f3f6fa", "#cfd9e5", "#dfe7f0"], fold: "rgba(70,98,128,.5)" };

export default function monsoon(sky: Sky): Scene {
  let drops: Drop[] = [], rings: Ring[] = [], splash: Splash[] = [];
  let water = new Float32Array(0), speed = new Float32Array(0);
  let level = 0, age = 0, endedFor = 0, look = LIGHT;
  let streak: HTMLCanvasElement, bead: HTMLCanvasElement, mist: HTMLCanvasElement;
  const boat = { x: -40, v: 16, tilt: 0, wait: 0 };
  const many = () => Math.round(between(44, sky.wide / 7.5, 160) * sky.share);
  const most = () => Math.min(sky.highest * 0.6, sky.lowUntil ? sky.low * 0.85 : 99); // water has one level everywhere

  const at = (x: number) => between(0, Math.round(x / COLUMN), water.length - 1);
  const surface = (x: number) => sky.high - level - water[at(x)] - Math.sin(x / 58 + age * 0.9) * 1.7 - Math.sin(x / 27 - age * 1.25) * 0.8;
  function poke(x: number, force: number, reach: number) {
    const middle = at(x);
    for (let n = -reach; n <= reach; n++) if (speed[middle + n] !== undefined) speed[middle + n] += force * Math.cos((n / (reach + 1)) * (Math.PI / 2));
  }
  function send(anywhere: boolean): Drop {
    const depth = Math.random();
    return { x: any(-20, sky.wide + 80), y: anywhere ? any(-40, sky.high - 30) : any(-160, -20), depth, long: 14 + depth * 26, wide: 0.5 + depth * 0.55, speed: 250 + depth * 230, alpha: 0.16 + depth * 0.34, vx: 0, vy: 0 };
  }
  const ring = (x: number, y: number, most: number, alpha: number, wait = 0) => {
    if (rings.length < 40) rings.push({ x, y, most, alpha, age: 0, wait });
  };
  const spray = (x: number, y: number, side: number, up: number, life = 1) => {
    if (splash.length < 50) splash.push({ x, y, vx: any(-side, side), vy: any(-up, -up / 2.2), life });
  };

  function drawBoat(pen: Pen) {
    sky.at(pen, boat.x, surface(boat.x) - 0.5, boat.tilt, 1.12);
    pen.globalAlpha = 1;
    pen.lineJoin = "round";
    pen.lineWidth = 0.7;
    pen.strokeStyle = look.fold;
    const face = (colour: string, ...points: [number, number][]) => {
      pen.beginPath();
      points.forEach(([x, y]) => pen.lineTo(x, y));
      pen.closePath();
      pen.fillStyle = colour;
      pen.fill();
      pen.stroke();
    };
    const [bright, shade, pale] = look.paper;
    face(shade, [0, -19], [-9, -4], [0, -4]); // the sail, its two sides in different light
    face(bright, [0, -19], [9, -4], [0, -4]);
    face(pale, [-18, -9], [-10, 4], [0, 4], [0, -2]);
    face(bright, [18, -9], [10, 4], [0, 4], [0, -2]);
    face(shade, [-18, -9], [0, -2], [-9, -3.6]);
    face(shade, [18, -9], [0, -2], [9, -3.6]);
  }
  // Sails through and comes back after a while.
  function sail(time: number) {
    if (boat.wait > 0) {
      boat.wait -= time;
      if (boat.wait <= 0) boat.x = -36;
      return;
    }
    const { hand } = sky;
    if (hand.here && Math.abs(hand.x - boat.x) < 60 && hand.y > sky.high - 80) boat.v += Math.sign(boat.x - hand.x || 1) * 130 * time;
    const goes = sky.ending ? 0 : sky.wide > 700 ? 22 : 13;
    boat.v += (goes - boat.v) * Math.min(1, time * 0.7);
    boat.x = Math.max(-40, boat.x + boat.v * time);
    if (boat.x > sky.wide + 36) boat.wait = 6;
    poke(boat.x - 14, -14 * time, 2);
    const slope = Math.atan2(surface(boat.x + 12) - surface(boat.x - 12), 24);
    boat.tilt += (slope + Math.sin(age * 1.4) * 0.05 - boat.tilt) * Math.min(1, time * 5);
  }

  return {
    paint() {
      look = sky.isDark ? DARK : LIGHT;
      streak = document.createElement("canvas");
      streak.width = 6;
      streak.height = 64;
      const pen = streak.getContext("2d")!;
      const fill = pen.createLinearGradient(0, 0, 0, 64);
      fill.addColorStop(0, `rgba(${look.rain},0)`);
      fill.addColorStop(0.75, `rgba(${look.rain},.75)`);
      fill.addColorStop(1, `rgba(${look.rain},1)`);
      pen.fillStyle = fill;
      pen.beginPath();
      pen.moveTo(3, 0);
      pen.lineTo(5.6, 60);
      pen.arc(3, 61, 2.6, 0, Math.PI);
      pen.lineTo(0.4, 60);
      pen.fill();
      bead = soft(12, look.rain, [[0, 1], [0.35, 0.92], [0.7, 0.4], [1, 0]]);
      const strong = sky.isDark ? 0.2 : 0.17;
      mist = wash(64, 256, look.mist, (_, y) => strong * (1 - y) ** 1.6);
    },
    size() {
      const length = Math.ceil(sky.wide / COLUMN) + 2;
      water = new Float32Array(length);
      speed = new Float32Array(length);
      level = most() * 0.8;
      drops = Array.from({ length: many() }, () => send(true));
      rings = [];
      splash = [];
      if (boat.x < 0 || boat.x > sky.wide) boat.x = sky.lowUntil + (sky.wide - sky.lowUntil) * 0.12;
    },
    sink(by) {
      for (const one of drops) one.y += by;
      for (const one of rings) one.y += by;
      for (const one of splash) one.y += by;
    },
    step(time, pen) {
      const { sharp } = sky;
      endedFor = sky.ending ? endedFor + time : 0;
      age += time * Math.max(0, 1 - endedFor / 8); // the waves come to rest slowly
      level += (most() * (0.93 + 0.07 * Math.sin(age * 0.13)) - level) * time * 0.06;
      pen.setTransform(sharp, 0, 0, sharp, 0, 0);
      pen.drawImage(mist, 0, 0, sky.wide, sky.high * 0.5);
      const gust = 0.85 + 0.3 * Math.sin(age * 0.21);
      for (let n = 0; n < 3 && !sky.ending && drops.length < many(); n++) drops.push(send(false));
      for (let n = drops.length - 1; n >= 0; n--) {
        const one = drops[n];
        sky.push(one, time, 60, 900);
        const slant = SLANT + sky.wind * 0.004 + one.vx / one.speed;
        one.y += Math.max(60, one.speed * gust - sky.lift * 20) * time;
        one.x -= (one.speed * gust * slant - one.vx * 2) * time;
        const top = surface(one.x);
        if (one.y > top - (1 - one.depth) * 2) {
          if (one.x > 0 && one.x < sky.wide) {
            poke(one.x, -7 - one.depth * 13, 1);
            if (one.depth > 0.45) {
              ring(one.x, top + any(2, 6), 6 + one.depth * 8, 0.5);
              spray(one.x, top - 1, 26, 52);
              spray(one.x, top - 1, 26, 52);
            }
          }
          if (sky.ending || drops.length > many()) drops.splice(n, 1);
          else drops[n] = send(false);
          continue;
        }
        sky.at(pen, one.x, one.y, slant);
        pen.globalAlpha = one.alpha;
        pen.drawImage(streak, -one.wide, -one.long, one.wide * 2, one.long);
      }
      const calm = Math.exp(-1.3 * time);
      for (let n = 0; n < water.length; n++) {
        const beside = ((water[n - 1] ?? water[n]) + (water[n + 1] ?? water[n])) / 2;
        speed[n] = (speed[n] + ((beside - water[n]) * 190 - water[n] * 5) * time) * calm;
      }
      for (let n = 0; n < water.length; n++) water[n] = between(-6, water[n] + speed[n] * time, 9);
      if (!sky.small) sail(time);

      pen.setTransform(sharp, 0, 0, sharp, 0, 0);
      pen.globalAlpha = 1;
      const fillWave = (top: (x: number) => number, fill: string | CanvasGradient) => {
        pen.beginPath();
        pen.moveTo(0, sky.high + 2);
        for (let x = 0; x <= sky.wide + COLUMN; x += COLUMN) pen.lineTo(x, top(x));
        pen.lineTo(sky.wide + COLUMN, sky.high + 2);
        pen.closePath();
        pen.fillStyle = fill;
        pen.fill();
      };
      fillWave((x) => sky.high - level - 3.5 - Math.sin(x / 74 - age * 0.55 + 2) * 2.6, look.back);
      if (!sky.small && boat.wait <= 0) drawBoat(pen);
      pen.setTransform(sharp, 0, 0, sharp, 0, 0);
      const fill = pen.createLinearGradient(0, sky.high - level - 4, 0, sky.high);
      fill.addColorStop(0, look.water[0]);
      fill.addColorStop(1, look.water[1]);
      fillWave(surface, fill);
      pen.beginPath();
      for (let x = 0; x <= sky.wide + COLUMN; x += COLUMN) pen.lineTo(x, surface(x));
      pen.strokeStyle = look.edge;
      pen.lineWidth = 0.8;
      pen.stroke();

      for (let n = rings.length - 1; n >= 0; n--) {
        const one = rings[n];
        if (one.wait > 0) {
          one.wait -= time;
          continue;
        }
        const isLarge = one.most > 20;
        one.age += time * (isLarge ? 0.8 : 1.5);
        if (one.age >= 1) {
          rings.splice(n, 1);
          continue;
        }
        const reach = one.most * (1 - (1 - one.age) ** 2);
        pen.beginPath();
        pen.ellipse(one.x, one.y, reach, reach * (isLarge ? 0.42 : 0.24), 0, 0, TURN);
        pen.strokeStyle = `rgba(${look.ring},${one.alpha * (1 - one.age)})`;
        pen.lineWidth = 1;
        pen.stroke();
      }
      for (let n = splash.length - 1; n >= 0; n--) {
        const one = splash[n];
        one.vy += 190 * time;
        one.x += one.vx * time;
        one.y += one.vy * time;
        one.life -= time * 2;
        if (one.life <= 0) {
          splash.splice(n, 1);
          continue;
        }
        pen.globalAlpha = Math.min(1, one.life) * 0.7;
        sky.put(pen, bead, one.x, one.y, 3.4, 0);
      }
      return drops.length > 0 || endedFor < 8;
    },
    moved(x, y, dx) {
      if (y > sky.high - level - 12 && Math.abs(dx) > 1) poke(x, between(-34, -Math.abs(dx) * 3, -6), 3);
    },
    pressed(x, y) {
      if (y > sky.high - level - 16) {
        poke(x, -95, 4);
        for (let n = 0; n < 9; n++) spray(x, sky.high - level, 60, 110, 1.3);
      } else {
        ring(x, y, 26, 0.55);
        ring(x, y, 40, 0.34, 0.16);
      }
    },
  };
}
