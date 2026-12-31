"use client";
// Asks the guest what the front desk has to know, and sends it there. A service only asks what it needs.
import { CheckCircle, Close, EditNote } from "@mui/icons-material";
import { useRouter } from "next/navigation";
import React, { useEffect, useRef, useState } from "react";
import { ask, counted, Refused, rupees, Service, time } from "@/lib/ordering";
import { newKey } from "@/lib/phone";
import { away, DAY, dayName, exactly, hourName, nothingPicked, Picked, timesOf, typed } from "@/lib/services";
import { track } from "@/lib/track";
import ConfirmSheet from "../ConfirmSheet";
import { forGoogle, useShared } from "../OrderingProvider";
import { Button, CallButton, Failure, Row, Stepper, useNow } from "../parts";
import Sheet from "../Sheet";

const AFTER = "That is after your check-out. Please call the front desk.";

const Ask = ({ children }: { children: React.ReactNode }) => <div className="text-base font-semibold leading-[22px]">{children}</div>;
const Three = ({ children, label }: { children: React.ReactNode; label: string }) => (
  <div role="group" aria-label={label} className="grid grid-cols-3 gap-2">{children}</div>
);
const Problem = ({ children }: { children: React.ReactNode }) => <p role="alert" className="text-[15px] font-semibold leading-[21px] text-red-700">{children}</p>;

const chip = (on: boolean) =>
  `flex min-h-12 min-w-0 items-center justify-center rounded-[14px] border-[1.5px] px-1 py-1 text-center text-sm font-semibold leading-[19px] [overflow-wrap:anywhere] min-[360px]:text-[15px] ${
    on ? "border-red-600 bg-red-50 text-red-700" : "border-gray-300 bg-white text-gray-800"
  }`;
const Option = ({ on, onPick, children }: { on: boolean; onPick: () => void; children: React.ReactNode }) => (
  <button type="button" aria-pressed={on} onClick={onPick} className={chip(on)}>{children}</button>
);

// The next days one by one, and the phone's own list for the rest of the stay.
function Days({ days, day, now, onPick }: { days: number[]; day: number | null; now: number; onPick: (day: number) => void }) {
  const near = days.length > 3 ? days.slice(0, 2) : days;
  const rest = days.slice(near.length);
  const other = rest.find((one) => one === day);
  return (
    <Three label="Day">
      {near.map((one) => <Option key={one} on={one === day} onPick={() => onPick(one)}>{dayName(one, now)}</Option>)}
      {rest.length > 0 && (
        <label className={`relative ${chip(other !== undefined)} outline-2 outline-offset-2 focus-within:outline`}>
          {other === undefined ? "Other day" : dayName(other, now)}
          <select
            aria-label="Other day"
            value={other ?? ""}
            onChange={(event) => onPick(Number(event.target.value))}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          >
            <option value="" disabled>Other day</option>
            {rest.map((one) => <option key={one} value={one}>{dayName(one, now)}</option>)}
          </select>
        </label>
      )}
    </Three>
  );
}

