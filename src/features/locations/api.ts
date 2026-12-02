import { apiClient } from "@/lib/api/client";
import { unwrap } from "@/lib/api/errors";
import type {
  LocationCreateRequest,
  LocationListFilters,
  LocationPatch,
} from "./types";

export async function fetchLocations(filters: LocationListFilters = {}) {
  return unwrap(
    await apiClient.GET("/api/v1/locations", {
      params: {
        query: {
          is_active: filters.is_active,
          cursor: filters.cursor,
          limit: filters.limit ?? 20,
        },
      },
    }),
  );
}

export async function fetchLocation(locationId: string) {
  return unwrap(
    await apiClient.GET("/api/v1/locations/{location_id}", {
      params: { path: { location_id: locationId } },
    }),
  );
}

export async function createLocation(body: LocationCreateRequest) {
  return unwrap(await apiClient.POST("/api/v1/locations", { body }));
}

export async function updateLocation(locationId: string, body: LocationPatch) {
  return unwrap(
    await apiClient.PATCH("/api/v1/locations/{location_id}", {
      params: { path: { location_id: locationId } },
      headers: { "Content-Type": "application/merge-patch+json" },
      body,
    }),
  );
}
