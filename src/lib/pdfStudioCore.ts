/**
 * Universal PDF Studio Pure Core (`src/lib/pdfStudioCore.ts`).
 *
 * Pure, decoupled, browser-and-Node-compatible PDF manipulation powered by `pdf-lib`:
 *   - Page-range parsing (`1-3, 5, 7-end`, `even`, `odd`, `all`)
 *   - Multi-PDF sample generator (with interactive AcroForm + 2-up spread page)
 *   - Deep inspection (pages, dimensions, rotations, AcroForm fields, metadata)
 *   - Organize, Merge, Reorder, Rotate, Duplicate, Delete & Split
 *   - Compress & Optimize (5 profiles + object-stream packing + metadata scrub)
 *   - Edit, AcroForm Fill/Flatten, Text Stamps & Bates Page Numbering
 *   - Sign (PNG canvas/upload or styled text) & Diagonal/Tiled Watermark
 *   - Permanent Redaction Boxes & Metadata Sanitizer
 *   - Convert Images (PNG/JPG) -> PDF & Markdown/Text -> PDF
 *   - 2-Up Landscape Spread Splitter & Side-by-Side PDF Structural Comparison
 */
import {
  PDFDocument,
  StandardFonts,
  rgb,
  degrees,
  PDFTextField,
  PDFCheckBox,
  PDFDropdown,
  PDFRadioGroup,
} from 'pdf-lib';

export interface PdfPageInfo {
  index: number; // 0-based
  pageNumber: number; // 1-based
  widthPt: number;
  heightPt: number;
  widthMm: number;
  heightMm: number;
  rotation: number;
  orientation: 'portrait' | 'landscape' | 'square';
  isLikelySpread: boolean;
}

export interface PdfFormFieldInfo {
  name: string;
  type: 'text' | 'checkbox' | 'dropdown' | 'radio' | 'other';
  value: string | boolean;
  options?: string[];
}

export interface PdfMetadataInfo {
  title: string;
  author: string;
  subject: string;
  keywords: string;
  creator: string;
  producer: string;
  creationDate: string;
  modificationDate: string;
}

export interface PdfInspection {
  fileName: string;
  sizeBytes: number;
  pageCount: number;
  pages: PdfPageInfo[];
  fields: PdfFormFieldInfo[];
  metadata: PdfMetadataInfo;
  hasSpreadPages: boolean;
}

export interface PagePlanItem {
  docIndex: number;
  pageIndex: number; // 0-based
  rotationDelta?: number; // 0, 90, 180, 270
}

export interface CompressOptions {
  profile: 'screen' | 'ebook' | 'balanced' | 'print' | 'target_mb';
  targetMb?: number;
  stripMetadata?: boolean;
  useObjectStreams?: boolean;
}

export interface EditOptions {
  formValues?: Record<string, string | boolean>;
  flattenForms?: boolean;
  stampText?: string;
  stampPosition?: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' | 'center';
  addPageNumbers?: boolean;
  pageNumberFormat?: string; // e.g., "Page {n} of {total}" or "EX-{n}"
  pageNumberPosition?: 'bottom-center' | 'bottom-right' | 'top-right';
  batesStart?: number;
  fontSize?: number;
}

export interface SignWatermarkOptions {
  signaturePngBytes?: Uint8Array | null;
  signatureText?: string;
  signaturePageSpec?: string; // e.g. "last", "1", "all"
  signaturePosition?: 'bottom-right' | 'bottom-left' | 'bottom-center';
  signatureScale?: number; // 0.5 - 2.0
  watermarkText?: string;
  watermarkMode?: 'diagonal' | 'tiled';
  watermarkOpacity?: number; // 0.05 - 0.8
  watermarkFontSize?: number;
  watermarkColorHex?: string;
}

export interface RedactBox {
  page: number; // 1-based
  xPct: number; // 0-100 from left
  yPct: number; // 0-100 from top
  wPct: number; // 1-100 width
  hPct: number; // 1-100 height
}

export interface RedactOptions {
  boxes?: RedactBox[];
  maskHeaderBandPct?: number; // optional top band 0-25% across pages
  maskFooterBandPct?: number; // optional bottom band 0-25% across pages
  stripMetadata?: boolean;
  flattenForms?: boolean;
  maskColor?: 'black' | 'slate';
}

export interface ImageToPdfOptions {
  pageSize: 'auto' | 'a4' | 'letter';
  marginPt?: number;
}

export interface MarkdownToPdfOptions {
  title?: string;
  pageSize?: 'a4' | 'letter';
  fontSize?: number;
  marginPt?: number;
}

export interface PdfComparison {
  leftName: string;
  rightName: string;
  leftPageCount: number;
  rightPageCount: number;
  pageCountDelta: number;
  leftSizeBytes: number;
  rightSizeBytes: number;
  sizeDeltaBytes: number;
  metadataDiffs: Array<{ field: string; left: string; right: string }>;
  pageDiffs: Array<{ pageNumber: number; status: 'match' | 'size-diff' | 'only-left' | 'only-right'; detail: string }>;
  identicalStructure: boolean;
}

const PT_TO_MM = 25.4 / 72;

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function isValidPdfHeader(bytes: Uint8Array): boolean {
  if (!bytes || bytes.length < 5) return false;
  // Allow tiny leading whitespace/BOM before %PDF-
  const maxOffset = Math.min(bytes.length - 5, 16);
  for (let i = 0; i <= maxOffset; i++) {
    if (
      bytes[i] === 0x25 && // %
      bytes[i + 1] === 0x50 && // P
      bytes[i + 2] === 0x44 && // D
      bytes[i + 3] === 0x46 && // F
      bytes[i + 4] === 0x2d // -
    ) {
      return true;
    }
  }
  return false;
}

