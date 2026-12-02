"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { stockInService } from "@/services/stock-in.service";
import type { ListParams } from "@/types/api.types";
import type {
  CreateStockInInput,
  UpdateStockInInput,
} from "../types/stock-in.types";

export const stockInKeys = {
  all: ["stock-in"] as const,
  lists: () => [...stockInKeys.all, "list"] as const,
  list: (params?: ListParams) => [...stockInKeys.lists(), params ?? {}] as const,
  details: () => [...stockInKeys.all, "detail"] as const,
  detail: (id: string) => [...stockInKeys.details(), id] as const,
};

export function useStockInList(params?: ListParams) {
  return useQuery({
    queryKey: stockInKeys.list(params),
    queryFn: () => stockInService.list(params),
  });
}

export function useStockIn(id?: string) {
  return useQuery({
    queryKey: stockInKeys.detail(id ?? ""),
    queryFn: () => stockInService.get(id as string),
    enabled: Boolean(id),
  });
}

export function useCreateStockIn() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateStockInInput) => stockInService.create(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: stockInKeys.all });
      toast.success("Stock In created successfully");
    },
    onError: (error: Error) => toast.error(error.message),
  });
}

export function useUpdateStockIn() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateStockInInput }) =>
      stockInService.update(id, payload),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: stockInKeys.all });
      queryClient.invalidateQueries({ queryKey: stockInKeys.detail(variables.id) });
      toast.success("Stock In updated successfully");
    },
    onError: (error: Error) => toast.error(error.message),
  });
}

export function useDeleteStockIn() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => stockInService.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: stockInKeys.all });
      toast.success("Stock In deleted successfully");
    },
    onError: (error: Error) => toast.error(error.message),
  });
}
