"use client";
// In place of a page that broke. Mostly a piece of the app got lost when the internet dropped, and
// the browser asks for it again only when the whole page is loaded again.
import { CircularProgress } from "@mui/joy";
import { useCallback, useEffect, useState } from "react";
import { readTab, writeTab } from "@/lib/phone";
import { DidNotLoad } from "./(navbar)/parts";

const TRIED = "loaded-again";

export default function BrokenPage({ error }: { error: Error }) {
  const [failed, setFailed] = useState(false);

  // Only when the server answers, or the browser would show its own page about the internet.
  const again = useCallback(async () => {
    setFailed(false);
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), 8_000);
    try {
      await fetch(window.location.href, { cache: "no-store", signal: stop.signal });
      window.location.reload();
    } catch {
      setFailed(true);
    } finally {
      clearTimeout(timer);
    }
  }, []);

  useEffect(() => {
    console.log(error);
    // Once by itself. A page that breaks again right after that waits for the guest.
    if (Date.now() - (readTab<number>(TRIED) ?? 0) < 30_000) return setFailed(true);
    writeTab(TRIED, Date.now());
    again();
  }, [error, again]);

  return (
    <main className="min-h-screen font-montserrat text-gray-800">
      {failed ? (
        <DidNotLoad what="This page" again={again} />
      ) : (
        <div className="flex h-screen items-center justify-center">
          <CircularProgress />
        </div>
      )}
    </main>
  );
}
