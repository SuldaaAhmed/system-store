import * as React from "react";
import { PageHeader } from "@/components/layout/page-header";
import { PrintButton } from "@/components/shared/print-button";
import { PdfPreview } from "@/components/shared/pdf-preview";
import type { PdfExportOptions } from "@/lib/pdf-utils";

export interface ReportHeaderProps {
  title: string;
  description?: string;
  pdfOptions?: PdfExportOptions;
  actions?: React.ReactNode;
}

export function ReportHeader({ title, description, pdfOptions, actions }: ReportHeaderProps) {
  return (
    <PageHeader
      title={title}
      description={description}
      actions={
        <>
          {actions}
          <PrintButton />
          {pdfOptions ? <PdfPreview options={pdfOptions} /> : null}
        </>
      }
    />
  );
}

export { ReportHeader as Header };