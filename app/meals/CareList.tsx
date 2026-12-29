"use client";
// On a caretaker's phone at the buffet: who eats today, and a tick for guests without a phone.
import { AccessTime, Check, Restaurant, WifiOff } from "@mui/icons-material";
import React, { useEffect, useRef, useState } from "react";
import { Button, CallButton, Notice, TopBar } from "../(navbar)/parts";
import { Help, Middle, PlateMark, Say, Title } from "../checkin/parts";
import { capital } from "@/lib/ordering";
import DeadLink from "./DeadLink";
import { Eater, keepList, ListKeeper, MealList, Shown, Today } from "./keepList";

const MEALS = ["breakfast", "lunch", "dinner"];

// The meal that is on, or else the next one, or else the last one of the day.
const mealOfNow = ({ now, meals }: Today) =>
  now ?? (meals.find((one) => one.starts) ?? [...meals].reverse().find((one) => one.served) ?? meals[0]).meal;

export default function CareList({ date }: { date: string }) {
  const [{ today, offline, dead }, show] = useState<Shown>({ today: null, offline: false });
  const [picked, pick] = useState<{ meal: string; during: string | null } | null>(null);
  const keeper = useRef<ListKeeper>();

  useEffect(() => {
    const keep = keepList(show);
    keeper.current = keep;
    return keep.stop;
  }, []);

  if (dead) return <DeadLink />;
  // When the next meal begins, the page moves on to it.
  const chosen = today && (picked?.during === today.now ? picked.meal : mealOfNow(today));
  const list = today?.meals.find((one) => one.meal === chosen);

  return (
    <div className="min-h-screen font-montserrat text-gray-800">
      <TopBar title="Today's meals" pill={<span className="shrink-0 text-sm font-semibold leading-[18px] text-gray-600">{today?.date ?? date}</span>} />
      <main className="mx-auto max-w-xl">
        <div role="group" aria-label="Meal" className="flex gap-2 px-4 pb-1.5 pt-3.5">
          {MEALS.map((meal) => (
            <button
              key={meal}
              type="button"
              aria-pressed={meal === chosen}
              onClick={() => today && pick({ meal, during: today.now })}
              className={`h-11 flex-1 rounded-full border text-[15px] font-semibold ${meal === chosen ? "border-red-600 bg-red-50 text-red-700" : "border-gray-300 bg-white text-gray-600"}`}
            >
              {capital(meal)}
            </button>
          ))}
        </div>
        {list && offline && (
          <div className="mx-4 mb-1 mt-2">
            <Notice sign="offline" title="No internet. Keep ticking.">Your ticks stay on this phone and are sent when it&apos;s back.</Notice>
          </div>
        )}
        {list ? <Eaters list={list} onTick={(one) => keeper.current?.tick(list.meal, one)} /> : offline ? <NoList again={() => keeper.current?.tryAgain()} /> : <Loading />}
      </main>
    </div>
  );
}

const platesOf = (one: Eater) => one.veg + one.nonveg;
const line = "border-b border-gray-200 px-4";

