"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { productsService } from "@/services/products.service";
import type { ListParams } from "@/types/api.types";
import type {
  CreateProductInput,
  UpdateProductInput,
} from "../types/product.types";

export const productsKeys = {
  all: ["products"] as const,
  lists: () => [...productsKeys.all, "list"] as const,
  list: (params?: ListParams) => [...productsKeys.lists(), params ?? {}] as const,
  details: () => [...productsKeys.all, "detail"] as const,
  detail: (id: string) => [...productsKeys.details(), id] as const,
};

export function useProducts(params?: ListParams) {
  return useQuery({
    queryKey: productsKeys.list(params),
    queryFn: () => productsService.list(params),
  });
}

export function useProduct(id?: string) {
  return useQuery({
    queryKey: productsKeys.detail(id ?? ""),
    queryFn: () => productsService.get(id as string),
    enabled: Boolean(id),
  });
}

export function useCreateProduct() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateProductInput) => productsService.create(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: productsKeys.all });
      toast.success("Product created successfully");
    },
    onError: (error: Error) => toast.error(error.message),
  });
}

export function useUpdateProduct() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateProductInput }) =>
      productsService.update(id, payload),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: productsKeys.all });
      queryClient.invalidateQueries({ queryKey: productsKeys.detail(variables.id) });
      toast.success("Product updated successfully");
    },
    onError: (error: Error) => toast.error(error.message),
  });
}

export function useDeleteProduct() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => productsService.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: productsKeys.all });
      toast.success("Product deleted successfully");
    },
    onError: (error: Error) => toast.error(error.message),
  });
}
