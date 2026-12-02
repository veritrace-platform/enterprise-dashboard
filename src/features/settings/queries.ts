import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/api/query-client";
import {
  changeOwnPassword,
  fetchMe,
  fetchTenantProfile,
  updateTenantProfile,
} from "./api";
import type { PasswordChangeRequest, TenantPatch } from "./types";

export function useMeQuery(enabled = true) {
  return useQuery({
    queryKey: queryKeys.auth.me(),
    queryFn: fetchMe,
    enabled,
  });
}

export function useChangePasswordMutation() {
  return useMutation({
    mutationFn: (body: PasswordChangeRequest) => changeOwnPassword(body),
  });
}

export function useTenantProfileQuery(enabled = true) {
  return useQuery({
    queryKey: queryKeys.tenant.detail(),
    queryFn: fetchTenantProfile,
    enabled,
  });
}

export function useUpdateTenantProfileMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: TenantPatch) => updateTenantProfile(body),
    onSuccess: (updated) => {
      queryClient.setQueryData(queryKeys.tenant.detail(), updated);
      void queryClient.invalidateQueries({ queryKey: queryKeys.auth.me() });
    },
  });
}
