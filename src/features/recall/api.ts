import { apiClient } from "@/lib/api/client";
import type { components } from "@/lib/api/core";
import { unwrap } from "@/lib/api/errors";

export type Recall = components["schemas"]["Recall"];
export type RecallRequest = components["schemas"]["RecallRequest"];

export async function recallLot(lotId: string, body: RecallRequest) {
  return unwrap(
    await apiClient.POST("/api/v1/lots/{lot_id}/recall", {
      params: { path: { lot_id: lotId } },
      body,
    }),
  );
}
