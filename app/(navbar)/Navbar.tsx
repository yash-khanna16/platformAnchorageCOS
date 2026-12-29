"use client";
import { Fastfood, ReceiptLong } from "@mui/icons-material";
import Link from "next/link";
import { usePathname } from "next/navigation";
import React from "react";
import Essentials from "../assets/essentials";
import Schedule from "../assets/schedule";
import { useShared } from "./OrderingProvider";

const tabs = [
  { title: "Food", path: "/home", icon: <Fastfood sx={{ fontSize: 20 }} /> },
  { title: "Essentials", path: "/essentials", icon: <Essentials /> },
  { title: "My stay", path: "/stay", icon: <Schedule /> },
  { title: "Orders", path: "/orders", icon: <ReceiptLong sx={{ fontSize: 20 }} /> },
];

export default function Navbar() {
  const path = usePathname();
  const { link } = useShared();
  if (path === "/cart") return null; // the order button is there

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-gray-200 bg-white font-montserrat">
      <div className="mx-auto flex h-16 max-w-xl">
        {tabs.map((tab) => {
          const here = path === tab.path;
          return (
            <Link
              key={tab.path}
              href={link(tab.path)}
              aria-current={here ? "page" : undefined}
              className={`relative flex flex-1 flex-col items-center justify-center gap-1 text-xs font-semibold ${here ? "text-red-600" : "text-nav"}`}
            >
              {here && <span className="absolute top-0 h-1 w-[68px] rounded-b bg-red-600" />}
              <span className="flex h-5 items-center">{tab.icon}</span>
              {tab.title}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