export function parsePageRanges(spec: string, totalPages: number): number[] {
  if (!Number.isInteger(totalPages) || totalPages < 1) return [];
  const cleaned = (spec || '').trim().toLowerCase();
  if (!cleaned || cleaned === 'all') {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  if (cleaned === 'even') {
    const out: number[] = [];
    for (let p = 2; p <= totalPages; p += 2) out.push(p);
    return out;
  }
  if (cleaned === 'odd') {
    const out: number[] = [];
    for (let p = 1; p <= totalPages; p += 2) out.push(p);
    return out;
  }
  if (cleaned === 'first') return [1];
  if (cleaned === 'last') return [totalPages];

  const result: number[] = [];
  const seen = new Set<number>();
  for (const rawPart of cleaned.split(',')) {
    const part = rawPart.trim();
    if (!part) continue;
    if (part.includes('-')) {
      const [rawStart, rawEnd] = part.split('-', 2);
      const start = !rawStart.trim() || rawStart.trim() === 'start' ? 1 : Number.parseInt(rawStart.trim(), 10);
      const end =
        !rawEnd.trim() || rawEnd.trim() === 'end' || rawEnd.trim() === 'last'
          ? totalPages
          : Number.parseInt(rawEnd.trim(), 10);
      if (!Number.isInteger(start) || !Number.isInteger(end)) {
        throw new Error(`Invalid page range "${part}". Use numbers like 1-3, 5.`);
      }
      const step = end >= start ? 1 : -1;
      for (let p = start; step > 0 ? p <= end : p >= end; p += step) {
        if (p >= 1 && p <= totalPages && !seen.has(p)) {
          seen.add(p);
          result.push(p);
        }
      }
    } else {
      const p = part === 'end' || part === 'last' ? totalPages : Number.parseInt(part, 10);
      if (!Number.isInteger(p)) {
        throw new Error(`Invalid page number "${part}". Use numbers like 1, 3, or 2-5.`);
      }
      if (p >= 1 && p <= totalPages && !seen.has(p)) {
        seen.add(p);
        result.push(p);
      }
    }
  }
  return result;
}

function hexToRgbColor(hex?: string) {
  const clean = (hex || '#2563EB').replace('#', '').trim();
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    const r = Number.parseInt(clean.slice(0, 2), 16) / 255;
    const g = Number.parseInt(clean.slice(2, 4), 16) / 255;
    const b = Number.parseInt(clean.slice(4, 6), 16) / 255;
    return rgb(r, g, b);
  }
  return rgb(0.145, 0.388, 0.922);
}

/**
 * Create two genuine, richly structured sample PDFs right in memory so users can
 * immediately try Merge, Split, Organize, Compress, Forms, Sign, Redact,
 * Compare, and 2-Up Spread Split with zero external files required.
 */
