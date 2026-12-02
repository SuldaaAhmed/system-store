"use client";

import * as React from "react";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { USER_STATUSES } from "@/lib/constants";
import { useUser, useUpdateUser } from "../hooks/use-users";

export function UserStatusControl({ userId }: { userId: string }) {
  const { data: user } = useUser(userId);
  const updateUser = useUpdateUser();
  const [status, setStatus] = React.useState(user?.status ?? "active");

  React.useEffect(() => {
    if (user?.status) setStatus(user.status);
  }, [user]);

  return (
    <div className="space-y-2">
      <Label>Account status</Label>
      <Select
        value={status}
        onValueChange={(value) => {
          setStatus(value);
          updateUser.mutate({ id: userId, payload: { status: value } });
        }}
        disabled={updateUser.isPending}
      >
        <SelectTrigger className="w-full sm:w-64">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {USER_STATUSES.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}