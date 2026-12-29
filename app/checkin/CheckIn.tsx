"use client";
// What the code at the front desk and at the buffet opens, on every phone. First the room number, and
// the people in that room decide what comes next.
//
// Check-in has three steps: the room, the name, then the email and photos of an ID. On the guest's
// own phone the menu opens by itself afterwards. On the front desk's phone the first step is back,
// ready for the next guest.
//
// During a meal a guest's own phone offers the meal as well: the name, then a green page to show at
// the counter. The front desk's phone does so when nobody in the room has to check in any more. A
// guest who checked in several colleagues on their own phone is taken for the desk.
import { useRouter } from "next/navigation";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Asked, Eater, eatersOf, Eating, Green, Kind, Meals, send, View, viewOf } from "@/lib/meals";
import { ask, capital, HOUSE, Person, Refused, time } from "@/lib/ordering";
import { countCheckIn, forgetGuest, isForManyRooms, isFrontDesk, isShared, readRoom, readTab, writeTab } from "@/lib/phone";
import { track } from "@/lib/track";
import { Good, Pill, TopBar } from "../(navbar)/parts";
import GreenPage from "./GreenPage";
import IdStep from "./IdStep";
import MealStep from "./MealStep";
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
type Progress = {
  step: number;
  room: string;
  people: Person[]; // who still has to check in
  eating: Eating | null; // who can eat now
  person: Person | null; // checks in
  entered: Entered;
  eater: Eater | null; // eats
  view: View;
};
const NOTHING: Entered = { email: "", kind: null, photos: {} };
const START: Progress = {
  step: 1, room: "", people: [], eating: null, person: null, entered: NOTHING, eater: null, view: { name: "choose" },
};

const SAVED = "check-in";
const stepInHistory = () => window.history.state?.step ?? 1;

type Props = {
  caretaker: boolean; // this phone has a caretaker's link
  meals: Meals | null;
};

