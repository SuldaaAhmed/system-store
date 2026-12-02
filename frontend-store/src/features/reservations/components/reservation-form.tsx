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
import { RESERVATION_STATUSES } from "@/lib/constants";
import { useCustomers } from "@/features/customers/hooks/use-customers";
import { useProducts } from "@/features/products/hooks/use-products";
import { useReservation, useCreateReservation, useUpdateReservation } from "../hooks/use-reservations";
import type { CreateReservationInput } from "../types/reservation.types";

const formSchema = z.object({
  customerId: z.string().min(1, "Customer is required"),
  productId: z.string().min(1, "Product is required"),
  quantity: z.coerce.number().positive(),
  status: z.string().default("pending"),
  reservedUntil: z.string().optional(),
  notes: z.string().optional(),
});

type FormValues = z.infer<typeof formSchema>;

export interface ReservationFormProps {
  id?: string;
  onSuccess?: () => void;
  onCancel?: () => void;
}

export function ReservationForm({ id, onSuccess, onCancel }: ReservationFormProps) {
  const router = useRouter();
  const isEdit = Boolean(id);
  const { data: existing } = useReservation(id);
  const createMutation = useCreateReservation();
  const updateMutation = useUpdateReservation();
  const { data: customersData } = useCustomers({ limit: 100 });
  const customerOptions = (customersData?.data ?? []).map((item) => ({ label: item.name, value: item.id }));
  const { data: productsData } = useProducts({ limit: 100 });
  const productOptions = (productsData?.data ?? []).map((item) => ({ label: item.name, value: item.id }));

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
    customerId: "",
    productId: "",
    quantity: 0,
    status: "",
    reservedUntil: "",
    notes: "",
    },
  });

  React.useEffect(() => {
    if (existing) {
      reset({
        customerId: existing.customerId ?? "",
        productId: existing.productId ?? "",
        quantity: existing.quantity ?? 0,
        status: existing.status ?? "",
        reservedUntil: existing.reservedUntil ?? "",
        notes: existing.notes ?? "",
      });
    }
  }, [existing, reset]);

  const onSubmit = async (values: FormValues) => {
    if (isEdit && id) {
      await updateMutation.mutateAsync({ id, payload: values as CreateReservationInput });
    } else {
      await createMutation.mutateAsync(values as CreateReservationInput);
    }
    if (onSuccess) {
      onSuccess();
    } else {
      router.push("/reservations");
      router.refresh();
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
      <div className="grid gap-5 md:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="customerId">Customer *</Label>
            <Controller
              control={control}
              name="customerId"
              render={({ field }) => (
                <Select value={field.value ?? ""} onValueChange={field.onChange}>
                  <SelectTrigger id="customerId">
                    <SelectValue placeholder="Select customer" />
                  </SelectTrigger>
                  <SelectContent>
                    {customerOptions.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
            {errors.customerId ? <p className="text-xs text-destructive">{errors.customerId?.message}</p> : null}
          </div>
          <div className="space-y-2">
            <Label htmlFor="productId">Product *</Label>
            <Controller
              control={control}
              name="productId"
              render={({ field }) => (
                <Select value={field.value ?? ""} onValueChange={field.onChange}>
                  <SelectTrigger id="productId">
                    <SelectValue placeholder="Select product" />
                  </SelectTrigger>
                  <SelectContent>
                    {productOptions.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
            {errors.productId ? <p className="text-xs text-destructive">{errors.productId?.message}</p> : null}
          </div>
          <div className="space-y-2">
            <Label htmlFor="quantity">Quantity *</Label>
            <Input id="quantity" type="number" step="any" {...register("quantity")} placeholder="0" />
            {errors.quantity ? <p className="text-xs text-destructive">{errors.quantity?.message}</p> : null}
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
                    {RESERVATION_STATUSES.map((option) => (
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
            <Label htmlFor="reservedUntil">Reserved Until</Label>
            <Controller
              control={control}
              name="reservedUntil"
              render={({ field }) => (
                <DatePicker
                  value={field.value ? new Date(field.value) : undefined}
                  onChange={(date) => field.onChange(date ? date.toISOString() : "")}
                />
              )}
            />
            {errors.reservedUntil ? <p className="text-xs text-destructive">{errors.reservedUntil?.message}</p> : null}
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
          {isEdit ? "Save changes" : "Create Reservation"}
        </Button>
      </div>
    </form>
  );
}
