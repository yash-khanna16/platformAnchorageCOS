// The photos of an ID, taken with the phone's own camera and sent from a car.
//
// The line there is weak. So the guest takes the second photo while the first is still on its way, one
// thing goes out after the other, and whatever did not get through goes out again by itself. The phone
// keeps the photos until the check-in is done, because it may load the page again meanwhile.
import { AccessTime, CheckCircle, PhotoCamera } from "@mui/icons-material";
import { CircularProgress } from "@mui/joy";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { allKept, keep, readKept } from "@/lib/keep";
import { ask, noAnswer, Refused } from "@/lib/ordering";
import { track } from "@/lib/track";
import { Button, Notice } from "../(navbar)/parts";
import { Picture } from "../checkin/PhotoBox";
import { Problem, Say, Stored, Title } from "../checkin/parts";
import { smaller } from "../checkin/smaller";
import type { Traveller } from "./Arrive";

// `name` is its name in the storage, once it is sent. One from the chat is there already and has no file here.
type Photo = { file?: Blob; name?: string };
type Taken = { front?: Photo; back?: Photo | "none" };
type Side = keyof Taken;

const DAY = 24 * 60 * 60 * 1000;
const fromChat = ([front, back]: string[]): Taken => ({ front: front ? { name: front } : undefined, back: back ? { name: back } : undefined });

const Camera = ({ low, onClick }: { low?: boolean; onClick: () => void }) => (
  <button
    type="button"
    onClick={onClick}
    className={`flex w-full flex-col items-center justify-center gap-2.5 rounded-3xl bg-red-600 px-4 text-xl font-bold leading-[26px] text-white ${low ? "h-32" : "h-[196px]"}`}
  >
    <PhotoCamera sx={{ fontSize: low ? 40 : 60 }} />
    Open the camera
  </button>
);

function Shot({ name, photo, state, onAgain }: { name: string; photo: Photo; state: "sent" | "sending" | "waiting"; onAgain: () => void }) {
  return (
    <section aria-label={name} className="overflow-hidden rounded-[20px] border border-gray-300 bg-white">
      <div className="flex h-[188px] items-center justify-center bg-gray-100 text-gray-600">
        <Picture picture={photo.file} />
      </div>
      <div role="status" className="flex items-center gap-2 py-0.5 pl-3.5 pr-1">
        {state === "sent" ? <CheckCircle sx={{ fontSize: 22 }} className="text-green-700" />
          : state === "waiting" ? <AccessTime sx={{ fontSize: 22 }} className="text-amber-800" />
          : <span className="flex w-[22px] justify-center"><CircularProgress size="sm" variant="plain" color="neutral" /></span>}
        <span className="flex-1 text-base font-bold leading-[22px]">{state === "sent" ? name : state === "waiting" ? "Waiting to be sent" : "Sending"}</span>
        <button type="button" aria-label={`Take again: ${name}`} onClick={onAgain} className="h-12 px-3 text-[15px] font-bold text-red-700">
          Take again
        </button>
      </div>
    </section>
  );
}

type Props = {
  code: string;
  person: Traveller;
  hello: string;
  onDone: () => void;
  onGone: () => void; // not waiting any more: checked in at the front desk, or the booking has changed
};

