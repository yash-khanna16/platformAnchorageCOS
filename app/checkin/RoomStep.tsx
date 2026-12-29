import { useRouter } from "next/navigation";
import React, { useEffect, useRef, useState } from "react";
import { Button } from "../(navbar)/parts";
import { ask, Person } from "@/lib/ordering";
import { track } from "@/lib/track";
import { field, Help, Problem, Title } from "./parts";

type Props = {
  own: boolean;
  room: string;
  notice: string; // why the guest is back at the first step
  onType: (room: string) => void;
  onFound: (people: Person[]) => void;
};

export default function RoomStep({ own, room, notice, onType, onFound }: Props) {
  const router = useRouter();
  const [state, setState] = useState<"calm" | "busy" | "nobody" | "offline">("calm");
  const input = useRef<HTMLInputElement>(null);
  const bad = state === "nobody";

  // A number typed while the page was still loading would be lost.
  useEffect(() => {
    if (input.current && input.current.value !== room) onType(input.current.value);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function next(event: React.FormEvent) {
    event.preventDefault();
    if (!room.trim() || state === "busy") return;
    setState("busy");
    try {
      const { people } = await ask<{ people: Person[] }>(room.trim(), "checkin");
      if (people.length) return onFound(people);
      setState("nobody");
      track.checkInFailed("Nobody waits in this room");
    } catch (error) {
      console.log(error);
      setState("offline");
      track.checkInFailed("Room not looked up");
    }
  }

  return (
    <form noValidate onSubmit={next} className="flex flex-col gap-4 px-5 pt-[18px]">
      <Title>Welcome to Anchorage!</Title>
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
          <Problem>Nobody is waiting to check in to room {room.trim()}.</Problem>
          <Help>Check the number, or ask the front desk.</Help>
        </div>
      ) : state === "offline" ? (
        <Problem>That did not work. Check your internet and try again.</Problem>
      ) : notice ? (
        <Problem>{notice}</Problem>
      ) : (
        <Help>Don&apos;t know it? Ask the front desk.</Help>
      )}
      <Button type="submit" busy={state === "busy"} disabled={!room.trim()}>{state === "nobody" || state === "offline" ? "Try again" : "Next"}</Button>
      {own && (state === "nobody" || notice) && (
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
