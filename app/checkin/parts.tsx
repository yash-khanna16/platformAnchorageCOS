// The building blocks of the check-in and of the meals.
import { Lock } from "@mui/icons-material";
import React, { useEffect, useRef } from "react";
import { Failure } from "../(navbar)/parts";

// `here` moves a screen reader along to the next step.
export function Title({ here, children }: { here?: boolean; children: React.ReactNode }) {
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (here) title.current?.focus({ preventScroll: true });
  }, [here]);
  return <h2 ref={title} tabIndex={-1} className="break-words text-2xl font-bold leading-[30px] outline-none [text-wrap:balance]">{children}</h2>;
}

export const Say = ({ children }: { children: React.ReactNode }) => <p className="text-base leading-6 text-gray-600 [text-wrap:balance]">{children}</p>;
export const Middle = ({ children }: { children: React.ReactNode }) => (
  <div className="flex flex-col items-center gap-3 px-8 pb-6 pt-[84px] text-center">{children}</div>
);

export const Help = ({ children }: { children: React.ReactNode }) => <p className="text-sm leading-5 text-gray-600">{children}</p>;
export const Problem = ({ children }: { children: React.ReactNode }) => <p role="alert" className="break-words text-sm font-semibold leading-5 text-red-700">{children}</p>;

export const Stored = () => (
  <p className="-mx-2 flex items-center justify-center gap-1.5 text-[13px] leading-[18px] text-gray-600 [text-wrap:balance]">
    <Lock sx={{ fontSize: 16 }} />
    Stored securely, deleted 15 days after your stay
  </p>
);

export const NotMarked = () => (
  <Failure title="Not marked yet">
    {navigator.onLine ? "That did not work." : "No internet."} Try again, or tell the staff your room and name.
  </Failure>
);

// Where the word stands beside it, a dot is enough. `alone` it also has a shape and a name.
export const PlateMark = ({ size, className, alone }: { size: number; className: string; alone?: "Veg" | "Non-veg" }) => (
  <svg {...(alone ? { role: "img", "aria-label": alone } : { "aria-hidden": true })} viewBox="0 0 16 16" width={size} height={size} fill="currentColor" className={`shrink-0 ${className}`}>
    <rect x="1" y="1" width="14" height="14" rx="2" fill="none" stroke="currentColor" strokeWidth="1.6" />
    {alone === "Non-veg" ? <path d="M8 4.2 12 11.4H4z" /> : <circle cx="8" cy="8" r="3.4" />}
  </svg>
);

export const Steps = ({ now }: { now: number }) => (
  <div className="px-5 pt-4">
    <div aria-hidden="true" className="grid grid-cols-3 gap-1.5">
      {[1, 2, 3].map((step) => <span key={step} className={`h-1.5 rounded-full ${step <= now ? "bg-red-600" : "bg-gray-200"}`} />)}
    </div>
    <div className="mt-2 text-[13px] font-semibold leading-[18px] text-gray-600">Step {now} of 3</div>
  </div>
);

export const field = (bad: boolean) =>
  `mt-2 block w-full rounded-[14px] bg-white text-gray-800 outline-none placeholder:text-gray-500 ${bad ? "border-2 border-red-600" : "border border-gray-500 focus:border-2"}`;
