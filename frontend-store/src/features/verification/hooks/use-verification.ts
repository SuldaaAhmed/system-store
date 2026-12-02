"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { verificationService } from "@/services/verification.service";
import type { ListParams } from "@/types/api.types";
import type {
  CreateVerificationInput,
  UpdateVerificationInput,
} from "../types/verification.types";

export const verificationKeys = {
  all: ["verification"] as const,
  lists: () => [...verificationKeys.all, "list"] as const,
  list: (params?: ListParams) => [...verificationKeys.lists(), params ?? {}] as const,
  details: () => [...verificationKeys.all, "detail"] as const,
  detail: (id: string) => [...verificationKeys.details(), id] as const,
};

export function useVerifications(params?: ListParams) {
  return useQuery({
    queryKey: verificationKeys.list(params),
    queryFn: () => verificationService.list(params),
  });
}

export function useVerification(id?: string) {
  return useQuery({
    queryKey: verificationKeys.detail(id ?? ""),
    queryFn: () => verificationService.get(id as string),
    enabled: Boolean(id),
  });
}

export function useCreateVerification() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateVerificationInput) => verificationService.create(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: verificationKeys.all });
      toast.success("Verification created successfully");
    },
    onError: (error: Error) => toast.error(error.message),
  });
}

export function useUpdateVerification() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateVerificationInput }) =>
      verificationService.update(id, payload),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: verificationKeys.all });
      queryClient.invalidateQueries({ queryKey: verificationKeys.detail(variables.id) });
      toast.success("Verification updated successfully");
    },
    onError: (error: Error) => toast.error(error.message),
  });
}

export function useDeleteVerification() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => verificationService.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: verificationKeys.all });
      toast.success("Verification deleted successfully");
    },
    onError: (error: Error) => toast.error(error.message),
  });
}
