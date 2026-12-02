import { apiClient } from "@/lib/api/client";
import type { components } from "@/lib/api/core";
import { unwrap } from "@/lib/api/errors";

export type Balance = components["schemas"]["Balance"];
export type BalancePage = components["schemas"]["BalancePage"];

export interface InventoryListFilters {
  location_id?: string;
  lot_id?: string;
  cursor?: string;
  limit?: number;
}

export async function fetchInventory(filters: InventoryListFilters = {}) {
  return unwrap(
    await apiClient.GET("/api/v1/inventory", {
      params: {
        query: {
          location_id: filters.location_id,
          lot_id: filters.lot_id,
          cursor: filters.cursor,
          limit: filters.limit ?? 20,
        },
      },
    }),
  );
}
