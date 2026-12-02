import { Badge, type BadgeProps } from "@/components/ui/badge";
import { formatStatus } from "@/lib/formatters";

const STATUS_VARIANTS: Record<string, BadgeProps["variant"]> = {
  active: "success",
  in_stock: "success",
  approved: "success",
  delivered: "success",
  completed: "success",
  confirmed: "success",
  success: "success",
  pending: "warning",
  in_review: "warning",
  assigned: "warning",
  low_stock: "warning",
  in_transit: "info",
  info: "info",
  processing: "info",
  rejected: "destructive",
  cancelled: "destructive",
  failed: "destructive",
  out_of_stock: "destructive",
  expired: "destructive",
  suspended: "destructive",
  inactive: "secondary",
  discontinued: "secondary",
};

export function StatusBadge({
  status,
  className,
}: {
  status?: string | null;
  className?: string;
}) {
  const variant = (status && STATUS_VARIANTS[status]) || "secondary";
  return (
    <Badge variant={variant} className={className}>
      {formatStatus(status)}
    </Badge>
  );
}