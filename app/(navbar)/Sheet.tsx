"use client";
// A form that comes up from the bottom of the screen.
import { Modal } from "@mui/joy";
import React, { useEffect, useState } from "react";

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
  titleId: string;
  onClose: () => void;
  onSubmit: () => void; // Enter on the keyboard, or a button of the type "submit"
  children: React.ReactNode;
};

export default function Sheet({ titleId, onClose, onSubmit, children }: Props) {
  const covered = useKeyboard();
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    onSubmit();
  };
  return (
    <Modal open onClose={onClose} aria-labelledby={titleId} slotProps={{ backdrop: { sx: { backdropFilter: "none" } } }}>
      <div className="pointer-events-none fixed inset-0 flex items-end justify-center font-montserrat outline-none" style={{ paddingBottom: covered }}>
        <form noValidate onSubmit={submit} className="pointer-events-auto flex max-h-full w-full max-w-xl flex-col gap-3 overflow-y-auto rounded-t-3xl bg-white px-5 pb-6 pt-[26px] text-gray-800">
          {children}
        </form>
      </div>
    </Modal>
  );
}
