"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useProducts } from "@/features/products/hooks/use-products";
import { useCustomers } from "@/features/customers/hooks/use-customers";
import { stockOutService } from "@/services/stock-out.service";
import { stockOutKeys } from "../hooks/use-stock-out";
import type { StockOutPayload } from "../types/stock-out.types";
import { DeliveryStaffSelector } from "./delivery-staff-selector";

const schema = z.object({
  productId: z.string().min(1, "Product is required"),
  quantity: z.coerce.number().positive("Quantity must be greater than zero"),
  unitPrice: z.coerce.number().min(0).optional(),
  customerId: z.string().optional(),
  deliveryStaffId: z.string().optional(),
  toBranch: z.string().optional(),
  notes: z.string().optional(),
});

type FormValues = z.infer<typeof schema>;

export type StockOutVariant = "customer" | "cash_customer" | "sample" | "transfer_out";

export function StockOutVariantForm({ variant }: { variant: StockOutVariant }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: productsData } = useProducts({ limit: 100 });
  const { data: customersData } = useCustomers({ limit: 100 });
  const products = productsData?.data ?? [];
  const customers = customersData?.data ?? [];

  const mutation = useMutation({
    mutationFn: (payload: StockOutPayload) => {
      if (variant === "customer") return stockOutService.createCustomer(payload);
      if (variant === "cash_customer") return stockOutService.createCashCustomer(payload);
      if (variant === "sample") return stockOutService.createSample(payload);
      return stockOutService.createTransferOut(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: stockOutKeys.all });
      toast.success("Stock out recorded successfully");
      router.push("/stock-out");
      router.refresh();
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const {
    register,
    control,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      productId: "",
      quantity: 1,
      unitPrice: 0,
      customerId: "",
      deliveryStaffId: "",
      toBranch: "",
      notes: "",
    },
  });

  const deliveryStaffId = watch("deliveryStaffId");

  return (
    <form
      onSubmit={handleSubmit((values) => mutation.mutate(values))}
      className="grid gap-5 md:grid-cols-2"
    >
      <div className="space-y-2">
        <Label htmlFor="productId">Product *</Label>
        <Controller
          control={control}
          name="productId"
          render={({ field }) => (
            <Select value={field.value} onValueChange={field.onChange}>
              <SelectTrigger id="productId">
                <SelectValue placeholder="Select product" />
              </SelectTrigger>
              <SelectContent>
                {products.map((product) => (
                  <SelectItem key={product.id} value={product.id}>
                    {product.name} ({product.sku})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        />
        {errors.productId ? (
          <p className="text-xs text-destructive">{errors.productId.message}</p>
        ) : null}
      </div>

      <div className="space-y-2">
        <Label htmlFor="quantity">Quantity *</Label>
        <Input id="quantity" type="number" step="any" {...register("quantity")} />
        {errors.quantity ? (
          <p className="text-xs text-destructive">{errors.quantity.message}</p>
        ) : null}
      </div>

      {variant === "customer" || variant === "cash_customer" ? (
        <div className="space-y-2">
          <Label htmlFor="unitPrice">Unit price</Label>
          <Input id="unitPrice" type="number" step="any" {...register("unitPrice")} />
        </div>
      ) : null}

      {variant === "customer" ? (
        <>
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
                    {customers.map((customer) => (
                      <SelectItem key={customer.id} value={customer.id}>
                        {customer.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </div>
          <DeliveryStaffSelector
            value={deliveryStaffId}
            onChange={(value) => setValue("deliveryStaffId", value)}
          />
        </>
      ) : null}

      {variant === "transfer_out" ? (
        <div className="space-y-2">
          <Label htmlFor="toBranch">To branch</Label>
          <Input id="toBranch" {...register("toBranch")} />
        </div>
      ) : null}

      <div className="space-y-2 md:col-span-2">
        <Label htmlFor="notes">Notes</Label>
        <Textarea id="notes" {...register("notes")} />
      </div>

      <div className="flex justify-end gap-2 md:col-span-2">
        <Button type="button" variant="outline" onClick={() => router.back()}>
          Cancel
        </Button>
        <Button type="submit" loading={isSubmitting || mutation.isPending}>
          Save stock out
        </Button>
      </div>
    </form>
  );
}