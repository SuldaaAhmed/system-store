"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { rolesService } from "@/services/roles.service";
import type { ListParams } from "@/types/api.types";
import type {
  CreateRoleInput,
  UpdateRoleInput,
} from "../types/role.types";

export const rolesKeys = {
  all: ["roles"] as const,
  lists: () => [...rolesKeys.all, "list"] as const,
  list: (params?: ListParams) => [...rolesKeys.lists(), params ?? {}] as const,
  details: () => [...rolesKeys.all, "detail"] as const,
  detail: (id: string) => [...rolesKeys.details(), id] as const,
};

export function useRoles(params?: ListParams) {
  return useQuery({
    queryKey: rolesKeys.list(params),
    queryFn: () => rolesService.list(params),
  });
}

export function useRole(id?: string) {
  return useQuery({
    queryKey: rolesKeys.detail(id ?? ""),
    queryFn: () => rolesService.get(id as string),
    enabled: Boolean(id),
  });
}

export function useCreateRole() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateRoleInput) => rolesService.create(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: rolesKeys.all });
      toast.success("Role created successfully");
    },
    onError: (error: Error) => toast.error(error.message),
  });
}

export function useUpdateRole() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateRoleInput }) =>
      rolesService.update(id, payload),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: rolesKeys.all });
      queryClient.invalidateQueries({ queryKey: rolesKeys.detail(variables.id) });
      toast.success("Role updated successfully");
    },
    onError: (error: Error) => toast.error(error.message),
  });
}

export function useDeleteRole() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => rolesService.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: rolesKeys.all });
      toast.success("Role deleted successfully");
    },
    onError: (error: Error) => toast.error(error.message),
  });
}
