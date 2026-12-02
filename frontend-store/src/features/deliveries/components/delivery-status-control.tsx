"use client";

import * as React from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DELIVERY_STATUSES } from "@/lib/constants";
import { deliveriesService } from "@/services/deliveries.service";
import { deliveriesKeys, useDelivery } from "../hooks/use-deliveries";

export function DeliveryStatusControl({ deliveryId }: { deliveryId: string }) {
  const queryClient = useQueryClient();
  const { data: delivery } = useDelivery(deliveryId);
  const [status, setStatus] = React.useState(delivery?.status ?? "pending");

  React.useEffect(() => {
    if (delivery?.status) setStatus(delivery.status);
  }, [delivery]);

  const mutation = useMutation({
    mutationFn: (nextStatus: string) =>
      deliveriesService.updateStatus(deliveryId, { status: nextStatus }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: deliveriesKeys.all });
      toast.success("Delivery status updated");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  return (
    <div className="space-y-2">
      <Label>Delivery status</Label>
      <Select
        value={status}
        onValueChange={(value) => {
          setStatus(value);
          mutation.mutate(value);
        }}
        disabled={mutation.isPending}
      >
        <SelectTrigger className="w-full sm:w-64">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {DELIVERY_STATUSES.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}