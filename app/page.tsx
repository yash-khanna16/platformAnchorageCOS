"use client";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { readRoom } from "@/lib/phone";
import SnowText, { SnowLedge } from "@/app/snow/SnowText";
import WelcomeWeather from "@/app/weather/WelcomeWeather";
import Logo from "./favicon.png";

// For guests who open the app without the QR in their room.
export default function Home() {
  const [room, setRoom] = useState("");
  const router = useRouter();

  // The last room on this phone, ready to be changed.
  useEffect(() => {
    const known = readRoom();
    if (known) setRoom((typed) => typed || known);
  }, []);

  return (
    <div className="font-montserrat text-ink">
      <div className="relative border-b p-4">
        <Image alt="Anchorage" src={Logo} height={36} width={36} />
        <SnowLedge />
      </div>
      <form
        className="mt-6 px-4"
        onSubmit={(e) => {
          e.preventDefault();
          // "Change the room" in the cart or beside a service comes here, and goes back there.
          const to = new URLSearchParams(window.location.search).get("to") ?? "";
          router.push(`/${["cart", "services"].includes(to) ? to : "home"}?room=${encodeURIComponent(room)}`);
        }}
      >
        <div className="font-semibold text-2xl"><SnowText>Welcome to Anchorage!</SnowText></div>
        <label htmlFor="room" className="block mt-4 text-slate-600 font-semibold">
          Enter your room number
        </label>
        <input
          id="room"
          type="number"
          value={room}
          onChange={(e) => setRoom(e.target.value)}
          className="p-4 border w-full my-4 outline outline-slate-300 rounded-xl"
        />
        <button
          disabled={room === ""}
          type="submit"
          className="w-full disabled:bg-gray-300 disabled:text-gray-400 text-white rounded-2xl font-semibold p-4 text-center bg-red-500"
        >
          Next
        </button>
      </form>
      <WelcomeWeather />
    </div>
  );
}
