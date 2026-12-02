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
import { ADJUSTMENT_STATUSES, ADJUSTMENT_TYPES } from "@/lib/constants";
import { useProducts } from "@/features/products/hooks/use-products";
import { useAdjustment, useCreateAdjustment, useUpdateAdjustment } from "../hooks/use-adjustments";
import type { CreateAdjustmentInput } from "../types/adjustment.types";

const formSchema = z.object({
  productId: z.string().min(1, "Product is required"),
  type: z.enum(['increase','decrease']),
  quantity: z.coerce.number().positive(),
  reason: z.string().min(1, "Reason is required"),
  status: z.string().default("pending"),
});

type FormValues = z.infer<typeof formSchema>;

export interface AdjustmentFormProps {
  id?: string;
  onSuccess?: () => void;
  onCancel?: () => void;
}

export function AdjustmentForm({ id, onSuccess, onCancel }: AdjustmentFormProps) {
  const router = useRouter();
  const isEdit = Boolean(id);
  const { data: existing } = useAdjustment(id);
  const createMutation = useCreateAdjustment();
  const updateMutation = useUpdateAdjustment();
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
    productId: "",
    type: "increase",
    quantity: 0,
    reason: "",
    status: "",
    },
  });

  React.useEffect(() => {
    if (existing) {
      reset({
        productId: existing.productId ?? "",
        type: existing.type ?? "increase",
        quantity: existing.quantity ?? 0,
        reason: existing.reason ?? "",
        status: existing.status ?? "",
      });
    }
  }, [existing, reset]);

  const onSubmit = async (values: FormValues) => {
    if (isEdit && id) {
      await updateMutation.mutateAsync({ id, payload: values as CreateAdjustmentInput });
    } else {
      await createMutation.mutateAsync(values as CreateAdjustmentInput);
    }
    if (onSuccess) {
      onSuccess();
    } else {
      router.push("/adjustments");
      router.refresh();
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
      <div className="grid gap-5 md:grid-cols-2">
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
            <Label htmlFor="type">Type *</Label>
            <Controller
              control={control}
              name="type"
              render={({ field }) => (
                <Select value={field.value ?? ""} onValueChange={field.onChange}>
                  <SelectTrigger id="type">
                    <SelectValue placeholder="Select type" />
                  </SelectTrigger>
                  <SelectContent>
                    {ADJUSTMENT_TYPES.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
            {errors.type ? <p className="text-xs text-destructive">{errors.type?.message}</p> : null}
          </div>
          <div className="space-y-2">
            <Label htmlFor="quantity">Quantity *</Label>
            <Input id="quantity" type="number" step="any" {...register("quantity")} placeholder="0" />
            {errors.quantity ? <p className="text-xs text-destructive">{errors.quantity?.message}</p> : null}
          </div>
          <div className="space-y-2">
            <Label htmlFor="reason">Reason *</Label>
            <Textarea id="reason" {...register("reason")} placeholder="Enter reason" />
            {errors.reason ? <p className="text-xs text-destructive">{errors.reason?.message}</p> : null}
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
                    {ADJUSTMENT_STATUSES.map((option) => (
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
          {isEdit ? "Save changes" : "Create Adjustment"}
        </Button>
      </div>
    </form>
  );
}
