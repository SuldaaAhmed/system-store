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
import { CategoryForm } from "./category-form";

export interface CategoryDialogProps {
  id?: string;
  trigger?: React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export function CategoryDialog({ id, trigger, open, onOpenChange }: CategoryDialogProps) {
  const [internalOpen, setInternalOpen] = React.useState(false);
  const isControlled = open !== undefined;
  const dialogOpen = isControlled ? open : internalOpen;
  const setDialogOpen = isControlled ? onOpenChange ?? (() => {}) : setInternalOpen;

  return (
    <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
      {trigger ? <DialogTrigger asChild>{trigger}</DialogTrigger> : null}
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{id ? "Edit category" : "New category"}</DialogTitle>
          <DialogDescription>
            {id ? "Update the category details below." : "Fill in the details to create a new category."}
          </DialogDescription>
        </DialogHeader>
        <CategoryForm id={id} onSuccess={() => setDialogOpen(false)} onCancel={() => setDialogOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}
