import { useEffect, useMemo, useState } from "react";
import { useSession } from "@/components/app-shell";
import {
  buildTrack,
  defaultResolution,
  mergeReadings,
  readingWindow,
  trackWindows,
  useShipmentWarningsQuery,
  useThermalExposureQuery,
} from "@/features/cold-chain";
import type { NotificationReading } from "@/lib/realtime/events";
import {
  useShipmentIncidentsQuery,
  useShipmentReadingsQuery,
  useShipmentTrackQuery,
} from "./queries/queries";
import type { Shipment } from "./types";

export type ReadingResolution = "raw" | "1m" | "15m";

/** More than the raw window holds for one device at the usual 5 s interval. */
const MAX_LIVE_READINGS = 1_000;
const BUCKET_REFRESH_MS = 60_000;

/** Everything the monitoring view shows about a shipment: stored readings joined with the live ones, and what they led to. */
export function useShipmentMonitoring(shipment: Shipment | undefined) {
  const { subscribeTelemetry } = useSession();
  const [chosenResolution, setResolution] = useState<ReadingResolution | null>(
    null,
  );
  const [live, setLive] = useState<NotificationReading[]>([]);
  const sscc = shipment?.sscc;
  const isMonitored = shipment?.status === "IN_TRANSIT";

  useEffect(() => {
    if (!isMonitored || !sscc) {
      return;
    }
    return subscribeTelemetry(sscc, (reading) => {
      setLive((previous) => [
        ...previous.slice(1 - MAX_LIVE_READINGS),
        reading,
      ]);
    });
  }, [sscc, isMonitored, subscribeTelemetry]);

  const exposureQuery = useThermalExposureQuery(sscc);
  const warningsQuery = useShipmentWarningsQuery(sscc);
  const incidentsQuery = useShipmentIncidentsQuery(sscc);

  // The reading windows depend on when the journey was last heard of, so they wait for the exposure or its failure.
  const windowKnown = !exposureQuery.isPending;
  const exposure = exposureQuery.data;
  const resolution = chosenResolution ?? defaultResolution(exposure);
  const chartQuery = useShipmentReadingsQuery(
    sscc,
    { resolution, ...readingWindow(exposure, resolution) },
    windowKnown,
    isMonitored && resolution !== "raw" ? BUCKET_REFRESH_MS : false,
  );
  const { windows, isWhole } = trackWindows(exposure);
  const trackReadings = useShipmentTrackQuery(sscc, windows, windowKnown);

  // Live readings extend the raw series; the averages of the other resolutions are read again every minute instead.
  const readings = useMemo(
    () =>
      mergeReadings(
        chartQuery.data?.items ?? [],
        resolution === "raw" ? live : [],
      ),
    [chartQuery.data?.items, live, resolution],
  );
  const track = useMemo(
    () => buildTrack(trackReadings, live),
    [trackReadings, live],
  );

  return {
    resolution,
    setResolution,
    readings,
    track,
    isWholeTrack: isWhole,
    incidents: incidentsQuery.data?.items,
    warnings: warningsQuery.data?.items,
    exposure,
    isLoading: exposureQuery.isPending || chartQuery.isPending,
    latestCelsius: track.at(-1)?.temperature_celsius ?? null,
  };
}

export type ShipmentMonitoring = ReturnType<typeof useShipmentMonitoring>;
