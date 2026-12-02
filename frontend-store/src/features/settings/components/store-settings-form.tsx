"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useStoreSettings, useUpdateStoreSettings } from "../hooks/use-settings";
import { storeSettingsSchema, type StoreSettingsFormValues } from "../schemas/settings.schema";

export function StoreSettingsForm() {
  const { data, isLoading } = useStoreSettings();
  const updateSettings = useUpdateStoreSettings();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<StoreSettingsFormValues>({
    resolver: zodResolver(storeSettingsSchema),
    defaultValues: {
      storeName: "",
      email: "",
      phone: "",
      address: "",
      logoUrl: "",
      currency: "USD",
      timezone: "UTC",
      taxRate: 0,
      receiptFooter: "",
    },
  });

  React.useEffect(() => {
    if (data) reset({ ...data, email: data.email ?? "", phone: data.phone ?? "", address: data.address ?? "", logoUrl: data.logoUrl ?? "", receiptFooter: data.receiptFooter ?? "" });
  }, [data, reset]);

  if (isLoading) return <Skeleton className="h-96 w-full" />;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Store settings</CardTitle>
        <CardDescription>Business details shown on receipts, PDFs and reports.</CardDescription>
      </CardHeader>
      <CardContent>
        <form
          onSubmit={handleSubmit((values) => updateSettings.mutate(values))}
          className="grid gap-5 md:grid-cols-2"
        >
          <div className="space-y-2">
            <Label htmlFor="storeName">Store name *</Label>
            <Input id="storeName" {...register("storeName")} />
            {errors.storeName ? (
              <p className="text-xs text-destructive">{errors.storeName.message}</p>
            ) : null}
          </div>
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" {...register("email")} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="phone">Phone</Label>
            <Input id="phone" {...register("phone")} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="currency">Currency</Label>
            <Input id="currency" {...register("currency")} placeholder="USD" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="timezone">Timezone</Label>
            <Input id="timezone" {...register("timezone")} placeholder="UTC" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="taxRate">Tax rate (%)</Label>
            <Input id="taxRate" type="number" step="any" {...register("taxRate")} />
          </div>
          <div className="space-y-2 md:col-span-2">
            <Label htmlFor="address">Address</Label>
            <Textarea id="address" {...register("address")} />
          </div>
          <div className="space-y-2 md:col-span-2">
            <Label htmlFor="receiptFooter">Receipt footer</Label>
            <Textarea id="receiptFooter" {...register("receiptFooter")} />
          </div>
          <div className="md:col-span-2">
            <Button type="submit" loading={isSubmitting || updateSettings.isPending}>
              Save store settings
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}