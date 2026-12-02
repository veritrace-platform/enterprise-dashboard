"use client";

import dynamic from "next/dynamic";
import type { LocationMapPickerProps } from "./location-map-picker-client";

const LocationMapPickerDynamic = dynamic(
  () => import("./location-map-picker-client"),
  {
    ssr: false,
    loading: () => (
      <div className="h-64 w-full animate-pulse rounded-xl border bg-muted" />
    ),
  },
);

export function LocationMapPicker(props: LocationMapPickerProps) {
  return <LocationMapPickerDynamic {...props} />;
}
