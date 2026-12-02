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
import { PRODUCT_STATUSES } from "@/lib/constants";
import { useCategories } from "@/features/categories/hooks/use-categories";
import { useProduct, useCreateProduct, useUpdateProduct } from "../hooks/use-products";
import type { CreateProductInput } from "../types/product.types";

const formSchema = z.object({
  name: z.string().min(1, "Name is required"),
  sku: z.string().min(1, "SKU is required"),
  barcode: z.string().optional(),
  categoryId: z.string().min(1, "Category is required"),
  description: z.string().optional(),
  unit: z.string().min(1, "Unit is required"),
  costPrice: z.coerce.number().min(0),
  sellingPrice: z.coerce.number().min(0),
  quantity: z.coerce.number().min(0),
  reorderLevel: z.coerce.number().min(0),
  status: z.string().default("active"),
  expiryDate: z.string().optional(),
});

type FormValues = z.infer<typeof formSchema>;

export interface ProductFormProps {
  id?: string;
  onSuccess?: () => void;
  onCancel?: () => void;
}

export function ProductForm({ id, onSuccess, onCancel }: ProductFormProps) {
  const router = useRouter();
  const isEdit = Boolean(id);
  const { data: existing } = useProduct(id);
  const createMutation = useCreateProduct();
  const updateMutation = useUpdateProduct();
  const { data: categoriesData } = useCategories({ limit: 100 });
  const categoryOptions = (categoriesData?.data ?? []).map((item) => ({ label: item.name, value: item.id }));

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
    sku: "",
    barcode: "",
    categoryId: "",
    description: "",
    unit: "",
    costPrice: 0,
    sellingPrice: 0,
    quantity: 0,
    reorderLevel: 0,
    status: "",
    expiryDate: "",
    },
  });

  React.useEffect(() => {
    if (existing) {
      reset({
        name: existing.name ?? "",
        sku: existing.sku ?? "",
        barcode: existing.barcode ?? "",
        categoryId: existing.categoryId ?? "",
        description: existing.description ?? "",
        unit: existing.unit ?? "",
        costPrice: existing.costPrice ?? 0,
        sellingPrice: existing.sellingPrice ?? 0,
        quantity: existing.quantity ?? 0,
        reorderLevel: existing.reorderLevel ?? 0,
        status: existing.status ?? "",
        expiryDate: existing.expiryDate ?? "",
      });
    }
  }, [existing, reset]);

  const onSubmit = async (values: FormValues) => {
    if (isEdit && id) {
      await updateMutation.mutateAsync({ id, payload: values as CreateProductInput });
    } else {
      await createMutation.mutateAsync(values as CreateProductInput);
    }
    if (onSuccess) {
      onSuccess();
    } else {
      router.push("/products");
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
            <Label htmlFor="sku">SKU *</Label>
            <Input id="sku" type="text" {...register("sku")} placeholder="Enter sku" />
            {errors.sku ? <p className="text-xs text-destructive">{errors.sku?.message}</p> : null}
          </div>
          <div className="space-y-2">
            <Label htmlFor="barcode">Barcode</Label>
            <Input id="barcode" type="text" {...register("barcode")} placeholder="Enter barcode" />
            {errors.barcode ? <p className="text-xs text-destructive">{errors.barcode?.message}</p> : null}
          </div>
          <div className="space-y-2">
            <Label htmlFor="categoryId">Category *</Label>
            <Controller
              control={control}
              name="categoryId"
              render={({ field }) => (
                <Select value={field.value ?? ""} onValueChange={field.onChange}>
                  <SelectTrigger id="categoryId">
                    <SelectValue placeholder="Select category" />
                  </SelectTrigger>
                  <SelectContent>
                    {categoryOptions.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
            {errors.categoryId ? <p className="text-xs text-destructive">{errors.categoryId?.message}</p> : null}
          </div>
          <div className="space-y-2">
            <Label htmlFor="description">Description</Label>
            <Textarea id="description" {...register("description")} placeholder="Enter description" />
            {errors.description ? <p className="text-xs text-destructive">{errors.description?.message}</p> : null}
          </div>
          <div className="space-y-2">
            <Label htmlFor="unit">Unit *</Label>
            <Input id="unit" type="text" {...register("unit")} placeholder="Enter unit" />
            {errors.unit ? <p className="text-xs text-destructive">{errors.unit?.message}</p> : null}
          </div>
          <div className="space-y-2">
            <Label htmlFor="costPrice">Cost Price *</Label>
            <Input id="costPrice" type="number" step="any" {...register("costPrice")} placeholder="0" />
            {errors.costPrice ? <p className="text-xs text-destructive">{errors.costPrice?.message}</p> : null}
          </div>
          <div className="space-y-2">
            <Label htmlFor="sellingPrice">Selling Price *</Label>
            <Input id="sellingPrice" type="number" step="any" {...register("sellingPrice")} placeholder="0" />
            {errors.sellingPrice ? <p className="text-xs text-destructive">{errors.sellingPrice?.message}</p> : null}
          </div>
          <div className="space-y-2">
            <Label htmlFor="quantity">Quantity</Label>
            <Input id="quantity" type="number" step="any" {...register("quantity")} placeholder="0" />
            {errors.quantity ? <p className="text-xs text-destructive">{errors.quantity?.message}</p> : null}
          </div>
          <div className="space-y-2">
            <Label htmlFor="reorderLevel">Reorder Level</Label>
            <Input id="reorderLevel" type="number" step="any" {...register("reorderLevel")} placeholder="0" />
            {errors.reorderLevel ? <p className="text-xs text-destructive">{errors.reorderLevel?.message}</p> : null}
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
                    {PRODUCT_STATUSES.map((option) => (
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
            <Label htmlFor="expiryDate">Expiry Date</Label>
            <Controller
              control={control}
              name="expiryDate"
              render={({ field }) => (
                <DatePicker
                  value={field.value ? new Date(field.value) : undefined}
                  onChange={(date) => field.onChange(date ? date.toISOString() : "")}
                />
              )}
            />
            {errors.expiryDate ? <p className="text-xs text-destructive">{errors.expiryDate?.message}</p> : null}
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
          {isEdit ? "Save changes" : "Create Product"}
        </Button>
      </div>
    </form>
  );
}
