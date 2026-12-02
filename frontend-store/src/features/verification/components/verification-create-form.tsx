"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { verificationService } from "@/services/verification.service";
import { verificationKeys } from "../hooks/use-verification";
import type { CreateVerificationInput } from "../types/verification.types";
import {
  VerificationItemsForm,
  type VerificationItemInput,
} from "./verification-items-form";

const schema = z.object({
  referenceNumber: z.string().optional(),
  notes: z.string().optional(),
});

type FormValues = z.infer<typeof schema>;

export function VerificationCreateForm() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [items, setItems] = React.useState<VerificationItemInput[]>([]);

  const {
    register,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { referenceNumber: "", notes: "" },
  });

  const mutation = useMutation({
    mutationFn: (values: FormValues) =>
      verificationService.create({
        ...values,
        status: "pending",
        items,
      } as unknown as CreateVerificationInput),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: verificationKeys.all });
      toast.success("Verification created");
      router.push("/verification");
      router.refresh();
    },
    onError: (error: Error) => toast.error(error.message),
  });

  return (
    <form
      onSubmit={handleSubmit((values) => {
        if (items.length === 0) {
          toast.error("Add at least one product to verify");
          return;
        }
        mutation.mutate(values);
      })}
      className="space-y-6"
    >
      <div className="grid gap-5 md:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="referenceNumber">Reference number</Label>
          <Input id="referenceNumber" {...register("referenceNumber")} />
        </div>
        <div className="space-y-2 md:col-span-2">
          <Label htmlFor="notes">Notes</Label>
          <Textarea id="notes" {...register("notes")} />
        </div>
      </div>

      <VerificationItemsForm value={items} onChange={setItems} />

      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={() => router.back()}>
          Cancel
        </Button>
        <Button type="submit" loading={isSubmitting || mutation.isPending}>
          Create verification
        </Button>
      </div>
    </form>
  );
}