"use client";
// Behind the personal link of a message. On the way it is the check-in, and once the guest has arrived
// it goes on to the stay. The room can still change on the way, so nothing here names it.
import { CheckCircle, LinkOff } from "@mui/icons-material";
import { CircularProgress } from "@mui/joy";
import { useRouter } from "next/navigation";
import React, { useCallback, useEffect, useState } from "react";
import { ask } from "@/lib/ordering";
import { isFrontDesk } from "@/lib/phone";
import { Button, CallButton, DidNotLoad, Pill, TopBar } from "../(navbar)/parts";
import { Row } from "../checkin/NameStep";
import { Middle, Say, Title } from "../checkin/parts";
import Photos from "./Photos";

// `photos` are the names of front and back when the guest has sent them in the chat.
export type Traveller = { id: string; name: string; first: string | null; done: boolean; photos: string[] };
export type Opened = { ok: false } | { ok: true; room: string } | { ok: true; people: Traveller[] };

type Props = {
  code: string;
  start: Opened | null; // null when the server could not be asked
  hello: string; // "Good afternoon"
  to: { to?: unknown; snack?: unknown; free?: unknown }; // where to go once the guest has arrived
};

// What a message can lead to, see `to` above. Anything else is the stay.
const PAGES: Record<string, string | undefined> = { menu: "home", services: "services", cart: "cart" };

export default function Arrive({ code, start, hello, to }: Props) {
  const router = useRouter();
  const [opened, setOpened] = useState(start);
  const [picked, setPicked] = useState(""); // who checks in, when the link is for more than one
  const [failed, setFailed] = useState(start === null);

  const people = opened?.ok && "people" in opened ? opened.people : [];
  const person = people.length === 1 ? people[0] : people.find((one) => one.id === picked);
  const waiting = people.filter((one) => !one.done);
  const room = opened?.ok && "room" in opened ? opened.room : null;
  const done = person ? person.done : people.length > 0 && waiting.length === 0;

  // Asks the server how far the guest is by now. The answer signs the guest in once they have arrived.
  const look = useCallback(async () => {
    setFailed(false);
    try {
      setOpened(await ask<Opened>("", "link", { code }));
    } catch (error) {
      console.log(error);
      setFailed(true);
    }
  }, [code]);

  // The guest has arrived. On the front desk's phone nobody may stay signed in, so there it goes on without.
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    if (room === null) return;
    if (!signedIn && !isFrontDesk()) {
      setSignedIn(true);
      look();
      return;
    }
    const page = PAGES[String(to.to)] ?? "stay";
    const more = Object.entries({ snack: to.snack, free: to.free }).filter((one): one is [string, string] => typeof one[1] === "string");
    router.replace(`/${page}?${new URLSearchParams([["room", room], ...more])}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opened]);

  // Whoever comes back to the open page may have their room by now.
  useEffect(() => {
    if (!done || isFrontDesk()) return;
    const back = () => {
      if (!document.hidden) ask<Opened>("", "link", { code }).then(setOpened).catch(console.log);
    };
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, [done, code]);

  const view = failed ? "failed" : !opened?.ok ? "over" : room !== null ? "arrived" : done ? "done" : person?.id ?? "who";
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [view]);

  return (
    <div className="flex min-h-screen min-h-dvh flex-col font-montserrat text-gray-800">
      <TopBar
        title={room !== null ? "My stay" : "Check in"}
        pill={people.length > 0 ? <Pill>On the way</Pill> : null}
        back={people.length > 1 && person && waiting.length > 0 ? () => setPicked("") : undefined}
      />
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col">
        {view === "failed" ? (
          <DidNotLoad what="This page" again={look} />
        ) : view === "over" ? (
          <Middle>
            <LinkOff sx={{ fontSize: 48 }} className="text-gray-600" />
            <Title>This link no longer works</Title>
            <Say>It ends with your stay. Are you still on the way to us? Please call the front desk.</Say>
            <CallButton />
          </Middle>
        ) : view === "arrived" ? (
          <div role="status" aria-label="Loading" className="flex justify-center pt-28">
            <CircularProgress />
          </div>
        ) : view === "done" ? (
          <div className="flex flex-col items-center gap-3.5 px-5 pb-[34px] pt-14 text-center">
            <CheckCircle sx={{ fontSize: 92 }} className="text-green-700" />
            <Title here>You&apos;re checked in</Title>
            <Say>We give you your room at the front desk.</Say>
            {waiting.map((one) => (
              <Button key={one.id} look="line" className="mt-3" onClick={() => setPicked(one.id)}>Check in {one.name}</Button>
            ))}
          </div>
        ) : person ? (
          <Photos
            key={person.id}
            code={code}
            person={person}
            hello={hello}
            onGone={look}
            onDone={() => {
              setPicked(person.id);
              setOpened({ ok: true, people: people.map((one) => (one.id === person.id ? { ...one, done: true } : one)) });
            }}
          />
        ) : (
          <div className="flex flex-col gap-3.5 px-5 pt-[22px]">
            <Title here>Who is checking in?</Title>
            {people.map((one) => (
              <Row key={one.id} name={one.name} came={one.done} under={one.done ? "Checked in" : undefined} onClick={() => setPicked(one.id)} />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
