import { apiClient } from "@/lib/api/client";
import { unwrap } from "@/lib/api/errors";
import type { UserCreateRequest, UserListFilters, UserPatch } from "./types";

export async function fetchUsers(filters: UserListFilters = {}) {
  return unwrap(
    await apiClient.GET("/api/v1/users", {
      params: {
        query: {
          role: filters.role,
          is_active: filters.is_active,
          cursor: filters.cursor,
          limit: filters.limit ?? 20,
        },
      },
    }),
  );
}

export async function fetchUser(userId: string) {
  return unwrap(
    await apiClient.GET("/api/v1/users/{user_id}", {
      params: { path: { user_id: userId } },
    }),
  );
}

export async function createUser(body: UserCreateRequest) {
  return unwrap(await apiClient.POST("/api/v1/users", { body }));
}

export async function updateUser(userId: string, body: UserPatch) {
  return unwrap(
    await apiClient.PATCH("/api/v1/users/{user_id}", {
      params: { path: { user_id: userId } },
      headers: { "Content-Type": "application/merge-patch+json" },
      body,
    }),
  );
}
