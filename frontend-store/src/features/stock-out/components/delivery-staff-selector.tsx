"use client";

import { useQuery } from "@tanstack/react-query";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { deliveriesService } from "@/services/deliveries.service";

export function DeliveryStaffSelector({
  value,
  onChange,
  label = "Delivery staff",
  id = "deliveryStaffId",
}: {
  value?: string;
  onChange: (value: string) => void;
  label?: string;
  id?: string;
}) {
  const { data, isLoading } = useQuery({
    queryKey: ["deliveries", "staff", { limit: 100 }],
    queryFn: () => deliveriesService.staff({ limit: 100 }),
  });
  const staff = data?.data ?? [];

  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Select value={value ?? ""} onValueChange={onChange} disabled={isLoading}>
        <SelectTrigger id={id}>
          <SelectValue placeholder={isLoading ? "Loading staff..." : "Select staff"} />
        </SelectTrigger>
        <SelectContent>
          {staff.map((member) => (
            <SelectItem key={member.id} value={member.id}>
              {member.name} {member.phone ? `· ${member.phone}` : ""}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}