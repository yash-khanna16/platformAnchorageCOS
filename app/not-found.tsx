"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

// An address that doesn't exist leads to the start, as the pages without a room do.
export default function NotFound() {
  const router = useRouter();
  useEffect(() => router.replace("/"), [router]);
  return null;
}
