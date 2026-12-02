import type { components } from "@/lib/api/core";

export type Lot = components["schemas"]["Lot"];
export type LotPage = components["schemas"]["LotPage"];
export type LotStatus = components["schemas"]["LotStatus"];
export type LotCommissionRequest =
  components["schemas"]["LotCommissionRequest"];

export interface LotListFilters {
  product_id?: string;
  status?: LotStatus;
  cursor?: string;
  limit?: number;
}
