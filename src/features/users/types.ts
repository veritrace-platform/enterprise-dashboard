import type { components } from "@/lib/api/core";

export type User = components["schemas"]["User"];
export type UserPage = components["schemas"]["UserPage"];
export type UserCreateRequest = components["schemas"]["UserCreateRequest"];
export type UserPatch = components["schemas"]["UserPatch"];
export type Role = components["schemas"]["Role"];

export interface UserListFilters {
  role?: Role;
  is_active?: boolean;
  cursor?: string;
  limit?: number;
}
