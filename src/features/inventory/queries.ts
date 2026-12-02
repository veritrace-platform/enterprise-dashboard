import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "@/lib/api/query-client";
import { fetchInventory, type InventoryListFilters } from "./api";

export function useInventoryQuery(
  filters: InventoryListFilters = {},
  enabled = true,
) {
  return useQuery({
    queryKey: queryKeys.inventory.list(filters),
    queryFn: () => fetchInventory(filters),
    enabled,
  });
}
