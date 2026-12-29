"use client";
import { LinkOff } from "@mui/icons-material";
import React from "react";
import { TopBar } from "../(navbar)/parts";
import { Middle, Say, Title } from "../checkin/parts";

export default function DeadLink() {
  return (
    <div className="min-h-screen font-montserrat text-gray-800">
      <TopBar title="Today's meals" pill={null} />
      <main>
        <Middle>
          <LinkOff sx={{ fontSize: 48 }} className="text-gray-600" />
          <Title>This link no longer works</Title>
          <Say>Ask your manager for a new one.</Say>
        </Middle>
      </main>
    </div>
  );
}
