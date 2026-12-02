import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { recallLot } from "@/features/recall/api";
import { queryKeys } from "@/lib/api/query-client";
import { commissionLot, fetchLot, fetchLots } from "./api";
import type { LotCommissionRequest, LotListFilters } from "./types";

export function useLotsQuery(filters: LotListFilters = {}, enabled = true) {
  return useQuery({
    queryKey: queryKeys.lots.list(filters),
    queryFn: () => fetchLots(filters),
    enabled,
  });
}

export function useLotDetailQuery(lotId: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.lots.detail(lotId),
    queryFn: () => fetchLot(lotId),
    enabled: Boolean(lotId) && enabled,
  });
}

export function useCommissionLotMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: LotCommissionRequest) => commissionLot(body),
    onSuccess: (created) => {
      queryClient.setQueryData(queryKeys.lots.detail(created.id), created);
      void queryClient.invalidateQueries({ queryKey: queryKeys.lots.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.inventory.all });
    },
  });
}

export function useRecallLotMutation(lotId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ reason }: { reason: string }) =>
      recallLot(lotId, { reason }),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: queryKeys.lots.detail(lotId),
      });
      void queryClient.invalidateQueries({ queryKey: queryKeys.lots.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.shipments.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.inventory.all });
    },
  });
}
