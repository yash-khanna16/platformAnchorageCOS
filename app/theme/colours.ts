// The dark look, in one place.
//
// Light mode keeps every colour the app always had, so this file only says what those colours
// turn into in dark mode. It is split by use, because the same colour can need opposite answers:
// `bg-white` is a card and turns dark, `text-white` sits on a red button and stays white.
//
// tailwind.config.ts reads this list and lets the classes follow it. A screen that uses the
// classes below is right in both looks without any extra work.

export const page = "#0d1117"; // behind everything
export const surface = "#161b22"; // cards, bars, sheets, forms
export const ink = "#e6edf3"; // main text

// Tailwind's own colours: what each becomes in dark mode.
export const dark = {
  backgroundColor: {
    white: surface,
    gray: { 50: "#1a2029", 100: "#212833", 200: "#2f3844", 300: "#3d4756", 400: "#5c6673" },
    slate: { 50: "#1a2029", 100: "#212833", 200: "#2f3844" },
    red: { 50: "#2d1a1d", 100: "#3b2024", 500: "#dc2626", 600: "#dc2626", 700: "#b91c1c" },
    orange: { 50: "#2a1c14" },
    amber: { 800: "#e3b341" },
    yellow: { 50: "#2a2110" },
    green: { 50: "#13261b", 100: "#183324", 600: "#1c7c3a", 700: "#1c7c3a" },
    purple: { 200: "#2a1d3d" },
  },
  textColor: {
    black: ink,
    gray: { 400: "#8b96a3", 500: "#98a4b0", 600: "#aeb9c4", 700: "#c6d0d9", 800: ink, 900: ink },
    slate: { 400: "#8b96a3", 500: "#98a4b0", 600: "#aeb9c4", 700: "#c6d0d9", 800: ink, 900: ink },
    red: { 400: "#f87171", 500: "#f87171", 600: "#f87171", 700: "#fa8f8f", 900: "#fcb1b1" },
    amber: { 800: "#e3b341" },
    green: { 500: "#46c263", 600: "#46c263", 700: "#46c263" },
    blue: { 500: "#6cb0ff" },
    purple: { 600: "#c4a4ff" },
  },
  borderColor: {
    white: surface,
    gray: { 200: "#2b333f", 300: "#3d4756", 400: "#6b7684", 500: "#6b7684" },
    slate: { 300: "#3d4756" },
    red: { 400: "#d25757", 500: "#d25757", 600: "#d25757", 700: "#d25757" },
    purple: { 200: "#4b3a6b" },
  },
};

// Colours of our own: [light, dark].
export const own = {
  backgroundColor: {
    page: ["#ffffff", page],
    shell: ["#f5f6fb", page], // behind cards: cart, order, my stay
    notice: ["#fff7e6", "#2a2110"], // sold out, buffet hours
    paper: ["#ffffff", "#ffffff"], // stays white: behind a QR code, the knob of a switch, on the green page
    "close-hover": ["#f3eded", "#2a323e"],
  },
  textColor: {
    nav: ["#5f6368", "#98a4b0"],
    ink: ["#141414", ink],
    "star-off": ["#dbdbdb", "#5c6673"],
    "star-on": ["#b45309", "#e3b341"], // the stars of an order
    nonveg: ["#7c2d12", "#f0a58a"],
    "on-amber": ["#ffffff", "#2a2110"], // on amber-800, which is light in the dark
    "paper-ink": ["#1f2937", "#1f2937"], // on "paper", which stays white
    "paper-green": ["#15803d", "#15803d"],
    "paper-red": ["#dc2626", "#dc2626"],
    "paper-chai": ["#92400e", "#92400e"],
  },
  borderColor: {
    offer: ["#f5b5b5", "#6b3338"],
    notice: ["#f2d9a8", "#5c4718"],
  },
};
