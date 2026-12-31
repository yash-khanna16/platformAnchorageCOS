"use client";
// The picture of a service. The names are the server's, staff choose one of them on Manage Items.
import {
  Alarm, Bed, Build, CleaningServices, ContentCut, DirectionsBus, DirectionsCar, DirectionsSubway,
  LocalLaundryService, Map as MapIcon, Print, RoomService, Soap, Train,
} from "@mui/icons-material";
import { createSvgIcon } from "@mui/material/utils";
import React from "react";

const Towel = createSvgIcon(
  <path fillRule="evenodd" d="M7.6 2.6h9.2a3.6 3.6 0 0 0-1.6 3V21.4H4V6.2a3.6 3.6 0 0 1 3.6-3.6zM4 15h11.2v1.5H4zM4 17.7h11.2v1.5H4zM18.4 3.6a2 2 0 0 1 2 2V14h-3.6V5.4a1.7 1.7 0 0 1 1.6-1.8z" />,
  "Towel"
);

const icons: Record<string, typeof RoomService> = {
  bell: RoomService,
  car: DirectionsCar,
  metro: DirectionsSubway,
  train: Train,
  bus: DirectionsBus,
  towel: Towel,
  cleaning: CleaningServices,
  soap: Soap,
  bed: Bed,
  repair: Build,
  alarm: Alarm,
  laundry: LocalLaundryService,
  haircut: ContentCut,
  print: Print,
  tour: MapIcon,
};

export default function ServiceIcon({ name, size }: { name: string | null; size: number }) {
  const Icon = icons[name ?? ""] ?? RoomService;
  return <Icon sx={{ fontSize: size }} />;
}