export default function Photos({ code, person, hello, onDone, onGone }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [taken, setTaken] = useState(() => fromChat(person.photos));
  const latest = useRef(taken);
  const [trouble, setTrouble] = useState<"" | "internet" | "server" | "unusable">("");
  const [busy, setBusy] = useState(false);
  const tryAgain = useRef(() => {});
  const { front, back } = taken;

  const change = useCallback(
    (more: Taken) => {
      latest.current = { ...latest.current, ...more };
      setTaken(latest.current);
      keep(person.id, { at: Date.now(), taken: latest.current });
    },
    [person.id]
  );

  useEffect(() => {
    readKept<{ at: number; taken: Taken }>(person.id).then((kept) => {
      if (kept && kept.at > Date.now() - DAY && !latest.current.front) change(kept.taken);
    });
  }, [person.id, change]);

  function take(file: File) {
    setTrouble((now) => (now === "unusable" ? "" : now));
    change({ [front ? "back" : "front"]: { file } });
  }
  // Without the old photo, so that the check-in is not finished with it while the camera is open.
  function takeAgain(side: Side) {
    change({ [side]: undefined });
    input.current?.click();
  }

  // ---- Sending. What is next: the front, the back, and then the check-in itself.
  const both = back === "none" ? [front] : [front, back];
  const next = both.find((photo) => photo && !photo.name);
  const side: Side = next === front ? "front" : "back";
  const step = next?.file ?? (front && back ? "check-in" : null);

  useEffect(() => {
    if (!step) return;
    const unwanted = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let tries = 0;
    let small: Blob | undefined;

    async function photo(file: Blob) {
      // Kept first, because making it smaller takes a slow phone two seconds, and the phone may close
      // this page as soon as the camera is open again.
      await allKept();
      small ??= await smaller(file as File);
      if (unwanted.signal.aborted) return;
      const address = `link/photo?${new URLSearchParams({ code, person: person.id })}`;
      const answer = await ask<{ ok: true; photo: string } | Refused>("", address, small, undefined, unwanted.signal);
      if (answer.ok) {
        change({ [side]: { file, name: answer.photo } });
        track.checkInStep("photo");
      } else if (answer.reason === "unusable") {
        change({ [side]: undefined });
        track.checkInFailed("File can't be used");
        return setTrouble("unusable");
      } else return gone();
      setTrouble("");
    }
    async function checkIn() {
      const { front, back } = latest.current;
      const photos = { front: front?.name, back: back === "none" ? null : back?.name };
      const answer = await ask<{ ok: true } | Refused>("", "link/checkin", { code, person: person.id, ...photos }, undefined, unwanted.signal);
      if (!answer.ok) return gone();
      keep(person.id, null);
      track.checkedIn();
      onDone();
    }
    function gone() {
      keep(person.id, null);
      latest.current = {};
      setTaken({});
      track.checkInFailed("Not waiting any more");
      onGone();
    }

    async function attempt() {
      timer = undefined;
      setBusy(true);
      try {
        await (step === "check-in" ? checkIn() : photo(step as Blob));
      } catch (error) {
        if (unwanted.signal.aborted) return;
        console.log(error);
        if (tries === 0) track.checkInFailed(step === "check-in" ? "Not finished" : "Photo not sent");
        setTrouble(noAnswer(error) ? "internet" : "server");
        setBusy(false);
        timer = setTimeout(attempt, Math.min(3_000 * 2 ** tries++, 30_000));
      }
    }
    // At once when the guest asks for it, when the internet is back, or when the phone is unlocked again.
    const now = () => {
      if (!timer || document.hidden) return;
      clearTimeout(timer);
      attempt();
    };
    tryAgain.current = now;
    window.addEventListener("online", now);
    document.addEventListener("visibilitychange", now);
    attempt();
    return () => {
      unwanted.abort();
      clearTimeout(timer);
      window.removeEventListener("online", now);
      document.removeEventListener("visibilitychange", now);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  const stateOf = (photo: Photo) => (photo.name ? "sent" : trouble && !busy ? "waiting" : "sending");
  const one = both.filter((photo) => photo && !photo.name).length < 2;
  const stage = !front ? "front" : !back ? "back" : "sending";
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [stage]);

  const notice = trouble === "internet" ? (
    <Notice sign="offline" title="No internet right now">
      {one ? "Your photo is kept. It goes" : "Your photos are kept. They go"} out as soon as the internet is back.
    </Notice>
  ) : trouble === "server" ? (
    <Notice title="That did not work">Your photos are kept. Please try again, or check in at the front desk.</Notice>
  ) : null;
  const unusable = trouble === "unusable" && <Problem>This photo can&apos;t be used. Please take it again.</Problem>;

  return (
    <div className={`flex flex-1 flex-col px-5 pb-[22px] ${stage === "front" ? "gap-[18px] pt-[22px]" : "gap-4 pt-[18px]"}`}>
      {stage === "front" ? (
        <>
          <Title here>{person.first ? `${hello}, ${person.first}` : hello}</Title>
          <Say>Take a photo of the front of your ID.</Say>
          {unusable}
          <Camera onClick={() => input.current?.click()} />
          <p className="text-center text-[15px] leading-[22px] text-gray-600">Aadhaar, passport or driving licence</p>
        </>
      ) : (
        <>
          {notice}
          {stage === "sending" && !notice && <Title here>Sending your {back === "none" ? "photo" : "photos"}</Title>}
          <Shot name="Front" photo={front!} state={stateOf(front!)} onAgain={() => takeAgain("front")} />
          {stage === "back" ? (
            <>
              <Title here>Now the back</Title>
              {unusable}
              <Camera low onClick={() => input.current?.click()} />
              <Button look="text" low onClick={() => change({ back: "none" })}>My ID has no back</Button>
            </>
          ) : (
            <>
              {back && back !== "none" && <Shot name="Back" photo={back} state={stateOf(back)} onAgain={() => takeAgain("back")} />}
              {notice && <Button busy={busy} onClick={() => tryAgain.current()}>Try again</Button>}
            </>
          )}
        </>
      )}
      <div className="mt-auto pt-2"><Stored /></div>
      <input
        ref={input}
        type="file"
        accept="image/*"
        capture="environment"
        aria-label="Photo of your ID"
        tabIndex={-1}
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = ""; // the same photo can be chosen again
          if (file) take(file);
        }}
      />
    </div>
  );
}
