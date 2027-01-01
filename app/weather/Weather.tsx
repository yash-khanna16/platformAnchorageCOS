"use client";
import React, { useEffect, useRef } from "react";
import { goesBelow, reachBelow } from "./below";
import { keepOff } from "./off";
import type { Season } from "./seasons";

const QUIET_START = 1200; // ms, the page itself comes first
const AT_ONCE = 300; // ms
const BEHIND_BUTTONS = 40; // px, what lies at the bottom, where it lies behind Safari's buttons, or little of it is seen

type Props = {
  season: Season | null; // null: as always
  page: string; // it moves again on every new page
  highest: number; // px, of what lies at the bottom
  layer: string; // how high it lies over the page
  className: string; // where it is
  toTheEdge?: boolean; // nothing of ours is at the bottom, so it may lie behind Safari's buttons on an iPhone
  inside?: boolean; // in a menu, which it fills, instead of over the whole screen
  soon?: boolean; // no quiet start
  apron?: { layer: string; className: string }; // where a bar lies below the snow, for what slides off
};

// Safari colours the bars around the page like whatever is fixed at the top and bottom of the screen. If
// that is as large as the screen, or has no colour of its own, Safari keeps the colour it had before, so
// the bars stayed black after switching to light. Something clearly taller than the screen it leaves out,
// and looks at what lies below. So this reaches a quarter of a screen above the top. Inside it, the
// screen is the lower 80%.
//
// Safari also cuts off everything fixed at the edge of the page's area, above its own buttons. Only not
// inside another layer, and `will-change` makes one. Without that the snow hangs above the buttons.
const Tall = ({ layer, children }: { layer: string; children: React.ReactNode }) => (
  <div aria-hidden="true" className={`pointer-events-none absolute inset-x-0 top-0 h-0 will-change-[opacity] print:hidden ${layer}`}>
    <div className="pointer-events-none fixed inset-x-0 -top-1/4 bottom-0">{children}</div>
  </div>
);

type Moving = { again: () => void; stop: () => void };

// Lies over the page and lets every tap through. Without it nothing is missing: if its file can't
// be loaded, or the device asks for less motion, the page is as always.
export default function Weather({ season, page, highest, layer, className, toTheEdge, inside, soon, apron }: Props) {
  const place = useRef<HTMLDivElement>(null);
  const front = useRef<HTMLDivElement>(null);
  const corner = useRef<HTMLDivElement>(null);
  const moving = useRef<Moving | null>(null);
  const isLater = useRef(false); // another look on the same page, somebody is waiting to see it

  useEffect(() => {
    if (!season || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let gone = false;
    const below = toTheEdge && goesBelow();
    const letGo = below && place.current ? reachBelow(place.current) : undefined;
    const letBack = [place.current, corner.current].map((one) => one && keepOff(one));
    const start = setTimeout(async () => {
      try {
        const low = below ? BEHIND_BUTTONS : highest;
        if (season === "snow") {
          const { letItSnow } = await import("../snow/fall");
          if (!gone && place.current) moving.current = letItSnow(place.current, low, front.current);
        } else {
          const { startSeason } = await import("./sky");
          if (!gone && place.current) moving.current = startSeason(place.current, season, low, corner.current);
        }
      } catch (error) {
        console.log(error);
      }
    }, soon || isLater.current ? AT_ONCE : QUIET_START);
    isLater.current = true;
    const back = () => document.visibilityState === "visible" && moving.current?.again();
    document.addEventListener("visibilitychange", back);
    return () => {
      gone = true;
      letGo?.();
      letBack.forEach((stop) => stop?.());
      clearTimeout(start);
      document.removeEventListener("visibilitychange", back);
      moving.current?.stop();
      moving.current = null;
    };
  }, [season, highest, soon, toTheEdge]);

  useEffect(() => moving.current?.again(), [page]);

  if (!season) return null;
  if (inside) return <div ref={place} aria-hidden="true" className={`pointer-events-none absolute overflow-hidden print:hidden ${layer} ${className}`} />;
  return (
    <>
      <Tall layer={layer}>
        <div ref={place} className={`absolute overflow-hidden ${className}`} />
      </Tall>
      {/* The sun. Not inside a layer, so that it can colour the page, and it scrolls away with it. */}
      <div ref={corner} aria-hidden="true" className={`pointer-events-none absolute right-0 top-0 print:hidden ${layer}`} />
      {apron && (
        <Tall layer={apron.layer}>
          <div ref={front} className={`absolute overflow-hidden ${apron.className}`} />
        </Tall>
      )}
    </>
  );
}
