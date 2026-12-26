import { apiClient } from "@/lib/api/client";
import { unwrap } from "@/lib/api/errors";

export interface WarningListFilters {
  state?: "open" | "closed";
  cursor?: string;
  limit?: number;
}

export interface ShelfLifeAlertFilters {
  status?: "REDUCED" | "EXPIRED";
  cursor?: string;
  limit?: number;
}

export async function fetchWarnings(filters: WarningListFilters = {}) {
  return unwrap(
    await apiClient.GET("/api/v1/telemetry/warnings", {
      params: { query: { ...filters, limit: filters.limit ?? 20 } },
    }),
  );
}

export async function fetchShipmentWarnings(sscc: string) {
  return unwrap(
    await apiClient.GET("/api/v1/telemetry/shipments/{sscc}/warnings", {
      params: { path: { sscc }, query: { limit: 50 } },
    }),
  );
}

export async function fetchThermalExposure(sscc: string) {
  return unwrap(
    await apiClient.GET("/api/v1/telemetry/shipments/{sscc}/thermal-exposure", {
      params: { path: { sscc } },
    }),
  );
}

export async function fetchShelfLifeAlerts(
  filters: ShelfLifeAlertFilters = {},
) {
  return unwrap(
    await apiClient.GET("/api/v1/telemetry/shelf-life-alerts", {
      params: { query: { ...filters, limit: filters.limit ?? 20 } },
    }),
  );
}

export async function fetchWarningPerformance() {
  return unwrap(await apiClient.GET("/api/v1/telemetry/warnings/performance"));
}
