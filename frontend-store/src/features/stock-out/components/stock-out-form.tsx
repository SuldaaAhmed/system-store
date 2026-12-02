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
import { STOCK_OUT_TYPES } from "@/lib/constants";
import { useProducts } from "@/features/products/hooks/use-products";
import { useCustomers } from "@/features/customers/hooks/use-customers";
import { useStockOut, useCreateStockOut, useUpdateStockOut } from "../hooks/use-stock-out";
import type { CreateStockOutInput } from "../types/stock-out.types";

const formSchema = z.object({
  type: z.string().min(1),
  productId: z.string().min(1, "Product is required"),
  quantity: z.coerce.number().positive(),
  unitPrice: z.coerce.number().min(0).optional(),
  customerId: z.string().optional(),
  notes: z.string().optional(),
});

type FormValues = z.infer<typeof formSchema>;

export interface StockOutFormProps {
  id?: string;
  onSuccess?: () => void;
  onCancel?: () => void;
}

export function StockOutForm({ id, onSuccess, onCancel }: StockOutFormProps) {
  const router = useRouter();
  const isEdit = Boolean(id);
  const { data: existing } = useStockOut(id);
  const createMutation = useCreateStockOut();
  const updateMutation = useUpdateStockOut();
  const { data: productsData } = useProducts({ limit: 100 });
  const productOptions = (productsData?.data ?? []).map((item) => ({ label: item.name, value: item.id }));
  const { data: customersData } = useCustomers({ limit: 100 });
  const customerOptions = (customersData?.data ?? []).map((item) => ({ label: item.name, value: item.id }));

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
    type: "",
    productId: "",
    quantity: 0,
    unitPrice: 0,
    customerId: "",
    notes: "",
    },
  });

  React.useEffect(() => {
    if (existing) {
      reset({
        type: existing.type ?? "",
        productId: existing.productId ?? "",
        quantity: existing.quantity ?? 0,
        unitPrice: existing.unitPrice ?? 0,
        customerId: existing.customerId ?? "",
        notes: existing.notes ?? "",
      });
    }
  }, [existing, reset]);

  const onSubmit = async (values: FormValues) => {
    if (isEdit && id) {
      await updateMutation.mutateAsync({ id, payload: values as CreateStockOutInput });
    } else {
      await createMutation.mutateAsync(values as CreateStockOutInput);
    }
    if (onSuccess) {
      onSuccess();
    } else {
      router.push("/stock-out");
      router.refresh();
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
      <div className="grid gap-5 md:grid-cols-2">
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
                    {STOCK_OUT_TYPES.map((option) => (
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
            <Label htmlFor="unitPrice">Unit Price</Label>
            <Input id="unitPrice" type="number" step="any" {...register("unitPrice")} placeholder="0" />
            {errors.unitPrice ? <p className="text-xs text-destructive">{errors.unitPrice?.message}</p> : null}
          </div>
          <div className="space-y-2">
            <Label htmlFor="customerId">Customer</Label>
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
          {isEdit ? "Save changes" : "Create Stock Out"}
        </Button>
      </div>
    </form>
  );
}
