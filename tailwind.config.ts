import type { Config } from "tailwindcss";
import colors from "tailwindcss/colors";
import plugin from "tailwindcss/plugin";
import { dark, own } from "./app/theme/colours";

// Light and dark. Every colour in app/theme/colours.ts becomes a CSS variable with two values,
// and the classes use the variable. Light values of Tailwind's own colours are Tailwind's own.
const light: Record<string, string> = {};
const inDark: Record<string, string> = {};
const channels = (hex: string) => {
  const full = hex.length === 4 ? hex.replace(/[^#]/g, "$&$&") : hex;
  return [1, 3, 5].map((at) => parseInt(full.slice(at, at + 2), 16)).join(" ");
};
const add = (name: string, day: string, night: string) => {
  light[`--${name}`] = channels(day);
  inDark[`--${name}`] = channels(night);
  return `rgb(var(--${name}) / <alpha-value>)`;
};

type Use = keyof typeof dark & keyof typeof own;
const stock = colors as unknown as Record<string, string | Record<string, string>>;

function themed(use: Use) {
  const prefix = { backgroundColor: "bg", textColor: "text", borderColor: "border" }[use];
  const out: Record<string, any> = {};
  for (const [name, value] of Object.entries(dark[use] as Record<string, string | Record<string, string>>)) {
    out[name] =
      typeof value === "string"
        ? add(`${prefix}-${name}`, stock[name] as string, value)
        : Object.fromEntries(
            Object.entries(value).map(([shade, night]) => [
              shade,
              add(`${prefix}-${name}-${shade}`, (stock[name] as Record<string, string>)[shade], night),
            ])
          );
  }
  for (const [name, [day, night]] of Object.entries(own[use])) out[name] = add(`${prefix}-${name}`, day, night);
  return out;
}

const backgroundColor = themed("backgroundColor");
const textColor = themed("textColor");
const borderColor = themed("borderColor");

const config: Config = {
  darkMode: ["selector", '[data-theme="dark"]'],
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      backgroundImage: {
        "gradient-radial": "radial-gradient(var(--tw-gradient-stops))",
        "gradient-conic":
          "conic-gradient(from 180deg at 50% 50%, var(--tw-gradient-stops))",
      },
      fontFamily: {
        sans: ['Roboto', 'sans-serif'],
        montserrat: ['Montserrat', 'sans-serif']
      },
      backgroundColor,
      gradientColorStops: backgroundColor,
      textColor,
      fill: textColor,
      stroke: textColor,
      outlineColor: { slate: { 300: borderColor.slate[300], 800: textColor.slate[800] } },
      borderColor: { ...borderColor, DEFAULT: borderColor.gray[200] },
    },
  },
  plugins: [
    // Only on a screen: a printed page is always light.
    plugin(({ addBase }) => addBase({ ":root": light, "@media screen": { ':root[data-theme="dark"]': inDark } })),
  ],
};
export default config;
