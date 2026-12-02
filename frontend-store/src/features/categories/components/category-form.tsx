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


import { useCategory, useCreateCategory, useUpdateCategory } from "../hooks/use-categories";
import type { CreateCategoryInput } from "../types/category.types";

const formSchema = z.object({
  name: z.string().min(1, "Name is required"),
  description: z.string().optional(),
  isActive: z.boolean().default(true),
});

type FormValues = z.infer<typeof formSchema>;

export interface CategoryFormProps {
  id?: string;
  onSuccess?: () => void;
  onCancel?: () => void;
}

export function CategoryForm({ id, onSuccess, onCancel }: CategoryFormProps) {
  const router = useRouter();
  const isEdit = Boolean(id);
  const { data: existing } = useCategory(id);
  const createMutation = useCreateCategory();
  const updateMutation = useUpdateCategory();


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
    description: "",
    isActive: true,
    },
  });

  React.useEffect(() => {
    if (existing) {
      reset({
        name: existing.name ?? "",
        description: existing.description ?? "",
        isActive: existing.isActive ?? true,
      });
    }
  }, [existing, reset]);

  const onSubmit = async (values: FormValues) => {
    if (isEdit && id) {
      await updateMutation.mutateAsync({ id, payload: values as CreateCategoryInput });
    } else {
      await createMutation.mutateAsync(values as CreateCategoryInput);
    }
    if (onSuccess) {
      onSuccess();
    } else {
      router.push("/categories");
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
            <Label htmlFor="description">Description</Label>
            <Textarea id="description" {...register("description")} placeholder="Enter description" />
            {errors.description ? <p className="text-xs text-destructive">{errors.description?.message}</p> : null}
          </div>
          <div className="space-y-2">
            <Label htmlFor="isActive">Active</Label>
            <Controller
              control={control}
              name="isActive"
              render={({ field }) => (
                <Switch checked={field.value} onCheckedChange={field.onChange} />
              )}
            />
            {errors.isActive ? <p className="text-xs text-destructive">{errors.isActive?.message}</p> : null}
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
          {isEdit ? "Save changes" : "Create Category"}
        </Button>
      </div>
    </form>
  );
}
