import { apiClient } from "@/lib/api/client";
import { unwrap, unwrapVoid } from "@/lib/api/errors";
import type { PasswordChangeRequest, TenantPatch } from "./types";

export async function fetchMe() {
  return unwrap(await apiClient.GET("/api/v1/me"));
}

export async function changeOwnPassword(body: PasswordChangeRequest) {
  return unwrapVoid(await apiClient.POST("/api/v1/me/password", { body }));
}

export async function fetchTenantProfile() {
  return unwrap(await apiClient.GET("/api/v1/tenant"));
}

export async function updateTenantProfile(body: TenantPatch) {
  return unwrap(
    await apiClient.PATCH("/api/v1/tenant", {
      headers: { "Content-Type": "application/merge-patch+json" },
      body,
    }),
  );
}
