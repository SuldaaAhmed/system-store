"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { UserAvatar } from "@/components/ui/avatar";
import { useAuth } from "@/providers/auth-provider";
import { useUpdateProfile } from "../hooks/use-settings";
import { profileSettingsSchema, type ProfileSettingsFormValues } from "../schemas/settings.schema";

export function ProfileSettingsForm() {
  const { user, setUser } = useAuth();
  const updateProfile = useUpdateProfile();

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<ProfileSettingsFormValues>({
    resolver: zodResolver(profileSettingsSchema),
    defaultValues: {
      name: user?.name ?? "",
      email: user?.email ?? "",
      phone: user?.phone ?? "",
      avatar: user?.avatar ?? "",
    },
  });

  React.useEffect(() => {
    if (user) {
      reset({
        name: user.name,
        email: user.email,
        phone: user.phone ?? "",
        avatar: user.avatar ?? "",
      });
    }
  }, [user, reset]);

  const name = watch("name");
  const avatar = watch("avatar");

  const onSubmit = async (values: ProfileSettingsFormValues) => {
    await updateProfile.mutateAsync(values);
    if (user) setUser({ ...user, ...values });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Profile</CardTitle>
        <CardDescription>Update your personal information and avatar.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
          <div className="flex items-center gap-4">
            <UserAvatar name={name} src={avatar} className="size-16 text-lg" />
            <div className="space-y-1">
              <p className="text-sm font-medium">{name || "Your name"}</p>
              <p className="text-xs text-muted-foreground">{user?.role?.name ?? "User"}</p>
            </div>
          </div>
          <div className="grid gap-5 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="name">Full name *</Label>
              <Input id="name" {...register("name")} />
              {errors.name ? (
                <p className="text-xs text-destructive">{errors.name.message}</p>
              ) : null}
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Email *</Label>
              <Input id="email" type="email" {...register("email")} />
              {errors.email ? (
                <p className="text-xs text-destructive">{errors.email.message}</p>
              ) : null}
            </div>
            <div className="space-y-2">
              <Label htmlFor="phone">Phone</Label>
              <Input id="phone" {...register("phone")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="avatar">Avatar URL</Label>
              <Input id="avatar" {...register("avatar")} placeholder="https://..." />
            </div>
          </div>
          <Button type="submit" loading={isSubmitting || updateProfile.isPending}>
            Save profile
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}