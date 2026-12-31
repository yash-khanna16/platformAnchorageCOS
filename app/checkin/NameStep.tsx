import { Check, ChevronRight } from "@mui/icons-material";
import { CircularProgress } from "@mui/joy";
import React, { useState } from "react";
import { Eater } from "@/lib/meals";
import { capital, Person } from "@/lib/ordering";
import { track } from "@/lib/track";
import { Help, NotMarked, Title } from "./parts";

type RowProps = { name: string; under?: string; came?: boolean; busy?: boolean; onClick: () => void };

export const Row = ({ name, under, came, busy, onClick }: RowProps) => (
  <button
    type="button"
    aria-busy={busy || undefined}
    onClick={onClick}
    className="flex min-h-[70px] w-full items-center gap-3 rounded-2xl border border-gray-300 bg-white py-2.5 pl-4 pr-3.5 text-left"
  >
    <span
      aria-hidden="true"
      className={`flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-full text-base font-bold ${came ? "bg-green-700 text-white" : "bg-red-50 text-red-700"}`}
    >
      {came ? <Check sx={{ fontSize: 22 }} /> : name[0]}
    </span>
    <span className="min-w-0 flex-1 break-words">
      <span className="block text-lg font-semibold leading-6">{name}</span>
      {under && <span className={`block text-sm leading-5 ${came ? "font-semibold text-green-700" : "text-gray-600"}`}>{under}</span>}
    </span>
    {busy ? <CircularProgress size="sm" variant="plain" color="neutral" /> : <ChevronRight className="text-red-600" />}
  </button>
);

type Props = {
  people: Person[]; // who still has to check in
  eaters: Eater[];
  meal: string;
  onCheckIn: (person: Person) => void;
  onEat: (eater: Eater) => Promise<void>;
};

export default function NameStep({ people, eaters, meal, onCheckIn, onEat }: Props) {
  const [busy, setBusy] = useState("");
  const [failed, setFailed] = useState(false);
  const both = people.length > 0 && eaters.length > 0;

  async function eat(eater: Eater) {
    if (busy) return;
    setBusy(eater.id);
    setFailed(false);
    try {
      await onEat(eater);
    } catch (error) {
      console.log(error);
      setFailed(true);
      track.mealFailed("Not marked");
    }
    setBusy("");
  }

  return (
    <div className="flex flex-col gap-4 px-5 pt-[18px]">
      <Title here>{both ? "Who are you?" : eaters.length ? `Who's having ${meal}?` : "Who's checking in?"}</Title>
      {failed && <NotMarked />}
      <div className="flex flex-col gap-2.5">
        {eaters.map((eater) => (
          <Row
            key={eater.id}
            name={eater.name}
            under={eater.came ? `Came ${eater.came}` : both ? capital(meal) : undefined}
            came={eater.came !== null}
            busy={busy === eater.id}
            onClick={() => eat(eater)}
          />
        ))}
        {people.map((person) => (
          <Row key={`check in ${person.id}`} name={person.name} under={both ? "Check in" : person.rank} onClick={() => !busy && onCheckIn(person)} />
        ))}
      </div>
      <Help>{eaters.length ? "Name not here?" : "Not on the list?"} Ask the front desk.</Help>
    </div>
  );
}