// An iPhone shows nothing at all in an empty time field, so the words stand on top of it.
function TimeBox({ value, bad, onChange }: { value: string; bad: boolean; onChange: (value: string) => void }) {
  const [here, setHere] = useState(false);
  const empty = !value && !here;
  return (
    <div className="relative">
      <input
        type="time"
        aria-label="Time"
        aria-invalid={bad}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onFocus={() => setHere(true)}
        onBlur={() => setHere(false)}
        className={`time-field h-[54px] w-full min-w-0 appearance-none rounded-[14px] bg-white px-4 text-lg font-semibold outline-none ${
          empty ? "text-transparent" : "text-gray-800"
        } ${bad ? "border-2 border-red-600" : "border border-gray-500 focus:border-2"}`}
      />
      {empty && <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-lg font-semibold text-gray-500">Choose the time</span>}
    </div>
  );
}

export default function ServiceSheet({ service, onClose }: { service: Service; onClose: () => void }) {
  const { room, link, menu, loadMenu, ahead, declined, ordersState, requested } = useShared();
  const router = useRouter();
  const now = useNow() + ahead;
  const [tapped, setTapped] = useState<{ qty?: number; choice?: string }>({});
  const [picked, setPicked] = useState<Picked>(nothingPicked);
  const [note, setNote] = useState<string | null>(null); // null until "Add a note"
  const [problem, setProblem] = useState("");
  const [state, setState] = useState<"" | "sending" | "failed" | "gone">("");
  const [asking, setAsking] = useState(false);
  const sent = useRef({ what: "", key: "" });

  const { name, many, choices } = service;
  useEffect(() => {
    track.serviceOpened(name);
  }, [name]);

  // It was not possible the way the guest asked for it before. Only the time has to be new.
  const before = declined.find((one) => one.service === service.id);
  const qty = many ? tapped.qty ?? before?.qty ?? 1 : 1;
  const choice = choices.find((one) => (tapped.choice ? one === tapped.choice : before?.name === `${name}: ${one}`)) ?? null;

  const until = menu?.services?.until ?? now + 14 * DAY;
  const times = timesOf(service, picked, now, until);
  const at = service.time ? times.at : null;
  const passed = at !== null && at <= now;
  const after = at !== null && at > until;
  const closed = service.time && !!service.hours && times.days.length === 0; // nothing is left before the check-out

  const total = service.price * qty;
  const button = total ? `Book · ${rupees(total)}` : "Send to the front desk";

  // A tap changes the request, so what was wrong with the one before doesn't count any more.
  const calm = () => {
    setProblem("");
    setState("");
  };
  const tap = (change: { qty?: number; choice?: string }) => {
    calm();
    setTapped((was) => ({ ...was, ...change }));
  };
  const pick = (change: Partial<Picked>) => {
    calm();
    setPicked((was) => ({ ...was, ...change }));
  };

  // True once it is sent.
  async function send(confirmed = false): Promise<boolean> {
    if (state === "sending") return false;
    const missing = choices.length > 0 && choice === null ? "First choose one." : service.time && at === null && !times.isNow ? "First choose the time." : "";
    if (missing) {
      setProblem(missing);
      return false;
    }
    if (ordersState === "confirm" && !confirmed) {
      setAsking(true);
      return false;
    }
    setProblem("");
    setState("sending");
    const request = { service: service.id, qty, choice, at, note: note?.trim() ?? "", expect: total };
    // The same request sent again keeps its key, so that it is never saved twice.
    const what = JSON.stringify(request);
    if (sent.current.what !== what) sent.current = { what, key: newKey() };

    const refuse = (reason: string, words: string, next: "" | "failed" | "gone" = "") => {
      track.requestRefused(name, reason);
      setProblem(words);
      setState(next);
      return false;
    };
    try {
      const answer = await ask<{ ok: true; order: string } | Refused>(room, "request", { ...request, key: sent.current.key });
      if (answer.ok) {
        track.requestSent(name);
        const group = menu?.services?.groups.find((one) => one.services.some(({ id }) => id === service.id))?.name;
        if (total) track.orderPlaced(answer.order, [forGoogle({ ...service, group }, qty)], total, "");
        requested();
        router.replace(link("/orders"));
        return true; // the button stays busy until this page is gone
      }
      if (answer.reason === "confirm" && !confirmed) {
        setState("");
        setAsking(true);
        return false;
      }
      if (answer.reason === "after_stay") return refuse("After check-out", AFTER);
      if (answer.reason === "passed") return refuse("Time has passed", "This time has just passed. Please choose another one.");
      if (answer.reason === "confirm") return refuse("Not confirmed", "", "failed");
      // Staff changed something since the page was opened.
      loadMenu();
      if (answer.reason === "gone") return refuse("Not offered any more", "", "gone");
      if (answer.reason === "closed") return refuse("Closed", service.time ? "Not possible at this time. Please choose another one." : `Closed right now. You can ask for it from ${answer.from}.`);
      return refuse("Changed by staff", "This has just changed. Please check it and send it again.");
    } catch (error) {
      console.log(error);
      return refuse("Something went wrong", "", "failed");
    }
  }

  if (asking) {
    return (
      <ConfirmSheet
        button={button}
        onClose={() => setAsking(false)}
        onConfirmed={async () => {
          if (!(await send(true))) setAsking(false);
        }}
      />
    );
  }

  const whole = at !== null && !passed && !after && (
    <p className="flex items-center gap-2 text-[15px] font-semibold leading-[21px]">
      <CheckCircle sx={{ fontSize: 20 }} className="text-green-700" />
      {exactly(at)}. In {away(at - now)}.
    </p>
  );
  return (
    // Enter only puts the keyboard away: a car is not booked by accident.
    <Sheet titleId="service-title" onClose={() => state !== "sending" && onClose()} onSubmit={() => (document.activeElement as HTMLElement | null)?.blur()}>
      <div className="flex items-start gap-3">
        <h2 id="service-title" className="min-w-0 flex-1 break-words text-2xl font-bold leading-[30px]">{name}</h2>
        <button type="button" aria-label="Close" disabled={state === "sending"} onClick={onClose} className="-mr-3 -mt-2 flex h-11 w-11 shrink-0 items-center justify-center text-gray-600">
          <Close />
        </button>
      </div>

      {state === "gone" || closed ? (
        <>
          <p className="text-base leading-6">{closed ? "There is no time left before your check-out." : "This is not possible right now."} Please call the front desk.</p>
          <CallButton look="red" />
        </>
      ) : (
        <fieldset disabled={state === "sending"} className="flex min-w-0 flex-col gap-3.5">
          {many && (
            <div className="flex items-center justify-between gap-3">
              <Ask>How many?</Ask>
              <div className="w-[132px] shrink-0 overflow-hidden rounded-[14px] border border-offer">
                <Stepper soft least={1} qty={qty} name={name} onChange={(by) => tap({ qty: qty + by })} />
              </div>
            </div>
          )}

          {choices.length > 0 && (
            <div className="flex flex-col gap-2">
              <Ask>{service.ask}</Ask>
              <Three label={service.ask}>
                {choices.map((one) => <Option key={one} on={one === choice} onPick={() => tap({ choice: one })}>{one}</Option>)}
              </Three>
            </div>
          )}

          {service.time && (
            <div className="flex flex-col gap-2">
              <Ask>When?</Ask>
              {service.hours ? (
                <>
                  <Days days={times.days} day={times.day} now={now} onPick={(day) => pick({ day })} />
                  <div className="mt-2">
                    <Three label="Time">
                      {times.canNow && <Option on={times.isNow} onPick={() => pick({ hour: null })}>Now</Option>}
                      {times.hours.map((one) => <Option key={one} on={one === at} onPick={() => pick({ day: times.day, hour: one - times.day! })}>{hourName(one)}</Option>)}
                    </Three>
                  </div>
                </>
              ) : (
                <>
                  {times.canNow && (
                    <Three label="Now or later">
                      <Option on={times.isNow} onPick={() => pick({ later: false })}>Now</Option>
                      <Option on={!times.isNow} onPick={() => pick({ later: true })}>Later</Option>
                    </Three>
                  )}
                  {!times.isNow && (
                    <>
                      <TimeBox value={picked.clock} bad={passed || after} onChange={(clock) => pick(typed(clock, now))} />
                      <Days days={times.days} day={times.day} now={now} onPick={(day) => pick({ day })} />
                    </>
                  )}
                </>
              )}
              {whole}
              {passed && <Problem>{time(at)} today has passed.{times.days.length > 1 && " Tap Tomorrow."}</Problem>}
              {after && <Problem>{AFTER}</Problem>}
            </div>
          )}

          {note === null ? (
            <button type="button" onClick={() => setNote("")} className="-my-1.5 flex h-11 items-center gap-2 self-start text-[15px] font-semibold text-gray-600">
              <EditNote />
              Add a note
            </button>
          ) : (
            <label className="flex flex-col gap-2 text-base font-semibold leading-[22px]">
              Note
              <input
                autoFocus
                type="text"
                enterKeyHint="done"
                maxLength={200}
                value={note}
                onChange={(event) => { calm(); setNote(event.target.value); }}
                placeholder="Write it here"
                className="h-[50px] w-full rounded-[14px] border border-gray-500 bg-white px-3.5 text-base font-medium text-gray-800 placeholder:text-gray-500"
              />
            </label>
          )}

          {total > 0 && (
            <div className="flex flex-col gap-0.5 border-t border-dashed border-gray-300 pt-3">
              <Row left={counted({ name, qty, many })} right={rupees(service.menuPrice * qty)} />
              <Row left="GST (5%)" right={rupees((service.price - service.menuPrice) * qty)} />
              <Row left="Total" right={rupees(total)} className="text-lg font-bold" />
              <p className="text-[13px] leading-[18px] text-gray-600">Pay at the front desk.</p>
            </div>
          )}

          {problem && <Problem>{problem}</Problem>}
          {state === "failed" && <Failure title="Not sent">Check your internet and try again.</Failure>}
          <Button onClick={() => send()} busy={state === "sending"} disabled={passed || after}>{state === "failed" ? `Try again${total ? ` · ${rupees(total)}` : ""}` : button}</Button>
        </fieldset>
      )}
    </Sheet>
  );
}
