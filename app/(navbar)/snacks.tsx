"use client";
// Three snacks that bring a free dish along. One tap orders both.
import { LocalOffer } from "@mui/icons-material";
import { useRouter } from "next/navigation";
import React from "react";
import { Dish, Menu, MenuOffer, rupees } from "@/lib/ordering";
import { pictureOf } from "@/lib/pictures";
import { Offers } from "./offers";
import { useShared } from "./OrderingProvider";
import { Mark, Picture } from "./parts";

// The server says which ones can be ordered now, the most ordered first. A tile needs a picture.
export const snacksOf = (menu: Menu, offer: MenuOffer): Dish[] =>
  (offer.snacks ?? []).flatMap((id) => menu.dishes.filter((dish) => dish.id === id && pictureOf(id)));

export const giftOf = (offer: MenuOffer) => Object.fromEntries((offer.free ?? []).map(({ id, qty }) => [id, qty]));

export function SnackTiles({ offer, snacks, onPick }: { offer: MenuOffer; snacks: Dish[]; onPick: (snack: Dish) => void }) {
  const { find } = useShared();
  const free = offer.free?.[0]?.id ?? "";
  const gift = find(free)?.name.toLowerCase();
  return (
    <div className="grid grid-cols-3 gap-2">
      {snacks.slice(0, 3).map((dish) => (
        <button
          key={dish.id}
          type="button"
          aria-label={`Order ${dish.name}${gift ? ` with a free ${gift}` : ""}, ${rupees(dish.menuPrice)}`}
          onClick={() => onPick(dish)}
          className="flex min-w-0 flex-col overflow-hidden rounded-[14px] bg-white text-center shadow-[0_1px_3px_rgba(31,41,55,.12)]"
        >
          <span className="relative block w-full">
            <Picture id={dish.id} className="block h-[78px] w-full" />
            <span className="absolute left-1.5 top-1.5 rounded-[5px] bg-white p-0.5"><Mark veg={dish.veg} size={13} className="block" /></span>
            <Picture id={free} className="absolute -bottom-[15px] right-1.5 h-9 w-9 rounded-full border-2 border-white" />
          </span>
          <span className="flex min-h-[52px] w-full flex-1 items-center justify-center px-[5px] pt-4 text-[13px] font-semibold leading-[17px]">
            <span className="min-w-0 break-words text-balance">{dish.name}</span>
          </span>
          <span className="m-2 flex h-[34px] items-center justify-center rounded-full bg-red-600 text-[15px] font-bold leading-5 text-white">{rupees(dish.menuPrice)}</span>
        </button>
      ))}
    </div>
  );
}

// On the menu, in place of the line that only names the offers. The others stand at its foot.
export function SnackCard({ offer, snacks, others }: { offer: MenuOffer; snacks: Dish[]; others: MenuOffer[] }) {
  const { fill, link } = useShared();
  const router = useRouter();
  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-offer bg-red-50 p-3">
      <div className="flex items-center gap-2.5 px-0.5">
        <LocalOffer className="text-red-600" />
        <div className="min-w-0 flex-1">
          <h2 className="text-base font-bold leading-[21px]">{offer.title}</h2>
          <p className="text-[13px] leading-[18px] text-gray-600">Pick a snack. We bring both to your room.</p>
        </div>
      </div>
      <SnackTiles
        offer={offer}
        snacks={snacks}
        onPick={(snack) => {
          fill("food", { [snack.id]: 1, ...giftOf(offer) }, "Snack card");
          router.push(link("/cart"));
        }}
      />
      {others.length > 0 && <Offers offers={others} small />}
    </section>
  );
}
