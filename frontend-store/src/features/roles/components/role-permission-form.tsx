"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/shared/error-state";
import { usePermissionList } from "@/features/permissions/hooks/use-permissions";
import type { Permission } from "@/features/permissions/types/permission.types";
import { useRole, useUpdateRole } from "../hooks/use-roles";
import type { UpdateRoleInput } from "../types/role.types";

export function RolePermissionForm({ roleId }: { roleId: string }) {
  const router = useRouter();
  const { data: role, isLoading: roleLoading, isError, refetch } = useRole(roleId);
  const { data: permissionsData, isLoading: permissionsLoading } = usePermissionList({ limit: 500 });
  const updateRole = useUpdateRole();
  const [selected, setSelected] = React.useState<string[]>([]);

  React.useEffect(() => {
    if (role?.permissions) setSelected(role.permissions);
  }, [role]);

  const groups = React.useMemo(() => {
    const permissions = permissionsData?.data ?? [];
    return permissions.reduce<Record<string, Permission[]>>((acc, permission) => {
      const moduleName = permission.module || "general";
      acc[moduleName] = acc[moduleName] ?? [];
      acc[moduleName].push(permission);
      return acc;
    }, {});
  }, [permissionsData]);

  if (roleLoading || permissionsLoading) return <Skeleton className="h-96 w-full" />;
  if (isError || !role) return <ErrorState onRetry={() => refetch()} />;

  const toggle = (permissionId: string, checked: boolean) => {
    setSelected((current) =>
      checked ? [...current, permissionId] : current.filter((id) => id !== permissionId),
    );
  };

  const toggleModule = (permissions: Permission[], checked: boolean) => {
    const ids = permissions.map((permission) => permission.id);
    setSelected((current) =>
      checked
        ? Array.from(new Set([...current, ...ids]))
        : current.filter((id) => !ids.includes(id)),
    );
  };

  const save = async () => {
    await updateRole.mutateAsync({
      id: roleId,
      payload: { permissionIds: selected } as unknown as UpdateRoleInput,
    });
    router.push(`/roles/${roleId}`);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {selected.length} permission{selected.length === 1 ? "" : "s"} selected
        </p>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => router.back()}>
            Cancel
          </Button>
          <Button onClick={save} loading={updateRole.isPending}>
            Save permissions
          </Button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {Object.entries(groups).map(([module, permissions]) => {
          const allSelected = permissions.every((permission) => selected.includes(permission.id));
          return (
            <Card key={module}>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
                <CardTitle className="text-base capitalize">
                  {module.replace(/[-_]/g, " ")}
                </CardTitle>
                <div className="flex items-center gap-2">
                  <Checkbox
                    id={`module-${module}`}
                    checked={allSelected}
                    onCheckedChange={(checked) => toggleModule(permissions, checked === true)}
                  />
                  <Label htmlFor={`module-${module}`} className="text-xs font-normal">
                    All
                  </Label>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {permissions.map((permission) => (
                  <div key={permission.id} className="flex items-start gap-2">
                    <Checkbox
                      id={permission.id}
                      checked={selected.includes(permission.id)}
                      onCheckedChange={(checked) => toggle(permission.id, checked === true)}
                    />
                    <div className="space-y-0.5">
                      <Label htmlFor={permission.id} className="text-sm font-normal">
                        {permission.name}
                      </Label>
                      <p className="font-mono text-xs text-muted-foreground">{permission.key}</p>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}