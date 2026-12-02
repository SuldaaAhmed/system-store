"use client";

import { Printer } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";

export interface PrintButtonProps extends Omit<ButtonProps, "onClick"> {
  label?: string;
  onBeforePrint?: () => void;
}

export function PrintButton({ label = "Print", onBeforePrint, ...props }: PrintButtonProps) {
  return (
    <Button
      type="button"
      variant="outline"
      onClick={() => {
        onBeforePrint?.();
        window.print();
      }}
      {...props}
    >
      <Printer className="size-4" />
      {label}
    </Button>
  );
}