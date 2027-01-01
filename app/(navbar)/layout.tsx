// Not from "@mui/joy": in a file without "use client" that sends the whole library to the phone, 96 KB.
import CircularProgress from "@mui/joy/CircularProgress";
import { Suspense } from "react";
import GuestWeather from "./GuestWeather";
import Navbar from "./Navbar";
import OrderingProvider from "./OrderingProvider";

export default function layout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <Suspense
      fallback={
        <div className="flex h-screen items-center justify-center">
          <CircularProgress />
        </div>
      }
    >
      <OrderingProvider>
        <div className="font-montserrat text-gray-800">{children}</div>
        <GuestWeather />
        <Navbar />
      </OrderingProvider>
    </Suspense>
  );
}
