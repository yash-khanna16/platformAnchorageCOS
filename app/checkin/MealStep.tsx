// What a guest sees who can't have the green page at once: not on the list, or marked already.
import { AccessTime, ErrorOutline } from "@mui/icons-material";
import { CircularProgress } from "@mui/joy";
import React, { useEffect, useRef, useState } from "react";
import { Button, CallButton } from "../(navbar)/parts";
import type { Green, Kind, View } from "@/lib/meals";
import { ask, capital, Refused } from "@/lib/ordering";
import { track } from "@/lib/track";
import { Help, NotMarked, PlateMark, Title } from "./parts";

const Say = ({ children }: { children: React.ReactNode }) => <p className="text-base leading-6 text-gray-600 [text-wrap:balance]">{children}</p>;
const Middle = ({ children }: { children: React.ReactNode }) => (
  <div className="flex flex-col items-center gap-3 px-8 pb-6 pt-[84px] text-center">{children}</div>
);
const Buttons = ({ children }: { children: React.ReactNode }) => <div className="mt-3.5 flex w-full flex-col gap-1.5">{children}</div>;

type Props = {
  room: string;
  meal: string;
  name: string;
  view: View;
  onChoose: (kind: Kind) => Promise<void>;
  onAnswer: (answer: Green | Refused) => void;
  onStop: (id: string) => void;
  onOther?: () => void; // when more people stay in this room
  onBack: () => void;
};

export default function MealStep({ room, meal, name, view, onChoose, onAnswer, onStop, onOther, onBack }: Props) {
  if (view.name === "asking") return <Asking key={view.id} room={room} id={view.id} onAnswer={onAnswer} onStop={onStop} onBack={onBack} />;
  if (view.name === "refused") {
    return (
      <Middle>
        <ErrorOutline sx={{ fontSize: 64 }} className="mb-1 text-red-600" />
        <Title here>The front desk didn&apos;t add you</Title>
        <Say>Please talk to them.</Say>
        <Buttons><CallButton look="red" /></Buttons>
      </Middle>
    );
  }
  if (view.name === "already") {
    return (
      <Middle>
        <AccessTime sx={{ fontSize: 64 }} className="mb-1 text-amber-800" />
        <Title here>Already marked at {view.at.replace(" ", "\u00a0")}</Title>
        <Say>{name} has had {view.meal} today.</Say>
        {onOther && <Buttons><Button onClick={onOther}>{`Someone else from room\u00a0${room}`}</Button></Buttons>}
        <div className="mt-3.5"><Help>Wasn&apos;t you? Ask the front desk.</Help></div>
        <CallButton />
      </Middle>
    );
  }
  return <Choose meal={meal} name={name} onChoose={onChoose} />;
}

function Choose({ meal, name, onChoose }: Pick<Props, "meal" | "name" | "onChoose">) {
  const [busy, setBusy] = useState<Kind | null>(null);
  const [failed, setFailed] = useState(false);

  async function choose(kind: Kind) {
    if (busy) return;
    setBusy(kind);
    setFailed(false);
    try {
      await onChoose(kind);
    } catch (error) {
      console.log(error);
      setFailed(true);
      track.mealFailed("Not asked");
    }
    setBusy(null);
  }
  const one = (kind: Kind, text: string, colour: string) => (
    <button
      type="button"
      aria-busy={busy === kind || undefined}
      onClick={() => choose(kind)}
      className="flex h-[108px] flex-col items-center justify-center gap-2.5 rounded-2xl border border-gray-300 bg-white text-lg font-bold leading-6"
    >
      {busy === kind ? <CircularProgress size="sm" variant="plain" color="neutral" /> : <PlateMark size={30} className={colour} />}
      {text}
    </button>
  );

  return (
    <div className="flex flex-col gap-4 px-5 pt-[18px]">
      <div className="flex flex-col gap-1.5">
        <Title here>Hi, {name}</Title>
        <Say>{capital(meal)} isn&apos;t planned for you yet. What would you like?</Say>
      </div>
      {failed && <NotMarked />}
      <div className="grid grid-cols-2 gap-2.5">
        {one("veg", "Veg", "text-green-700")}
        {one("nonveg", "Non-veg", "text-red-600")}
      </div>
      <Help>The front desk adds you. It takes a moment.</Help>
    </div>
  );
}

const EVERY = 3_000;

function Asking({ room, id, onAnswer, onStop, onBack }: Pick<Props, "room" | "onAnswer" | "onStop" | "onBack"> & { id: string }) {
  const answered = useRef(false);
  const tell = useRef({ onAnswer, onStop });
  tell.current = { onAnswer, onStop };

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    let asking = false;
    async function look() {
      if (asking || answered.current) return;
      asking = true;
      clearTimeout(timer);
      // Without internet for a moment there is no answer, and the next look comes anyway.
      const answer = await ask<Green | Refused>(room, "meal/answer", { id }, 8_000).catch(() => null);
      asking = false;
      if (answered.current) return;
      if (answer && (answer.ok || answer.reason !== "waiting")) {
        answered.current = true;
        return tell.current.onAnswer(answer);
      }
      timer = setTimeout(look, EVERY);
    }
    look();
    document.addEventListener("visibilitychange", look); // a phone in the pocket sleeps
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", look);
      if (answered.current) return;
      answered.current = true;
      tell.current.onStop(id); // the guest left the page, so nobody has to answer any more
    };
  }, [room, id]);

  return (
    <Middle>
      <span aria-hidden="true" className="mb-3 h-[60px] w-[60px] animate-spin rounded-full border-[5px] border-gray-200 border-t-red-600 motion-reduce:animate-none" />
      <Title here>Asking the front desk</Title>
      <Say>This page turns green when they add you.</Say>
      <Buttons>
        <CallButton look="line" />
        <Button look="text" onClick={onBack}>Cancel</Button>
      </Buttons>
    </Middle>
  );
}