export default function CheckIn({ caretaker, meals: atFirst }: Props) {
  const router = useRouter();
  const [own, setOwn] = useState<boolean | null>(null); // the guest's own phone, or the front desk's
  const [meals, setMeals] = useState(atFirst);
  const [progress, setProgress] = useState(START);
  const [fromMenu, setFromMenu] = useState(false); // the room is known, so nobody has to press "Next"
  const [notice, setNotice] = useState("");
  const [lastIn, setLastIn] = useState<{ name: string; room: string } | null>(null);
  const rewinding = useRef(false);
  const signingOut = useRef<AbortController>();
  const latest = useRef(progress);
  latest.current = progress;
  const { room, people, eating, person, entered, eater, view } = progress;
  const eaters = eatersOf(people, eating);
  const step = person || eater ? progress.step : Math.min(progress.step, people.length + eaters.length ? 2 : 1);
  const alone = own === true && !isShared(); // nobody else checked in on this phone just before
  const change = (more: Partial<Progress>) => setProgress((now) => ({ ...now, ...more }));

  useEffect(() => {
    const desk = isFrontDesk();
    // Not on the front desk's phone, where somebody may have tried the link.
    if (caretaker && !desk) return window.location.replace("/meals");
    setOwn(!desk);

    // Some phones load the page again after the camera. Then the guest goes on where they were.
    const saved = stepInHistory() > 1 ? readTab<Progress>(SAVED) : null;
    const address = new URLSearchParams(window.location.search);
    const known = address.get("room") ?? (atFirst?.now && !desk && readRoom()) ?? "";
    setProgress((now) => (saved ? { ...START, ...saved, step: stepInHistory() } : { ...now, room: now.room || known || "" }));
    setFromMenu(!saved && address.get("at") === "buffet");

    // The phone's own Back button goes one step back, like the arrow on top.
    const back = () => {
      if (!rewinding.current) setProgress((now) => ({ ...now, step: stepInHistory() }));
    };
    window.addEventListener("popstate", back);
    return () => window.removeEventListener("popstate", back);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (own !== null) writeTab(SAVED, progress);
  }, [own, progress]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [step, view.name]);
  useEffect(() => {
    if (step === 3 && own) router.prefetch(`/home?room=${encodeURIComponent(room)}`); // the menu opens at once
  }, [step, own, room, router]);

  useEffect(() => {
    if (!lastIn) return;
    const timer = setTimeout(() => setLastIn(null), 60_000);
    return () => clearTimeout(timer);
  }, [lastIn]);

  // The first step can stay open from one meal to the next.
  const loadMeals = useCallback(() => {
    if (!document.hidden && stepInHistory() === 1) ask<Meals>("", "meal").then(setMeals).catch(console.log);
  }, []);
  useEffect(() => {
    document.addEventListener("visibilitychange", loadMeals);
    return () => document.removeEventListener("visibilitychange", loadMeals);
  }, [loadMeals]);

  function goOn(to: number, more: Partial<Progress>) {
    window.history.pushState({ ...window.history.state, step: to }, "");
    change({ ...more, step: to });
  }
  const goBack = () => window.history.back();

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

  async function startAgain(why: string) {
    await rewind();
    setProgress({ ...START, room });
    setNotice(why);
    loadMeals();
  }

  async function openMenu() {
    await rewind();
    writeTab(SAVED, null);
    router.replace(`/home?room=${encodeURIComponent(room)}`);
  }
  async function nextGuest() {
    await rewind();
    setOwn(!isFrontDesk());
    setProgress(START);
  }

  // ---- Check-in

  function gone() {
    track.checkInFailed("Not waiting any more");
    return startAgain(`${person?.name} is not waiting to check in any more. Ask the front desk.`);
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
    if (!answer.ok) return gone();

    forgetGuest({ cart: !alone });
    countCheckIn(room);
    track.checkedIn();
    if (!isFrontDesk() && !isForManyRooms()) {
      writeTab("checked-in", room); // for the green line above the menu
      return openMenu();
    }
    await nextGuest();
    setLastIn({ name: person?.name ?? "", room });
  }

  // ---- A meal

  const meal = eating?.meal ?? "";
  const setCame = (who: Eater, came: string | null) =>
    setProgress((now) => ({
      ...now,
      eating: now.eating && { ...now.eating, people: now.eating.people.map((one) => (one.id === who.id ? { ...one, planned: true, came } : one)) },
    }));

  const stop = (id: string) => send(room, "stop", { id }).catch(console.log);

  function show(who: Eater, answer: Green | Asked | Refused) {
    // On a slow line the guest may have gone somewhere else meanwhile.
    if (latest.current !== progress) return answer.ok && "id" in answer ? void stop(answer.id) : undefined;

    if (!answer.ok && answer.reason === "closed") {
      track.mealFailed("Meal is over");
      return startAgain(`${capital(meal)} is over. Ask the front desk.`);
    }
    if (!answer.ok && answer.reason === "gone") {
      track.mealFailed("Not in this room any more");
      return startAgain(`${who.name} is not in room ${room} any more. Ask the front desk.`);
    }
    const next = viewOf(answer);
    if (next.name === "green") {
      setCame(who, time(next.since));
      if (Date.now() - next.since < 10_000) track.mealMarked(next.meal); // not when it is only shown again
    } else if (next.name === "already") {
      setCame(who, next.at);
      track.mealFailed("Already marked");
    } else if (next.name === "asking") {
      track.mealAsked(meal);
    } else if (next.name === "refused") {
      track.mealFailed("Not added");
    }
    if (step === 3) change({ view: next });
    else goOn(3, { person: null, eater: who, view: next });
  }

  async function eat(who: Eater) {
    if (!who.planned && !who.came) return goOn(3, { person: null, eater: who, view: { name: "choose" } });
    const answer = await send<Green | Refused>(room, "came", { person: who.id }).catch((error) => {
      if (!who.came) throw error;
      return { ok: false, reason: "already", meal, at: who.came } as Refused; // known without internet too
    });
    return show(who, answer);
  }

  async function undo(who: Eater) {
    const answer = await send<{ ok: true } | Refused>(room, "undo", { person: who.id });
    if (!answer.ok) return false;
    setCame(who, null);
    if (latest.current === progress) {
      change({ eater: null }); // Forward in the browser must not bring the green page back
      goBack();
    }
    return true;
  }

  if (step === 3 && eater && view.name === "green") {
    return (
      <GreenPage
        room={room}
        name={eater.name}
        view={view}
        onOther={eaters.length > 1 ? goBack : undefined}
        onUndo={() => undo(eater)}
        // Not on the desk's phone, where the next guest is waiting. Back in the browser shows this page again.
        onOffer={own && !isForManyRooms() ? () => router.push(`/home?room=${encodeURIComponent(room)}`) : undefined}
        onOver={own ? openMenu : nextGuest}
      />
    );
  }

  if (caretaker && own === null) return null; // on its way to the list

  const offered = own === false ? null : meals;
  const title =
    step === 1 ? (offered?.now ? HOUSE : "Check in")
    : step === 2 ? (eaters.length === 0 ? "Check in" : people.length ? HOUSE : capital(meal))
    : person ? "Check in" : capital(meal);
  const asking = step === 3 && eater !== null && view.name === "asking";
  const pill = step > 1 ? <Pill>Room: {room}</Pill> : own === false ? <Pill grey>Front desk</Pill> : null;

  return (
    <div className="min-h-screen font-montserrat text-gray-800">
      {lastIn && <Good title={`${lastIn.name} is checked in`}>Room {lastIn.room}</Good>}
      <TopBar title={title} back={step > 1 && !asking ? goBack : undefined} pill={pill} />
      <main className="mx-auto max-w-xl">
        {title === "Check in" && <Steps now={step} />}
        {step === 1 && (
          <RoomStep
            own={own === true}
            room={room}
            notice={notice}
            meals={offered}
            start={fromMenu}
            onType={(typed) => {
              setNotice("");
              setLastIn(null);
              change({ room: typed });
            }}
            onFound={(found) => {
              if (!eatersOf(found.people, found.eating).length) track.checkInStep("room");
              setFromMenu(false);
              setNotice("");
              goOn(2, { room: room.trim(), ...found });
            }}
          />
        )}
        {step === 2 && (
          <NameStep
            people={people}
            eaters={eaters}
            meal={meal}
            onCheckIn={(picked) => {
              signOut();
              if (eaters.length) track.checkInStep("room");
              track.checkInStep("name");
              goOn(3, { person: picked, eater: null, entered: picked.id === person?.id ? entered : NOTHING });
            }}
            onEat={eat}
          />
        )}
        {step === 3 && person && (
          <IdStep
            own={alone}
            room={room}
            person={person}
            entered={entered}
            onChange={(work) => setProgress((now) => ({ ...now, entered: work(now.entered) }))}
            onGone={gone}
            onFinish={finish}
          />
        )}
        {step === 3 && eater && (
          <MealStep
            room={room}
            meal={meal}
            name={eater.name}
            view={view}
            onChoose={async (kind: Kind) => show(eater, await send<Green | Asked | Refused>(room, "ask", { person: eater.id, kind }))}
            onAnswer={(answer) => show(eater, answer)}
            onStop={(id) => {
              change({ eater: null });
              stop(id);
            }}
            onOther={eaters.length > 1 ? goBack : undefined}
            onBack={goBack}
          />
        )}
      </main>
    </div>
  );
}
