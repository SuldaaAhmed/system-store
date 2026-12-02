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
import { ProductForm } from "./product-form";

export interface ProductDialogProps {
  id?: string;
  trigger?: React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export function ProductDialog({ id, trigger, open, onOpenChange }: ProductDialogProps) {
  const [internalOpen, setInternalOpen] = React.useState(false);
  const isControlled = open !== undefined;
  const dialogOpen = isControlled ? open : internalOpen;
  const setDialogOpen = isControlled ? onOpenChange ?? (() => {}) : setInternalOpen;

  return (
    <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
      {trigger ? <DialogTrigger asChild>{trigger}</DialogTrigger> : null}
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{id ? "Edit product" : "New product"}</DialogTitle>
          <DialogDescription>
            {id ? "Update the product details below." : "Fill in the details to create a new product."}
          </DialogDescription>
        </DialogHeader>
        <ProductForm id={id} onSuccess={() => setDialogOpen(false)} onCancel={() => setDialogOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}
