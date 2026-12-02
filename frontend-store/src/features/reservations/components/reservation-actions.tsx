"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/hooks/use-confirm";
import { reservationsService } from "@/services/reservations.service";
import { reservationsKeys, useReservation } from "../hooks/use-reservations";

export function ReservationActions({ reservationId }: { reservationId: string }) {
  const queryClient = useQueryClient();
  const confirm = useConfirm();
  const { data: reservation } = useReservation(reservationId);

  const completeMutation = useMutation({
    mutationFn: () => reservationsService.complete(reservationId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: reservationsKeys.all });
      toast.success("Reservation completed");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const cancelMutation = useMutation({
    mutationFn: () => reservationsService.cancel(reservationId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: reservationsKeys.all });
      toast.success("Reservation cancelled");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  if (!reservation) return null;

  const isFinal = ["completed", "cancelled", "expired"].includes(reservation.status);

  return (
    <div className="flex flex-wrap gap-2">
      <Button
        onClick={() => completeMutation.mutate()}
        loading={completeMutation.isPending}
        disabled={isFinal}
      >
        <CheckCircle2 className="size-4" />
        Complete
      </Button>
      <Button
        variant="destructive"
        disabled={isFinal}
        loading={cancelMutation.isPending}
        onClick={async () => {
          const ok = await confirm({
            title: "Cancel reservation?",
            description: "Reserved stock will be released back to inventory.",
            destructive: true,
            confirmLabel: "Cancel reservation",
          });
          if (ok) cancelMutation.mutate();
        }}
      >
        <XCircle className="size-4" />
        Cancel reservation
      </Button>
    </div>
  );
}

export { ReservationActions as Actions };