import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "@/lib/api/query-client";
import {
  fetchShelfLifeAlerts,
  fetchShipmentWarnings,
  fetchThermalExposure,
  fetchWarningPerformance,
  fetchWarnings,
  type ShelfLifeAlertFilters,
  type WarningListFilters,
} from "./api";

const EXPOSURE_REFRESH_MS = 60_000;

export function useWarningsQuery(
  filters: WarningListFilters = {},
  enabled = true,
) {
  return useQuery({
    queryKey: queryKeys.telemetry.warnings(filters),
    queryFn: () => fetchWarnings(filters),
    enabled,
  });
}

/** Open warnings of every shipment the user can see: the bell, the overview, and the alert center share it. */
export function useOpenWarningsQuery(enabled = true) {
  return useWarningsQuery({ state: "open", limit: 100 }, enabled);
}

export function useShipmentWarningsQuery(
  sscc: string | undefined,
  enabled = true,
) {
  return useQuery({
    queryKey: queryKeys.telemetry.shipmentWarnings(sscc ?? ""),
    queryFn: () => fetchShipmentWarnings(sscc ?? ""),
    enabled: Boolean(sscc) && enabled,
  });
}

/** The figures change with every reading, so they are read again each minute until monitoring ends. */
export function useThermalExposureQuery(
  sscc: string | undefined,
  enabled = true,
) {
  return useQuery({
    queryKey: queryKeys.telemetry.thermalExposure(sscc ?? ""),
    queryFn: () => fetchThermalExposure(sscc ?? ""),
    enabled: Boolean(sscc) && enabled,
    refetchInterval: (query) =>
      query.state.data?.monitoring_ended === false
        ? EXPOSURE_REFRESH_MS
        : false,
  });
}

export function useShelfLifeAlertsQuery(
  filters: ShelfLifeAlertFilters = {},
  enabled = true,
) {
  return useQuery({
    queryKey: queryKeys.telemetry.shelfLifeAlerts(filters),
    queryFn: () => fetchShelfLifeAlerts(filters),
    enabled,
  });
}

/** Forecast quality of the last 7 days, the default window of the API. */
export function useWarningPerformanceQuery(enabled = true) {
  return useQuery({
    queryKey: queryKeys.telemetry.warningPerformance(),
    queryFn: fetchWarningPerformance,
    enabled,
  });
}