export async function createSamplePdfSet(): Promise<{ primary: Uint8Array; secondary: Uint8Array }> {
  const doc1 = await PDFDocument.create();
  doc1.setTitle('Quarterly Workspace Brief — Sample');
  doc1.setAuthor('Solviqua Sample Studio');
  doc1.setSubject('Interactive PDF sample with form fields and a 2-up spread page');
  doc1.setKeywords(['sample', 'brief', 'forms', 'solviqua']);
  doc1.setCreator('Universal PDF Studio');

  const fontBold = await doc1.embedFont(StandardFonts.HelveticaBold);
  const fontRegular = await doc1.embedFont(StandardFonts.Helvetica);

  // Page 1: Cover + Interactive Form Fields
  const p1 = doc1.addPage([612, 792]);
  p1.drawRectangle({ x: 0, y: 716, width: 612, height: 76, color: rgb(0.039, 0.09, 0.157) });
  p1.drawText('QUARTERLY WORKSPACE BRIEF', { x: 48, y: 748, size: 19, font: fontBold, color: rgb(0.97, 0.98, 1) });
  p1.drawText('Sample Document 1 · Interactive Approval & Review Sheet', {
    x: 48,
    y: 728,
    size: 10,
    font: fontRegular,
    color: rgb(0.58, 0.77, 0.99),
  });

  p1.drawText('Executive Summary', { x: 48, y: 676, size: 14, font: fontBold, color: rgb(0.06, 0.09, 0.16) });
  p1.drawText(
    'This sample PDF lets you test page reordering, compression, form filling, handwritten signatures,',
    { x: 48, y: 654, size: 11, font: fontRegular, color: rgb(0.2, 0.25, 0.33) },
  );
  p1.drawText(
    'watermarks, redaction masks, metadata cleanup, and 2-up spread splitting directly on your device.',
    { x: 48, y: 638, size: 11, font: fontRegular, color: rgb(0.2, 0.25, 0.33) },
  );

  // Interactive AcroForm fields
  const form = doc1.getForm();
  p1.drawText('Reviewer Name:', { x: 48, y: 586, size: 11, font: fontBold, color: rgb(0.06, 0.09, 0.16) });
  const reviewerField = form.createTextField('reviewer_name');
  reviewerField.setText('Alex Morgan');
  reviewerField.addToPage(p1, { x: 160, y: 578, width: 240, height: 24 });

  p1.drawText('Department:', { x: 48, y: 544, size: 11, font: fontBold, color: rgb(0.06, 0.09, 0.16) });
  const deptField = form.createDropdown('department');
  deptField.addOptions(['Operations', 'Design', 'Legal', 'Finance', 'Research']);
  deptField.select('Operations');
  deptField.addToPage(p1, { x: 160, y: 536, width: 240, height: 24 });

  p1.drawText('Approved for Release:', { x: 48, y: 502, size: 11, font: fontBold, color: rgb(0.06, 0.09, 0.16) });
  const approveBox = form.createCheckBox('approved_release');
  approveBox.check();
  approveBox.addToPage(p1, { x: 190, y: 498, width: 18, height: 18 });

  p1.drawRectangle({ x: 48, y: 392, width: 516, height: 74, color: rgb(0.95, 0.96, 0.98) });
  p1.drawText('CONFIDENTIAL REFERENCE LINE (TRY REDACTING THIS AREA)', {
    x: 64,
    y: 438,
    size: 10,
    font: fontBold,
    color: rgb(0.15, 0.39, 0.92),
  });
  p1.drawText('Internal Account Ref: SQ-2049-8812 · Contact: sample@example.org', {
    x: 64,
    y: 416,
    size: 10,
    font: fontRegular,
    color: rgb(0.2, 0.25, 0.33),
  });

  p1.drawLine({ start: { x: 48, y: 120 }, end: { x: 260, y: 120 }, thickness: 1, color: rgb(0.58, 0.64, 0.72) });
  p1.drawText('Signature Placement Area', { x: 48, y: 104, size: 9, font: fontRegular, color: rgb(0.4, 0.45, 0.55) });

  // Page 2: Metrics Summary
  const p2 = doc1.addPage([612, 792]);
  p2.drawText('2. Key Milestones & Metrics', { x: 48, y: 736, size: 16, font: fontBold, color: rgb(0.06, 0.09, 0.16) });
  const rows = [
    ['Workflow Step', 'Status', 'Processing Location'],
    ['Merge & Page Reorder', 'Ready', 'On Device'],
    ['Stream Compression', 'Ready', 'On Device'],
    ['AcroForm & Bates Numbers', 'Ready', 'On Device'],
    ['Handwritten Signature & Watermark', 'Ready', 'On Device'],
    ['Visual Redaction & Metadata Scrub', 'Ready', 'On Device'],
  ];
  rows.forEach((cols, idx) => {
    const y = 684 - idx * 34;
    if (idx === 0) {
      p2.drawRectangle({ x: 48, y: y - 8, width: 516, height: 26, color: rgb(0.92, 0.95, 0.99) });
    }
    p2.drawText(cols[0], { x: 58, y, size: 11, font: idx === 0 ? fontBold : fontRegular, color: rgb(0.06, 0.09, 0.16) });
    p2.drawText(cols[1], { x: 310, y, size: 11, font: idx === 0 ? fontBold : fontRegular, color: rgb(0.15, 0.39, 0.92) });
    p2.drawText(cols[2], { x: 410, y, size: 11, font: idx === 0 ? fontBold : fontRegular, color: rgb(0.2, 0.25, 0.33) });
  });

  // Page 3: Landscape 2-Up Spread Page (ideal for testing Spread Split!)
  const p3 = doc1.addPage([1190, 842]); // Landscape A3 (two A4 halves)
  p3.drawLine({ start: { x: 595, y: 36 }, end: { x: 595, y: 806 }, thickness: 1, color: rgb(0.8, 0.84, 0.89) });
  p3.drawText('LEFT HALF — CHAPTER 3 NOTES', { x: 64, y: 760, size: 18, font: fontBold, color: rgb(0.06, 0.09, 0.16) });
  p3.drawText('This wide landscape page simulates a scanned two-page book spread.', {
    x: 64,
    y: 726,
    size: 12,
    font: fontRegular,
    color: rgb(0.2, 0.25, 0.33),
  });
  p3.drawText('Open the Inspect, Compare & Spread Split tab to slice this cleanly', {
    x: 64,
    y: 706,
    size: 12,
    font: fontRegular,
    color: rgb(0.2, 0.25, 0.33),
  });
  p3.drawText('into two individual portrait pages.', {
    x: 64,
    y: 686,
    size: 12,
    font: fontRegular,
    color: rgb(0.2, 0.25, 0.33),
  });

  p3.drawText('RIGHT HALF — CHAPTER 4 CHECKLIST', { x: 650, y: 760, size: 18, font: fontBold, color: rgb(0.06, 0.09, 0.16) });
  p3.drawText('After splitting, this right-hand side becomes its own clean portrait page.', {
    x: 650,
    y: 726,
    size: 12,
    font: fontRegular,
    color: rgb(0.2, 0.25, 0.33),
  });

  const primary = await doc1.save({ useObjectStreams: false });

  // Second PDF: Appendix for testing Merge & Side-by-Side Compare
  const doc2 = await PDFDocument.create();
  doc2.setTitle('Appendix & Notes — Sample');
  doc2.setAuthor('Operations Review');
  doc2.setSubject('Companion PDF for Merge and Compare testing');
  const f2Bold = await doc2.embedFont(StandardFonts.HelveticaBold);
  const f2Reg = await doc2.embedFont(StandardFonts.Helvetica);

  const a1 = doc2.addPage([612, 792]);
  a1.drawRectangle({ x: 0, y: 724, width: 612, height: 68, color: rgb(0.145, 0.388, 0.922) });
  a1.drawText('APPENDIX A — SUPPLEMENTAL NOTES', { x: 48, y: 750, size: 17, font: f2Bold, color: rgb(1, 1, 1) });
  a1.drawText('Use this second sample file to test multi-document merging or side-by-side comparison.', {
    x: 48,
    y: 680,
    size: 11,
    font: f2Reg,
    color: rgb(0.2, 0.25, 0.33),
  });

  const a2 = doc2.addPage([595, 842]); // A4 size to show real dimension diff in Compare!
  a2.drawText('Appendix Page 2 (A4 Portrait Format)', { x: 48, y: 780, size: 15, font: f2Bold, color: rgb(0.06, 0.09, 0.16) });
  a2.drawText('Formatted in ISO A4 (595 x 842 pt) so Compare highlights page-dimension differences.', {
    x: 48,
    y: 752,
    size: 11,
    font: f2Reg,
    color: rgb(0.2, 0.25, 0.33),
  });

  const secondary = await doc2.save({ useObjectStreams: false });
  return { primary, secondary };
}

