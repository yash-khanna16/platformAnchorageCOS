"use client";
import React from "react";
import { ThemeProvider as JoyProvider, THEME_ID as JOY } from "@mui/joy/styles";
import { experimental_extendTheme as extendTheme, ThemeProvider as MaterialProvider } from "@mui/material/styles";

// Joy (buttons, forms, popups) already reads its colours from CSS variables. Material (tables and
// small parts) has fixed colours unless it is given a theme like this one. Nothing sets the
// variables in light mode, so both fall back to their own light colours and look as they always
// did; library-dark.css sets them in dark mode.
//
// Material's theme goes in as it is, without its own id, because the tables look for it there.
// Joy then needs an entry of its own, or it would read Material's.
const { colorSchemes, vars, ...rest } = extendTheme();
const material = {
  ...rest,
  vars: { ...vars, overlays: [] }, // no grey layer over menus and sheets: they get our own colour
  colorSchemes,
  ...colorSchemes.light,
  // Some parts (the search field of "Manage columns") ask the theme how to recognise dark mode.
  getColorSchemeSelector: (scheme: string) => `[data-theme="${scheme}"] &`,
};
const joy = { [JOY]: {} };

export default function LibraryColours({ children }: { children: React.ReactNode }) {
  return (
    <MaterialProvider theme={material}>
      <JoyProvider theme={joy}>{children}</JoyProvider>
    </MaterialProvider>
  );
}
