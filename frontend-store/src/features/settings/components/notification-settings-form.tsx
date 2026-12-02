"use client";

import * as React from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useNotificationSettings, useUpdateNotificationSettings } from "../hooks/use-settings";
import {
  notificationSettingsSchema,
  type NotificationSettingsFormValues,
} from "../schemas/settings.schema";

const PREFERENCES: Array<{
  name: keyof NotificationSettingsFormValues;
  label: string;
  description: string;
}> = [
  { name: "emailNotifications", label: "Email notifications", description: "Receive important updates by email." },
  { name: "pushNotifications", label: "Push notifications", description: "Show browser notifications while you work." },
  { name: "lowStockAlerts", label: "Low stock alerts", description: "Notify when products fall below reorder level." },
  { name: "outOfStockAlerts", label: "Out of stock alerts", description: "Notify when products become unavailable." },
  { name: "deliveryUpdates", label: "Delivery updates", description: "Notify when delivery statuses change." },
  { name: "reservationUpdates", label: "Reservation updates", description: "Notify about new and expiring reservations." },
  { name: "verificationUpdates", label: "Verification updates", description: "Notify about stock verification reviews." },
  { name: "dailySummary", label: "Daily summary", description: "Receive a daily summary of store activity." },
];

export function NotificationSettingsForm() {
  const { data, isLoading } = useNotificationSettings();
  const updateSettings = useUpdateNotificationSettings();

  const {
    control,
    handleSubmit,
    reset,
    formState: { isSubmitting },
  } = useForm<NotificationSettingsFormValues>({
    resolver: zodResolver(notificationSettingsSchema),
    defaultValues: {
      emailNotifications: true,
      pushNotifications: true,
      lowStockAlerts: true,
      outOfStockAlerts: true,
      deliveryUpdates: true,
      reservationUpdates: true,
      verificationUpdates: true,
      dailySummary: false,
    },
  });

  React.useEffect(() => {
    if (data) reset(data);
  }, [data, reset]);

  if (isLoading) return <Skeleton className="h-96 w-full" />;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Notification preferences</CardTitle>
        <CardDescription>Choose which notifications you want to receive.</CardDescription>
      </CardHeader>
      <CardContent>
        <form
          onSubmit={handleSubmit((values) => updateSettings.mutate(values))}
          className="space-y-5"
        >
          <div className="divide-y">
            {PREFERENCES.map((preference) => (
              <div
                key={preference.name}
                className="flex items-center justify-between gap-4 py-4 first:pt-0 last:pb-0"
              >
                <div className="space-y-0.5">
                  <Label htmlFor={preference.name}>{preference.label}</Label>
                  <p className="text-xs text-muted-foreground">{preference.description}</p>
                </div>
                <Controller
                  control={control}
                  name={preference.name}
                  render={({ field }) => (
                    <Switch
                      id={preference.name}
                      checked={field.value}
                      onCheckedChange={field.onChange}
                    />
                  )}
                />
              </div>
            ))}
          </div>
          <Button type="submit" loading={isSubmitting || updateSettings.isPending}>
            Save preferences
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

export { NotificationSettingsForm as NotificationPreferencesForm };