export async function inspectPdfBytes(bytes: Uint8Array, fileName = 'document.pdf'): Promise<PdfInspection> {
  if (!isValidPdfHeader(bytes)) {
    throw new Error(`"${fileName}" does not start with a valid %PDF header.`);
  }
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: false });
  const pages: PdfPageInfo[] = doc.getPages().map((page, index) => {
    const { width, height } = page.getSize();
    const rotation = ((page.getRotation().angle % 360) + 360) % 360;
    const effW = rotation === 90 || rotation === 270 ? height : width;
    const effH = rotation === 90 || rotation === 270 ? width : height;
    const orientation: PdfPageInfo['orientation'] =
      Math.abs(effW - effH) < 4 ? 'square' : effW > effH ? 'landscape' : 'portrait';
    const isLikelySpread = effW / Math.max(1, effH) >= 1.32;
    return {
      index,
      pageNumber: index + 1,
      widthPt: Math.round(width * 10) / 10,
      heightPt: Math.round(height * 10) / 10,
      widthMm: Math.round(width * PT_TO_MM),
      heightMm: Math.round(height * PT_TO_MM),
      rotation,
      orientation,
      isLikelySpread,
    };
  });

  const fields: PdfFormFieldInfo[] = [];
  try {
    const form = doc.getForm();
    for (const field of form.getFields()) {
      const name = field.getName();
      if (field instanceof PDFTextField) {
        fields.push({ name, type: 'text', value: field.getText() || '' });
      } else if (field instanceof PDFCheckBox) {
        fields.push({ name, type: 'checkbox', value: field.isChecked() });
      } else if (field instanceof PDFDropdown) {
        fields.push({
          name,
          type: 'dropdown',
          value: field.getSelected()[0] || '',
          options: field.getOptions(),
        });
      } else if (field instanceof PDFRadioGroup) {
        fields.push({
          name,
          type: 'radio',
          value: field.getSelected() || '',
          options: field.getOptions(),
        });
      } else {
        fields.push({ name, type: 'other', value: '' });
      }
    }
  } catch {
    // Document has no AcroForm dictionary
  }

  const formatDate = (d?: Date) => (d && !Number.isNaN(d.getTime()) ? d.toISOString() : '');
  const metadata: PdfMetadataInfo = {
    title: doc.getTitle() || '',
    author: doc.getAuthor() || '',
    subject: doc.getSubject() || '',
    keywords: doc.getKeywords() || '',
    creator: doc.getCreator() || '',
    producer: doc.getProducer() || '',
    creationDate: formatDate(doc.getCreationDate()),
    modificationDate: formatDate(doc.getModificationDate()),
  };

  return {
    fileName,
    sizeBytes: bytes.byteLength,
    pageCount: pages.length,
    pages,
    fields,
    metadata,
    hasSpreadPages: pages.some((p) => p.isLikelySpread),
  };
}

export async function mergeAndOrganizePdf(
  docs: Array<{ bytes: Uint8Array; name: string }>,
  plan?: PagePlanItem[],
): Promise<Uint8Array> {
  if (!docs.length) {
    throw new Error('Load at least one PDF document first.');
  }
  const loaded = await Promise.all(
    docs.map(async (d) => {
      if (!isValidPdfHeader(d.bytes)) {
        throw new Error(`"${d.name}" is not a valid PDF document.`);
      }
      return PDFDocument.load(d.bytes);
    }),
  );

  const out = await PDFDocument.create();
  const effectivePlan: PagePlanItem[] =
    plan && plan.length > 0
      ? plan
      : loaded.flatMap((doc, docIndex) =>
          doc.getPageIndices().map((pageIndex) => ({ docIndex, pageIndex, rotationDelta: 0 })),
        );

  if (effectivePlan.length === 0) {
    throw new Error('Select at least one page to keep in the output PDF.');
  }

  for (const item of effectivePlan) {
    const src = loaded[item.docIndex];
    if (!src) continue;
    const total = src.getPageCount();
    if (item.pageIndex < 0 || item.pageIndex >= total) continue;
    const [copied] = await out.copyPages(src, [item.pageIndex]);
    if (item.rotationDelta) {
      const current = copied.getRotation().angle;
      copied.setRotation(degrees((current + item.rotationDelta) % 360));
    }
    out.addPage(copied);
  }

  return out.save({ useObjectStreams: true });
}

