"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/hooks/use-confirm";
import { adjustmentsService } from "@/services/adjustments.service";
import { adjustmentsKeys, useAdjustment } from "../hooks/use-adjustments";

export function AdjustmentActions({ adjustmentId }: { adjustmentId: string }) {
  const queryClient = useQueryClient();
  const confirm = useConfirm();
  const { data: adjustment } = useAdjustment(adjustmentId);

  const approveMutation = useMutation({
    mutationFn: (approved: boolean) =>
      adjustmentsService.approve(adjustmentId, { approved }),
    onSuccess: (_data, approved) => {
      queryClient.invalidateQueries({ queryKey: adjustmentsKeys.all });
      toast.success(approved ? "Adjustment approved" : "Adjustment rejected");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  if (!adjustment || adjustment.status !== "pending") return null;

  return (
    <div className="flex flex-wrap gap-2">
      <Button
        onClick={() => approveMutation.mutate(true)}
        loading={approveMutation.isPending}
      >
        <Check className="size-4" />
        Approve
      </Button>
      <Button
        variant="destructive"
        loading={approveMutation.isPending}
        onClick={async () => {
          const ok = await confirm({
            title: "Reject adjustment?",
            description: "The stock adjustment will not be applied.",
            destructive: true,
            confirmLabel: "Reject",
          });
          if (ok) approveMutation.mutate(false);
        }}
      >
        <X className="size-4" />
        Reject
      </Button>
    </div>
  );
}

export { AdjustmentActions as Actions };