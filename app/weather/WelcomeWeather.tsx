"use client";
import React, { useEffect, useState } from "react";
import { Season, seasonOf } from "./seasons";
import Weather from "./Weather";

// For the welcome page. It has no room yet and so no menu that says which weather it is.
export default function WelcomeWeather() {
  const [season, setSeason] = useState<Season | null>(null);
  useEffect(() => {
    fetch("/api/ordering/snow", { cache: "no-store" })
      .then((response) => response.json())
      .then((answer) => setSeason(seasonOf(answer)))
      .catch(() => {}); // then without
  }, []);
  return <Weather season={season} page="/" highest={26} layer="z-[31]" className="inset-x-0 bottom-0 top-[20%]" toTheEdge />;
}
