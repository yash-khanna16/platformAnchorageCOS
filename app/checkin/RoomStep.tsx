import { useRouter } from "next/navigation";
import React, { useEffect, useRef, useState } from "react";
import { Button } from "../(navbar)/parts";
import { eatersOf, Eating, Meals } from "@/lib/meals";
import { ask, capital, HOUSE, Person } from "@/lib/ordering";
import { track } from "@/lib/track";
import { field, Help, Problem, Title } from "./parts";

type Found = { people: Person[]; eating: Eating | null };
type Props = {
  own: boolean;
  room: string;
  notice: string; // why the guest is back at the first step
  meals: Meals | null;
  start: boolean; // look the room up at once
  onType: (room: string) => void;
  onFound: (found: Found) => void;
};

export default function RoomStep({ own, room, notice, meals, start, onType, onFound }: Props) {
  const router = useRouter();
  const [state, setState] = useState<"calm" | "busy" | "nobody" | "offline">("calm");
  const [mealIsOn, setMealIsOn] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const bad = state === "nobody";

  // A number typed while the page was still loading would be lost.
  useEffect(() => {
    if (input.current && input.current.value !== room) onType(input.current.value);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (start) next();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [start]);

  async function next(event?: React.FormEvent) {
    event?.preventDefault();
    if (!room.trim() || state === "busy") return;
    setState("busy");
    try {
      const { people, eating } = await ask<Found>(room.trim(), "checkin");
      const found = { people, eating: own || people.length === 0 ? eating : null };
      if (people.length || eatersOf(people, found.eating).length) return onFound(found);
      setMealIsOn(found.eating !== null);
      setState("nobody");
      if (found.eating) track.mealFailed("Nobody stays in this room");
      else track.checkInFailed("Nobody waits in this room");
    } catch (error) {
      console.log(error);
      setState("offline");
      if (meals?.now) track.mealFailed("Room not looked up");
      else track.checkInFailed("Room not looked up");
    }
  }

  return (
    <form noValidate onSubmit={next} className="flex flex-col gap-4 px-5 pt-[18px]">
      <div className="flex flex-col gap-1.5">
        <Title>Welcome to {HOUSE}!</Title>
        {meals?.now && (
          <p className="flex items-center gap-2 text-sm font-semibold leading-5 text-amber-800">
            <span className="h-2 w-2 shrink-0 rounded-full bg-amber-800" />
            {capital(meals.now.meal)} buffet {meals.now.hours}
          </p>
        )}
      </div>
      <label className="block text-[15px] font-semibold leading-[22px] text-gray-600">
        Your room number
        <input
          ref={input}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          maxLength={40}
          value={room}
          aria-invalid={bad}
          onChange={(event) => {
            setState("calm");
            onType(event.target.value);
          }}
          className={`${field(bad)} h-16 px-[18px] text-[28px] font-bold`}
        />
      </label>
      {state === "nobody" ? (
        <div className="flex flex-col gap-0.5">
          <Problem>{mealIsOn ? "Nobody is staying in" : "Nobody is waiting to check in to"} room {room.trim()}.</Problem>
          <Help>Check the number, or ask the front desk.</Help>
        </div>
      ) : state === "offline" ? (
        <Problem>That did not work. Check your internet and try again.</Problem>
      ) : notice ? (
        <Problem>{notice}</Problem>
      ) : (
        <Help>Don&apos;t know it? Ask the front desk.</Help>
      )}
      {state === "nobody" && !mealIsOn && meals?.next && (
        <p className="rounded-2xl border border-notice bg-notice px-3.5 py-3 text-sm font-semibold leading-5">
          Here to eat? {capital(meals.next.meal)} starts at {meals.next.from}.
        </p>
      )}
      <Button type="submit" busy={state === "busy"} disabled={!room.trim()}>{state === "nobody" || state === "offline" ? "Try again" : "Next"}</Button>
      {own && !mealIsOn && (state === "nobody" || notice) && (
        <Button
          look="text"
          className="-mt-2 !px-0 text-[15px]"
          onClick={() => {
            track.tapped("menu button", "Check-in page");
            router.push(`/home?room=${encodeURIComponent(room.trim())}`);
          }}
        >
          Already checked in? See the menu
        </Button>
      )}
    </form>
  );
}
