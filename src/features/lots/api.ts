import { apiClient } from "@/lib/api/client";
import { unwrap } from "@/lib/api/errors";
import type { LotCommissionRequest, LotListFilters } from "./types";

export async function fetchLots(filters: LotListFilters = {}) {
  return unwrap(
    await apiClient.GET("/api/v1/lots", {
      params: {
        query: {
          product_id: filters.product_id,
          status: filters.status,
          cursor: filters.cursor,
          limit: filters.limit ?? 20,
        },
      },
    }),
  );
}

export async function fetchLot(lotId: string) {
  return unwrap(
    await apiClient.GET("/api/v1/lots/{lot_id}", {
      params: { path: { lot_id: lotId } },
    }),
  );
}

export async function commissionLot(body: LotCommissionRequest) {
  return unwrap(await apiClient.POST("/api/v1/lots", { body }));
}
