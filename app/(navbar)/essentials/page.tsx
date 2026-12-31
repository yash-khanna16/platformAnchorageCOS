"use client";
import React from "react";
import { useShared } from "../OrderingProvider";
import { CallButton, CartBar, DidNotLoad, DishRow, Loading, Nothing, Page, PlusGst, TopBar } from "../parts";

export default function Essentials() {
  const { menu, menuFailed, loadMenu } = useShared();
  return (
    <>
      <TopBar title="Essentials" />
      <Page className="pb-40">
        <div className="px-4">
          {!menu && (menuFailed ? <DidNotLoad what="The list" again={loadMenu} /> : <Loading rows={7} pictures={false} />)}
          {menu?.essentials.length === 0 && (
            <Nothing title="Nothing here right now">
              <CallButton />
            </Nothing>
          )}
          {!!menu?.essentials.length && <div className="pt-3"><PlusGst /></div>}
          <ul>
            {menu?.essentials.map((item) => <DishRow key={item.id} item={item} kind="essentials" />)}
          </ul>
        </div>
      </Page>
      <CartBar kind="essentials" />
    </>
  );
}
