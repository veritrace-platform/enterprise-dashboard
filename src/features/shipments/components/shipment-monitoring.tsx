"use client";

import { Navigation, Thermometer } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { RouteMap } from "@/components/map/route-map";
import {
  findOpenWarning,
  outOfBoundsStretches,
  ShipmentWarnings,
  TemperatureChart,
  ThermalExposureCard,
  useColdChainFormat,
} from "@/features/cold-chain";
import { cn } from "@/lib/utils";
import { distanceKm, pathLengthKm } from "@/utils/geo";
import type { Shipment, ShipmentEvent } from "../types";
import type {
  ReadingResolution,
  ShipmentMonitoring,
} from "../use-shipment-monitoring";

const RESOLUTIONS: ReadingResolution[] = ["raw", "1m", "15m"];
const BUCKET_SECONDS = { raw: undefined, "1m": 60, "15m": 900 } as const;

export function ShipmentRouteCard({
  shipment,
  events,
  monitoring,
}: {
  shipment: Shipment;
  events: ShipmentEvent[];
  monitoring: ShipmentMonitoring;
}) {
  const t = useTranslations("shipments.route");
  const format = useColdChainFormat();
  const { track, isWholeTrack } = monitoring;
  const { min_temp_celsius: minTemp, max_temp_celsius: maxTemp } =
    shipment.product;

  const line = useMemo(
    () =>
      track.map(
        (point) => [point.latitude, point.longitude] as [number, number],
      ),
    [track],
  );
  const breachStretches = useMemo(
    () =>
      outOfBoundsStretches(track, minTemp, maxTemp).map((stretch) =>
        stretch.map(
          (point) => [point.latitude, point.longitude] as [number, number],
        ),
      ),
    [track, minTemp, maxTemp],
  );
  const origin = useMemo(
    () => toMapFacility(shipment.origin),
    [shipment.origin],
  );
  const destination = useMemo(
    () => toMapFacility(shipment.destination),
    [shipment.destination],
  );
  const checkpoints = useMemo(() => readCheckpoints(events), [events]);
  const labels = useMemo(
    () => ({
      map: t("map"),
      origin: t("origin"),
      destination: t("destination"),
      checkpoint: t("checkpoint"),
      current: t("current"),
      last: t("last"),
    }),
    [t],
  );

  const last = track.at(-1);
  const isMoving = shipment.status === "IN_TRANSIT";
  const figures = [
    {
      label: t("directDistance"),
      value: `${format.number(distanceKm(shipment.origin, shipment.destination), 1)} km`,
    },
    {
      label: t(isWholeTrack ? "travelled" : "travelledLately"),
      value:
        track.length > 1 ? `${format.number(pathLengthKm(track), 1)} km` : "—",
    },
    {
      label: t("toDestination"),
      value: last
        ? `${format.number(distanceKm(last, shipment.destination), 1)} km`
        : "—",
    },
  ];

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
      <header className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
          <Navigation className="size-4 text-[#2563EB]" aria-hidden="true" />
          <span>{t("title")}</span>
        </h3>
        <span className="text-[11px] font-semibold text-slate-500">
          {last
            ? t("positionAt", {
                time: format.time(Date.parse(last.recorded_at), !isMoving),
              })
            : t("noPosition")}
        </span>
      </header>

      <RouteMap
        origin={origin}
        destination={destination}
        checkpoints={checkpoints}
        track={line}
        breachStretches={breachStretches}
        isMoving={isMoving}
        labels={labels}
        className="mt-3.5 h-64 w-full overflow-hidden rounded-xl border border-slate-200"
      />

      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px] font-medium text-slate-600">
        <LegendItem color="bg-slate-900" label={shipment.origin.name} />
        <LegendItem color="bg-emerald-700" label={shipment.destination.name} />
        {checkpoints.length > 0 && (
          <LegendItem color="bg-violet-600" label={t("checkpoint")} />
        )}
        {breachStretches.length > 0 && (
          <LegendItem color="bg-rose-700" label={t("breachStretch")} />
        )}
      </ul>

      <dl className="mt-3 grid grid-cols-3 gap-2 border-t border-slate-100 pt-3 text-xs">
        {figures.map((figure) => (
          <div key={figure.label}>
            <dt className="font-medium text-slate-500">{figure.label}</dt>
            <dd className="mt-0.5 font-bold text-slate-900">{figure.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function ShipmentTemperatureCard({
  shipment,
  monitoring,
}: {
  shipment: Shipment;
  monitoring: ShipmentMonitoring;
}) {
  const t = useTranslations("coldChain.chart");
  const { resolution, setResolution, readings, isLoading } = monitoring;
  const warnings = monitoring.warnings ?? [];
  const openBreaches = (monitoring.incidents ?? []).filter(
    (incident) => incident.ended_at === null,
  ).length;
  const state =
    openBreaches > 0 ? "breach" : findOpenWarning(warnings) ? "warning" : "ok";

  return (
    <section className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
          <Thermometer className="size-4 text-[#2563EB]" aria-hidden="true" />
          <span>{t("title")}</span>
        </h3>
        <div className="flex items-center gap-1.5">
          <fieldset className="flex gap-1">
            <legend className="sr-only">{t("resolution")}</legend>
            {RESOLUTIONS.map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={resolution === value}
                onClick={() => setResolution(value)}
                className={cn(
                  "cursor-pointer rounded-md px-2 py-1 text-[11px] font-bold",
                  resolution === value
                    ? "bg-[#0F172A] text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200",
                )}
              >
                {t(`resolutions.${value}`)}
              </button>
            ))}
          </fieldset>
          <span
            className={cn(
              "rounded-md px-2 py-1 text-[11px] font-bold",
              state === "breach" && "bg-rose-50 text-rose-800",
              state === "warning" && "bg-amber-50 text-amber-900",
              state === "ok" && "bg-emerald-50 text-emerald-800",
            )}
          >
            {state === "breach"
              ? t("breachCount", { count: openBreaches })
              : t(state === "warning" ? "warningOpen" : "stable")}
          </span>
        </div>
      </header>

      {isLoading ? (
        <div className="h-60 animate-pulse rounded-xl bg-slate-100" />
      ) : readings.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-200 py-8 text-center text-xs text-slate-500">
          {t("empty")}
        </p>
      ) : (
        <TemperatureChart
          readings={readings}
          minTemp={shipment.product.min_temp_celsius}
          maxTemp={shipment.product.max_temp_celsius}
          incidents={monitoring.incidents}
          warnings={monitoring.warnings}
          bucketSeconds={BUCKET_SECONDS[resolution]}
          height={240}
        />
      )}

      <ShipmentWarnings warnings={warnings} />
    </section>
  );
}

export function ShipmentExposureCard({
  monitoring,
}: {
  monitoring: ShipmentMonitoring;
}) {
  return monitoring.exposure && monitoring.exposure.reading_count > 0 ? (
    <ThermalExposureCard exposure={monitoring.exposure} />
  ) : null;
}

function LegendItem({ color, label }: { color: string; label: string }) {
  return (
    <li className="flex items-center gap-1.5">
      <span aria-hidden="true" className={cn("size-2 rounded-full", color)} />
      {label}
    </li>
  );
}

function toMapFacility(facility: Shipment["origin"]) {
  return {
    name: facility.name,
    latitude: facility.latitude,
    longitude: facility.longitude,
    radiusMeters: facility.geo_fence_radius_meters,
  };
}

interface CheckpointData {
  facility?: { name?: string };
  position?: { latitude?: number; longitude?: number };
}

/** Where the driver scanned the shipment on the way: the event carries the device position, not the facility's. */
function readCheckpoints(events: ShipmentEvent[]) {
  return events.flatMap((event) => {
    if (event.event_type !== "shipment.checkpoint_recorded") {
      return [];
    }
    const { facility, position } = event.data as CheckpointData;
    return position?.latitude !== undefined && position.longitude !== undefined
      ? [
          {
            name: facility?.name ?? "",
            latitude: position.latitude,
            longitude: position.longitude,
          },
        ]
      : [];
  });
}
