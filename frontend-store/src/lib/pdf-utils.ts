import jsPDF from "jspdf";
import autoTable, { type RowInput } from "jspdf-autotable";
import { APP_NAME, DATETIME_FORMAT } from "./constants";
import { formatDateTime } from "./formatters";

export interface PdfColumn {
  header: string;
  dataKey: string;
}

export interface PdfExportOptions {
  title: string;
  subtitle?: string;
  columns: PdfColumn[];
  rows: Record<string, unknown>[];
  fileName?: string;
  orientation?: "portrait" | "landscape";
  footer?: string;
}

export function buildPdfDocument(options: PdfExportOptions) {
  const {
    title,
    subtitle,
    columns,
    rows,
    orientation = "portrait",
    footer,
  } = options;

  const doc = new jsPDF({ orientation, unit: "pt", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setFontSize(16);
  doc.text(title, 40, 40);

  doc.setFontSize(10);
  doc.setTextColor(100);
  doc.text(APP_NAME, 40, 58);
  doc.text(`Generated: ${formatDateTime(new Date())}`, pageWidth - 40, 58, { align: "right" });

  let startY = 74;
  if (subtitle) {
    doc.text(subtitle, 40, startY);
    startY += 16;
  }

  autoTable(doc, {
    startY,
    head: [columns.map((column) => column.header)],
    body: rows.map((row) =>
      columns.map((column) => {
        const value = row[column.dataKey];
        return value === null || value === undefined ? "" : String(value);
      }),
    ) as RowInput[],
    styles: { fontSize: 9, cellPadding: 6 },
    headStyles: { fillColor: [33, 33, 33] },
    alternateRowStyles: { fillColor: [245, 245, 245] },
    margin: { left: 40, right: 40 },
  });

  if (footer) {
    const pageCount = doc.getNumberOfPages();
    for (let page = 1; page <= pageCount; page += 1) {
      doc.setPage(page);
      doc.setFontSize(9);
      doc.setTextColor(120);
      doc.text(
        `${footer} · Page ${page} of ${pageCount}`,
        pageWidth / 2,
        doc.internal.pageSize.getHeight() - 24,
        { align: "center" },
      );
    }
  }

  return doc;
}

export function exportToPdf(options: PdfExportOptions) {
  const doc = buildPdfDocument(options);
  const fileName = options.fileName ?? `${options.title.toLowerCase().replace(/\s+/g, "-")}.pdf`;
  doc.save(fileName);
  return doc;
}

export function getPdfBlobUrl(options: PdfExportOptions) {
  const doc = buildPdfDocument(options);
  return doc.output("bloburl") as unknown as string;
}

export function printPdf(options: PdfExportOptions) {
  const doc = buildPdfDocument(options);
  doc.autoPrint();
  const blobUrl = doc.output("bloburl");
  window.open(blobUrl, "_blank");
}

export function formatPdfTimestamp(date: Date = new Date()) {
  return formatDateTime(date) ?? DATETIME_FORMAT;
}