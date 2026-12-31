"use client";
// The offers the guest can still use, one after the other.
import { LocalOffer } from "@mui/icons-material";
import React, { useEffect, useRef, useState } from "react";
import { MenuOffer } from "@/lib/ordering";

const STAYS = 4000; // milliseconds, long enough to read one

// Moves on by itself and can be swiped. It stands still with one offer, under a finger or the mouse,
// and for people who asked their phone for less motion. "small" is the line at the foot of the snack card.
export function Offers({ offers, small }: { offers: MenuOffer[]; small?: boolean }) {
  const row = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);
  const [held, setHeld] = useState(false);

  useEffect(() => {
    if (offers.length < 2 || held || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const next = setInterval(() => {
      const { current } = row;
      current?.scrollTo({ left: ((at + 1) % offers.length) * current.clientWidth, behavior: "smooth" });
    }, STAYS);
    return () => clearInterval(next);
  }, [offers.length, held, at]);

  const mouse = (over: boolean) => (event: React.PointerEvent) => event.pointerType === "mouse" && setHeld(over);
  return (
    <div
      role="group"
      aria-label="Offers"
      onTouchStart={() => setHeld(true)}
      onTouchEnd={() => setHeld(false)}
      onTouchCancel={() => setHeld(false)}
      onPointerEnter={mouse(true)}
      onPointerLeave={mouse(false)}
      className={small ? "border-t border-dashed border-offer pt-2.5" : "rounded-2xl border border-offer bg-red-50"}
    >
      <div
        ref={row}
        onScroll={({ currentTarget: { scrollLeft, clientWidth } }) => setAt(Math.round(scrollLeft / clientWidth))}
        className="hide-scrollbar flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain"
      >
        {offers.map(({ id, title, text }) => (
          <div key={id} className={`flex w-full shrink-0 snap-center snap-always items-center ${small ? "gap-2 px-0.5" : "gap-3 px-3.5 py-[11px]"}`}>
            <LocalOffer className="text-red-600" sx={small ? { fontSize: 18 } : undefined} />
            <div className={`min-w-0 flex-1 ${small ? "flex flex-wrap gap-x-1.5 text-[13px] leading-[18px]" : ""}`}>
              <div className={small ? "font-bold" : "text-[15px] font-bold leading-5"}>{title}</div>
              {text && <div className="text-[13px] leading-[18px] text-gray-600">{text}</div>}
            </div>
          </div>
        ))}
      </div>
      {offers.length > 1 && (
        <div aria-hidden className={`flex justify-center gap-1 ${small ? "pt-1.5" : "-mt-1 pb-[7px]"}`}>
          {offers.map(({ id }, n) => (
            <span key={id} className={`h-1 rounded-full bg-red-600 transition-all ${n === at ? "w-3.5" : "w-1 opacity-40"}`} />
          ))}
        </div>
      )}
    </div>
  );
}
