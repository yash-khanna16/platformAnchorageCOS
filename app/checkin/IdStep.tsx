import { CheckCircle } from "@mui/icons-material";
import React, { useEffect, useRef, useState } from "react";
import { Button, Failure } from "../(navbar)/parts";
import { ask, Person, Refused } from "@/lib/ordering";
import { track } from "@/lib/track";
import type { Entered, Side } from "./CheckIn";
import { field, Help, Problem, Stored, Title } from "./parts";
import PhotoBox, { Shot } from "./PhotoBox";
import { smaller } from "./smaller";

const both = { ask: "Photo of both sides", photos: { front: "Front", back: "Back" } };
const KINDS: Record<string, { ask: string; photos: Partial<Record<Side, string>> }> = {
  Aadhaar: both,
  Passport: { ask: "Photo of the page with your picture", photos: { front: "Photo page" } },
  "Driving licence": { ask: "Photo of the front", photos: { front: "Front" } },
  Other: both,
};

const Part = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="flex flex-col gap-2.5">
    <h3 className="text-base font-bold leading-[22px]">{title}</h3>
    {children}
  </section>
);

const Known = ({ what, children, more }: { what: string; children: React.ReactNode; more: React.ReactNode }) => (
  <div className="flex min-h-[62px] items-center gap-2 rounded-2xl border border-gray-300 py-2 pl-4 pr-1.5">
    <div className="min-w-0 flex-1">
      <div className="text-[13px] leading-[18px] text-gray-600">{what}</div>
      <div className="break-words text-base font-semibold leading-[22px]">{children}</div>
    </div>
    {more}
  </div>
);

type Props = {
  own: boolean;
  room: string;
  person: Person;
  entered: Entered;
  onChange: (work: (now: Entered) => Entered) => void;
  onGone: () => void; // not waiting any more: checked in elsewhere, or moved by staff
  onFinish: () => Promise<void>;
};

// A phone that changes networks, gets locked or shows another app breaks off what it sends. So a
// photo goes out once more by itself, as soon as the page is seen again.
const pageIsSeen = () =>
  new Promise<void>((done) => {
    if (!document.hidden) return done();
    document.addEventListener("visibilitychange", () => done(), { once: true });
  });

