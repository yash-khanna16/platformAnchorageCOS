"use client";
import { usePathname } from "next/navigation";
import React from "react";
import { seasonOf } from "../weather/seasons";
import Weather from "../weather/Weather";
import { useShared } from "./OrderingProvider";

// Staff choose it on their Ordering page. It lies on the tabs, and snow slides off over them, behind
// the cart button, and never in the cart, where a guest reads the total.
export default function GuestWeather() {
  const { menu } = useShared();
  const path = usePathname();
  const shown = path === "/cart" ? "hidden" : "";
  return (
    <Weather
      season={seasonOf(menu)}
      page={path}
      highest={26}
      layer={`z-[31] ${shown}`}
      className="inset-x-0 bottom-16 top-[20%]"
      apron={{ layer: `z-[45] ${shown}`, className: "inset-x-0 bottom-0 h-16" }}
    />
  );
}
