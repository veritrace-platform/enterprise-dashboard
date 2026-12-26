"use client";

import dynamic from "next/dynamic";
import type { RouteMapProps } from "./route-map-client";

const RouteMapDynamic = dynamic(() => import("./route-map-client"), {
  ssr: false,
  loading: () => (
    <div className="h-64 w-full animate-pulse rounded-xl bg-slate-100" />
  ),
});

export function RouteMap(props: RouteMapProps) {
  return <RouteMapDynamic {...props} />;
}