export default function IdStep({ own, room, person, entered, onChange, onGone, onFinish }: Props) {
  const { kind, photos } = entered;
  const [typing, setTyping] = useState(!person.email || entered.email !== "");
  const [left, setLeft] = useState(false); // the email field
  const [shots, setShots] = useState<Partial<Record<Side, Shot>>>({});
  const [problem, setProblem] = useState<"" | "not sent" | "unusable" | "offline" | "failed">("");
  const [busy, setBusy] = useState(false);

  // Only the last photo of a side counts, and none that arrives after the guest went on.
  const turns = useRef({ front: 0, back: 0 });
  const forgetTheRest = () => {
    turns.current.front += 1;
    turns.current.back += 1;
  };
  useEffect(() => forgetTheRest, []);

  const email = entered.email.trim();
  const wholeEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  const badEmail = left && email !== "" && !wholeEmail;
  const sides = Object.entries(kind ? KINDS[kind].photos : {}) as [Side, string][];
  const ready = (person.done || kind !== null) && (email ? wholeEmail : person.email !== null) && sides.every(([side]) => photos[side]);

  async function send(side: Side, file: File) {
    const turn = ++turns.current[side];
    const show = (shot: Shot) => setShots((now) => ({ ...now, [side]: shot }));
    setProblem("");
    show({ state: "sending", file });
    onChange((now) => ({ ...now, photos: { ...now.photos, [side]: undefined } }));
    try {
      const picture = await smaller(file);
      const post = () => ask<{ ok: true; photo: string } | Refused>(room, `checkin/photo?person=${person.id}`, picture);
      const answer = await post().catch(async (error) => {
        await pageIsSeen();
        await new Promise((done) => setTimeout(done, 1500));
        if (turn !== turns.current[side]) throw error; // not wanted any more
        show({ state: "sending", file, again: true });
        return post();
      });
      if (turn !== turns.current[side]) return;
      if (answer.ok) {
        show({ state: "sent", picture: picture === file ? undefined : picture });
        onChange((now) => ({ ...now, photos: { ...now.photos, [side]: answer.photo } }));
        track.checkInStep("photo");
      } else if (answer.reason === "gone") {
        onGone();
      } else {
        show({ state: "empty" });
        setProblem("unusable");
        track.checkInFailed("File can't be used");
      }
    } catch (error) {
      console.log(error);
      if (turn !== turns.current[side]) return;
      show({ state: "failed", file });
      setProblem("not sent");
      track.checkInFailed("Photo not sent");
    }
  }

  async function finish(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (!ready) return (document.activeElement as HTMLElement | null)?.blur(); // Enter in the email field
    setBusy(true);
    setProblem("");
    try {
      await onFinish(); // stays busy, because another page follows
    } catch (error) {
      console.log(error);
      setProblem(navigator.onLine ? "failed" : "offline");
      setBusy(false);
      track.checkInFailed("Not finished");
    }
  }

  const unfinished = problem === "offline" || problem === "failed";
  const deskHelps = own && <Help>Still not working? Use the phone at the desk.</Help>;

  return (
    <form noValidate onSubmit={finish} className="flex flex-col gap-4 px-5 pb-6 pt-3.5">
      <Title here>Hi, {person.name}</Title>

      {typing ? (
        <div>
          <label className="block text-[15px] font-semibold leading-[22px] text-gray-600">
            Your email
            <input
              type="email"
              autoComplete={own ? "email" : "off"}
              placeholder={person.email ?? "name@example.com"}
              value={entered.email}
              aria-invalid={badEmail}
              onChange={(change) => {
                const typed = change.target.value;
                setLeft(false);
                onChange((now) => ({ ...now, email: typed }));
              }}
              onBlur={() => setLeft(true)}
              className={`${field(badEmail)} h-[54px] px-4 text-base font-semibold`}
            />
          </label>
          {badEmail && <div className="mt-2"><Problem>Enter the whole email address.</Problem></div>}
        </div>
      ) : (
        <Known
          what="Your email"
          more={
            <button type="button" aria-label="Change your email" onClick={() => setTyping(true)} className="h-11 px-2.5 text-[15px] font-bold text-red-700">
              Change
            </button>
          }
        >
          {person.email}
        </Known>
      )}

      {person.done ? (
        <Known what="Your ID" more={<CheckCircle sx={{ fontSize: 26 }} className="mr-2.5 text-green-700" />}>Received</Known>
      ) : (
        <Part title="Which ID do you have with you?">
          <div className="grid grid-cols-2 gap-2">
            {Object.keys(KINDS).map((name) => (
              <button
                key={name}
                type="button"
                aria-pressed={name === kind}
                onClick={() => {
                  if (name === kind) return;
                  forgetTheRest();
                  setShots({});
                  setProblem("");
                  onChange((now) => ({ ...now, kind: name, photos: {} }));
                }}
                className={`h-[46px] rounded-full border px-2 text-[15px] font-semibold ${
                  name === kind ? "border-red-600 bg-red-50 text-red-700" : "border-gray-300 bg-white text-gray-600"
                }`}
              >
                {name}
              </button>
            ))}
          </div>
        </Part>
      )}

      {kind && (
        <Part title={KINDS[kind].ask}>
          <div className={`grid gap-2.5 ${sides.length === 2 ? "min-[360px]:grid-cols-2" : ""}`}>
            {sides.map(([side, name]) => (
              <PhotoBox
                key={`${kind} ${side}`}
                name={name}
                shot={photos[side] ? { ...shots[side], state: "sent" } : shots[side] ?? { state: "empty" }}
                onChoose={(file) => send(side, file)}
              />
            ))}
          </div>
        </Part>
      )}

      {problem === "not sent" && (
        <div className="flex flex-col gap-0.5">
          <Problem>The photo did not go through. Check your internet and try again.</Problem>
          {deskHelps}
        </div>
      )}
      {problem === "unusable" && <Problem>This file can&apos;t be used. Please take a photo.</Problem>}
      {unfinished && (
        <Failure title="You're not checked in yet">
          {problem === "offline" ? "No internet." : "That did not work."} Your photos are saved, so just try again.
        </Failure>
      )}
      <Button type="submit" busy={busy} disabled={!ready}>{unfinished ? "Try again" : "Finish check-in"}</Button>
      {unfinished && deskHelps}

      <Stored />
    </form>
  );
}
