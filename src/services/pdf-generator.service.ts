import {
  PDFDocument,
  StandardFonts,
  rgb,
} from "pdf-lib";

export type PdfColumn = {
  header: string;
  key: string;
  width?: number;
};

export type PdfRow = Record<
  string,
  string | number | null | undefined
>;

export type GeneratePdfInput = {
  title: string;
  subtitle?: string;
  columns: PdfColumn[];
  rows: PdfRow[];
  storeName?: string;
  footer?: string;
  fileName?: string;
};

const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const MARGIN = 40;
const ROW_HEIGHT = 24;

function cleanPdfText(value: string): string {
  return value
    .replace(/\s+/g, " ")
    .replace(/[^\x20-\xFF]/g, "?");
}

function splitText(
  text: string,
  maxCharacters: number,
): string[] {
  const words = cleanPdfText(text).split(" ");
  const lines: string[] = [];
  let currentLine = "";

  for (const word of words) {
    const candidate = currentLine
      ? `${currentLine} ${word}`
      : word;

    if (candidate.length > maxCharacters && currentLine) {
      lines.push(currentLine);
      currentLine = word;
    } else {
      currentLine = candidate;
    }
  }

  if (currentLine) {
    lines.push(currentLine);
  }

  return lines.length > 0 ? lines : [""];
}

export async function generatePdf(
  input: GeneratePdfInput,
): Promise<Uint8Array> {
  if (!input.title.trim()) {
    throw new Error("PDF title is required.");
  }

  if (!input.columns.length) {
    throw new Error("At least one PDF column is required.");
  }

  if (input.columns.some((column) => !column.header.trim() || !column.key.trim())) {
    throw new Error("Every PDF column must have a header and key.");
  }

  const pdf = await PDFDocument.create();

  const regularFont = await pdf.embedFont(
    StandardFonts.Helvetica,
  );

  const boldFont = await pdf.embedFont(
    StandardFonts.HelveticaBold,
  );

  const usableWidth = PAGE_WIDTH - MARGIN * 2;

  const requestedWidths = input.columns.map((column) =>
    column.width && column.width > 0
      ? column.width
      : 1,
  );

  const totalWidth = requestedWidths.reduce(
    (sum, width) => sum + width,
    0,
  );

  const columnWidths = requestedWidths.map(
    (width) => (width / totalWidth) * usableWidth,
  );

  let page = pdf.addPage([
    PAGE_WIDTH,
    PAGE_HEIGHT,
  ]);

  let y = PAGE_HEIGHT - MARGIN;

  const addPage = () => {
    page = pdf.addPage([
      PAGE_WIDTH,
      PAGE_HEIGHT,
    ]);

    y = PAGE_HEIGHT - MARGIN;

    drawPageHeader();
    drawTableHeader();
  };

  const drawPageHeader = () => {
    page.drawText(
      cleanPdfText(
        input.storeName || "Store Management System",
      ),
      {
        x: MARGIN,
        y,
        size: 10,
        font: boldFont,
        color: rgb(0.25, 0.25, 0.25),
      },
    );

    y -= 25;

    page.drawText(cleanPdfText(input.title), {
      x: MARGIN,
      y,
      size: 17,
      font: boldFont,
      color: rgb(0.08, 0.08, 0.08),
    });

    y -= 22;

    if (input.subtitle) {
      page.drawText(
        cleanPdfText(input.subtitle).slice(0, 120),
        {
          x: MARGIN,
          y,
          size: 9,
          font: regularFont,
          color: rgb(0.35, 0.35, 0.35),
        },
      );

      y -= 20;
    } else {
      y -= 8;
    }
  };

  const drawTableHeader = () => {
    let x = MARGIN;

    input.columns.forEach((column, index) => {
      const width = columnWidths[index];

      page.drawRectangle({
        x,
        y: y - 5,
        width,
        height: ROW_HEIGHT,
        color: rgb(0.90, 0.92, 0.94),
      });

      page.drawText(
        cleanPdfText(column.header).slice(0, 25),
        {
          x: x + 4,
          y: y + 2,
          size: 8,
          font: boldFont,
          color: rgb(0.12, 0.12, 0.12),
        },
      );

      x += width;
    });

    y -= ROW_HEIGHT;
  };

  drawPageHeader();
  drawTableHeader();

  for (const row of input.rows) {
    let x = MARGIN;
    let maxLines = 1;

    const cellLines = input.columns.map(
      (column, index) => {
        const rawValue = row[column.key];

        const value =
          rawValue === null || rawValue === undefined
            ? ""
            : String(rawValue);

        const availableWidth = Math.max(
          1,
          columnWidths[index] - 10,
        );

        const maxCharacters = Math.max(
          5,
          Math.floor(availableWidth / 4),
        );

        const lines = splitText(
          value,
          maxCharacters,
        );

        maxLines = Math.max(maxLines, lines.length);

        return lines;
      },
    );

    const requiredHeight = Math.max(
      ROW_HEIGHT,
      maxLines * 11 + 10,
    );

    if (y - requiredHeight < MARGIN + 35) {
      addPage();
      x = MARGIN;
    }

    input.columns.forEach((column, index) => {
      const lines = cellLines[index];
      const width = columnWidths[index];

      lines.forEach((line, lineIndex) => {
        page.drawText(line, {
          x: x + 4,
          y: y + 2 - lineIndex * 11,
          size: 7.5,
          font: regularFont,
          color: rgb(0.18, 0.18, 0.18),
        });
      });

      x += width;
    });

    page.drawLine({
      start: {
        x: MARGIN,
        y: y - requiredHeight + 3,
      },
      end: {
        x: PAGE_WIDTH - MARGIN,
        y: y - requiredHeight + 3,
      },
      thickness: 0.4,
      color: rgb(0.82, 0.82, 0.82),
    });

    y -= requiredHeight;
  }

  if (input.footer) {
    if (y < MARGIN + 25) {
      page = pdf.addPage([
        PAGE_WIDTH,
        PAGE_HEIGHT,
      ]);
    }

    page.drawText(
      cleanPdfText(input.footer).slice(0, 150),
      {
        x: MARGIN,
        y: MARGIN,
        size: 8,
        font: regularFont,
        color: rgb(0.4, 0.4, 0.4),
      },
    );
  }

  return pdf.save();
}