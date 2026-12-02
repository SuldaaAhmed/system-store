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
import { CUSTOMER_TYPES } from "@/lib/constants";

import { useCustomer, useCreateCustomer, useUpdateCustomer } from "../hooks/use-customers";
import type { CreateCustomerInput } from "../types/customer.types";

const formSchema = z.object({
  name: z.string().min(1, "Name is required"),
  email: z.string().email().optional().or(z.literal('')),
  phone: z.string().min(1, "Phone is required"),
  address: z.string().optional(),
  type: z.string().default("individual"),
  notes: z.string().optional(),
});

type FormValues = z.infer<typeof formSchema>;

export interface CustomerFormProps {
  id?: string;
  onSuccess?: () => void;
  onCancel?: () => void;
}

export function CustomerForm({ id, onSuccess, onCancel }: CustomerFormProps) {
  const router = useRouter();
  const isEdit = Boolean(id);
  const { data: existing } = useCustomer(id);
  const createMutation = useCreateCustomer();
  const updateMutation = useUpdateCustomer();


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
    email: "",
    phone: "",
    address: "",
    type: "",
    notes: "",
    },
  });

  React.useEffect(() => {
    if (existing) {
      reset({
        name: existing.name ?? "",
        email: existing.email ?? "",
        phone: existing.phone ?? "",
        address: existing.address ?? "",
        type: existing.type ?? "",
        notes: existing.notes ?? "",
      });
    }
  }, [existing, reset]);

  const onSubmit = async (values: FormValues) => {
    if (isEdit && id) {
      await updateMutation.mutateAsync({ id, payload: values as CreateCustomerInput });
    } else {
      await createMutation.mutateAsync(values as CreateCustomerInput);
    }
    if (onSuccess) {
      onSuccess();
    } else {
      router.push("/customers");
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
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" {...register("email")} placeholder="Enter email" />
            {errors.email ? <p className="text-xs text-destructive">{errors.email?.message}</p> : null}
          </div>
          <div className="space-y-2">
            <Label htmlFor="phone">Phone *</Label>
            <Input id="phone" type="text" {...register("phone")} placeholder="Enter phone" />
            {errors.phone ? <p className="text-xs text-destructive">{errors.phone?.message}</p> : null}
          </div>
          <div className="space-y-2">
            <Label htmlFor="address">Address</Label>
            <Textarea id="address" {...register("address")} placeholder="Enter address" />
            {errors.address ? <p className="text-xs text-destructive">{errors.address?.message}</p> : null}
          </div>
          <div className="space-y-2">
            <Label htmlFor="type">Type</Label>
            <Controller
              control={control}
              name="type"
              render={({ field }) => (
                <Select value={field.value ?? ""} onValueChange={field.onChange}>
                  <SelectTrigger id="type">
                    <SelectValue placeholder="Select type" />
                  </SelectTrigger>
                  <SelectContent>
                    {CUSTOMER_TYPES.map((option) => (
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
          {isEdit ? "Save changes" : "Create Customer"}
        </Button>
      </div>
    </form>
  );
}