function Eaters({ list: { meal, ready, starts, open, people }, onTick }: { list: MealList; onTick: (one: Eater) => void }) {
  if (!ready) {
    return (
      <Middle>
        <AccessTime sx={{ fontSize: 48 }} className="text-gray-600" />
        <Title>{capital(meal)} list isn&apos;t ready yet</Title>
        <Say>The front desk is still working on it.</Say>
      </Middle>
    );
  }
  if (people.length === 0) {
    return (
      <Middle>
        <Restaurant sx={{ fontSize: 48 }} className="text-gray-600" />
        <Title>Nobody has {meal} today</Title>
      </Middle>
    );
  }
  const sum = (count: (one: Eater) => number) => people.reduce((all, one) => all + count(one), 0);
  const all = sum(platesOf);
  const came = sum((one) => (one.came === null ? 0 : platesOf(one)));
  return (
    <>
      <div className={`flex min-h-11 items-center justify-between gap-3 text-base font-bold leading-[22px] ${line}`}>
        <h2>{starts && came === 0 ? `Starts at ${starts}` : open ? `${came} of ${all} came` : `${all} ${all === 1 ? "plate" : "plates"}`}</h2>
        <div className="flex gap-4 text-gray-600">
          <span className="flex items-center gap-1.5"><Veg size={16} />{sum((one) => one.veg)}</span>
          <span className="flex items-center gap-1.5"><NonVeg size={16} />{sum((one) => one.nonveg)}</span>
        </div>
      </div>
      {people.map((one) => <Row key={one.id} one={one} open={open} onTick={onTick} />)}
      <div className="px-4 pb-6 pt-[18px] text-center">
        <Help>Someone who isn&apos;t on the list?</Help>
        <CallButton />
      </div>
    </>
  );
}

const Veg = ({ size }: { size: number }) => <PlateMark alone="Veg" size={size} className="text-green-700" />;
const NonVeg = ({ size }: { size: number }) => <PlateMark alone="Non-veg" size={size} className="text-red-600" />;

function Row({ one, open, onTick }: { one: Eater; open: boolean; onTick: (one: Eater) => void }) {
  const came = one.came !== null;
  const waits = came && one.waits;
  const many = platesOf(one) > 1;
  const Tag = open ? "button" : "div";
  return (
    <Tag
      {...(open && { type: "button", "aria-pressed": came, onClick: () => onTick(one) })}
      className={`flex min-h-16 w-full items-center gap-3 py-2 text-left ${line} ${waits ? "bg-notice" : came ? "bg-green-50" : "bg-white"}`}
    >
      <span className={`shrink-0 break-words font-bold ${one.room.length > 4 ? "w-20 text-[15px] leading-5" : "w-11 text-[19px] leading-6"}`}>{one.room}</span>
      <span className="min-w-0 flex-1 break-words text-[17px] font-semibold leading-[23px]">
        {one.name}
        {came && <span className={`block text-sm leading-[18px] ${waits ? "text-amber-800" : "text-green-700"}`}>Came {one.came}{waits && ", not sent yet"}</span>}
      </span>
      <span className="flex shrink-0 items-center gap-[7px] text-[17px] font-bold leading-6">
        {one.veg > 0 && <>{many && one.veg}<Veg size={22} /></>}
        {one.nonveg > 0 && <>{many && one.nonveg}<NonVeg size={22} /></>}
      </span>
      {open && (
        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${waits ? "bg-amber-800 text-on-amber" : came ? "bg-green-700 text-white" : "border-2 border-gray-500"}`}>
          {came && <Check sx={{ fontSize: 22 }} />}
        </span>
      )}
    </Tag>
  );
}

const NoList = ({ again }: { again: () => void }) => (
  <Middle>
    <WifiOff sx={{ fontSize: 48 }} className="text-gray-600" />
    <Title>The list can&apos;t load</Title>
    <Say>No internet. Until it works, write room and name on paper.</Say>
    <div className="mt-3.5 w-full"><Button onClick={again}>Try again</Button></div>
  </Middle>
);

const Loading = () => (
  <div role="status" aria-label="Loading" className="animate-pulse">
    <div className={`flex min-h-11 items-center ${line}`}><div className="h-4 w-[130px] rounded-full bg-gray-200" /></div>
    {[120, 150, 104, 138, 96, 128, 146, 110, 134, 118].map((width, row) => (
      <div key={row} className={`flex min-h-16 items-center gap-3 ${line}`}>
        <div className="h-4 w-9 rounded-full bg-gray-200" />
        <div className="flex-1"><div className="h-4 rounded-full bg-gray-200" style={{ width }} /></div>
        <div className="h-8 w-8 rounded-full bg-gray-200" />
      </div>
    ))}
  </div>
);
