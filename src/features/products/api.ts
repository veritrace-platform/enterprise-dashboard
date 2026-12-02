import { apiClient } from "@/lib/api/client";
import { unwrap } from "@/lib/api/errors";
import type {
  ProductCreateRequest,
  ProductListFilters,
  ProductPatch,
} from "./types";

export async function fetchProducts(filters: ProductListFilters = {}) {
  return unwrap(
    await apiClient.GET("/api/v1/products", {
      params: {
        query: {
          q: filters.q || undefined,
          is_active: filters.is_active,
          cursor: filters.cursor,
          limit: filters.limit ?? 20,
        },
      },
    }),
  );
}

export async function fetchProduct(productId: string) {
  return unwrap(
    await apiClient.GET("/api/v1/products/{product_id}", {
      params: { path: { product_id: productId } },
    }),
  );
}

export async function createProduct(body: ProductCreateRequest) {
  return unwrap(await apiClient.POST("/api/v1/products", { body }));
}

export async function updateProduct(productId: string, body: ProductPatch) {
  return unwrap(
    await apiClient.PATCH("/api/v1/products/{product_id}", {
      params: { path: { product_id: productId } },
      headers: { "Content-Type": "application/merge-patch+json" },
      body,
    }),
  );
}
