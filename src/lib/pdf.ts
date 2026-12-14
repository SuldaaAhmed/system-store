import PDFDocument from "pdfkit";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export type PdfColumn = { key: string; label: string; width?: number };
type PdfRow = Record<string, unknown>;

function readPath(row: Record<string, unknown>, path: string): unknown {
  return path.split(".").reduce<unknown>((value, part) => {
    if (!value || typeof value !== "object") return undefined;
    return (value as Record<string, unknown>)[part];
  }, row);
}

function printable(value: unknown): string {
  if (value === null || value === undefined) return "-";
  if (value instanceof Date) return value.toLocaleString("en-GB");
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

export async function createOperationalPdf(title: string, rows: PdfRow[], columns: PdfColumn[]) {
  const settings = await prisma.storeSettings.findUnique({ where: { id: "default" } });
  const doc = new PDFDocument({ size: "A4", margin: 36, layout: "landscape", bufferPages: true });
  const chunks: Buffer[] = [];
  doc.on("data", (chunk: Buffer) => chunks.push(chunk));

  const finished = new Promise<Buffer>((resolve, reject) => {
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });

  const pageWidth = doc.page.width - 72;
  const widths = columns.map(c => c.width ?? pageWidth / Math.max(columns.length, 1));
  const drawHeader = () => {
    doc.fontSize(16).font("Helvetica-Bold").text(settings?.storeName ?? "Store Management System", { align: "center" });
    if (settings?.address) doc.fontSize(8).font("Helvetica").text(settings.address, { align: "center" });
    doc.moveDown(0.4).fontSize(13).font("Helvetica-Bold").text(title, { align: "center" });
    doc.moveDown(0.6).fontSize(8).font("Helvetica").text(`Generated: ${new Date().toLocaleString("en-GB")}`);
    if (settings?.pdfHeader) doc.text(settings.pdfHeader);
    doc.moveDown(0.5);
    let x = 36;
    const y = doc.y;
    doc.font("Helvetica-Bold").fontSize(8);
    columns.forEach((column, i) => {
      doc.text(column.label, x, y, { width: widths[i], height: 24, ellipsis: true });
      x += widths[i];
    });
    doc.moveDown(1.5);
    doc.moveTo(36, doc.y).lineTo(doc.page.width - 36, doc.y).stroke();
    doc.moveDown(0.35);
  };

  drawHeader();
  doc.font("Helvetica").fontSize(7);
  for (const row of rows) {
    let x = 36;
    const y = doc.y;
    const height = 26;
    if (y + height > doc.page.height - 48) {
      doc.addPage();
      drawHeader();
      doc.font("Helvetica").fontSize(7);
    }
    const rowY = doc.y;
    columns.forEach((column, i) => {
      doc.text(printable(readPath(row, column.key)), x, rowY, { width: widths[i] - 4, height, ellipsis: true });
      x += widths[i];
    });
    doc.y = rowY + height;
    doc.moveTo(36, doc.y).lineTo(doc.page.width - 36, doc.y).lineWidth(0.25).strokeColor("#cccccc").stroke();
    doc.strokeColor("#000000");
  }
  if (settings?.pdfFooter) doc.text(settings.pdfFooter, 36, doc.page.height - 35, { align: "center", width: pageWidth });
  doc.end();
  return finished;
}

export async function pdfResponse(title: string, rows: PdfRow[], columns: PdfColumn[], filename: string) {
  const buffer = await createOperationalPdf(title, rows, columns);
  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}