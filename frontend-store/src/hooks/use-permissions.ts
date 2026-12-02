"use client";

import { useAuth } from "@/providers/auth-provider";
import { hasAnyPermission, hasPermission } from "@/lib/permissions";

export function usePermissions() {
  const { user } = useAuth();
  const granted = user?.permissions ?? [];

  return {
    permissions: granted,
    can: (required?: string | string[] | null) => hasPermission(granted, required),
    canAny: (required?: string | string[] | null) => hasAnyPermission(granted, required),
    hasRole: (role: string) => user?.role?.name?.toLowerCase() === role.toLowerCase(),
    isSuperAdmin: user?.role?.name?.toLowerCase() === "super admin",
  };
}