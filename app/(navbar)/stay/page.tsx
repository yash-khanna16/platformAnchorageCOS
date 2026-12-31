"use client";
import { ChevronRight, DirectionsCar, Luggage, Phone, Restaurant, RoomService } from "@mui/icons-material";
import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useCallback, useEffect, useState } from "react";
import ThemeSwitch from "@/app/theme/ThemeSwitch";
import { ask, dayAndTime, hours, isOpen, Refused, Stay } from "@/lib/ordering";
import { TEA } from "@/lib/pictures";
import { servicesOf } from "@/lib/services";
import ConfirmSheet from "../ConfirmSheet";
import { useShared } from "../OrderingProvider";
import { Button, Card, FrontDesk, Page, Picture, TopBar } from "../parts";
import Video from "../Video";

const DAY = 24 * 60 * 60 * 1000;

const Line = ({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) => (
  <div className="flex items-start gap-3">
    <span className="mt-px text-red-600">{icon}</span>
    <div className="min-w-0 flex-1">{children}</div>
  </div>
);
const Small = ({ children }: { children: React.ReactNode }) => <div className="break-words text-sm leading-[21px] text-gray-600">{children}</div>;
const Head = ({ children }: { children: React.ReactNode }) => <h2 className="text-[17px] font-bold leading-[23px]">{children}</h2>;

export default function MyStay() {
  const { room, menu, link, orders } = useShared();
  const router = useRouter();
  const [stay, setStay] = useState<Stay | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "confirm" | "failed">("loading");
  const [asking, setAsking] = useState(false);

  const load = useCallback(async () => {
    setState("loading");
    try {
      const answer = await ask<({ ok: true } & Stay) | Refused>(room, "stay");
      setStay(answer.ok ? (answer as Stay) : null);
      setState(answer.ok ? "ready" : "confirm");
    } catch (error) {
      console.log(error);
      setState("failed");
    }
  }, [room]);
  useEffect(() => { load(); }, [load]);
  // Somebody comes back to an open page after check-out: it is asked again, and closes.
  const ends = stay?.checkout;
  useEffect(() => {
    const look = () => document.visibilityState === "visible" && ends && Date.now() > ends && load();
    document.addEventListener("visibilitychange", look);
    return () => document.removeEventListener("visibilitychange", look);
  }, [ends, load]);

  const canOrder = menu?.phase === "open" || menu?.phase === "night";
  const tea = canOrder && menu.dishes.some((dish) => dish.id === TEA && dish.orderable);
  const soon = stay?.cars[0] && stay.cars[0].at - Date.now() < DAY;
  const services = servicesOf(menu);
  const carAsked = orders?.some((order) => isOpen(order) && order.items.some((item) => item.icon === "car"));
  const toServices = () => router.push(link("/services"));

  return (
    <>
      <TopBar title="My stay"><ThemeSwitch /></TopBar>
      <Page className="bg-shell pb-24">
        <div className="flex flex-col gap-3 p-3">
          <Card className="flex flex-col gap-2 p-3.5">
            <Head>The story of Anchorage</Head>
            <Video />
          </Card>
          {state === "loading" && <div role="status" aria-label="Loading" className="h-[104px] animate-pulse rounded-2xl bg-gray-200" />}
          {(state === "confirm" || state === "failed") && (
            <Card className="flex flex-col gap-3 p-4">
              <Line icon={<DirectionsCar sx={{ fontSize: 26 }} />}>
                <Head>{state === "confirm" ? "Your car and check-out time" : "Your car did not load"}</Head>
                <Small>{state === "confirm" ? "Confirm it's you to see them." : "Check your internet and try again."}</Small>
              </Line>
              <Button look="line" low onClick={() => (state === "confirm" ? setAsking(true) : load())}>
                {state === "confirm" ? "Confirm it's you" : "Try again"}
              </Button>
            </Card>
          )}
          {state === "ready" && stay && (
            <>
              {stay.cars.length === 0 && !carAsked && services.some((service) => service.icon === "car") && (
                <Card className="flex flex-col gap-3 p-4">
                  <Line icon={<DirectionsCar sx={{ fontSize: 26 }} />}>
                    <Head>Do you need a car?</Head>
                    <Small>To the airport, a station or around Delhi</Small>
                  </Line>
                  <Button look="line" low onClick={toServices}>Book a car</Button>
                </Card>
              )}
              {stay.cars.length > 0 && (
                <Card className="flex flex-col gap-3 p-4">
                  {stay.cars.map((car, at) => (
                    <Line key={at} icon={<DirectionsCar sx={{ fontSize: 26 }} />}>
                      <Small>{at ? "Then" : "Your car leaves"}</Small>
                      <h2 className="text-2xl font-bold leading-[30px]">{dayAndTime(car.at)}</h2>
                      <Small>{car.from} to {car.to}</Small>
                    </Line>
                  ))}
                  {tea && soon && (
                    <Link href={link("/home")} className="flex items-center gap-3 border-t border-dashed border-gray-300 pt-3">
                      <Picture id={TEA} className="h-[52px] w-[52px] rounded-xl" />
                      <span className="flex-1">
                        <span className="block text-[15px] font-bold leading-5">Tea before you leave?</span>
                        <span className="block text-sm leading-5 text-gray-600">{menu.line}</span>
                      </span>
                      <ChevronRight className="text-red-600" />
                    </Link>
                  )}
                </Card>
              )}
              <Card>
                <Line icon={<Luggage />}>
                  <Head>Check-out</Head>
                  <Small>{dayAndTime(stay.checkout)}</Small>
                </Line>
              </Card>
            </>
          )}
          {menu && menu.buffets.length > 0 && (
            <Card>
              <Line icon={<Restaurant />}>
                <Head>Buffet times</Head>
                <dl className="mt-1">
                  {menu.buffets.map((buffet) => (
                    <div key={buffet.name} className="flex justify-between gap-3 text-[15px] leading-6">
                      <dt className="font-semibold">{buffet.name}</dt>
                      <dd className="text-right text-gray-600">{hours(buffet)}</dd>
                    </div>
                  ))}
                </dl>
              </Line>
            </Card>
          )}
          <Card className="flex flex-col gap-3 p-4">
            <Line icon={<Phone />}>
              <Head>Front desk</Head>
              <Small><FrontDesk />, day and night</Small>
            </Line>
            {services.length > 0 && <Button look="line" low onClick={toServices}><RoomService sx={{ fontSize: 20 }} />Ask in the app</Button>}
          </Card>
        </div>
      </Page>
      {asking && <ConfirmSheet button="Show my stay" onClose={() => setAsking(false)} onConfirmed={() => { setAsking(false); load(); }} />}
    </>
  );
}
