"use client";

import * as React from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { buttonVariants } from "@/components/ui/button";
import type { ConfirmOptions } from "@/types/common.types";
import { cn } from "@/lib/utils";

type ConfirmFn = (options: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = React.createContext<ConfirmFn | null>(null);

export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const [options, setOptions] = React.useState<ConfirmOptions | null>(null);
  const resolverRef = React.useRef<((value: boolean) => void) | null>(null);

  const confirm = React.useCallback<ConfirmFn>((nextOptions) => {
    setOptions(nextOptions);
    return new Promise<boolean>((resolve) => {
      resolverRef.current = resolve;
    });
  }, []);

  const resolve = React.useCallback((value: boolean) => {
    resolverRef.current?.(value);
    resolverRef.current = null;
    setOptions(null);
  }, []);

  return React.createElement(
    ConfirmContext.Provider,
    { value: confirm },
    children,
    React.createElement(
      AlertDialog,
      { open: Boolean(options), onOpenChange: (open: boolean) => !open && resolve(false) },
      React.createElement(
        AlertDialogContent,
        null,
        React.createElement(
          AlertDialogHeader,
          null,
          React.createElement(AlertDialogTitle, null, options?.title),
          options?.description
            ? React.createElement(AlertDialogDescription, null, options.description)
            : null,
        ),
        React.createElement(
          AlertDialogFooter,
          null,
          React.createElement(
            AlertDialogCancel,
            { onClick: () => resolve(false) },
            options?.cancelLabel ?? "Cancel",
          ),
          React.createElement(
            AlertDialogAction,
            {
              className: options?.destructive
                ? buttonVariants({ variant: "destructive" })
                : undefined,
              onClick: () => resolve(true),
            },
            options?.confirmLabel ?? "Confirm",
          ),
        ),
      ),
    ),
  );
}

export function useConfirm() {
  const context = React.useContext(ConfirmContext);
  if (!context) {
    throw new Error("useConfirm must be used within a ConfirmProvider");
  }
  return context;
}