"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { DatePicker } from "@/components/ui/date-picker";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { USER_STATUSES } from "@/lib/constants";
import { useRoles } from "@/features/roles/hooks/use-roles";
import { useUser, useCreateUser, useUpdateUser } from "../hooks/use-users";
import type { CreateUserInput } from "../types/user.types";

const formSchema = z.object({
  name: z.string().min(1, "Name is required"),
  email: z.string().email("Valid email required"),
  phone: z.string().optional(),
  roleId: z.string().min(1, "Role is required"),
  status: z.string().default("active"),
  password: z.string().min(6).optional(),
});

type FormValues = z.infer<typeof formSchema>;

export interface UserFormProps {
  id?: string;
  onSuccess?: () => void;
  onCancel?: () => void;
}

export function UserForm({ id, onSuccess, onCancel }: UserFormProps) {
  const router = useRouter();
  const isEdit = Boolean(id);
  const { data: existing } = useUser(id);
  const createMutation = useCreateUser();
  const updateMutation = useUpdateUser();
  const { data: rolesData } = useRoles({ limit: 100 });
  const roleOptions = (rolesData?.data ?? []).map((item) => ({ label: item.name, value: item.id }));

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
    name: "",
    email: "",
    phone: "",
    roleId: "",
    status: "",
    password: "",
    },
  });

  React.useEffect(() => {
    if (existing) {
      reset({
        name: existing.name ?? "",
        email: existing.email ?? "",
        phone: existing.phone ?? "",
        roleId: existing.roleId ?? "",
        status: existing.status ?? "",
        password: "",
      });
    }
  }, [existing, reset]);

  const onSubmit = async (values: FormValues) => {
    if (isEdit && id) {
      await updateMutation.mutateAsync({ id, payload: values as CreateUserInput });
    } else {
      await createMutation.mutateAsync(values as CreateUserInput);
    }
    if (onSuccess) {
      onSuccess();
    } else {
      router.push("/users");
      router.refresh();
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
      <div className="grid gap-5 md:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="name">Name *</Label>
            <Input id="name" type="text" {...register("name")} placeholder="Enter name" />
            {errors.name ? <p className="text-xs text-destructive">{errors.name?.message}</p> : null}
          </div>
          <div className="space-y-2">
            <Label htmlFor="email">Email *</Label>
            <Input id="email" type="email" {...register("email")} placeholder="Enter email" />
            {errors.email ? <p className="text-xs text-destructive">{errors.email?.message}</p> : null}
          </div>
          <div className="space-y-2">
            <Label htmlFor="phone">Phone</Label>
            <Input id="phone" type="text" {...register("phone")} placeholder="Enter phone" />
            {errors.phone ? <p className="text-xs text-destructive">{errors.phone?.message}</p> : null}
          </div>
          <div className="space-y-2">
            <Label htmlFor="roleId">Role *</Label>
            <Controller
              control={control}
              name="roleId"
              render={({ field }) => (
                <Select value={field.value ?? ""} onValueChange={field.onChange}>
                  <SelectTrigger id="roleId">
                    <SelectValue placeholder="Select role" />
                  </SelectTrigger>
                  <SelectContent>
                    {roleOptions.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
            {errors.roleId ? <p className="text-xs text-destructive">{errors.roleId?.message}</p> : null}
          </div>
          <div className="space-y-2">
            <Label htmlFor="status">Status</Label>
            <Controller
              control={control}
              name="status"
              render={({ field }) => (
                <Select value={field.value ?? ""} onValueChange={field.onChange}>
                  <SelectTrigger id="status">
                    <SelectValue placeholder="Select status" />
                  </SelectTrigger>
                  <SelectContent>
                    {USER_STATUSES.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
            {errors.status ? <p className="text-xs text-destructive">{errors.status?.message}</p> : null}
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <Input id="password" type="password" {...register("password")} placeholder="Enter password" />
            {errors.password ? <p className="text-xs text-destructive">{errors.password?.message}</p> : null}
          </div>
      </div>
      <div className="flex items-center justify-end gap-2">
        <Button
          type="button"
          variant="outline"
          onClick={() => (onCancel ? onCancel() : router.back())}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          loading={isSubmitting || createMutation.isPending || updateMutation.isPending}
        >
          {isEdit ? "Save changes" : "Create User"}
        </Button>
      </div>
    </form>
  );
}
