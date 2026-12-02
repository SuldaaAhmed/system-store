"use client";

import * as React from "react";
import { ShieldAlert } from "lucide-react";
import { usePermissions } from "@/hooks/use-permissions";
import { EmptyState } from "@/components/shared/empty-state";

export interface PermissionGuardProps {
  permission?: string | string[];
  anyOf?: string[];
  fallback?: React.ReactNode;
  children: React.ReactNode;
}

export function PermissionGuard({
  permission,
  anyOf,
  fallback,
  children,
}: PermissionGuardProps) {
  const { can, canAny } = usePermissions();
  const allowed = permission ? can(permission) : anyOf ? canAny(anyOf) : true;

  if (!allowed) {
    return (
      fallback ?? (
        <EmptyState
          icon={ShieldAlert}
          title="Access restricted"
          description="You do not have permission to view this section. Contact your administrator if you believe this is a mistake."
        />
      )
    );
  }

  return <>{children}</>;
}