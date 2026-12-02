import * as React from "react";
import { PageHeader } from "@/components/layout/page-header";
import type { BreadcrumbItem } from "@/types/common.types";
import { cn } from "@/lib/utils";

export interface ModulePageContainerProps {
  title: string;
  description?: string;
  actions?: React.ReactNode;
  breadcrumbs?: BreadcrumbItem[];
  children: React.ReactNode;
  className?: string;
}

export function ModulePageContainer({
  title,
  description,
  actions,
  breadcrumbs,
  children,
  className,
}: ModulePageContainerProps) {
  return (
    <div className={cn("space-y-6", className)}>
      <PageHeader
        title={title}
        description={description}
        actions={actions}
        breadcrumbs={breadcrumbs}
      />
      {children}
    </div>
  );
}