"use client";
import { PlayArrow, VolumeUp } from "@mui/icons-material";
import React, { useEffect, useRef, useState } from "react";
import { track } from "@/lib/track";

const ID = "Dx91cUGQwCo";
const YOUTUBE = "https://www.youtube-nocookie.com";
const address = (more = "") => `${YOUTUBE}/embed/${ID}?start=55&autoplay=1&playsinline=1&rel=0${more}`;
const PLAYING = 1, PAUSED = 2; // YouTube's numbers

const frame = {
  title: "The story of Anchorage",
  allow: "autoplay; encrypted-media; picture-in-picture; fullscreen",
  referrerPolicy: "strict-origin-when-cross-origin",
} as const;

// Not for guests who asked for less motion or less data, or whose line is slow. Safari doesn't tell the last two.
const mayStart = () => {
  const line = (navigator as { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  const slow = line?.saveData || (line?.effectiveType && line.effectiveType !== "4g");
  return !slow && !matchMedia("(prefers-reduced-motion: reduce)").matches && !matchMedia("(prefers-reduced-data: reduce)").matches;
};

// "picture" until the guest taps it ("tapped") or the video starts by itself, without sound, once it is in view.
// Until it plays ("trying") the picture stays. An iPhone in Low Power Mode lets no video start by itself,
// so there it stays until the guest taps it, and the tap starts the player that is already waiting behind it.
type Step = "picture" | "trying" | "silent" | "sound" | "tapped";

export default function Video() {
  const [step, setStep] = useState<Step>("picture");
  const [inView, setInView] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const place = useRef<HTMLDivElement>(null);
  const player = useRef<HTMLIFrameElement | null>(null);
  const ready = useRef(false); // the player answers
  const gaveUp = useRef(false); // it never did
  const seen = useRef(false); // inView, for the player's messages
  const stopped = useRef(false); // by the guest, so it doesn't start again by itself

  const tell = (func: string) =>
    player.current?.contentWindow?.postMessage(JSON.stringify({ event: "command", func, args: [] }), YOUTUBE);

  // YouTube allows a start by itself only when more than half of the player can be seen.
  useEffect(() => {
    if (!box.current || !window.IntersectionObserver) return;
    let most = false;
    const look = () => {
      seen.current = most && document.visibilityState === "visible";
      setInView(seen.current);
    };
    const observer = new IntersectionObserver((all) => {
      most = all[all.length - 1].intersectionRatio >= 0.6;
      look();
    }, { threshold: 0.6, rootMargin: "-64px 0px" }); // without the bars at the top and the bottom
    observer.observe(box.current);
    document.addEventListener("visibilitychange", look);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", look);
    };
  }, []);

  useEffect(() => {
    if (step === "picture" && inView && !gaveUp.current && mayStart()) {
      // At once when the page opens with it in view. Not while the page still loads, and not when a guest only scrolls past.
      let wait: ReturnType<typeof setTimeout>;
      const soon = () => { wait = setTimeout(() => setStep("trying"), window.scrollY ? 400 : 0); };
      if (document.readyState === "complete") soon();
      else window.addEventListener("load", soon);
      return () => {
        clearTimeout(wait);
        window.removeEventListener("load", soon);
      };
    }
    if (step === "trying" && !inView && !ready.current) setStep("picture");
    if ((step === "silent" && !stopped.current) || (step === "trying" && ready.current)) tell(inView ? "playVideo" : "pauseVideo");
  }, [step, inView]);

  const byItself = step === "trying" || step === "silent" || step === "sound";
  useEffect(() => {
    if (!byItself || !place.current) return;
    const iframe = document.createElement("iframe");
    Object.assign(iframe, frame, { allowFullscreen: true, src: address(`&mute=1&enablejsapi=1&origin=${encodeURIComponent(location.origin)}`) });
    iframe.style.cssText = "display:block;width:100%;height:100%;border:0";
    // Hidden from Google Analytics in a shadow root: it counts every YouTube player with enablejsapi
    // as started by the guest, also one that starts by itself.
    const root = place.current.shadowRoot ?? place.current.attachShadow({ mode: "open" });
    root.replaceChildren(iframe);
    player.current = iframe;

    let started = false;
    let change: ReturnType<typeof setTimeout>;
    const hello = setInterval(() => iframe.contentWindow?.postMessage(JSON.stringify({ event: "listening", id: ID }), YOUTUBE), 100);
    const patience = setTimeout(() => {
      gaveUp.current = true;
      setStep("picture");
    }, 10000);

    const heard = (message: MessageEvent) => {
      if (message.source !== iframe.contentWindow || message.origin !== YOUTUBE) return;
      let info: { playerState?: number; muted?: boolean } | null = null;
      try {
        info = JSON.parse(message.data).info;
      } catch {}
      clearInterval(hello);
      clearTimeout(patience);
      ready.current = true;
      if (!info || typeof info !== "object") return;
      // Both count only when they last: a blocked start can say "playing" for a moment, and a phone that
      // is being locked can pause the video before the page hears of it.
      if (info.playerState !== undefined) clearTimeout(change);
      if (info.playerState === PLAYING) {
        stopped.current = false;
        change = setTimeout(() => {
          started = true;
          setStep((now) => (now === "trying" ? "silent" : now));
        }, 150);
      }
      if (info.playerState === PAUSED && started) change = setTimeout(() => { stopped.current = seen.current; }, 500);
      if (info.muted === false && started) setStep("sound"); // the guest can also use YouTube's own button
    };
    window.addEventListener("message", heard);
    return () => {
      clearInterval(hello);
      clearTimeout(patience);
      clearTimeout(change);
      window.removeEventListener("message", heard);
      root.replaceChildren();
      player.current = null;
      ready.current = false;
    };
  }, [byItself]);

  const withSound = () => {
    tell("unMute");
    tell("playVideo");
    setStep("sound");
  };

  // Counts only guests who chose to watch.
  useEffect(() => {
    if (step === "sound" || step === "tapped") track.videoStarted("Port to Port");
  }, [step]);

  return (
    <>
      <div ref={box} data-snow-off={step === "picture" || step === "trying" ? undefined : ""} className="relative aspect-video overflow-hidden rounded-[14px] bg-gray-900">
        {byItself && <div ref={place} className="h-full w-full" />}
        {step === "tapped" && <iframe {...frame} src={address()} allowFullScreen className="h-full w-full" />}
        {(step === "picture" || step === "trying") && (
          <button type="button" aria-label="Play the video" onClick={() => (ready.current ? withSound() : setStep("tapped"))} className="absolute inset-0 block h-full w-full">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/podcast.webp" alt="" loading="lazy" className="h-full w-full object-cover" />
            <span className="absolute left-1/2 top-1/2 -ml-9 -mt-[25px] flex h-[50px] w-[72px] items-center justify-center rounded-[14px] bg-red-600 text-white">
              <PlayArrow sx={{ fontSize: 36 }} />
            </span>
            <span className="absolute bottom-2 right-2 rounded bg-gray-900 px-1.5 text-xs font-semibold leading-[18px] text-white">55:12</span>
          </button>
        )}
      </div>
      {/* The button is below the video, because YouTube allows nothing on top of its player. */}
      <div className="flex min-h-[44px] items-center justify-between gap-3">
        <a href={`https://www.youtube.com/watch?v=${ID}&t=55s`} target="_blank" rel="noopener" className="text-[13px] leading-[18px] text-red-700 underline">
          Port to Port podcast, on YouTube
        </a>
        {step === "silent" && (
          <button
            type="button"
            onClick={withSound}
            className="flex h-11 shrink-0 items-center gap-1.5 rounded-full bg-red-600 px-4 text-sm font-semibold text-white"
          >
            <VolumeUp sx={{ fontSize: 20 }} />
            Turn on sound
          </button>
        )}
      </div>
    </>
  );
}
