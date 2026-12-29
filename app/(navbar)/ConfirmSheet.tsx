"use client";
// "Confirm it's you". Different people share a room, so a guest is asked once per stay: for the
// last 4 digits of the mobile number on the booking, or for a code sent to the email on it.
import { ChevronRight } from "@mui/icons-material";
import { Modal } from "@mui/joy";
import { useRouter } from "next/navigation";
import React, { useEffect, useRef, useState } from "react";
import { ask, FRONT_DESK_LINK, Refused } from "@/lib/ordering";
import { track } from "@/lib/track";
import { useShared } from "./OrderingProvider";
import { Button, CallButton } from "./parts";

type Step = "number" | "paused" | "email" | "code" | "who" | "notYet" | "ended";
type Confirmed = { ok: true; name: string } | Refused;
const OFFLINE = "That did not work. Check your internet and try again.";

const Title = ({ children }: { children: React.ReactNode }) => <h2 id="confirm-title" className="text-2xl font-bold leading-[30px]">{children}</h2>;
const Text = ({ children }: { children: React.ReactNode }) => <p className="-mt-1 mb-1 break-words text-[15px] leading-[22px] text-gray-600">{children}</p>;
const Problem = ({ children }: { children: React.ReactNode }) => <p role="alert" className="text-sm font-semibold leading-5 text-red-700">{children}</p>;
const Small = (props: React.ButtonHTMLAttributes<HTMLButtonElement>) => <button type="button" {...props} className="flex h-11 items-center px-2 text-[15px] font-bold text-red-700" />;
const SmallCall = () => <a href={FRONT_DESK_LINK} className="flex h-11 items-center px-2 text-[15px] font-bold text-red-700">Call the front desk</a>;
const Two = ({ children }: { children: React.ReactNode }) => <div className="-mx-2 flex flex-wrap justify-between">{children}</div>;

// One field, drawn as a box per digit.
function Digits({ count, value, onChange, bad, label, field }: { count: 4 | 6; value: string; onChange: (value: string) => void; bad: boolean; label: string; field: React.RefObject<HTMLInputElement> }) {
  const [focused, setFocused] = useState(false);
  return (
    <div className="relative">
      <div aria-hidden="true" className={`grid ${count === 4 ? "grid-cols-4 gap-2.5" : "grid-cols-6 gap-2"}`}>
        {Array.from({ length: count }, (_, at) => {
          const here = focused && !bad && at === Math.min(value.length, count - 1);
          return (
            <div
              key={at}
              className={`flex items-center justify-center rounded-[14px] font-bold ${count === 4 ? "h-16 text-[28px]" : "h-[58px] text-2xl"} ${
                bad ? "border-2 border-red-600" : here ? "border-2 border-gray-500 bg-gray-50" : "border border-gray-500"
              }`}
            >
              {value[at]}
            </div>
          );
        })}
      </div>
      <input
        autoFocus
        ref={field}
        aria-label={label}
        aria-invalid={bad}
        type="text"
        inputMode="numeric"
        autoComplete={count === 6 ? "one-time-code" : "off"}
        value={value}
        onChange={(event) => onChange(event.target.value.replace(/\D/g, "").slice(0, count))}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        className="absolute inset-0 h-full w-full cursor-text opacity-0"
      />
    </div>
  );
}

// How much of the screen the phone's keyboard covers, on phones where it lies over the page.
function useKeyboard() {
  const [covered, setCovered] = useState(0);
  useEffect(() => {
    const view = window.visualViewport;
    if (!view) return;
    const look = () => setCovered(Math.max(0, Math.round(window.innerHeight - view.height - view.offsetTop)));
    look();
    view.addEventListener("resize", look);
    view.addEventListener("scroll", look);
    return () => {
      view.removeEventListener("resize", look);
      view.removeEventListener("scroll", look);
    };
  }, []);
  return covered;
}

type Props = {
  button: string; // what happens next, for example "Place Order · ₹179"
  onConfirmed: () => Promise<void> | void;
  onClose: () => void;
};

