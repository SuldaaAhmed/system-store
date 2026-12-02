"use client";

import * as React from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { verificationService } from "@/services/verification.service";
import { verificationKeys, useVerification } from "../hooks/use-verification";

export function VerificationActions({ verificationId }: { verificationId: string }) {
  const queryClient = useQueryClient();
  const { data: verification } = useVerification(verificationId);
  const [notes, setNotes] = React.useState("");

  const reviewMutation = useMutation({
    mutationFn: () => verificationService.review(verificationId, { notes }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: verificationKeys.all });
      toast.success("Verification submitted for review");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const approveMutation = useMutation({
    mutationFn: () => verificationService.approve(verificationId, { notes }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: verificationKeys.all });
      toast.success("Verification approved");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  if (!verification) return null;

  return (
    <div className="space-y-4 rounded-lg border p-4">
      <div className="space-y-2">
        <Label htmlFor="verification-notes">Review notes</Label>
        <Textarea
          id="verification-notes"
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          placeholder="Add notes about this verification..."
        />
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          onClick={() => reviewMutation.mutate()}
          loading={reviewMutation.isPending}
        >
          Submit for review
        </Button>
        <Button
          onClick={() => approveMutation.mutate()}
          loading={approveMutation.isPending}
        >
          Approve verification
        </Button>
      </div>
    </div>
  );
}

export { VerificationActions as Actions };