"use client";
import { usePathname } from "next/navigation";
import React from "react";
import Snow from "../snow/Snow";
import { useShared } from "./OrderingProvider";

// Staff switch it on and off on their Ordering page. It piles up on the tabs and slides off over them, behind
// the cart button, and never in the cart, where a guest reads the total.
export default function GuestSnow() {
  const { menu } = useShared();
  const path = usePathname();
  const shown = path === "/cart" ? "hidden" : "";
  return (
    <Snow
      on={menu?.snow === true}
      page={path}
      highest={26}
      layer={`z-[25] ${shown}`}
      className="inset-x-0 bottom-16 top-[20%]"
      apron={{ layer: `z-[45] ${shown}`, className: "inset-x-0 bottom-0 h-16" }}
    />
  );
}
