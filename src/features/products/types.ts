import type { components } from "@/lib/api/core";

export type Product = components["schemas"]["Product"];
export type ProductPage = components["schemas"]["ProductPage"];
export type ProductCreateRequest =
  components["schemas"]["ProductCreateRequest"];
export type ProductPatch = components["schemas"]["ProductPatch"];

export interface ProductListFilters {
  q?: string;
  is_active?: boolean;
  cursor?: string;
  limit?: number;
}
