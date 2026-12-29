"use client";
import React, { useEffect, useState } from "react";
import Snow from "./Snow";

// For the welcome page. It has no room yet and so no menu that says whether it snows.
export default function WelcomeSnow() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    fetch("/api/ordering/snow", { cache: "no-store" })
      .then((response) => response.json())
      .then(({ snow }) => setOn(snow === true))
      .catch(() => {}); // then without
  }, []);
  return <Snow on={on} page="/" highest={26} layer="z-[31]" className="inset-x-0 bottom-0 top-[20%]" toTheEdge />;
}
