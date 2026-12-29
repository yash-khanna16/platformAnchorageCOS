// The building blocks of the check-in.
import React, { useEffect, useRef } from "react";

// `here` moves a screen reader along to the next step.
export function Title({ here, children }: { here?: boolean; children: React.ReactNode }) {
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (here) title.current?.focus({ preventScroll: true });
  }, [here]);
  return <h2 ref={title} tabIndex={-1} className="break-words text-2xl font-bold leading-[30px] outline-none">{children}</h2>;
}

export const Help = ({ children }: { children: React.ReactNode }) => <p className="text-sm leading-5 text-gray-600">{children}</p>;
export const Problem = ({ children }: { children: React.ReactNode }) => <p role="alert" className="break-words text-sm font-semibold leading-5 text-red-700">{children}</p>;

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