export async function splitPdfByRanges(bytes: Uint8Array, rangeSpec: string): Promise<Uint8Array> {
  if (!isValidPdfHeader(bytes)) throw new Error('Input file is not a valid PDF.');
  const src = await PDFDocument.load(bytes);
  const pages = parsePageRanges(rangeSpec, src.getPageCount());
  if (pages.length === 0) {
    throw new Error(`No pages matched "${rangeSpec}" in a ${src.getPageCount()}-page document.`);
  }
  const out = await PDFDocument.create();
  const copied = await out.copyPages(
    src,
    pages.map((p) => p - 1),
  );
  copied.forEach((page) => out.addPage(page));
  return out.save({ useObjectStreams: true });
}

export async function splitPdfEveryN(
  bytes: Uint8Array,
  chunkSize: number,
): Promise<Array<{ label: string; bytes: Uint8Array }>> {
  if (!isValidPdfHeader(bytes)) throw new Error('Input file is not a valid PDF.');
  const size = Math.max(1, Math.floor(chunkSize));
  const src = await PDFDocument.load(bytes);
  const total = src.getPageCount();
  const chunks: Array<{ label: string; bytes: Uint8Array }> = [];

  for (let start = 0; start < total; start += size) {
    const end = Math.min(total, start + size);
    const out = await PDFDocument.create();
    const indices = Array.from({ length: end - start }, (_, i) => start + i);
    const copied = await out.copyPages(src, indices);
    copied.forEach((p) => out.addPage(p));
    const chunkBytes = await out.save({ useObjectStreams: true });
    chunks.push({
      label: start + 1 === end ? `page-${start + 1}` : `pages-${start + 1}-to-${end}`,
      bytes: chunkBytes,
    });
  }
  return chunks;
}

export async function compressPdfBytes(
  bytes: Uint8Array,
  opts: CompressOptions,
): Promise<{ bytes: Uint8Array; originalBytes: number; outputBytes: number; savedPercent: number }> {
  if (!isValidPdfHeader(bytes)) throw new Error('Input file is not a valid PDF.');
  const src = await PDFDocument.load(bytes);
  // Rebuild into a clean PDF document to drop orphaned objects & unreferenced streams
  const clean = await PDFDocument.create();
  const copied = await clean.copyPages(src, src.getPageIndices());
  copied.forEach((p) => clean.addPage(p));

  const shouldStrip =
    opts.stripMetadata !== undefined
      ? opts.stripMetadata
      : opts.profile === 'screen' || opts.profile === 'ebook' || opts.profile === 'target_mb';

  if (shouldStrip) {
    clean.setTitle('');
    clean.setAuthor('');
    clean.setSubject('');
    clean.setKeywords([]);
    clean.setCreator('');
    clean.setProducer('');
  } else {
    if (src.getTitle()) clean.setTitle(src.getTitle()!);
    if (src.getAuthor()) clean.setAuthor(src.getAuthor()!);
    if (src.getSubject()) clean.setSubject(src.getSubject()!);
  }

  const useStreams = opts.useObjectStreams !== false;
  const objectsPerTick = opts.profile === 'screen' || opts.profile === 'target_mb' ? 50 : 25;
  const output = await clean.save({
    useObjectStreams: useStreams,
    objectsPerTick,
    addDefaultPage: false,
  });

  const originalBytes = bytes.byteLength;
  const outputBytes = output.byteLength;
  const savedPercent =
    originalBytes > 0 ? Math.round(((originalBytes - outputBytes) / originalBytes) * 1000) / 10 : 0;

  return { bytes: output, originalBytes, outputBytes, savedPercent };
}

export async function editAndNumberPdf(bytes: Uint8Array, opts: EditOptions): Promise<Uint8Array> {
  if (!isValidPdfHeader(bytes)) throw new Error('Input file is not a valid PDF.');
  const doc = await PDFDocument.load(bytes);

  // 1. Apply AcroForm field values
  if (opts.formValues && Object.keys(opts.formValues).length > 0) {
    try {
      const form = doc.getForm();
      for (const [name, val] of Object.entries(opts.formValues)) {
        try {
          const field = form.getField(name);
          if (field instanceof PDFTextField) {
            field.setText(String(val ?? ''));
          } else if (field instanceof PDFCheckBox) {
            if (Boolean(val)) field.check();
            else field.uncheck();
          } else if (field instanceof PDFDropdown) {
            if (val) field.select(String(val));
          } else if (field instanceof PDFRadioGroup) {
            if (val) field.select(String(val));
          }
        } catch {
          // Skip missing or read-only field gracefully
        }
      }
      if (opts.flattenForms) {
        form.flatten();
      }
    } catch {
      // No AcroForm present
    }
  } else if (opts.flattenForms) {
    try {
      doc.getForm().flatten();
    } catch {
      // Ignore
    }
  }

  // 2. Apply text stamp and/or page/Bates numbering
  const needText = Boolean((opts.stampText && opts.stampText.trim()) || opts.addPageNumbers);
  if (needText) {
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const fontSize = Math.max(8, Math.min(32, opts.fontSize || 10));
    const pages = doc.getPages();
    const total = pages.length;
    const batesStart = Math.max(1, Math.floor(opts.batesStart || 1));

    pages.forEach((page, idx) => {
      const { width, height } = page.getSize();
      const margin = 32;

      if (opts.stampText && opts.stampText.trim()) {
        const text = opts.stampText.trim();
        const tw = font.widthOfTextAtSize(text, fontSize);
        let x = margin;
        let y = height - margin - fontSize;
        switch (opts.stampPosition || 'top-right') {
          case 'top-left':
            x = margin;
            y = height - margin - fontSize;
            break;
          case 'top-right':
            x = Math.max(margin, width - margin - tw);
            y = height - margin - fontSize;
            break;
          case 'bottom-left':
            x = margin;
            y = margin;
            break;
          case 'bottom-right':
            x = Math.max(margin, width - margin - tw);
            y = margin;
            break;
          case 'center':
            x = Math.max(margin, (width - tw) / 2);
            y = height / 2;
            break;
        }
        page.drawText(text, { x, y, size: fontSize, font, color: rgb(0.145, 0.388, 0.922) });
      }

      if (opts.addPageNumbers) {
        const template = (opts.pageNumberFormat || 'Page {n} of {total}').trim();
        const num = idx + batesStart;
        const padded = String(num).padStart(4, '0');
        const label = template
          .replace(/\{n\}/gi, String(num))
          .replace(/\{bates\}/gi, padded)
          .replace(/\{total\}/gi, String(total));
        const lw = font.widthOfTextAtSize(label, fontSize);
        let nx = (width - lw) / 2;
        let ny = 20;
        if (opts.pageNumberPosition === 'bottom-right') {
          nx = Math.max(margin, width - margin - lw);
          ny = 20;
        } else if (opts.pageNumberPosition === 'top-right') {
          nx = Math.max(margin, width - margin - lw);
          ny = height - 24;
        }
        page.drawText(label, { x: nx, y: ny, size: fontSize, font, color: rgb(0.28, 0.33, 0.42) });
      }
    });
  }

  return doc.save({ useObjectStreams: true });
}

