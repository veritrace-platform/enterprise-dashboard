import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/api/query-client";
import {
  createProduct,
  fetchProduct,
  fetchProducts,
  updateProduct,
} from "./api";
import type {
  ProductCreateRequest,
  ProductListFilters,
  ProductPatch,
} from "./types";

export function useProductsQuery(
  filters: ProductListFilters = {},
  enabled = true,
) {
  return useQuery({
    queryKey: queryKeys.products.list(filters),
    queryFn: () => fetchProducts(filters),
    enabled,
  });
}

export function useProductDetailQuery(productId: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.products.detail(productId),
    queryFn: () => fetchProduct(productId),
    enabled: Boolean(productId) && enabled,
  });
}

export function useCreateProductMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: ProductCreateRequest) => createProduct(body),
    onSuccess: (created) => {
      queryClient.setQueryData(queryKeys.products.detail(created.id), created);
      void queryClient.invalidateQueries({ queryKey: queryKeys.products.all });
    },
  });
}

export function useUpdateProductMutation(productId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: ProductPatch) => updateProduct(productId, body),
    onSuccess: (updated) => {
      queryClient.setQueryData(queryKeys.products.detail(productId), updated);
      void queryClient.invalidateQueries({ queryKey: queryKeys.products.all });
    },
  });
}
