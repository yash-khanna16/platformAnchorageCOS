"use client";
import { usePathname } from "next/navigation";
import React from "react";
import Snow from "../snow/Snow";
import { useShared } from "./OrderingProvider";

// Staff switch it on and off on their Ordering page. It gathers on top of the tabs, in the gap
// below the cart button, and never in the cart, where a guest reads the total.
export default function GuestSnow() {
  const { menu } = useShared();
  const path = usePathname();
  return <Snow on={menu?.snow === true} page={path} highest={10} className={`inset-x-0 bottom-16 top-0 z-[25] ${path === "/cart" ? "hidden" : ""}`} />;
}
