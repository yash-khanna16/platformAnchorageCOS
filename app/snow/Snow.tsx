"use client";
import React, { useEffect, useRef } from "react";
import { goesBelow, reachBelow } from "./below";
import type { Snowfall } from "./fall";
import { keepOff } from "./off";

const QUIET_START = 1200; // ms, the page itself comes first
const BEHIND_BUTTONS = 40; // px, the pile where it lies behind Safari's buttons, or little of it is seen

type Props = {
  on: boolean;
  page: string; // it snows again on every new page
  highest: number; // px, of the snow at the bottom
  layer: string; // how high it lies over the page
  className: string; // where it falls
  toTheEdge?: boolean; // nothing of ours is at the bottom, so it may lie behind Safari's buttons on an iPhone
  inside?: boolean; // in a menu, which it fills, instead of over the whole screen
  soon?: boolean; // no quiet start
  apron?: { layer: string; className: string }; // where a bar lies below the pile, for what slides off
};

// Safari colours the bars around the page like whatever is fixed at the top and bottom of the screen. If
// that is as large as the screen, or has no colour of its own, Safari keeps the colour it had before, so
// the bars stayed black after switching to light. Something clearly taller than the screen it leaves out,
// and looks at what lies below. So this reaches a quarter of a screen above the top. Inside it, the
// screen is the lower 80%.
//
// Safari also cuts off everything fixed at the edge of the page's area, above its own buttons. Only not
// inside another layer, and `will-change` makes one. Without that the pile hangs above the buttons.
const Tall = ({ layer, children }: { layer: string; children: React.ReactNode }) => (
  <div aria-hidden="true" className={`pointer-events-none absolute inset-x-0 top-0 h-0 will-change-[opacity] print:hidden ${layer}`}>
    <div className="pointer-events-none fixed inset-x-0 -top-1/4 bottom-0">{children}</div>
  </div>
);

// Lies over the page and lets every tap through. Without it nothing is missing: if its file can't
// be loaded, or the device asks for less motion, the page is as always.
export default function Snow({ on, page, highest, layer, className, toTheEdge, inside, soon, apron }: Props) {
  const place = useRef<HTMLDivElement>(null);
  const front = useRef<HTMLDivElement>(null);
  const fall = useRef<Snowfall | null>(null);

  useEffect(() => {
    if (!on || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let gone = false;
    const below = toTheEdge && goesBelow();
    const letGo = below && place.current ? reachBelow(place.current) : undefined;
    const letBack = place.current ? keepOff(place.current) : undefined;
    const start = setTimeout(async () => {
      try {
        const { letItSnow } = await import("./fall");
        if (!gone && place.current) fall.current = letItSnow(place.current, below ? BEHIND_BUTTONS : highest, front.current);
      } catch (error) {
        console.log(error);
      }
    }, soon ? 300 : QUIET_START);
    const back = () => document.visibilityState === "visible" && fall.current?.again();
    document.addEventListener("visibilitychange", back);
    return () => {
      gone = true;
      letGo?.();
      letBack?.();
      clearTimeout(start);
      document.removeEventListener("visibilitychange", back);
      fall.current?.stop();
      fall.current = null;
    };
  }, [on, highest, soon, toTheEdge]);

  useEffect(() => fall.current?.again(), [page]);

  if (!on) return null;
  if (inside) return <div ref={place} aria-hidden="true" className={`pointer-events-none absolute overflow-hidden print:hidden ${layer} ${className}`} />;
  return (
    <>
      <Tall layer={layer}>
        <div ref={place} className={`absolute overflow-hidden ${className}`} />
      </Tall>
      {apron && (
        <Tall layer={apron.layer}>
          <div ref={front} className={`absolute overflow-hidden ${apron.className}`} />
        </Tall>
      )}
    </>
  );
}
