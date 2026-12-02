import type { ReactNode } from "react";

export type ID = string;

export interface BaseEntity {
  id: ID;
  createdAt: string;
  updatedAt: string;
}

export interface SelectOption<T = string> {
  label: string;
  value: T;
  disabled?: boolean;
}

export interface StatusOption {
  label: string;
  value: string;
  color?: string;
}

export type Nullable<T> = T | null;

export type Optional<T> = T | undefined;

export interface WithChildren {
  children: ReactNode;
}

export interface WithClassName {
  className?: string;
}

export interface AsyncState<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
}

export type DateRange = {
  from?: Date;
  to?: Date;
};

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export interface ConfirmOptions {
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
}