"use client";

import { useQuery } from "@tanstack/react-query";
import { permissionsService } from "@/services/permissions.service";
import type { ListParams } from "@/types/api.types";

export const permissionKeys = {
  all: ["permissions"] as const,
  list: (params?: ListParams) => [...permissionKeys.all, "list", params ?? {}] as const,
};

export function usePermissionList(params?: ListParams) {
  return useQuery({
    queryKey: permissionKeys.list(params),
    queryFn: () => permissionsService.list(params),
  });
}