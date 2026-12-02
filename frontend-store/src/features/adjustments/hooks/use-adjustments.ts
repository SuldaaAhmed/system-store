"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { adjustmentsService } from "@/services/adjustments.service";
import type { ListParams } from "@/types/api.types";
import type {
  CreateAdjustmentInput,
  UpdateAdjustmentInput,
} from "../types/adjustment.types";

export const adjustmentsKeys = {
  all: ["adjustments"] as const,
  lists: () => [...adjustmentsKeys.all, "list"] as const,
  list: (params?: ListParams) => [...adjustmentsKeys.lists(), params ?? {}] as const,
  details: () => [...adjustmentsKeys.all, "detail"] as const,
  detail: (id: string) => [...adjustmentsKeys.details(), id] as const,
};

export function useAdjustments(params?: ListParams) {
  return useQuery({
    queryKey: adjustmentsKeys.list(params),
    queryFn: () => adjustmentsService.list(params),
  });
}

export function useAdjustment(id?: string) {
  return useQuery({
    queryKey: adjustmentsKeys.detail(id ?? ""),
    queryFn: () => adjustmentsService.get(id as string),
    enabled: Boolean(id),
  });
}

export function useCreateAdjustment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateAdjustmentInput) => adjustmentsService.create(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adjustmentsKeys.all });
      toast.success("Adjustment created successfully");
    },
    onError: (error: Error) => toast.error(error.message),
  });
}

export function useUpdateAdjustment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateAdjustmentInput }) =>
      adjustmentsService.update(id, payload),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: adjustmentsKeys.all });
      queryClient.invalidateQueries({ queryKey: adjustmentsKeys.detail(variables.id) });
      toast.success("Adjustment updated successfully");
    },
    onError: (error: Error) => toast.error(error.message),
  });
}

export function useDeleteAdjustment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => adjustmentsService.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adjustmentsKeys.all });
      toast.success("Adjustment deleted successfully");
    },
    onError: (error: Error) => toast.error(error.message),
  });
}