export async function signAndWatermarkPdf(bytes: Uint8Array, opts: SignWatermarkOptions): Promise<Uint8Array> {
  if (!isValidPdfHeader(bytes)) throw new Error('Input file is not a valid PDF.');
  const doc = await PDFDocument.load(bytes);
  const pages = doc.getPages();
  const total = pages.length;

  // 1. Watermark across all pages (drawn beneath signature)
  if (opts.watermarkText && opts.watermarkText.trim()) {
    const wmText = opts.watermarkText.trim();
    const wmFont = await doc.embedFont(StandardFonts.HelveticaBold);
    const wmSize = Math.max(14, Math.min(96, opts.watermarkFontSize || 42));
    const opacity = Math.max(0.05, Math.min(0.85, opts.watermarkOpacity ?? 0.22));
    const color = hexToRgbColor(opts.watermarkColorHex || '#2563EB');

    for (const page of pages) {
      const { width, height } = page.getSize();
      if (opts.watermarkMode === 'tiled') {
        const stepX = Math.max(180, wmFont.widthOfTextAtSize(wmText, wmSize * 0.6) + 90);
        const stepY = 160;
        for (let y = 60; y < height; y += stepY) {
          for (let x = 40; x < width; x += stepX) {
            page.drawText(wmText, {
              x,
              y,
              size: wmSize * 0.6,
              font: wmFont,
              color,
              opacity,
              rotate: degrees(32),
            });
          }
        }
      } else {
        const tw = wmFont.widthOfTextAtSize(wmText, wmSize);
        page.drawText(wmText, {
          x: Math.max(24, (width - tw * 0.7) / 2),
          y: Math.max(40, height / 2 - tw * 0.28),
          size: wmSize,
          font: wmFont,
          color,
          opacity,
          rotate: degrees(35),
        });
      }
    }
  }

  // 2. Handwritten PNG signature or typed signature
  const hasPngSig = Boolean(opts.signaturePngBytes && opts.signaturePngBytes.byteLength > 16);
  const hasTextSig = Boolean(opts.signatureText && opts.signatureText.trim());
  if (hasPngSig || hasTextSig) {
    const targetPages = parsePageRanges(opts.signaturePageSpec || 'last', total);
    const scale = Math.max(0.5, Math.min(2.0, opts.signatureScale || 1.0));
    const sigImg = hasPngSig ? await doc.embedPng(opts.signaturePngBytes!) : null;
    const sigFont = hasTextSig ? await doc.embedFont(StandardFonts.TimesRomanItalic) : null;

    for (const pageNum of targetPages) {
      const page = pages[pageNum - 1];
      if (!page) continue;
      const { width } = page.getSize();
      const margin = 48;
      const y = 64;

      if (sigImg) {
        const baseW = 160 * scale;
        const ratio = sigImg.height / Math.max(1, sigImg.width);
        const drawW = baseW;
        const drawH = Math.min(96 * scale, baseW * ratio);
        let x = width - margin - drawW;
        if (opts.signaturePosition === 'bottom-left') x = margin;
        else if (opts.signaturePosition === 'bottom-center') x = (width - drawW) / 2;
        page.drawImage(sigImg, { x: Math.max(16, x), y, width: drawW, height: drawH });
      } else if (sigFont && opts.signatureText) {
        const text = opts.signatureText.trim();
        const size = Math.round(24 * scale);
        const tw = sigFont.widthOfTextAtSize(text, size);
        let x = width - margin - tw;
        if (opts.signaturePosition === 'bottom-left') x = margin;
        else if (opts.signaturePosition === 'bottom-center') x = (width - tw) / 2;
        page.drawText(text, { x: Math.max(16, x), y: y + 12, size, font: sigFont, color: rgb(0.06, 0.14, 0.34) });
      }
    }
  }

  return doc.save({ useObjectStreams: true });
}

