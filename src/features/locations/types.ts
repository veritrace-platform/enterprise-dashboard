import type { components } from "@/lib/api/core";

export type Location = components["schemas"]["Location"];
export type LocationPage = components["schemas"]["LocationPage"];
export type LocationCreateRequest =
  components["schemas"]["LocationCreateRequest"];
export type LocationPatch = components["schemas"]["LocationPatch"];

export interface LocationListFilters {
  is_active?: boolean;
  cursor?: string;
  limit?: number;
}
