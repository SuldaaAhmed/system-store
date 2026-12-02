"use client";

import * as React from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { CustomerForm } from "./customer-form";

export interface CustomerDialogProps {
  id?: string;
  trigger?: React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export function CustomerDialog({ id, trigger, open, onOpenChange }: CustomerDialogProps) {
  const [internalOpen, setInternalOpen] = React.useState(false);
  const isControlled = open !== undefined;
  const dialogOpen = isControlled ? open : internalOpen;
  const setDialogOpen = isControlled ? onOpenChange ?? (() => {}) : setInternalOpen;

  return (
    <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
      {trigger ? <DialogTrigger asChild>{trigger}</DialogTrigger> : null}
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{id ? "Edit customer" : "New customer"}</DialogTitle>
          <DialogDescription>
            {id ? "Update the customer details below." : "Fill in the details to create a new customer."}
          </DialogDescription>
        </DialogHeader>
        <CustomerForm id={id} onSuccess={() => setDialogOpen(false)} onCancel={() => setDialogOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}
