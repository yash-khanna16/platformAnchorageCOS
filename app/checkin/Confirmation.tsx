"use client";
import { ArrowForward, Check, Lock } from "@mui/icons-material";
import { useRouter } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import React, { useEffect, useState } from "react";
import { Button, Picture } from "../(navbar)/parts";
import { ask, Menu } from "@/lib/ordering";
import { forgetBaskets, saveOpen, saveRoom } from "@/lib/phone";
import { TEA } from "@/lib/pictures";
import { track } from "@/lib/track";
import { BookingDataType } from "./page";

export default function Confirmation({ selectedBooking }: { selectedBooking: BookingDataType }) {
  const router = useRouter();
  const { name, room } = selectedBooking;
  const [offer, setOffer] = useState<Menu["offers"][number]>();
  const menuPath = `/home?room=${encodeURIComponent(room)}`;

  useEffect(() => {
    // Many guests check in on the front desk's phone: nobody should find the last guest's cart
    // or orders, or order in the name of a room mate.
    forgetBaskets();
    saveOpen([]);
    saveRoom(room);
    window.scrollTo(0, 0);
    ask(room, "forget", {})
      .then(() => ask<Menu>(room, "menu"))
      .then((menu) => setOffer(menu.offers[0]))
      .catch((error) => console.log(error)); // the page is complete without an offer
  }, [room]);

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center gap-3.5 px-6 pb-8 pt-[30px] text-center font-montserrat text-gray-800">
      <span className="flex h-[84px] w-[84px] items-center justify-center rounded-full bg-green-700 text-white">
        <Check sx={{ fontSize: 52 }} />
      </span>
      <h1 className="text-[28px] font-bold leading-[34px]">Check-In Successful!</h1>
      <div className="w-full">
        <div className="leading-6 text-gray-600">Thank you,</div>
        <div className="break-words text-2xl font-bold uppercase leading-8 text-red-600">{name.trim()}</div>
        <div className="leading-6 text-gray-600">Your room is {room}</div>
      </div>

      <div className="flex w-full flex-col gap-3.5 rounded-[20px] border border-offer bg-red-50 p-[18px] text-left">
        <div className="flex items-center gap-3.5">
          <div className="min-w-0 flex-1">
            <h2 className="text-[21px] font-bold leading-[27px]">{offer?.title ?? "Order food from your phone"}</h2>
            <p className="mt-1.5 text-sm leading-[21px]">
              {offer ? `${offer.text ? `${offer.text.replace(/\.$/, "")}. ` : ""}No code needed.` : "Tea, snacks and meals."}
            </p>
          </div>
          <Picture id={TEA} className="h-[92px] w-[92px] shrink-0 rounded-2xl" />
        </div>
        <div className="flex items-center gap-3.5 rounded-[14px] bg-white p-3">
          <div className="shrink-0 rounded-lg bg-paper p-1.5">
            <QRCodeSVG
              value={`${window.location.origin}${menuPath}&utm_source=check_in_page&utm_medium=qr`}
              title="Code that opens the menu"
              size={116}
              level="M"
              marginSize={2}
            />
          </div>
          <p className="flex-1 text-[15px] font-semibold leading-[22px]">At the front desk? Scan this with your phone.</p>
        </div>
        <Button
          onClick={() => {
            track.tapped("menu button", "Check-in page");
            router.push(menuPath);
          }}
        >
          See the menu
          <ArrowForward sx={{ fontSize: 22 }} />
        </Button>
      </div>

      <div className="flex items-center gap-2 text-left text-[13px] leading-[18px] text-gray-600">
        <Lock sx={{ fontSize: 18 }} />
        <span>Your document is secure and will be deleted post-verification</span>
      </div>
    </main>
  );
}
