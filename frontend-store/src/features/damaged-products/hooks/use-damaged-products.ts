"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { damagedProductsService } from "@/services/damaged-products.service";
import type { ListParams } from "@/types/api.types";
import type {
  CreateDamagedProductInput,
  UpdateDamagedProductInput,
} from "../types/damaged-product.types";

export const damagedProductsKeys = {
  all: ["damaged-products"] as const,
  lists: () => [...damagedProductsKeys.all, "list"] as const,
  list: (params?: ListParams) => [...damagedProductsKeys.lists(), params ?? {}] as const,
  details: () => [...damagedProductsKeys.all, "detail"] as const,
  detail: (id: string) => [...damagedProductsKeys.details(), id] as const,
};

export function useDamagedProducts(params?: ListParams) {
  return useQuery({
    queryKey: damagedProductsKeys.list(params),
    queryFn: () => damagedProductsService.list(params),
  });
}

export function useDamagedProduct(id?: string) {
  return useQuery({
    queryKey: damagedProductsKeys.detail(id ?? ""),
    queryFn: () => damagedProductsService.get(id as string),
    enabled: Boolean(id),
  });
}

export function useCreateDamagedProduct() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateDamagedProductInput) => damagedProductsService.create(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: damagedProductsKeys.all });
      toast.success("Damaged Product created successfully");
    },
    onError: (error: Error) => toast.error(error.message),
  });
}

export function useUpdateDamagedProduct() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateDamagedProductInput }) =>
      damagedProductsService.update(id, payload),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: damagedProductsKeys.all });
      queryClient.invalidateQueries({ queryKey: damagedProductsKeys.detail(variables.id) });
      toast.success("Damaged Product updated successfully");
    },
    onError: (error: Error) => toast.error(error.message),
  });
}

export function useDeleteDamagedProduct() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => damagedProductsService.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: damagedProductsKeys.all });
      toast.success("Damaged Product deleted successfully");
    },
    onError: (error: Error) => toast.error(error.message),
  });
}
