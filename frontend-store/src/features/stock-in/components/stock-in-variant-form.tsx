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
import { stockInService } from "@/services/stock-in.service";
import { stockInKeys } from "../hooks/use-stock-in";
import type { StockInPayload } from "../types/stock-in.types";

const schema = z.object({
  productId: z.string().min(1, "Product is required"),
  quantity: z.coerce.number().positive("Quantity must be greater than zero"),
  unitCost: z.coerce.number().min(0).optional(),
  supplier: z.string().optional(),
  customerId: z.string().optional(),
  fromBranch: z.string().optional(),
  notes: z.string().optional(),
});

type FormValues = z.infer<typeof schema>;

export type StockInVariant = "new_stock" | "customer_return" | "transfer_in";

export function StockInVariantForm({ variant }: { variant: StockInVariant }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: productsData } = useProducts({ limit: 100 });
  const { data: customersData } = useCustomers({ limit: 100 });
  const products = productsData?.data ?? [];
  const customers = customersData?.data ?? [];

  const mutation = useMutation({
    mutationFn: (payload: StockInPayload) => {
      if (variant === "new_stock") return stockInService.createNewStock(payload);
      if (variant === "customer_return") return stockInService.createCustomerReturn(payload);
      return stockInService.createTransferIn(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: stockInKeys.all });
      toast.success("Stock in recorded successfully");
      router.push("/stock-in");
      router.refresh();
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      productId: "",
      quantity: 1,
      unitCost: 0,
      supplier: "",
      customerId: "",
      fromBranch: "",
      notes: "",
    },
  });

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

      {variant === "new_stock" ? (
        <>
          <div className="space-y-2">
            <Label htmlFor="unitCost">Unit cost</Label>
            <Input id="unitCost" type="number" step="any" {...register("unitCost")} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="supplier">Supplier</Label>
            <Input id="supplier" {...register("supplier")} />
          </div>
        </>
      ) : null}

      {variant === "customer_return" ? (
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
      ) : null}

      {variant === "transfer_in" ? (
        <div className="space-y-2">
          <Label htmlFor="fromBranch">From branch</Label>
          <Input id="fromBranch" {...register("fromBranch")} />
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
          Save stock in
        </Button>
      </div>
    </form>
  );
}