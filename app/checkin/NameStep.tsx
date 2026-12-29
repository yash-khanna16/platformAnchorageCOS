import { ChevronRight } from "@mui/icons-material";
import React from "react";
import type { Person } from "@/lib/ordering";
import { Help, Title } from "./parts";

export default function NameStep({ people, onPick }: { people: Person[]; onPick: (person: Person) => void }) {
  return (
    <div className="flex flex-col gap-4 px-5 pt-[18px]">
      <Title here>Who&apos;s checking in?</Title>
      <div className="flex flex-col gap-2.5">
        {people.map((person) => (
          <button
            key={person.id}
            type="button"
            onClick={() => onPick(person)}
            className="flex min-h-[70px] w-full items-center gap-3 rounded-2xl border border-gray-300 bg-white py-2.5 pl-4 pr-3.5 text-left"
          >
            <span aria-hidden="true" className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-full bg-red-50 text-base font-bold text-red-700">
              {person.name[0]}
            </span>
            <span className="min-w-0 flex-1 break-words">
              <span className="block text-lg font-semibold leading-6">{person.name}</span>
              {person.rank && <span className="block text-sm leading-5 text-gray-600">{person.rank}</span>}
            </span>
            <ChevronRight className="text-red-600" />
          </button>
        ))}
      </div>
      <Help>Not on the list? Ask the front desk.</Help>
    </div>
  );
}
