"use client";

import { useQuery } from "@tanstack/react-query";
import { inventoryService } from "@/services/inventory.service";
import type { ListParams } from "@/types/api.types";

export const inventoryKeys = {
  all: ["inventory"] as const,
  lists: () => [...inventoryKeys.all, "list"] as const,
  list: (params?: ListParams) => [...inventoryKeys.lists(), params ?? {}] as const,
  overview: () => [...inventoryKeys.all, "overview"] as const,
  detail: (productId: string) => [...inventoryKeys.all, "detail", productId] as const,
  history: (params?: ListParams) => [...inventoryKeys.all, "history", params ?? {}] as const,
  lowStock: (params?: ListParams) => [...inventoryKeys.all, "low-stock", params ?? {}] as const,
  outOfStock: (params?: ListParams) =>
    [...inventoryKeys.all, "out-of-stock", params ?? {}] as const,
};

export function useInventory(params?: ListParams) {
  return useQuery({
    queryKey: inventoryKeys.list(params),
    queryFn: () => inventoryService.list(params),
  });
}

export function useInventoryOverview() {
  return useQuery({
    queryKey: inventoryKeys.overview(),
    queryFn: () => inventoryService.overview(),
  });
}

export function useInventoryItem(productId?: string) {
  return useQuery({
    queryKey: inventoryKeys.detail(productId ?? ""),
    queryFn: () => inventoryService.getByProduct(productId as string),
    enabled: Boolean(productId),
  });
}

export function useInventoryHistory(params?: ListParams) {
  return useQuery({
    queryKey: inventoryKeys.history(params),
    queryFn: () => inventoryService.history(params),
  });
}

export function useLowStock(params?: ListParams) {
  return useQuery({
    queryKey: inventoryKeys.lowStock(params),
    queryFn: () => inventoryService.lowStock(params),
  });
}

export function useOutOfStock(params?: ListParams) {
  return useQuery({
    queryKey: inventoryKeys.outOfStock(params),
    queryFn: () => inventoryService.outOfStock(params),
  });
}