export async function redactAndSanitizePdf(bytes: Uint8Array, opts: RedactOptions): Promise<Uint8Array> {
  if (!isValidPdfHeader(bytes)) throw new Error('Input file is not a valid PDF.');
  const doc = await PDFDocument.load(bytes);
  const pages = doc.getPages();
  const fill = opts.maskColor === 'slate' ? rgb(0.09, 0.13, 0.2) : rgb(0, 0, 0);

  if (opts.boxes && opts.boxes.length > 0) {
    for (const box of opts.boxes) {
      const page = pages[box.page - 1];
      if (!page) continue;
      const { width, height } = page.getSize();
      const x = (Math.max(0, Math.min(100, box.xPct)) / 100) * width;
      const w = (Math.max(1, Math.min(100, box.wPct)) / 100) * width;
      const h = (Math.max(1, Math.min(100, box.hPct)) / 100) * height;
      const topY = (Math.max(0, Math.min(100, box.yPct)) / 100) * height;
      const y = Math.max(0, height - topY - h);
      page.drawRectangle({ x, y, width: w, height: h, color: fill });
    }
  }

  if (opts.maskHeaderBandPct && opts.maskHeaderBandPct > 0) {
    const pct = Math.min(25, opts.maskHeaderBandPct) / 100;
    for (const page of pages) {
      const { width, height } = page.getSize();
      const h = height * pct;
      page.drawRectangle({ x: 0, y: height - h, width, height: h, color: fill });
    }
  }

  if (opts.maskFooterBandPct && opts.maskFooterBandPct > 0) {
    const pct = Math.min(25, opts.maskFooterBandPct) / 100;
    for (const page of pages) {
      const { width, height } = page.getSize();
      const h = height * pct;
      page.drawRectangle({ x: 0, y: 0, width, height: h, color: fill });
    }
  }

  if (opts.flattenForms) {
    try {
      doc.getForm().flatten();
    } catch {
      // No forms to flatten
    }
  }

  if (opts.stripMetadata !== false) {
    doc.setTitle('');
    doc.setAuthor('');
    doc.setSubject('');
    doc.setKeywords([]);
    doc.setCreator('');
    doc.setProducer('');
    doc.setCreationDate(new Date(0));
    doc.setModificationDate(new Date(0));
  }

  return doc.save({ useObjectStreams: true });
}

export async function convertImagesToPdf(
  images: Array<{ bytes: Uint8Array; mime: string; name: string }>,
  opts: ImageToPdfOptions = { pageSize: 'a4', marginPt: 28 },
): Promise<Uint8Array> {
  if (!images.length) {
    throw new Error('Add at least one PNG or JPG image to convert.');
  }
  const doc = await PDFDocument.create();
  const margin = opts.marginPt ?? 28;

  for (const img of images) {
    const lower = `${img.mime} ${img.name}`.toLowerCase();
    const isPng = lower.includes('png') || (img.bytes[0] === 0x89 && img.bytes[1] === 0x50);
    const isJpg = lower.includes('jpg') || lower.includes('jpeg') || (img.bytes[0] === 0xff && img.bytes[1] === 0xd8);
    if (!isPng && !isJpg) {
      throw new Error(`Unsupported image "${img.name}". Use PNG or JPG files.`);
    }
    const embedded = isPng ? await doc.embedPng(img.bytes) : await doc.embedJpg(img.bytes);
    let pageW = embedded.width + margin * 2;
    let pageH = embedded.height + margin * 2;
    if (opts.pageSize === 'a4') {
      pageW = 595.28;
      pageH = 841.89;
    } else if (opts.pageSize === 'letter') {
      pageW = 612;
      pageH = 792;
    }

    const page = doc.addPage([pageW, pageH]);
    const availW = Math.max(10, pageW - margin * 2);
    const availH = Math.max(10, pageH - margin * 2);
    const scale = Math.min(availW / embedded.width, availH / embedded.height, 1);
    const drawW = embedded.width * scale;
    const drawH = embedded.height * scale;
    page.drawImage(embedded, {
      x: (pageW - drawW) / 2,
      y: (pageH - drawH) / 2,
      width: drawW,
      height: drawH,
    });
  }

  return doc.save({ useObjectStreams: true });
}

export async function convertMarkdownToPdf(
  markdown: string,
  opts: MarkdownToPdfOptions = {},
): Promise<Uint8Array> {
  const source = (markdown || '').trim();
  if (!source) {
    throw new Error('Enter Markdown or plain text to convert into a PDF.');
  }

  const doc = await PDFDocument.create();
  if (opts.title) doc.setTitle(opts.title);
  const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);

  const [pageW, pageH] = opts.pageSize === 'letter' ? [612, 792] : [595.28, 841.89];
  const margin = opts.marginPt ?? 50;
  const baseSize = Math.max(9, Math.min(18, opts.fontSize || 11));
  const maxWidth = pageW - margin * 2;

  let page = doc.addPage([pageW, pageH]);
  let cursorY = pageH - margin;

  const ensureSpace = (needed: number) => {
    if (cursorY - needed < margin) {
      page = doc.addPage([pageW, pageH]);
      cursorY = pageH - margin;
    }
  };

  const wrapAndDraw = (text: string, size: number, bold: boolean, indent = 0) => {
    const font = bold ? fontBold : fontRegular;
    const words = text.split(/\s+/).filter(Boolean);
    const lineHeight = size * 1.48;
    let line = '';

    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(test, size) <= maxWidth - indent) {
        line = test;
      } else {
        if (line) {
          ensureSpace(lineHeight);
          page.drawText(line, { x: margin + indent, y: cursorY - size, size, font, color: rgb(0.08, 0.12, 0.2) });
          cursorY -= lineHeight;
        }
        line = word;
      }
    }
    if (line) {
      ensureSpace(lineHeight);
      page.drawText(line, { x: margin + indent, y: cursorY - size, size, font, color: rgb(0.08, 0.12, 0.2) });
      cursorY -= lineHeight;
    }
  };

  for (const rawLine of source.split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      cursorY -= baseSize * 0.7;
      continue;
    }
    if (trimmed.startsWith('### ')) {
      cursorY -= 6;
      wrapAndDraw(trimmed.slice(4), baseSize + 3, true);
      cursorY -= 3;
    } else if (trimmed.startsWith('## ')) {
      cursorY -= 10;
      wrapAndDraw(trimmed.slice(3), baseSize + 5, true);
      cursorY -= 4;
    } else if (trimmed.startsWith('# ')) {
      cursorY -= 12;
      wrapAndDraw(trimmed.slice(2), baseSize + 8, true);
      cursorY -= 6;
    } else if (/^[-*]\s+/.test(trimmed)) {
      wrapAndDraw(`• ${trimmed.replace(/^[-*]\s+/, '')}`, baseSize, false, 14);
    } else {
      wrapAndDraw(trimmed, baseSize, false, 0);
    }
  }

  return doc.save({ useObjectStreams: true });
}

