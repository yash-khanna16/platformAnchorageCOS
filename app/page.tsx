"use client";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState } from "react";
import Logo from "./favicon.png";

// For guests who open the app without the QR in their room.
export default function Home() {
  const [room, setRoom] = useState("");
  const router = useRouter();

  return (
    <div className="font-montserrat text-[#141414]">
      <div className="border-b p-4">
        <Image alt="Anchorage" src={Logo} height={36} width={36} />
      </div>
      <form
        className="mt-6 px-4"
        onSubmit={(e) => {
          e.preventDefault();
          router.push(`/home?room=${room}`);
        }}
      >
        <div className="font-semibold text-2xl">Welcome to Anchorage!</div>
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
    </div>
  );
}
