import React from "react";

// A title that some of the snow settles on, see rest.ts. Only for a few large texts, never for
// prices, rooms, fields, buttons or anything that is read in a hurry. A new text starts without snow.
export default function SnowText({ children }: { children: string }) {
  return (
    <span data-snow-rest="" className="relative">
      {children}
      <canvas key={children} aria-hidden="true" className="pointer-events-none absolute left-0 top-0 hidden print:!hidden" />
    </span>
  );
}
