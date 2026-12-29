import { CircularProgress } from "@mui/joy";
import { Suspense } from "react";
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
        <Navbar />
      </OrderingProvider>
    </Suspense>
  );
}
