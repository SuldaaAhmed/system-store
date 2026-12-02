"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { customersService } from "@/services/customers.service";
import type { ListParams } from "@/types/api.types";
import type {
  CreateCustomerInput,
  UpdateCustomerInput,
} from "../types/customer.types";

export const customersKeys = {
  all: ["customers"] as const,
  lists: () => [...customersKeys.all, "list"] as const,
  list: (params?: ListParams) => [...customersKeys.lists(), params ?? {}] as const,
  details: () => [...customersKeys.all, "detail"] as const,
  detail: (id: string) => [...customersKeys.details(), id] as const,
};

export function useCustomers(params?: ListParams) {
  return useQuery({
    queryKey: customersKeys.list(params),
    queryFn: () => customersService.list(params),
  });
}

export function useCustomer(id?: string) {
  return useQuery({
    queryKey: customersKeys.detail(id ?? ""),
    queryFn: () => customersService.get(id as string),
    enabled: Boolean(id),
  });
}

export function useCreateCustomer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateCustomerInput) => customersService.create(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: customersKeys.all });
      toast.success("Customer created successfully");
    },
    onError: (error: Error) => toast.error(error.message),
  });
}

export function useUpdateCustomer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateCustomerInput }) =>
      customersService.update(id, payload),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: customersKeys.all });
      queryClient.invalidateQueries({ queryKey: customersKeys.detail(variables.id) });
      toast.success("Customer updated successfully");
    },
    onError: (error: Error) => toast.error(error.message),
  });
}

export function useDeleteCustomer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => customersService.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: customersKeys.all });
      toast.success("Customer deleted successfully");
    },
    onError: (error: Error) => toast.error(error.message),
  });
}
