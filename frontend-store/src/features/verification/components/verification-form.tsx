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
import { VERIFICATION_STATUSES } from "@/lib/constants";

import { useVerification, useCreateVerification, useUpdateVerification } from "../hooks/use-verification";
import type { CreateVerificationInput } from "../types/verification.types";

const formSchema = z.object({
  referenceNumber: z.string().optional(),
  status: z.string().default("pending"),
  notes: z.string().optional(),
});

type FormValues = z.infer<typeof formSchema>;

export interface VerificationFormProps {
  id?: string;
  onSuccess?: () => void;
  onCancel?: () => void;
}

export function VerificationForm({ id, onSuccess, onCancel }: VerificationFormProps) {
  const router = useRouter();
  const isEdit = Boolean(id);
  const { data: existing } = useVerification(id);
  const createMutation = useCreateVerification();
  const updateMutation = useUpdateVerification();


  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
    referenceNumber: "",
    status: "",
    notes: "",
    },
  });

  React.useEffect(() => {
    if (existing) {
      reset({
        referenceNumber: existing.referenceNumber ?? "",
        status: existing.status ?? "",
        notes: existing.notes ?? "",
      });
    }
  }, [existing, reset]);

  const onSubmit = async (values: FormValues) => {
    if (isEdit && id) {
      await updateMutation.mutateAsync({ id, payload: values as CreateVerificationInput });
    } else {
      await createMutation.mutateAsync(values as CreateVerificationInput);
    }
    if (onSuccess) {
      onSuccess();
    } else {
      router.push("/verification");
      router.refresh();
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
      <div className="grid gap-5 md:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="referenceNumber">Reference</Label>
            <Input id="referenceNumber" type="text" {...register("referenceNumber")} placeholder="Enter reference" />
            {errors.referenceNumber ? <p className="text-xs text-destructive">{errors.referenceNumber?.message}</p> : null}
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
                    {VERIFICATION_STATUSES.map((option) => (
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
          {isEdit ? "Save changes" : "Create Verification"}
        </Button>
      </div>
    </form>
  );
}
