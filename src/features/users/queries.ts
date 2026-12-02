import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/api/query-client";
import { createUser, fetchUser, fetchUsers, updateUser } from "./api";
import type { UserCreateRequest, UserListFilters, UserPatch } from "./types";

export function useUsersQuery(filters: UserListFilters = {}, enabled = true) {
  return useQuery({
    queryKey: queryKeys.users.list(filters),
    queryFn: () => fetchUsers(filters),
    enabled,
  });
}

export function useUserDetailQuery(userId: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.users.detail(userId),
    queryFn: () => fetchUser(userId),
    enabled: Boolean(userId) && enabled,
  });
}

export function useCreateUserMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: UserCreateRequest) => createUser(body),
    onSuccess: (created) => {
      queryClient.setQueryData(queryKeys.users.detail(created.id), created);
      void queryClient.invalidateQueries({ queryKey: queryKeys.users.all });
    },
  });
}

export function useUpdateUserMutation(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: UserPatch) => updateUser(userId, body),
    onSuccess: (updated) => {
      queryClient.setQueryData(queryKeys.users.detail(userId), updated);
      void queryClient.invalidateQueries({ queryKey: queryKeys.users.all });
    },
  });
}