export default function ConfirmSheet({ button, onConfirmed, onClose }: Props) {
  const { room, confirmed } = useShared();
  const router = useRouter();
  const [step, setStep] = useState<Step>("number");
  const [digits, setDigits] = useState("");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [problem, setProblem] = useState("");
  const [bad, setBad] = useState(false); // what was typed is wrong, not only the internet
  const [dead, setDead] = useState(false); // this code can't be used any more
  const [minutes, setMinutes] = useState(15);
  const [people, setPeople] = useState<{ id: string; name: string }[]>([]);
  const [byCode, setByCode] = useState(false);
  const [nextCode, setNextCode] = useState(0); // when another code can be sent
  const [now, setNow] = useState(Date.now);
  const [busy, setBusy] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const covered = useKeyboard();

  useEffect(() => {
    track.signInShown();
  }, []);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const calm = () => {
    setProblem("");
    setBad(false);
    setDead(false);
  };
  const go = (to: Step) => {
    calm();
    setStep(to);
  };
  const again = (clear: (value: string) => void) => {
    calm();
    clear("");
    field.current?.focus();
  };
  const wrong = (text: string, reason: string) => {
    setProblem(text);
    setBad(true);
    track.signInFailed(reason);
  };

  async function run(work: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    calm();
    try {
      await work();
    } catch (error) {
      console.log(error);
      track.signInFailed("Something went wrong");
      setProblem(OFFLINE);
    }
    setBusy(false);
  }

  // What the number and the code have in common. True when the answer is dealt with.
  async function settle(answer: Confirmed, method: string): Promise<boolean> {
    if (answer.ok) {
      track.signedIn(method);
      confirmed();
      await onConfirmed();
      return true;
    }
    if (answer.reason === "who") {
      setPeople(answer.people);
      setStep("who");
    } else if (answer.reason === "not_yet") {
      track.signInFailed("Before check-in");
      setStep("notYet");
    } else if (answer.reason === "ended") {
      track.signInFailed("After check-out");
      setStep("ended");
    } else return false;
    return true;
  }

  const tryNumber = (who?: string) => {
    setByCode(false);
    if (digits.length < 4) return wrongLength("Enter all 4 digits.");
    return run(async () => {
      const answer = await ask<Confirmed>(room, "confirm", { digits, who });
      if (await settle(answer, "phone digits")) return;
      if (!answer.ok && answer.reason === "too_many") {
        track.signInFailed("Too many tries");
        setMinutes(answer.minutes);
        setDigits("");
        setStep("paused");
      } else wrong(`That does not match a guest in room ${room}.`, "Wrong digits");
    });
  };

  const sendCode = () => {
    const to = email.trim();
    if (!/^\S+@\S+\.\S+$/.test(to)) return wrongLength("Enter the whole email address.");
    return run(async () => {
      const answer = await ask<{ ok: true; wait: number } | Refused>(room, "code", { email: to });
      if (answer.ok || answer.reason === "wait") {
        setNextCode(Date.now() + (answer.ok ? answer.wait : answer.seconds) * 1000);
        setNow(Date.now());
        setCode("");
        return setStep("code");
      }
      if (await settle(answer, "emailed code")) return;
      setStep("email");
      wrong(`That email is not on a booking in room ${room}.`, "Wrong email");
    });
  };

  const tryCode = (who?: string) => {
    setByCode(true);
    if (code.length < 6) return wrongLength("Enter all 6 digits.");
    return run(async () => {
      const answer = await ask<Confirmed>(room, "code/check", { email: email.trim(), code, who });
      if ((await settle(answer, "emailed code")) || answer.ok) return;
      setStep("code");
      if (answer.reason === "wrong_code") return wrong(`That code is not right. ${answer.left} ${answer.left === 1 ? "try" : "tries"} left.`, "Wrong code");
      if (answer.reason === "no_match") {
        setStep("email");
        return wrong(`That email is not on a booking in room ${room}.`, "Wrong email");
      }
      const tooMany = answer.reason === "too_many";
      wrong(tooMany ? "Too many tries. Please send a new code." : "That code is more than 10 minutes old.", tooMany ? "Too many tries" : "Code expired");
      setDead(true);
    });
  };

  // Not a miss: nothing was sent yet.
  function wrongLength(text: string) {
    setProblem(text);
    field.current?.focus();
  }

  const wait = Math.max(0, Math.ceil((nextCode - now) / 1000));
  const waitText = `Send a new code in ${Math.floor(wait / 60)}:${String(wait % 60).padStart(2, "0")}`;
  const waiting = <div className="flex min-h-11 items-center px-2 text-[15px] font-semibold text-gray-600">{waitText}</div>;

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (step === "number") return bad ? again(setDigits) : tryNumber();
    if (step === "email") return sendCode();
    if (step === "code") return dead ? wait === 0 && sendCode() : bad ? again(setCode) : tryCode();
  };

  const screens: Record<Step, React.ReactNode> = {
    number: (
      <>
        <Title>Confirm it&apos;s you</Title>
        <Text>Last 4 digits of the mobile number on your booking</Text>
        <Digits count={4} value={digits} bad={bad} label="Last 4 digits" field={field} onChange={(value) => { calm(); setDigits(value); }} />
        {problem && <Problem>{problem}</Problem>}
        <Button type="submit" busy={busy} className="mt-1">{bad ? "Try again" : button}</Button>
        <Button look={bad ? "line" : "text"} low disabled={false} onClick={() => go("email")}>{bad ? "Email me a code" : "Email me a code instead"}</Button>
        {bad && <Two><Small onClick={() => router.push("/?to=cart")}>Change the room</Small><SmallCall /></Two>}
      </>
    ),
    paused: (
      <>
        <Title>Too many tries</Title>
        <Text>You can try a number again in {minutes} {minutes === 1 ? "minute" : "minutes"}. A code by email works now.</Text>
        <Button onClick={() => go("email")}>Email me a code</Button>
        <CallButton look="line" low />
      </>
    ),
    email: (
      <>
        <Title>Get a code by email</Title>
        <label className="block text-[15px] leading-[22px] text-gray-600">
          The email on your booking
          <input
            autoFocus
            ref={field}
            type="email"
            autoComplete="email"
            value={email}
            aria-invalid={bad}
            onChange={(event) => { calm(); setEmail(event.target.value); }}
            className={`mt-2 h-[58px] w-full rounded-[14px] bg-white px-4 text-[17px] font-semibold text-gray-800 outline-none ${bad ? "border-2 border-red-600" : "border border-gray-500 focus:border-2"}`}
          />
        </label>
        {problem && <Problem>{problem}</Problem>}
        <Button type="submit" busy={busy} className="mt-1">{bad ? "Try again" : "Send me a code"}</Button>
        <CallButton look={bad ? "line" : "text"} low />
      </>
    ),
    code: (
      <>
        <Title>Enter the code</Title>
        <Text>We sent 6 digits to <b>{email.trim()}</b>. They work for 10 minutes.</Text>
        <Digits count={6} value={code} bad={bad} label="Code from the email" field={field} onChange={(value) => { calm(); setCode(value); }} />
        {problem && <Problem>{problem}</Problem>}
        {dead ? (
          <>
            <Button type="submit" busy={busy} disabled={wait > 0}>{wait ? waitText : "Send a new code"}</Button>
            <CallButton />
          </>
        ) : (
          <>
            <Button type="submit" busy={busy} className="mt-1">{bad ? "Try again" : button}</Button>
            <Two>{wait ? waiting : <Small onClick={sendCode}>Send a new code</Small>}<SmallCall /></Two>
          </>
        )}
      </>
    ),
    who: (
      <>
        <Title>Who is ordering?</Title>
        <Text>{people.length === 2 ? "Two" : people.length} guests in room {room} share this {byCode ? "email" : "number"}.</Text>
        {people.map((person) => (
          <button
            key={person.id}
            type="button"
            disabled={busy}
            onClick={() => (byCode ? tryCode(person.id) : tryNumber(person.id))}
            className="flex min-h-16 items-center gap-3 rounded-2xl border border-gray-300 bg-white px-4 py-2 text-left text-lg font-semibold text-gray-800 disabled:opacity-60"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-red-50 text-[15px] font-bold text-red-700">{person.name[0]}</span>
            <span className="min-w-0 flex-1 break-words">{person.name}</span>
            <ChevronRight className="text-red-600" />
          </button>
        ))}
        {problem && <Problem>{problem}</Problem>}
      </>
    ),
    notYet: (
      <>
        <Title>You can order after <span className="whitespace-nowrap">check-in</span></Title>
        <Text>Your stay in room {room} has not started yet.</Text>
        <Button onClick={() => router.push(`/checkin?room=${encodeURIComponent(room)}`)}>Check in</Button>
        <CallButton look="line" low />
      </>
    ),
    ended: (
      <>
        <Title>Your stay has ended</Title>
        <Text>If you are still here, please call the front desk.</Text>
        <CallButton look="red" />
      </>
    ),
  };

  return (
    <Modal open onClose={() => !busy && onClose()} aria-labelledby="confirm-title" slotProps={{ backdrop: { sx: { backdropFilter: "none" } } }}>
      <div className="pointer-events-none fixed inset-0 flex items-end justify-center font-montserrat outline-none" style={{ paddingBottom: covered }}>
        <form noValidate onSubmit={submit} className="pointer-events-auto flex max-h-full w-full max-w-xl flex-col gap-3 overflow-y-auto rounded-t-3xl bg-white px-5 pb-6 pt-[26px] text-gray-800">
          {screens[step]}
        </form>
      </div>
    </Modal>
  );
}
