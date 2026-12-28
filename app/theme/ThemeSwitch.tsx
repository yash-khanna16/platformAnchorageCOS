"use client";
import React from "react";
import { DarkMode, LightMode } from "@mui/icons-material";
import { setDark, useDark } from "./theme";

export default function ThemeSwitch() {
  const dark = useDark();
  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      aria-label="Dark mode"
      onClick={() => setDark(!dark)}
      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-gray-800"
    >
      {dark ? <LightMode /> : <DarkMode />}
    </button>
  );
}
