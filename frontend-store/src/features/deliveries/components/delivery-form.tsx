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
import { DELIVERY_STATUSES } from "@/lib/constants";

import { useDelivery, useCreateDelivery, useUpdateDelivery } from "../hooks/use-deliveries";
import { DeliveryStaffSelector } from "@/features/stock-out/components/delivery-staff-selector";
import type { CreateDeliveryInput } from "../types/delivery.types";

const formSchema = z.object({
  customerName: z.string().min(1),
  customerPhone: z.string().optional(),
  address: z.string().min(1),
  status: z.string().default("pending"),
  deliveryStaffId: z.string().optional(),
  scheduledDate: z.string().optional(),
  notes: z.string().optional(),
});

type FormValues = z.infer<typeof formSchema>;

export interface DeliveryFormProps {
  id?: string;
  onSuccess?: () => void;
  onCancel?: () => void;
}

export function DeliveryForm({ id, onSuccess, onCancel }: DeliveryFormProps) {
  const router = useRouter();
  const isEdit = Boolean(id);
  const { data: existing } = useDelivery(id);
  const createMutation = useCreateDelivery();
  const updateMutation = useUpdateDelivery();


  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
    customerName: "",
    customerPhone: "",
    address: "",
    status: "",
    deliveryStaffId: "",
    scheduledDate: "",
    notes: "",
    },
  });

  React.useEffect(() => {
    if (existing) {
      reset({
        customerName: existing.customerName ?? "",
        customerPhone: existing.customerPhone ?? "",
        address: existing.address ?? "",
        status: existing.status ?? "",
        deliveryStaffId: existing.deliveryStaffId ?? "",
        scheduledDate: existing.scheduledDate ?? "",
        notes: existing.notes ?? "",
      });
    }
  }, [existing, reset]);

  const onSubmit = async (values: FormValues) => {
    if (isEdit && id) {
      await updateMutation.mutateAsync({ id, payload: values as CreateDeliveryInput });
    } else {
      await createMutation.mutateAsync(values as CreateDeliveryInput);
    }
    if (onSuccess) {
      onSuccess();
    } else {
      router.push("/deliveries");
      router.refresh();
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
      <div className="grid gap-5 md:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="customerName">Customer *</Label>
            <Input id="customerName" type="text" {...register("customerName")} placeholder="Enter customer" />
            {errors.customerName ? <p className="text-xs text-destructive">{errors.customerName?.message}</p> : null}
          </div>
          <div className="space-y-2">
            <Label htmlFor="customerPhone">Phone</Label>
            <Input id="customerPhone" type="text" {...register("customerPhone")} placeholder="Enter phone" />
            {errors.customerPhone ? <p className="text-xs text-destructive">{errors.customerPhone?.message}</p> : null}
          </div>
          <div className="space-y-2">
            <Label htmlFor="address">Address *</Label>
            <Textarea id="address" {...register("address")} placeholder="Enter address" />
            {errors.address ? <p className="text-xs text-destructive">{errors.address?.message}</p> : null}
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
                    {DELIVERY_STATUSES.map((option) => (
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
            <Label htmlFor="deliveryStaffId">Delivery Staff</Label>
            <Controller
              control={control}
              name="deliveryStaffId"
              render={({ field }) => (
                <DeliveryStaffSelector
                  value={field.value ?? ""}
                  onChange={field.onChange}
                />
              )}
            />
            {errors.deliveryStaffId ? <p className="text-xs text-destructive">{errors.deliveryStaffId?.message}</p> : null}
          </div>
          <div className="space-y-2">
            <Label htmlFor="scheduledDate">Scheduled Date</Label>
            <Controller
              control={control}
              name="scheduledDate"
              render={({ field }) => (
                <DatePicker
                  value={field.value ? new Date(field.value) : undefined}
                  onChange={(date) => field.onChange(date ? date.toISOString() : "")}
                />
              )}
            />
            {errors.scheduledDate ? <p className="text-xs text-destructive">{errors.scheduledDate?.message}</p> : null}
          </div>
          <div className="space-y-2">
            <Label htmlFor="notes">Notes</Label>
            <Textarea id="notes" {...register("notes")} placeholder="Enter notes" />
            {errors.notes ? <p className="text-xs text-destructive">{errors.notes?.message}</p> : null}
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
          {isEdit ? "Save changes" : "Create Delivery"}
        </Button>
      </div>
    </form>
  );
}
