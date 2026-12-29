"use client";
import React, { useEffect, useRef } from "react";
import type { Snowfall } from "./fall";

const QUIET_START = 1200; // ms, the page itself comes first

type Props = {
  on: boolean;
  page: string; // it snows again on every new page
  highest: number; // px, of the snow at the bottom
  className: string; // where it falls
  apron?: string; // where a bar lies below the pile, for what slides off
};

// Lies over the page and lets every tap through. Without it nothing is missing: if its file can't
// be loaded, or the device asks for less motion, the page is as always.
export default function Snow({ on, page, highest, className, apron }: Props) {
  const place = useRef<HTMLDivElement>(null);
  const front = useRef<HTMLDivElement>(null);
  const fall = useRef<Snowfall | null>(null);

  useEffect(() => {
    if (!on || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let gone = false;
    const start = setTimeout(async () => {
      try {
        const { letItSnow } = await import("./fall");
        if (!gone && place.current) fall.current = letItSnow(place.current, highest, front.current);
      } catch (error) {
        console.log(error);
      }
    }, QUIET_START);
    const back = () => document.visibilityState === "visible" && fall.current?.again();
    document.addEventListener("visibilitychange", back);
    return () => {
      gone = true;
      clearTimeout(start);
      document.removeEventListener("visibilitychange", back);
      fall.current?.stop();
      fall.current = null;
    };
  }, [on, highest]);

  useEffect(() => fall.current?.again(), [page]);

  if (!on) return null;
  const shape = "pointer-events-none fixed overflow-hidden print:hidden";
  return (
    <>
      <div ref={place} aria-hidden="true" className={`${shape} ${className}`} />
      {apron && <div ref={front} aria-hidden="true" className={`${shape} ${apron}`} />}
    </>
  );
}
