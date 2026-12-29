"use client";
import { PlayArrow } from "@mui/icons-material";
import React, { useState } from "react";
import { track } from "@/lib/track";

const ID = "Dx91cUGQwCo";

// YouTube's own player, loaded only when a guest wants to watch.
export default function Video() {
  const [playing, setPlaying] = useState(false);
  return (
    <>
      <div className="relative aspect-video overflow-hidden rounded-[14px] bg-gray-900">
        {playing ? (
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${ID}?start=55&autoplay=1&playsinline=1&rel=0`}
            title="The story of Anchorage"
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
            className="h-full w-full"
          />
        ) : (
          <button
            type="button"
            aria-label="Play the video"
            onClick={() => {
              setPlaying(true);
              track.videoStarted("Port to Port");
            }}
            className="block h-full w-full"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/podcast.webp" alt="" loading="lazy" className="h-full w-full object-cover" />
            <span className="absolute left-1/2 top-1/2 -ml-9 -mt-[25px] flex h-[50px] w-[72px] items-center justify-center rounded-[14px] bg-red-600 text-white">
              <PlayArrow sx={{ fontSize: 36 }} />
            </span>
            <span className="absolute bottom-2 right-2 rounded bg-gray-900 px-1.5 text-xs font-semibold leading-[18px] text-white">55:12</span>
          </button>
        )}
      </div>
      <a href={`https://www.youtube.com/watch?v=${ID}&t=55s`} target="_blank" rel="noopener" className="self-start text-[13px] leading-[18px] text-red-700 underline">
        Port to Port podcast, on YouTube
      </a>
    </>
  );
}
