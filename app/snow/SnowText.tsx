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

// Snow on the lower edge of a bar. The bar has to be positioned, and keep 6 px free there.
export const SnowLedge = ({ className = "" }: { className?: string }) => (
  <canvas data-snow-ledge="" aria-hidden="true" className={`pointer-events-none absolute bottom-0 left-0 hidden h-2 w-full print:!hidden ${className}`} />
);
