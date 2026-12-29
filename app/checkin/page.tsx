"use client";
// Online check-in in three steps: the room, the name, then the email and photos of an ID.
//
// The code at the front desk opens this page, on every phone. On the guest's own the menu opens by
// itself afterwards. On the front desk's the first step is back, ready for the next guest.
import { useRouter } from "next/navigation";
import React, { useEffect, useRef, useState } from "react";
import { ask, Person, Refused } from "@/lib/ordering";
import { countCheckIn, forgetGuest, isForManyRooms, isFrontDesk, isShared, readTab, writeTab } from "@/lib/phone";
import { track } from "@/lib/track";
import { Good, Pill, TopBar } from "../(navbar)/parts";
import IdStep from "./IdStep";
import NameStep from "./NameStep";
import { Steps } from "./parts";
import RoomStep from "./RoomStep";

// A check-in page that somebody opened before this version goes on with the old steps until it is
// loaded again. It needs these, and app/api/checkin-photo. All of it can go after some days, together
// with the server's checkinGuest and fetchCheckInByBoom.
import "../actions/api";
import "../actions/uploadDocument";

export type Side = "front" | "back";
export type Entered = {
  email: string; // what the guest typed, not the one we know
  kind: string | null;
  photos: Partial<Record<Side, string>>; // their names in the storage
};
type Progress = { step: number; room: string; people: Person[]; person: Person | null; entered: Entered };
const NOTHING: Entered = { email: "", kind: null, photos: {} };
const START: Progress = { step: 1, room: "", people: [], person: null, entered: NOTHING };

const SAVED = "check-in";
const stepInHistory = () => window.history.state?.step ?? 1;

export default function CheckIn() {
  const router = useRouter();
  const [own, setOwn] = useState<boolean | null>(null); // the guest's own phone, or the front desk's
  const [progress, setProgress] = useState(START);
  const [notice, setNotice] = useState("");
  const [lastIn, setLastIn] = useState<{ name: string; room: string } | null>(null);
  const rewinding = useRef(false);
  const signingOut = useRef<AbortController>();
  const { room, people, person, entered } = progress;
  const step = person ? progress.step : Math.min(progress.step, people.length ? 2 : 1);
  const alone = own === true && !isShared(); // nobody else checked in on this phone just before

  useEffect(() => {
    setOwn(!isFrontDesk());

    // Some phones load the page again after the camera. Then the guest goes on where they were.
    // A button in the app brings the room.
    const saved = stepInHistory() > 1 ? readTab<Progress>(SAVED) : null;
    const known = new URLSearchParams(window.location.search).get("room") ?? "";
    setProgress((now) => (saved ? { ...saved, step: stepInHistory() } : { ...now, room: now.room || known }));

    // The phone's own Back button goes one step back, like the arrow on top.
    const back = () => {
      if (!rewinding.current) setProgress((now) => ({ ...now, step: stepInHistory() }));
    };
    window.addEventListener("popstate", back);
    return () => window.removeEventListener("popstate", back);
  }, []);

  useEffect(() => {
    if (own !== null) writeTab(SAVED, progress);
  }, [own, progress]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [step]);
  useEffect(() => {
    if (step === 3 && own) router.prefetch(`/home?room=${encodeURIComponent(room)}`); // the menu opens at once
  }, [step, own, room, router]);

  useEffect(() => {
    if (!lastIn) return;
    const timer = setTimeout(() => setLastIn(null), 60_000);
    return () => clearTimeout(timer);
  }, [lastIn]);

  function goOn(to: number, more: Partial<Progress>) {
    window.history.pushState({ ...window.history.state, step: to }, "");
    setProgress((now) => ({ ...now, ...more, step: to }));
  }

  // To the first step in the browser's history, so that Back does not lead into the others again.
  async function rewind() {
    const steps = stepInHistory() - 1;
    if (steps === 0) return;
    rewinding.current = true;
    await new Promise<unknown>((done) => {
      window.addEventListener("popstate", done, { once: true });
      setTimeout(done, 1000);
      window.history.go(-steps);
    });
    rewinding.current = false;
  }

  async function startAgain() {
    await rewind();
    setProgress({ ...START, room });
    setNotice(`${person?.name} is not waiting to check in any more. Ask the front desk.`);
    track.checkInFailed("Not waiting any more");
  }

  // Whoever is still signed in on this phone. The check-in has the last word: an answer that comes
  // after it on a slow line would sign the new guest out again, so finish() breaks it off.
  function signOut() {
    signingOut.current?.abort();
    signingOut.current = new AbortController();
    fetch("/api/ordering/forget", { method: "POST", signal: signingOut.current.signal }).catch(console.log);
  }

  async function finish() {
    signingOut.current?.abort();
    const { front, back } = entered.photos;
    const answer = await ask<{ ok: true } | Refused>(room, "checkin", {
      person: person?.id,
      front,
      back,
      email: entered.email.trim(),
      signIn: alone,
    });
    if (!answer.ok) return startAgain();

    forgetGuest({ cart: !alone });
    countCheckIn(room);
    track.checkedIn();
    await rewind();
    if (isFrontDesk() || isForManyRooms()) {
      setOwn(!isFrontDesk());
      setProgress(START);
      setLastIn({ name: person?.name ?? "", room });
    } else {
      writeTab(SAVED, null);
      writeTab("checked-in", room); // for the green line above the menu
      router.replace(`/home?room=${encodeURIComponent(room)}`);
    }
  }

  const back = step > 1 ? () => window.history.back() : undefined;
  const pill = step > 1 ? <Pill>Room: {room}</Pill> : own === false ? <Pill grey>Front desk</Pill> : null;

  return (
    <div className="min-h-screen font-montserrat text-gray-800">
      {lastIn && <Good title={`${lastIn.name} is checked in`}>Room {lastIn.room}</Good>}
      <TopBar title="Check in" back={back} pill={pill} />
      <main className="mx-auto max-w-xl">
        <Steps now={step} />
        {step === 1 && (
          <RoomStep
            own={own === true}
            room={room}
            notice={notice}
            onType={(typed) => {
              setNotice("");
              setLastIn(null);
              setProgress((now) => ({ ...now, room: typed }));
            }}
            onFound={(found) => {
              track.checkInStep("room");
              goOn(2, { room: room.trim(), people: found });
            }}
          />
        )}
        {step === 2 && (
          <NameStep
            people={people}
            onPick={(picked) => {
              signOut();
              track.checkInStep("name");
              goOn(3, { person: picked, entered: picked.id === person?.id ? entered : NOTHING });
            }}
          />
        )}
        {step === 3 && person && (
          <IdStep
            own={alone}
            room={room}
            person={person}
            entered={entered}
            onChange={(work) => setProgress((now) => ({ ...now, entered: work(now.entered) }))}
            onGone={startAgain}
            onFinish={finish}
          />
        )}
      </main>
    </div>
  );
}
