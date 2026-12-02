"use client";

import * as React from "react";
import { SearchInput } from "@/components/shared/search-input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { usePermissionList } from "../hooks/use-permissions";
import type { Permission } from "../types/permission.types";

export function PermissionList() {
  const [search, setSearch] = React.useState("");
  const { data, isLoading, isError, refetch } = usePermissionList({ limit: 500 });

  const groups = React.useMemo(() => {
    const permissions = data?.data ?? [];
    const filtered = search
      ? permissions.filter(
          (permission) =>
            permission.name.toLowerCase().includes(search.toLowerCase()) ||
            permission.key.toLowerCase().includes(search.toLowerCase()) ||
            permission.module.toLowerCase().includes(search.toLowerCase()),
        )
      : permissions;

    return filtered.reduce<Record<string, Permission[]>>((acc, permission) => {
      const moduleName = permission.module || "general";
      acc[moduleName] = acc[moduleName] ?? [];
      acc[moduleName].push(permission);
      return acc;
    }, {});
  }, [data, search]);

  if (isError) return <ErrorState onRetry={() => refetch()} />;

  return (
    <div className="space-y-4">
      <SearchInput
        value={search}
        onChange={setSearch}
        placeholder="Search permissions..."
        className="max-w-sm"
      />
      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-40 w-full" />
          ))}
        </div>
      ) : Object.keys(groups).length === 0 ? (
        <EmptyState title="No permissions found" description="Try a different search term." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Object.entries(groups).map(([module, permissions]) => (
            <Card key={module}>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center justify-between text-base capitalize">
                  {module.replace(/[-_]/g, " ")}
                  <Badge variant="secondary">{permissions.length}</Badge>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2">
                  {permissions.map((permission) => (
                    <li key={permission.id} className="space-y-0.5">
                      <p className="text-sm font-medium">{permission.name}</p>
                      <p className="font-mono text-xs text-muted-foreground">{permission.key}</p>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}