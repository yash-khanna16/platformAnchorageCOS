"use client";
// Everything a guest can ask the front desk for. ?ask=<id> opens the sheet of one service, so that the
// phone's "back" closes it, and an email or another page can lead straight to it.
import { useSearchParams } from "next/navigation";
import React, { useEffect, useRef } from "react";
import { counted, isFood, isOpen, rupees, Service } from "@/lib/ordering";
import { servicesOf } from "@/lib/services";
import { useShared } from "../OrderingProvider";
import { stepName } from "../orders/steps";
import { CallButton, DidNotLoad, Loading, Nothing, OrderStrip, Page, TopBar, useNow } from "../parts";
import ServiceIcon from "../ServiceIcon";
import ServiceSheet from "./ServiceSheet";

const JUST_NOW = 2 * 60 * 60 * 1000;

type OneProps = { service: Service; onOpen: () => void };

function Tile({ service, onOpen }: OneProps) {
  const shape = "flex min-h-[102px] min-w-0 flex-col items-center justify-center rounded-2xl border p-1.5 text-center text-sm font-semibold leading-[18px]";
  const name = <span className="max-w-[92px] break-words">{service.name}</span>;
  return service.from ? (
    <div className={`${shape} gap-[5px] border-gray-200 bg-gray-100 text-gray-600`}>
      <span className="flex text-gray-400"><ServiceIcon name={service.icon} size={24} /></span>
      {name}
      <span className="text-[13px] font-bold leading-4">From {service.from}</span>
    </div>
  ) : (
    <button type="button" onClick={onOpen} className={`${shape} gap-2 border-offer bg-white text-gray-800`}>
      <span className="flex text-red-600"><ServiceIcon name={service.icon} size={30} /></span>
      {name}
    </button>
  );
}

const Line = ({ service, onOpen }: OneProps) => (
  <li className="flex items-center gap-3.5 border-b border-dashed border-gray-300 py-[13px] last:border-b-0">
    <div className={`flex min-w-0 flex-1 flex-col gap-[3px] ${service.from ? "text-gray-600" : ""}`}>
      <h3 className="break-words text-base font-semibold leading-[22px]">{service.name}</h3>
      <div className="text-[15px] font-semibold leading-5">{service.menuPrice ? rupees(service.menuPrice) : "Free"}</div>
      {service.text && <p className="whitespace-pre-line text-[13px] leading-[18px] text-gray-600">{service.text}</p>}
    </div>
    {service.from ? (
      <div className="flex min-h-11 w-[116px] shrink-0 items-center justify-center rounded-[14px] border border-gray-200 bg-gray-100 text-sm font-semibold text-gray-600">From {service.from}</div>
    ) : (
      <button
        type="button"
        aria-label={`${service.menuPrice ? "Book" : "Ask for"} ${service.name}`}
        onClick={onOpen}
        className="h-[46px] w-[116px] shrink-0 rounded-[14px] border border-offer bg-white text-[15px] font-bold text-red-600"
      >
        {service.menuPrice ? "BOOK" : "ASK"}
      </button>
    )}
  </li>
);

// What is on its way, or what was not possible a moment ago.
function Strip() {
  const { orders, declined } = useShared();
  const now = useNow();
  const open = (orders ?? []).filter((order) => !isFood(order) && isOpen(order));
  if (open.length > 1) return <OrderStrip text={`${open.length} requests`} />;
  if (open.length === 1) return <OrderStrip text={`${open[0].items.map(counted).join(", ")} · ${stepName(open[0])}`} />;
  const no = declined.find((one) => now - one.at < JUST_NOW);
  return no ? <OrderStrip text={`${counted(no)} · Not possible`} stopped /> : null;
}

export default function Services() {
  const { menu, menuFailed, loadMenu, link } = useShared();
  const asked = useSearchParams().get("ask");
  const groups = menu?.services?.groups ?? [];
  const found = servicesOf(menu).find((service) => service.id === asked);

  // Staff can switch a service off while a guest is asking for it. Then the sheet says so.
  const last = useRef<Service>();
  useEffect(() => {
    if (found) last.current = found;
  }, [found]);
  const service = found ?? (last.current?.id === asked ? last.current : undefined);

  const here = useRef(false); // opened on this page, so going back closes the sheet
  const open = ({ id }: Service) => {
    here.current = true;
    window.history.pushState(null, "", link("/services", `&ask=${id}`));
  };
  const close = () => {
    if (here.current) window.history.back();
    else window.history.replaceState(null, "", link("/services"));
  };

  const priced = groups.find((group) => group.services.some((one) => one.menuPrice > 0));
  return (
    <>
      <TopBar title="Services" />
      <Page className="pb-40">
        <div className="px-4">
          {!menu && (menuFailed ? <DidNotLoad what="The list" again={loadMenu} /> : <Loading rows={7} pictures={false} />)}
          {menu && groups.length === 0 && (
            <Nothing title="Nothing here right now">
              <CallButton />
            </Nothing>
          )}
          {groups.map((group, at) => {
            const free = group.services.every((one) => one.menuPrice === 0);
            return (
              <section key={group.name}>
                <div className={`flex items-center justify-between gap-3 ${at ? "min-h-12" : "min-h-[52px]"}`}>
                  <h2 className="min-w-0 break-words text-xl font-bold leading-[26px]">{group.name}</h2>
                  {free && <span className="text-[15px] font-bold leading-5 text-green-700">Free</span>}
                  {group === priced && <span className="text-right text-[13px] leading-[18px] text-gray-600">Prices are before GST.</span>}
                </div>
                {free ? (
                  <div className="mb-2.5 grid grid-cols-3 gap-2">
                    {group.services.map((one) => <Tile key={one.id} service={one} onOpen={() => open(one)} />)}
                  </div>
                ) : (
                  <ul>{group.services.map((one) => <Line key={one.id} service={one} onOpen={() => open(one)} />)}</ul>
                )}
              </section>
            );
          })}
        </div>
      </Page>
      <Strip />
      {service && <ServiceSheet key={service.id} service={service} onClose={close} />}
    </>
  );
}