export async function splitSpreadsPdf(
  bytes: Uint8Array,
  opts: { onlyLandscape?: boolean } = { onlyLandscape: true },
): Promise<{ bytes: Uint8Array; splitCount: number }> {
  if (!isValidPdfHeader(bytes)) throw new Error('Input file is not a valid PDF.');
  const src = await PDFDocument.load(bytes);
  const out = await PDFDocument.create();
  let splitCount = 0;

  const srcPages = src.getPages();
  for (let i = 0; i < srcPages.length; i++) {
    const srcPage = srcPages[i];
    const { width, height } = srcPage.getSize();
    const shouldSplit = opts.onlyLandscape === false ? true : width / Math.max(1, height) >= 1.32;

    if (!shouldSplit) {
      const [copied] = await out.copyPages(src, [i]);
      out.addPage(copied);
      continue;
    }

    const halfW = width / 2;
    const embeddedLeft = await out.embedPage(srcPage, { left: 0, bottom: 0, right: halfW, top: height });
    const embeddedRight = await out.embedPage(srcPage, { left: halfW, bottom: 0, right: width, top: height });

    const leftPage = out.addPage([halfW, height]);
    leftPage.drawPage(embeddedLeft, { x: 0, y: 0, width: halfW, height });

    const rightPage = out.addPage([halfW, height]);
    rightPage.drawPage(embeddedRight, { x: 0, y: 0, width: halfW, height });

    splitCount += 1;
  }

  const saved = await out.save({ useObjectStreams: true });
  return { bytes: saved, splitCount };
}

export async function compareTwoPdfs(
  leftBytes: Uint8Array,
  rightBytes: Uint8Array,
  leftName = 'Document A',
  rightName = 'Document B',
): Promise<PdfComparison> {
  const [left, right] = await Promise.all([
    inspectPdfBytes(leftBytes, leftName),
    inspectPdfBytes(rightBytes, rightName),
  ]);

  const metaFields: Array<keyof PdfMetadataInfo> = ['title', 'author', 'subject', 'keywords', 'creator', 'producer'];
  const metadataDiffs = metaFields
    .filter((f) => (left.metadata[f] || '') !== (right.metadata[f] || ''))
    .map((f) => ({ field: f, left: left.metadata[f] || '—', right: right.metadata[f] || '—' }));

  const maxPages = Math.max(left.pageCount, right.pageCount);
  const pageDiffs: PdfComparison['pageDiffs'] = [];
  for (let i = 0; i < maxPages; i++) {
    const lp = left.pages[i];
    const rp = right.pages[i];
    if (lp && !rp) {
      pageDiffs.push({ pageNumber: i + 1, status: 'only-left', detail: `Only in ${leftName} (${lp.widthMm}×${lp.heightMm} mm)` });
    } else if (!lp && rp) {
      pageDiffs.push({ pageNumber: i + 1, status: 'only-right', detail: `Only in ${rightName} (${rp.widthMm}×${rp.heightMm} mm)` });
    } else if (lp && rp) {
      const sameDim = Math.abs(lp.widthPt - rp.widthPt) < 1 && Math.abs(lp.heightPt - rp.heightPt) < 1 && lp.rotation === rp.rotation;
      pageDiffs.push({
        pageNumber: i + 1,
        status: sameDim ? 'match' : 'size-diff',
        detail: sameDim
          ? `Match (${lp.widthMm}×${lp.heightMm} mm)`
          : `${lp.widthMm}×${lp.heightMm} mm vs. ${rp.widthMm}×${rp.heightMm} mm`,
      });
    }
  }

  const identicalStructure =
    left.pageCount === right.pageCount &&
    metadataDiffs.length === 0 &&
    pageDiffs.every((d) => d.status === 'match');

  return {
    leftName,
    rightName,
    leftPageCount: left.pageCount,
    rightPageCount: right.pageCount,
    pageCountDelta: right.pageCount - left.pageCount,
    leftSizeBytes: left.sizeBytes,
    rightSizeBytes: right.sizeBytes,
    sizeDeltaBytes: right.sizeBytes - left.sizeBytes,
    metadataDiffs,
    pageDiffs,
    identicalStructure,
  };
}
