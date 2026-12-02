"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { stockOutService } from "@/services/stock-out.service";
import type { ListParams } from "@/types/api.types";
import type {
  CreateStockOutInput,
  UpdateStockOutInput,
} from "../types/stock-out.types";

export const stockOutKeys = {
  all: ["stock-out"] as const,
  lists: () => [...stockOutKeys.all, "list"] as const,
  list: (params?: ListParams) => [...stockOutKeys.lists(), params ?? {}] as const,
  details: () => [...stockOutKeys.all, "detail"] as const,
  detail: (id: string) => [...stockOutKeys.details(), id] as const,
};

export function useStockOutList(params?: ListParams) {
  return useQuery({
    queryKey: stockOutKeys.list(params),
    queryFn: () => stockOutService.list(params),
  });
}

export function useStockOut(id?: string) {
  return useQuery({
    queryKey: stockOutKeys.detail(id ?? ""),
    queryFn: () => stockOutService.get(id as string),
    enabled: Boolean(id),
  });
}

export function useCreateStockOut() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateStockOutInput) => stockOutService.create(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: stockOutKeys.all });
      toast.success("Stock Out created successfully");
    },
    onError: (error: Error) => toast.error(error.message),
  });
}

export function useUpdateStockOut() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateStockOutInput }) =>
      stockOutService.update(id, payload),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: stockOutKeys.all });
      queryClient.invalidateQueries({ queryKey: stockOutKeys.detail(variables.id) });
      toast.success("Stock Out updated successfully");
    },
    onError: (error: Error) => toast.error(error.message),
  });
}

export function useDeleteStockOut() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => stockOutService.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: stockOutKeys.all });
      toast.success("Stock Out deleted successfully");
    },
    onError: (error: Error) => toast.error(error.message),
  });
}
