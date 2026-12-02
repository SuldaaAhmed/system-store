"use client";

import * as React from "react";
import { Download, FileText } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { exportToPdf, getPdfBlobUrl, type PdfExportOptions } from "@/lib/pdf-utils";

export interface PdfPreviewProps {
  options: PdfExportOptions;
  triggerLabel?: string;
  trigger?: React.ReactNode;
}

export function PdfPreview({ options, triggerLabel = "Preview PDF", trigger }: PdfPreviewProps) {
  const [open, setOpen] = React.useState(false);
  const [url, setUrl] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open) return;
    const blobUrl = getPdfBlobUrl(options);
    setUrl(blobUrl);
    return () => {
      if (blobUrl) URL.revokeObjectURL(blobUrl);
    };
  }, [open, options]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button type="button" variant="outline">
            <FileText className="size-4" />
            {triggerLabel}
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="flex h-[90vh] max-w-5xl flex-col">
        <DialogHeader>
          <DialogTitle>{options.title}</DialogTitle>
          <DialogDescription>
            Preview the generated document before downloading or printing.
          </DialogDescription>
        </DialogHeader>
        <div className="min-h-0 flex-1 overflow-hidden rounded-md border bg-muted">
          {url ? (
            <iframe title={options.title} src={url} className="size-full" />
          ) : (
            <div className="flex size-full items-center justify-center text-sm text-muted-foreground">
              Preparing preview…
            </div>
          )}
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => setOpen(false)}>
            Close
          </Button>
          <Button type="button" onClick={() => exportToPdf(options)}>
            <Download className="size-4" />
            Download PDF
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}