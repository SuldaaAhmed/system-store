"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/shared/status-badge";
import { ErrorState } from "@/components/shared/error-state";
import { PageLoader } from "@/components/shared/page-loader";
import { useConfirm } from "@/hooks/use-confirm";
import { formatCurrency, formatDate } from "@/lib/formatters";
import { useUser, useDeleteUser } from "../hooks/use-users";

export function UserDetails({ id }: { id: string }) {
  const router = useRouter();
  const confirm = useConfirm();
  const { data: item, isLoading, isError, refetch } = useUser(id);
  const { mutate: deleteItem, isPending: isDeleting } = useDeleteUser();

  if (isLoading) return <PageLoader label="Loading users..." />;
  if (isError || !item) {
    return <ErrorState onRetry={() => refetch()} />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="ghost" size="sm" onClick={() => router.push("/users")}>
          <ArrowLeft className="size-4" />
          Back to users
        </Button>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link href={`/users/$${id}/edit`}>
              <Pencil className="size-4" />
              Edit
            </Link>
          </Button>
          <Button
            variant="destructive" size="sm"
            loading={isDeleting}
            onClick={async () => {
              const ok = await confirm({
                title: "Delete User?",
                description: "This action cannot be undone.",
                destructive: true,
                confirmLabel: "Delete",
              });
              if (ok) {
                deleteItem(id, {
                  onSuccess: () => router.push("/users"),
                });
              }
            }}
          >
            <Trash2 className="size-4" />
            Delete
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>User details</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Name</p>
          <div className="text-sm">{item.name ?? "—"}</div>
        </div>
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Email</p>
          <div className="text-sm">{item.email ?? "—"}</div>
        </div>
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Phone</p>
          <div className="text-sm">{item.phone ?? "—"}</div>
        </div>
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Role</p>
          <div className="text-sm">{item.roleName ?? item.roleId ?? "—"}</div>
        </div>
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Status</p>
          <div className="text-sm"><StatusBadge status={item.status} /></div>
        </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
