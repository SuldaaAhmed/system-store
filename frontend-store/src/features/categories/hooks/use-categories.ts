"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { categoriesService } from "@/services/categories.service";
import type { ListParams } from "@/types/api.types";
import type {
  CreateCategoryInput,
  UpdateCategoryInput,
} from "../types/category.types";

export const categoriesKeys = {
  all: ["categories"] as const,
  lists: () => [...categoriesKeys.all, "list"] as const,
  list: (params?: ListParams) => [...categoriesKeys.lists(), params ?? {}] as const,
  details: () => [...categoriesKeys.all, "detail"] as const,
  detail: (id: string) => [...categoriesKeys.details(), id] as const,
};

export function useCategories(params?: ListParams) {
  return useQuery({
    queryKey: categoriesKeys.list(params),
    queryFn: () => categoriesService.list(params),
  });
}

export function useCategory(id?: string) {
  return useQuery({
    queryKey: categoriesKeys.detail(id ?? ""),
    queryFn: () => categoriesService.get(id as string),
    enabled: Boolean(id),
  });
}

export function useCreateCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateCategoryInput) => categoriesService.create(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: categoriesKeys.all });
      toast.success("Category created successfully");
    },
    onError: (error: Error) => toast.error(error.message),
  });
}

export function useUpdateCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateCategoryInput }) =>
      categoriesService.update(id, payload),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: categoriesKeys.all });
      queryClient.invalidateQueries({ queryKey: categoriesKeys.detail(variables.id) });
      toast.success("Category updated successfully");
    },
    onError: (error: Error) => toast.error(error.message),
  });
}

export function useDeleteCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => categoriesService.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: categoriesKeys.all });
      toast.success("Category deleted successfully");
    },
    onError: (error: Error) => toast.error(error.message),
  });
}
