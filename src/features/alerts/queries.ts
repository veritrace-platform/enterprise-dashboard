import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "@/lib/api/query-client";
import {
  fetchIncidents,
  fetchIncidentsSummary,
  type IncidentListFilters,
} from "./api";

export function useIncidentsQuery(
  filters: IncidentListFilters = {},
  enabled = true,
) {
  return useQuery({
    queryKey: queryKeys.telemetry.incidents(filters),
    queryFn: () => fetchIncidents(filters),
    enabled,
  });
}

export function useIncidentsSummaryQuery(enabled = true) {
  return useQuery({
    queryKey: queryKeys.telemetry.incidentsSummary(),
    queryFn: fetchIncidentsSummary,
    enabled,
  });
}
