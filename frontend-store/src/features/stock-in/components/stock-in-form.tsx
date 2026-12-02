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
import { STOCK_IN_TYPES } from "@/lib/constants";
import { useProducts } from "@/features/products/hooks/use-products";
import { useStockIn, useCreateStockIn, useUpdateStockIn } from "../hooks/use-stock-in";
import type { CreateStockInInput } from "../types/stock-in.types";

const formSchema = z.object({
  type: z.string().min(1),
  productId: z.string().min(1, "Product is required"),
  quantity: z.coerce.number().positive(),
  unitCost: z.coerce.number().min(0).optional(),
  supplier: z.string().optional(),
  notes: z.string().optional(),
});

type FormValues = z.infer<typeof formSchema>;

export interface StockInFormProps {
  id?: string;
  onSuccess?: () => void;
  onCancel?: () => void;
}

export function StockInForm({ id, onSuccess, onCancel }: StockInFormProps) {
  const router = useRouter();
  const isEdit = Boolean(id);
  const { data: existing } = useStockIn(id);
  const createMutation = useCreateStockIn();
  const updateMutation = useUpdateStockIn();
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
    type: "",
    productId: "",
    quantity: 0,
    unitCost: 0,
    supplier: "",
    notes: "",
    },
  });

  React.useEffect(() => {
    if (existing) {
      reset({
        type: existing.type ?? "",
        productId: existing.productId ?? "",
        quantity: existing.quantity ?? 0,
        unitCost: existing.unitCost ?? 0,
        supplier: existing.supplier ?? "",
        notes: existing.notes ?? "",
      });
    }
  }, [existing, reset]);

  const onSubmit = async (values: FormValues) => {
    if (isEdit && id) {
      await updateMutation.mutateAsync({ id, payload: values as CreateStockInInput });
    } else {
      await createMutation.mutateAsync(values as CreateStockInInput);
    }
    if (onSuccess) {
      onSuccess();
    } else {
      router.push("/stock-in");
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
                    {STOCK_IN_TYPES.map((option) => (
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
            <Label htmlFor="unitCost">Unit Cost</Label>
            <Input id="unitCost" type="number" step="any" {...register("unitCost")} placeholder="0" />
            {errors.unitCost ? <p className="text-xs text-destructive">{errors.unitCost?.message}</p> : null}
          </div>
          <div className="space-y-2">
            <Label htmlFor="supplier">Supplier</Label>
            <Input id="supplier" type="text" {...register("supplier")} placeholder="Enter supplier" />
            {errors.supplier ? <p className="text-xs text-destructive">{errors.supplier?.message}</p> : null}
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
          {isEdit ? "Save changes" : "Create Stock In"}
        </Button>
      </div>
    </form>
  );
}
