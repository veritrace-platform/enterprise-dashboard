import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/api/query-client";
import {
  createLocation,
  fetchLocation,
  fetchLocations,
  updateLocation,
} from "./api";
import type {
  LocationCreateRequest,
  LocationListFilters,
  LocationPatch,
} from "./types";

export function useLocationsQuery(
  filters: LocationListFilters = {},
  enabled = true,
) {
  return useQuery({
    queryKey: queryKeys.locations.list(filters),
    queryFn: () => fetchLocations(filters),
    enabled,
  });
}

export function useLocationDetailQuery(locationId: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.locations.detail(locationId),
    queryFn: () => fetchLocation(locationId),
    enabled: Boolean(locationId) && enabled,
  });
}

export function useCreateLocationMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: LocationCreateRequest) => createLocation(body),
    onSuccess: (created) => {
      queryClient.setQueryData(queryKeys.locations.detail(created.id), created);
      void queryClient.invalidateQueries({ queryKey: queryKeys.locations.all });
    },
  });
}

export function useUpdateLocationMutation(locationId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: LocationPatch) => updateLocation(locationId, body),
    onSuccess: (updated) => {
      queryClient.setQueryData(queryKeys.locations.detail(locationId), updated);
      void queryClient.invalidateQueries({ queryKey: queryKeys.locations.all });
    },
  });
}
