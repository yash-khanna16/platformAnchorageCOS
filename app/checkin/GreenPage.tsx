// The guest shows this at the counter. The seal turns and the clock runs, so that a photo of the
// page is easy to tell from the page.
import { Check } from "@mui/icons-material";
import { CircularProgress } from "@mui/joy";
import React, { useEffect, useRef, useState } from "react";
import type { View } from "@/lib/meals";
import { capital, timeWithSeconds } from "@/lib/ordering";
import { PlateMark } from "./parts";

const UNDO = 2 * 60 * 1000;
const OVER = 10 * 60 * 1000;

// A circle with 18 waves, drawn through the middle of each edge.
const WAVES = Array.from({ length: 36 }, (_, index) => {
  const [turn, far] = [(Math.PI * index) / 18, index % 2 ? 45.5 : 50];
  return [50 + far * Math.cos(turn), 50 + far * Math.sin(turn)];
});
const middle = (index: number) => {
  const [a, b] = [WAVES[(index + 35) % 36], WAVES[index % 36]];
  return `${((a[0] + b[0]) / 2).toFixed(2)} ${((a[1] + b[1]) / 2).toFixed(2)}`;
};
const EDGE = `M${middle(0)}${WAVES.map(([x, y], index) => `Q${x.toFixed(2)} ${y.toFixed(2)} ${middle(index + 1)}`).join("")}Z`;

// As big as the page has room for.
const Seal = () => (
  <div aria-hidden="true" className="relative mb-4 h-[104px] w-[104px] supports-[height:1dvh]:h-[clamp(72px,calc(100dvh_-_500px),148px)] supports-[height:1dvh]:w-[clamp(72px,calc(100dvh_-_500px),148px)]">
    <svg viewBox="0 0 100 100" className="block h-full w-full animate-[spin_24s_linear_infinite] motion-reduce:animate-none">
      <path d={EDGE} fill="currentColor" />
      <circle cx="50" cy="50" r="38.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeDasharray="3.2 2.84" className="text-paper-green" />
    </svg>
    <Check className="absolute inset-0 m-auto !h-[56%] !w-[56%] text-paper-green" />
  </div>
);

function Plates({ count, veg }: { count: number; veg: boolean }) {
  if (count === 0) return null;
  return (
    <span className="flex h-12 items-center gap-2.5 rounded-full bg-paper pl-4 pr-5 text-xl font-bold leading-[26px] text-paper-ink">
      <PlateMark size={24} className={veg ? "text-paper-green" : "text-paper-red"} />
      {count > 1 && `${count} `}
      {veg ? "Veg" : "Non-veg"}
    </span>
  );
}

type Props = {
  room: string;
  name: string;
  view: Extract<View, { name: "green" }>;
  onOther?: () => void; // when more people stay in this room
  onUndo: () => Promise<boolean>;
  onOver: () => void;
};

export default function GreenPage({ room, name, view, onOther, onUndo, onOver }: Props) {
  const [now, setNow] = useState(Date.now);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const title = useRef<HTMLHeadingElement>(null);
  const over = useRef(false);
  const age = now - view.since;

  useEffect(() => title.current?.focus({ preventScroll: true }), []);
  useEffect(() => {
    const timer = setTimeout(() => setNow(Date.now()), 1000 - (Date.now() % 1000));
    return () => clearTimeout(timer);
  }, [now]);

  // Not while the phone sleeps: it would have no internet to open the next page.
  useEffect(() => {
    if (age < OVER || over.current || document.hidden || !navigator.onLine) return;
    over.current = true;
    onOver();
  }, [age, onOver]);

  async function undo() {
    setBusy(true);
    setProblem("");
    try {
      if (!(await onUndo())) setProblem("Too late to undo. Ask the front desk.");
    } catch (error) {
      console.log(error);
      setProblem("That did not work. Try again.");
    }
    setBusy(false);
  }

  return (
    <main className="flex min-h-screen flex-col items-center bg-green-700 px-6 pb-6 text-center font-montserrat text-white supports-[height:1dvh]:min-h-dvh">
      <div role="status" className="flex w-full flex-1 flex-col items-center justify-center gap-1.5 py-4">
        <Seal />
        <h1 ref={title} tabIndex={-1} className="text-[44px] font-extrabold leading-[50px] outline-none">{capital(view.meal)}</h1>
        <p className="max-w-full break-words text-[26px] font-bold leading-[34px]">{name}</p>
        <p className="text-xl font-semibold leading-[26px]">Room {room}</p>
        <p className="mb-4 mt-3.5 flex flex-wrap justify-center gap-2">
          <Plates count={view.veg} veg />
          <Plates count={view.nonveg} veg={false} />
        </p>
        <p aria-hidden="true" className="text-4xl font-bold leading-[44px] tabular-nums">{timeWithSeconds(now)}</p>
        <p className="mt-1.5 text-base font-semibold leading-6">Show this at the counter</p>
      </div>
      <div className="flex w-full max-w-md flex-col gap-1.5">
        {problem && <p role="alert" className="pb-1 text-base font-semibold leading-6">{problem}</p>}
        {onOther && (
          <button type="button" onClick={onOther} className="flex min-h-[54px] w-full items-center justify-center rounded-full border border-current px-4 text-base font-bold">
            {`Someone else from room\u00a0${room}`}
          </button>
        )}
        {age < UNDO && (
          <button type="button" aria-busy={busy || undefined} disabled={busy} onClick={undo} className="flex min-h-11 w-full items-center justify-center gap-2 px-4 text-base font-bold">
            {busy && <CircularProgress size="sm" variant="plain" color="neutral" />}
            Undo
          </button>
        )}
      </div>
    </main>
  );
}
