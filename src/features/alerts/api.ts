import { apiClient } from "@/lib/api/client";
import { unwrap } from "@/lib/api/errors";
import type { components } from "@/lib/api/telemetry";

export type Incident = components["schemas"]["Incident"];
export type IncidentPage = components["schemas"]["IncidentPage"];
export type IncidentSummary = components["schemas"]["IncidentSummary"];

export interface IncidentListFilters {
  state?: "open" | "resolved";
  cursor?: string;
  limit?: number;
}

export async function fetchIncidents(filters: IncidentListFilters = {}) {
  return unwrap(
    await apiClient.GET("/api/v1/telemetry/incidents", {
      params: {
        query: {
          state: filters.state,
          cursor: filters.cursor,
          limit: filters.limit ?? 20,
        },
      },
    }),
  );
}

export async function fetchIncidentsSummary() {
  return unwrap(await apiClient.GET("/api/v1/telemetry/incidents/summary"));
}
