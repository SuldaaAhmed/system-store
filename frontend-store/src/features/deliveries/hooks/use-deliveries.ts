"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { deliveriesService } from "@/services/deliveries.service";
import type { ListParams } from "@/types/api.types";
import type {
  CreateDeliveryInput,
  UpdateDeliveryInput,
} from "../types/delivery.types";

export const deliveriesKeys = {
  all: ["deliveries"] as const,
  lists: () => [...deliveriesKeys.all, "list"] as const,
  list: (params?: ListParams) => [...deliveriesKeys.lists(), params ?? {}] as const,
  details: () => [...deliveriesKeys.all, "detail"] as const,
  detail: (id: string) => [...deliveriesKeys.details(), id] as const,
};

export function useDeliveries(params?: ListParams) {
  return useQuery({
    queryKey: deliveriesKeys.list(params),
    queryFn: () => deliveriesService.list(params),
  });
}

export function useDelivery(id?: string) {
  return useQuery({
    queryKey: deliveriesKeys.detail(id ?? ""),
    queryFn: () => deliveriesService.get(id as string),
    enabled: Boolean(id),
  });
}

export function useCreateDelivery() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateDeliveryInput) => deliveriesService.create(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: deliveriesKeys.all });
      toast.success("Delivery created successfully");
    },
    onError: (error: Error) => toast.error(error.message),
  });
}

export function useUpdateDelivery() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateDeliveryInput }) =>
      deliveriesService.update(id, payload),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: deliveriesKeys.all });
      queryClient.invalidateQueries({ queryKey: deliveriesKeys.detail(variables.id) });
      toast.success("Delivery updated successfully");
    },
    onError: (error: Error) => toast.error(error.message),
  });
}

export function useDeleteDelivery() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deliveriesService.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: deliveriesKeys.all });
      toast.success("Delivery deleted successfully");
    },
    onError: (error: Error) => toast.error(error.message),
  });
}
