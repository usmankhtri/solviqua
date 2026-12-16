/**
 * Universal PDF Studio Interactive Browser Bundle (`src/studios/universal_pdf_studio.ts`).
 *
 * Bundled via esbuild into `static/studios/universal_pdf_studio.js` (zero CDN calls).
 * Mounts cleanly into both FastAPI SSR (`templates/tool.html`) and the live
 * preview shell (`StudioShell.tsx`) via `window.SolviquaStudios.universal_pdf_studio`.
 */
import {
  compareTwoPdfs,
  compressPdfBytes,
  convertImagesToPdf,
  convertMarkdownToPdf,
  createSamplePdfSet,
  editAndNumberPdf,
  formatBytes,
  inspectPdfBytes,
  isValidPdfHeader,
  mergeAndOrganizePdf,
  redactAndSanitizePdf,
  signAndWatermarkPdf,
  splitPdfByRanges,
  splitPdfEveryN,
  splitSpreadsPdf,
  type PagePlanItem,
  type PdfComparison,
  type PdfInspection,
  type RedactBox,
} from '../lib/pdfStudioCore';

interface LoadedPdfDoc {
  id: string;
  name: string;
  bytes: Uint8Array;
  inspection: PdfInspection;
}

interface StudioMountContext {
  activeTab: string;
  onTabChange?: (tabId: string) => void;
  registerLoadSample?: (fn: () => Promise<void>) => void;
}

interface StudioMountHandle {
  setTab: (tabId: string) => void;
  loadSample: () => Promise<void>;
  destroy: () => void;
}

declare global {
  interface Window {
    SolviquaStudios?: Record<
      string,
      {
        mount: (container: HTMLElement, ctx: StudioMountContext) => StudioMountHandle;
      }
    >;
  }
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = '',
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function triggerDownload(bytes: Uint8Array, fileName: string, mime = 'application/pdf'): void {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

const DEFAULT_MD = `# Quarterly Summary

This PDF was typeset directly inside your browser with zero uploads and zero watermarks.

## Highlights
- All edits stay on your device from first drop to final export
- Switch across Organize, Compress, Forms, Sign, Redact, Convert, and Inspect freely
- Export clean PDFs ready for email, review, or archival

## Next Steps
Share this file confidently or chain it straight into Sign & Watermark to add your signature.`;

function mountUniversalPdfStudio(container: HTMLElement, ctx: StudioMountContext): StudioMountHandle {
  let activeTab = ctx.activeTab || 'organize';
  let docs: LoadedPdfDoc[] = [];
  let pagePlan: PagePlanItem[] = [];
  let preset: 'balanced' | 'compact' | 'archival' = 'balanced';
  let detailedOpen = false;
  try {
    detailedOpen = localStorage.getItem('solviqua_detailed_open') === 'open';
  } catch {
    // Ignore restricted storage
  }

  // Per-tab interactive state
  let organizeMode: 'merge' | 'range' | 'chunks' = 'merge';
  let rangeSpec = '1-2';
  let chunkSize = 1;

  let compressProfile: 'screen' | 'ebook' | 'balanced' | 'print' | 'target_mb' = 'balanced';
  let targetMb = 2;
  let stripMetaOnCompress = true;

  let formValues: Record<string, string | boolean> = {};
  let flattenForms = false;
  let stampText = '';
  let stampPosition: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' | 'center' = 'top-right';
  let addPageNumbers = true;
  let pageNumberFormat = 'Page {n} of {total}';
  let pageNumberPosition: 'bottom-center' | 'bottom-right' | 'top-right' = 'bottom-center';
  let batesStart = 1;

  let signMode: 'draw' | 'type' = 'draw';
  let typedSig = 'Alex Morgan';
  let sigInk = '#0F172A';
  let sigPageSpec = 'last';
  let sigPosition: 'bottom-right' | 'bottom-left' | 'bottom-center' = 'bottom-right';
  let sigScale = 1.0;
  let watermarkText = 'CONFIDENTIAL';
  let watermarkMode: 'diagonal' | 'tiled' = 'diagonal';
  let watermarkOpacity = 0.2;
  let lastCanvasPng: Uint8Array | null = null;

  let redactBoxes: RedactBox[] = [{ page: 1, xPct: 8, yPct: 41, wPct: 84, hPct: 10 }];
  let maskHeaderPct = 0;
  let maskFooterPct = 0;
  let redactStripMeta = true;
  let redactFlatten = true;

  let convertMode: 'markdown' | 'images' | 'report' = 'markdown';
  let markdownSource = DEFAULT_MD;
  let convertPageSize: 'a4' | 'letter' | 'auto' = 'a4';
  let imageFiles: Array<{ name: string; mime: string; bytes: Uint8Array }> = [];

  let outputPrefix = 'solviqua-pdf';
  let busy = false;
  let errorMsg = '';

  // Output state
  let lastOutput: {
    summary: string;
    detail?: string;
    bytes?: Uint8Array;
    fileName?: string;
    mime?: string;
    extraDownloads?: Array<{ label: string; bytes: Uint8Array }>;
    textReport?: string;
    comparison?: PdfComparison;
    metrics?: Array<[string, string]>;
  } | null = null;

  const rebuildDefaultPlan = () => {
    pagePlan = docs.flatMap((d, docIndex) =>
      d.inspection.pages.map((p) => ({
        docIndex,
        pageIndex: p.index,
        rotationDelta: 0,
      })),
    );
    // Seed form values from active primary doc
    formValues = {};
    if (docs[0]) {
      for (const f of docs[0].inspection.fields) {
        formValues[f.name] = f.value;
      }
    }
  };

  const addPdfFiles = async (fileList: FileList | File[]) => {
    errorMsg = '';
    const files = Array.from(fileList);
    if (!files.length) return;
    busy = true;
    render();
    try {
      for (const f of files) {
        const buf = new Uint8Array(await f.arrayBuffer());
        if (!isValidPdfHeader(buf)) {
          throw new Error(`"${f.name}" is not a valid PDF file (missing %PDF signature).`);
        }
        const inspection = await inspectPdfBytes(buf, f.name);
        docs.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          name: f.name,
          bytes: buf,
          inspection,
        });
      }
      rebuildDefaultPlan();
      lastOutput = null;
    } catch (err) {
      errorMsg = err instanceof Error ? err.message : 'Could not load PDF file.';
    } finally {
      busy = false;
      render();
    }
  };

  const loadSample = async () => {
    errorMsg = '';
    busy = true;
    render();
    try {
      const { primary, secondary } = await createSamplePdfSet();
      const [insp1, insp2] = await Promise.all([
        inspectPdfBytes(primary, 'quarterly-brief-sample.pdf'),
        inspectPdfBytes(secondary, 'appendix-notes-sample.pdf'),
      ]);
      docs = [
        { id: 'sample-1', name: 'quarterly-brief-sample.pdf', bytes: primary, inspection: insp1 },
        { id: 'sample-2', name: 'appendix-notes-sample.pdf', bytes: secondary, inspection: insp2 },
      ];
      rebuildDefaultPlan();
      lastOutput = {
        summary: 'Loaded 2 sample PDFs into memory (5 total pages, interactive form fields, and a 2-up spread page).',
        detail: 'Switch freely across Organize, Compress, Edit & Forms, Sign, Redact, Convert, and Inspect without re-uploading.',
        metrics: [
          ['Loaded PDFs', '2 files'],
          ['Total Pages', '5 pages'],
          ['Form Fields', String(insp1.fields.length)],
          ['Processing', 'On your device'],
        ],
      };
    } catch (err) {
      errorMsg = err instanceof Error ? err.message : 'Failed to generate sample PDFs.';
    } finally {
      busy = false;
      render();
    }
  };

  ctx.registerLoadSample?.(loadSample);

  const safePrefix = () => (outputPrefix || 'solviqua-pdf').replace(/[^a-zA-Z0-9._-]+/g, '-');

  const applyPreset = (p: 'balanced' | 'compact' | 'archival') => {
    preset = p;
    if (p === 'compact') {
      compressProfile = 'screen';
      stripMetaOnCompress = true;
    } else if (p === 'archival') {
      compressProfile = 'print';
      stripMetaOnCompress = false;
    } else {
      compressProfile = 'balanced';
      stripMetaOnCompress = true;
    }
    render();
  };

  const runAction = async () => {
    errorMsg = '';
    busy = true;
    render();
    try {
      if (activeTab === 'organize') {
        if (!docs.length) throw new Error('Drop at least one PDF or click Load Sample PDFs first.');
        if (organizeMode === 'merge') {
          const out = await mergeAndOrganizePdf(
            docs.map((d) => ({ bytes: d.bytes, name: d.name })),
            pagePlan,
          );
          const insp = await inspectPdfBytes(out, `${safePrefix()}-organized.pdf`);
          lastOutput = {
            summary: `Created organized PDF with ${insp.pageCount} page${insp.pageCount === 1 ? '' : 's'}.`,
            bytes: out,
            fileName: `${safePrefix()}-organized.pdf`,
            metrics: [
              ['Output Pages', String(insp.pageCount)],
              ['Output Size', formatBytes(out.byteLength)],
              ['Source Files', String(docs.length)],
            ],
          };
        } else if (organizeMode === 'range') {
          const out = await splitPdfByRanges(docs[0].bytes, rangeSpec);
          const insp = await inspectPdfBytes(out, `${safePrefix()}-extracted.pdf`);
          lastOutput = {
            summary: `Extracted ${insp.pageCount} page${insp.pageCount === 1 ? '' : 's'} matching "${rangeSpec}".`,
            bytes: out,
            fileName: `${safePrefix()}-extracted.pdf`,
            metrics: [
              ['Extracted Pages', String(insp.pageCount)],
              ['Output Size', formatBytes(out.byteLength)],
              ['Range Spec', rangeSpec],
            ],
          };
        } else {
          const chunks = await splitPdfEveryN(docs[0].bytes, chunkSize);
          lastOutput = {
            summary: `Split "${docs[0].name}" into ${chunks.length} PDF part${chunks.length === 1 ? '' : 's'} (every ${chunkSize} page${chunkSize === 1 ? '' : 's'}).`,
            bytes: chunks[0]?.bytes,
            fileName: `${safePrefix()}-${chunks[0]?.label || 'part-1'}.pdf`,
            extraDownloads: chunks,
            metrics: [
              ['Total Parts', String(chunks.length)],
              ['Pages per Part', String(chunkSize)],
              ['First Part Size', formatBytes(chunks[0]?.bytes.byteLength || 0)],
            ],
          };
        }
      } else if (activeTab === 'compress') {
        if (!docs.length) throw new Error('Drop a PDF or click Load Sample PDFs first.');
        const res = await compressPdfBytes(docs[0].bytes, {
          profile: compressProfile,
          targetMb,
          stripMetadata: stripMetaOnCompress,
          useObjectStreams: true,
        });
        const deltaLabel =
          res.savedPercent >= 0 ? `${res.savedPercent}% smaller` : `${Math.abs(res.savedPercent)}% delta`;
        lastOutput = {
          summary: `Optimized "${docs[0].name}" using the ${compressProfile.replace('_', ' ')} profile (${deltaLabel}).`,
          detail:
            compressProfile === 'target_mb'
              ? `Target ceiling: ${targetMb} MB · Output size: ${formatBytes(res.outputBytes)}.`
              : 'Rebuilt object streams and cleaned unreferenced PDF structures locally.',
          bytes: res.bytes,
          fileName: `${safePrefix()}-compressed.pdf`,
          metrics: [
            ['Original Size', formatBytes(res.originalBytes)],
            ['Optimized Size', formatBytes(res.outputBytes)],
            ['Change', deltaLabel],
          ],
        };
      } else if (activeTab === 'edit') {
        if (!docs.length) throw new Error('Drop a PDF or click Load Sample PDFs first.');
        const out = await editAndNumberPdf(docs[0].bytes, {
          formValues,
          flattenForms,
          stampText,
          stampPosition,
          addPageNumbers,
          pageNumberFormat,
          pageNumberPosition,
          batesStart,
        });
        const insp = await inspectPdfBytes(out, `${safePrefix()}-edited.pdf`);
        lastOutput = {
          summary: `Updated "${docs[0].name}" (${insp.pageCount} pages)${addPageNumbers ? ' with page numbering' : ''}${flattenForms ? ' and flattened forms' : ''}.`,
          bytes: out,
          fileName: `${safePrefix()}-edited.pdf`,
          metrics: [
            ['Pages', String(insp.pageCount)],
            ['Output Size', formatBytes(out.byteLength)],
            ['Forms Flattened', flattenForms ? 'Yes' : 'No'],
          ],
        };
      } else if (activeTab === 'sign') {
        if (!docs.length) throw new Error('Drop a PDF or click Load Sample PDFs first.');
        const pngBytes = signMode === 'draw' ? lastCanvasPng : null;
        const textSig = signMode === 'type' ? typedSig : '';
        if (!pngBytes && !textSig.trim() && !watermarkText.trim()) {
          throw new Error('Draw or type a signature, or enter watermark text before running.');
        }
        const out = await signAndWatermarkPdf(docs[0].bytes, {
          signaturePngBytes: pngBytes,
          signatureText: textSig,
          signaturePageSpec: sigPageSpec,
          signaturePosition: sigPosition,
          signatureScale: sigScale,
          watermarkText,
          watermarkMode,
          watermarkOpacity,
        });
        const insp = await inspectPdfBytes(out, `${safePrefix()}-signed.pdf`);
        lastOutput = {
          summary: `Applied ${pngBytes || textSig.trim() ? 'signature' : ''}${
            (pngBytes || textSig.trim()) && watermarkText.trim() ? ' and ' : ''
          }${watermarkText.trim() ? 'watermark' : ''} to "${docs[0].name}".`,
          bytes: out,
          fileName: `${safePrefix()}-signed.pdf`,
          metrics: [
            ['Pages', String(insp.pageCount)],
            ['Signature Pages', sigPageSpec || 'last'],
            ['Output Size', formatBytes(out.byteLength)],
          ],
        };
      } else if (activeTab === 'redact') {
        if (!docs.length) throw new Error('Drop a PDF or click Load Sample PDFs first.');
        const out = await redactAndSanitizePdf(docs[0].bytes, {
          boxes: redactBoxes,
          maskHeaderBandPct: maskHeaderPct,
          maskFooterBandPct: maskFooterPct,
          stripMetadata: redactStripMeta,
          flattenForms: redactFlatten,
          maskColor: 'black',
        });
        const insp = await inspectPdfBytes(out, `${safePrefix()}-redacted.pdf`);
        lastOutput = {
          summary: `Applied ${redactBoxes.length} redaction mask${redactBoxes.length === 1 ? '' : 's'}${redactStripMeta ? ' and scrubbed all document metadata' : ''}.`,
          bytes: out,
          fileName: `${safePrefix()}-redacted.pdf`,
          metrics: [
            ['Redaction Masks', String(redactBoxes.length)],
            ['Metadata Cleared', redactStripMeta ? 'Yes' : 'No'],
            ['Output Size', formatBytes(out.byteLength)],
          ],
        };
      } else if (activeTab === 'convert') {
        if (convertMode === 'markdown') {
          const out = await convertMarkdownToPdf(markdownSource, {
            title: safePrefix(),
            pageSize: convertPageSize === 'letter' ? 'letter' : 'a4',
          });
          const insp = await inspectPdfBytes(out, `${safePrefix()}-notes.pdf`);
          lastOutput = {
            summary: `Converted Markdown notes into a ${insp.pageCount}-page PDF.`,
            bytes: out,
            fileName: `${safePrefix()}-notes.pdf`,
            metrics: [
              ['Generated Pages', String(insp.pageCount)],
              ['Paper Size', convertPageSize === 'letter' ? 'US Letter' : 'ISO A4'],
              ['Output Size', formatBytes(out.byteLength)],
            ],
          };
        } else if (convertMode === 'images') {
          if (!imageFiles.length) throw new Error('Add one or more PNG or JPG images below to convert into a PDF.');
          const out = await convertImagesToPdf(imageFiles, { pageSize: convertPageSize });
          const insp = await inspectPdfBytes(out, `${safePrefix()}-images.pdf`);
          lastOutput = {
            summary: `Combined ${imageFiles.length} image${imageFiles.length === 1 ? '' : 's'} into a ${insp.pageCount}-page PDF.`,
            bytes: out,
            fileName: `${safePrefix()}-images.pdf`,
            metrics: [
              ['Images Combined', String(imageFiles.length)],
              ['Output Size', formatBytes(out.byteLength)],
              ['Layout', convertPageSize.toUpperCase()],
            ],
          };
        } else {
          if (!docs.length) throw new Error('Drop a PDF or click Load Sample PDFs to export its structured report.');
          const reportJson = JSON.stringify(docs[0].inspection, null, 2);
          const reportBytes = new TextEncoder().encode(reportJson);
          lastOutput = {
            summary: `Generated structured inspection report for "${docs[0].name}".`,
            bytes: reportBytes,
            fileName: `${safePrefix()}-report.json`,
            mime: 'application/json;charset=utf-8',
            textReport: reportJson,
            metrics: [
              ['Pages Indexed', String(docs[0].inspection.pageCount)],
              ['Form Fields', String(docs[0].inspection.fields.length)],
              ['Report Size', formatBytes(reportBytes.byteLength)],
            ],
          };
        }
      } else if (activeTab === 'inspect') {
        if (!docs.length) throw new Error('Drop a PDF or click Load Sample PDFs first.');
        const spreadRes = await splitSpreadsPdf(docs[0].bytes, { onlyLandscape: true });
        const insp = await inspectPdfBytes(spreadRes.bytes, `${safePrefix()}-split-spreads.pdf`);
        let cmp: PdfComparison | undefined;
        if (docs.length >= 2) {
          cmp = await compareTwoPdfs(docs[0].bytes, docs[1].bytes, docs[0].name, docs[1].name);
        }
        lastOutput = {
          summary:
            spreadRes.splitCount > 0
              ? `Split ${spreadRes.splitCount} landscape 2-up spread${spreadRes.splitCount === 1 ? '' : 's'} into ${insp.pageCount} clean portrait pages.`
              : `No wide 2-up spreads detected in "${docs[0].name}" — all ${insp.pageCount} pages are already single-page layouts.`,
          bytes: spreadRes.splitCount > 0 ? spreadRes.bytes : undefined,
          fileName: `${safePrefix()}-split-spreads.pdf`,
          comparison: cmp,
          metrics: [
            ['Spreads Split', String(spreadRes.splitCount)],
            ['Result Pages', String(insp.pageCount)],
            ['Output Size', formatBytes(spreadRes.bytes.byteLength)],
          ],
        };
      }
    } catch (err) {
      errorMsg = err instanceof Error ? err.message : 'Something went wrong while processing this PDF.';
    } finally {
      busy = false;
      render();
    }
  };

  const useOutputInWorkspace = async () => {
    if (!lastOutput?.bytes || !isValidPdfHeader(lastOutput.bytes)) return;
    busy = true;
    render();
    try {
      const name = lastOutput.fileName || 'workspace-output.pdf';
      const insp = await inspectPdfBytes(lastOutput.bytes, name);
      docs = [{ id: `chain-${Date.now()}`, name, bytes: lastOutput.bytes, inspection: insp }];
      rebuildDefaultPlan();
      lastOutput = {
        summary: `Loaded "${name}" (${insp.pageCount} pages) as your active workspace document.`,
        detail: 'Switch to any other tab to continue editing without re-uploading.',
      };
    } catch (err) {
      errorMsg = err instanceof Error ? err.message : 'Could not reload output into workspace.';
    } finally {
      busy = false;
      render();
    }
  };

  // Keyboard shortcut: Cmd/Ctrl + Enter runs active action
  const onKeyDown = (e: KeyboardEvent) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      void runAction();
    }
  };
  document.addEventListener('keydown', onKeyDown);

  const renderTabControls = (): HTMLElement => {
    const panel = el('div', 'space-y-5');

    if (activeTab === 'organize') {
      // Mode selector
      const modeRow = el('div', 'flex flex-wrap items-center gap-2');
      const modes: Array<['merge' | 'range' | 'chunks', string]> = [
        ['merge', 'Merge & Reorder Pages'],
        ['range', 'Extract Page Range'],
        ['chunks', 'Split Every N Pages'],
      ];
      for (const [key, label] of modes) {
        const b = el(
          'button',
          `px-3.5 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
            organizeMode === key
              ? 'border-[#2563EB] dark:border-[#60A5FA] bg-[#2563EB]/12 text-[#2563EB] dark:text-[#93C5FD]'
              : 'border-[#E2E8F0] dark:border-[rgba(148,163,184,0.18)] text-[#334155] dark:text-[#CBD5E1]'
          }`,
          label,
        );
        b.type = 'button';
        b.addEventListener('click', () => {
          organizeMode = key;
          render();
        });
        modeRow.appendChild(b);
      }
      panel.appendChild(modeRow);

      if (organizeMode === 'range') {
        const wrap = el('label', 'block space-y-1.5 max-w-md');
        wrap.appendChild(el('span', 'text-xs font-medium text-[#64748B] dark:text-[#94A3B8]', 'Pages to extract (e.g. 1-2, 4, even, odd, last)'));
        const inp = el(
          'input',
          'w-full h-10 px-3 rounded-lg border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.22)] bg-[#FFFFFF] dark:bg-[#060C1A] text-sm font-mono text-[#0F172A] dark:text-[#F8FAFC]',
        );
        inp.type = 'text';
        inp.value = rangeSpec;
        inp.addEventListener('input', () => {
          rangeSpec = inp.value;
        });
        wrap.appendChild(inp);
        panel.appendChild(wrap);
      } else if (organizeMode === 'chunks') {
        const wrap = el('label', 'block space-y-1.5 max-w-xs');
        wrap.appendChild(el('span', 'text-xs font-medium text-[#64748B] dark:text-[#94A3B8]', 'Pages per split PDF'));
        const inp = el(
          'input',
          'w-full h-10 px-3 rounded-lg border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.22)] bg-[#FFFFFF] dark:bg-[#060C1A] text-sm font-mono text-[#0F172A] dark:text-[#F8FAFC]',
        );
        inp.type = 'number';
        inp.min = '1';
        inp.max = '100';
        inp.value = String(chunkSize);
        inp.addEventListener('input', () => {
          chunkSize = Math.max(1, Number.parseInt(inp.value || '1', 10) || 1);
        });
        wrap.appendChild(inp);
        panel.appendChild(wrap);
      } else if (pagePlan.length > 0) {
        const bar = el('div', 'flex flex-wrap items-center justify-between gap-2');
        bar.appendChild(
          el('span', 'text-xs font-medium text-[#64748B] dark:text-[#94A3B8]', `Visual Page Order (${pagePlan.length} pages in queue)`),
        );
        const actions = el('div', 'flex items-center gap-2');
        const revBtn = el(
          'button',
          'h-7 px-2.5 rounded-md border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.2)] text-xs text-[#334155] dark:text-[#CBD5E1] hover:border-[#2563EB]',
          'Reverse Order',
        );
        revBtn.type = 'button';
        revBtn.addEventListener('click', () => {
          pagePlan = [...pagePlan].reverse();
          render();
        });
        const resetBtn = el(
          'button',
          'h-7 px-2.5 rounded-md border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.2)] text-xs text-[#334155] dark:text-[#CBD5E1] hover:border-[#2563EB]',
          'Reset',
        );
        resetBtn.type = 'button';
        resetBtn.addEventListener('click', () => {
          rebuildDefaultPlan();
          render();
        });
        actions.append(revBtn, resetBtn);
        bar.appendChild(actions);
        panel.appendChild(bar);

        const grid = el('div', 'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3');
        pagePlan.forEach((item, idx) => {
          const doc = docs[item.docIndex];
          const pInfo = doc?.inspection.pages[item.pageIndex];
          const card = el(
            'div',
            'p-3 rounded-xl border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.18)] bg-[#F8FAFC] dark:bg-[#0F1D32]/65 space-y-2',
          );
          const top = el('div', 'flex items-center justify-between gap-1 text-xs');
          top.appendChild(el('span', 'font-mono font-semibold text-[#2563EB] dark:text-[#93C5FD]', `#${idx + 1}`));
          top.appendChild(
            el(
              'span',
              'font-mono text-[11px] text-[#64748B] dark:text-[#94A3B8]',
              `${((pInfo?.rotation || 0) + (item.rotationDelta || 0)) % 360}°`,
            ),
          );
          card.appendChild(top);

          card.appendChild(
            el('div', 'text-xs font-medium text-[#0F172A] dark:text-[#F8FAFC] truncate', doc?.name || 'PDF'),
          );
          card.appendChild(
            el(
              'div',
              'text-[11px] font-mono text-[#64748B] dark:text-[#94A3B8]',
              `Orig p.${item.pageIndex + 1} · ${pInfo ? `${pInfo.widthMm}×${pInfo.heightMm}mm` : ''}`,
            ),
          );

          const btns = el('div', 'flex flex-wrap items-center gap-1 pt-1');
          const makeMini = (txt: string, title: string, fn: () => void) => {
            const b = el(
              'button',
              'px-1.5 py-0.5 rounded border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.2)] bg-[#FFFFFF] dark:bg-[#0A1728] text-[11px] text-[#334155] dark:text-[#CBD5E1] hover:border-[#2563EB]',
              txt,
            );
            b.type = 'button';
            b.title = title;
            b.addEventListener('click', fn);
            return b;
          };
          btns.append(
            makeMini('←', 'Move earlier', () => {
              if (idx > 0) {
                [pagePlan[idx - 1], pagePlan[idx]] = [pagePlan[idx], pagePlan[idx - 1]];
                render();
              }
            }),
            makeMini('→', 'Move later', () => {
              if (idx < pagePlan.length - 1) {
                [pagePlan[idx + 1], pagePlan[idx]] = [pagePlan[idx], pagePlan[idx + 1]];
                render();
              }
            }),
            makeMini('↻', 'Rotate 90°', () => {
              pagePlan[idx] = { ...item, rotationDelta: ((item.rotationDelta || 0) + 90) % 360 };
              render();
            }),
            makeMini('+', 'Duplicate page', () => {
              pagePlan.splice(idx + 1, 0, { ...item });
              render();
            }),
            makeMini('×', 'Remove page', () => {
              pagePlan.splice(idx, 1);
              render();
            }),
          );
          card.appendChild(btns);
          grid.appendChild(card);
        });
        panel.appendChild(grid);
      }
    } else if (activeTab === 'compress') {
      const profiles: Array<['screen' | 'ebook' | 'balanced' | 'print' | 'target_mb', string, string]> = [
        ['screen', 'Screen', 'Smallest size for email & chat'],
        ['ebook', 'Ebook', 'Compact reading & tablets'],
        ['balanced', 'Balanced', 'Everyday office sharing'],
        ['print', 'Print', 'Preserve full layout & info'],
        ['target_mb', 'Target MB', 'Optimize toward a size goal'],
      ];
      const grid = el('div', 'grid grid-cols-2 sm:grid-cols-5 gap-2.5');
      for (const [id, title, hint] of profiles) {
        const btn = el(
          'button',
          `text-start p-3 rounded-xl border transition-colors ${
            compressProfile === id
              ? 'border-[#2563EB] dark:border-[#60A5FA] bg-[#2563EB]/10'
              : 'border-[#E2E8F0] dark:border-[rgba(148,163,184,0.18)] bg-[#F8FAFC] dark:bg-[#0F1D32]/50'
          }`,
        );
        btn.type = 'button';
        btn.appendChild(el('span', 'block text-xs font-semibold text-[#0F172A] dark:text-[#F8FAFC]', title));
        btn.appendChild(el('span', 'block text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-0.5', hint));
        btn.addEventListener('click', () => {
          compressProfile = id;
          render();
        });
        grid.appendChild(btn);
      }
      panel.appendChild(grid);

      if (compressProfile === 'target_mb') {
        const wrap = el('label', 'block space-y-1.5 max-w-xs');
        wrap.appendChild(el('span', 'text-xs text-[#64748B] dark:text-[#94A3B8]', 'Target size ceiling (MB)'));
        const inp = el(
          'input',
          'w-full h-9 px-3 rounded-lg border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.22)] bg-[#FFFFFF] dark:bg-[#060C1A] text-sm font-mono',
        );
        inp.type = 'number';
        inp.step = '0.5';
        inp.min = '0.2';
        inp.value = String(targetMb);
        inp.addEventListener('input', () => {
          targetMb = Math.max(0.2, Number.parseFloat(inp.value || '2') || 2);
        });
        wrap.appendChild(inp);
        panel.appendChild(wrap);
      }
    } else if (activeTab === 'edit') {
      // Interactive AcroForm editor if fields exist
      const fields = docs[0]?.inspection.fields || [];
      if (fields.length > 0) {
        const box = el('div', 'p-4 rounded-xl sq-surface-alt space-y-3');
        box.appendChild(
          el('div', 'text-xs font-semibold uppercase tracking-wider text-[#2563EB] dark:text-[#93C5FD]', `Detected Form Fields (${fields.length})`),
        );
        const grid = el('div', 'grid grid-cols-1 sm:grid-cols-2 gap-3');
        for (const field of fields) {
          const wrap = el('label', 'block space-y-1');
          wrap.appendChild(el('span', 'text-xs font-medium text-[#334155] dark:text-[#CBD5E1]', field.name));
          if (field.type === 'checkbox') {
            const row = el('div', 'flex items-center gap-2 pt-1');
            const chk = el('input', 'rounded');
            chk.type = 'checkbox';
            chk.checked = Boolean(formValues[field.name]);
            chk.addEventListener('change', () => {
              formValues[field.name] = chk.checked;
            });
            row.append(chk, el('span', 'text-xs text-[#334155] dark:text-[#CBD5E1]', 'Checked'));
            wrap.appendChild(row);
          } else if (field.type === 'dropdown' && field.options?.length) {
            const sel = el(
              'select',
              'w-full h-9 px-2.5 rounded-lg border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.22)] bg-[#FFFFFF] dark:bg-[#0A1728] text-sm',
            );
            for (const opt of field.options) {
              const o = el('option', '', opt);
              o.value = opt;
              if (String(formValues[field.name] || '') === opt) o.selected = true;
              sel.appendChild(o);
            }
            sel.addEventListener('change', () => {
              formValues[field.name] = sel.value;
            });
            wrap.appendChild(sel);
          } else {
            const inp = el(
              'input',
              'w-full h-9 px-3 rounded-lg border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.22)] bg-[#FFFFFF] dark:bg-[#0A1728] text-sm',
            );
            inp.type = 'text';
            inp.value = String(formValues[field.name] ?? '');
            inp.addEventListener('input', () => {
              formValues[field.name] = inp.value;
            });
            wrap.appendChild(inp);
          }
          grid.appendChild(wrap);
        }
        box.appendChild(grid);
        panel.appendChild(box);
      }

      const controls = el('div', 'grid grid-cols-1 sm:grid-cols-2 gap-4');
      const numWrap = el('label', 'block space-y-1.5');
      const numCheckRow = el('div', 'flex items-center gap-2');
      const numCheck = el('input', 'rounded');
      numCheck.type = 'checkbox';
      numCheck.checked = addPageNumbers;
      numCheck.addEventListener('change', () => {
        addPageNumbers = numCheck.checked;
      });
      numCheckRow.append(numCheck, el('span', 'text-xs font-medium text-[#0F172A] dark:text-[#F8FAFC]', 'Add page / Bates numbers'));
      const fmtInp = el(
        'input',
        'w-full h-9 px-3 rounded-lg border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.22)] bg-[#FFFFFF] dark:bg-[#060C1A] text-sm font-mono',
      );
      fmtInp.value = pageNumberFormat;
      fmtInp.placeholder = 'Page {n} of {total} or EX-{bates}';
      fmtInp.addEventListener('input', () => {
        pageNumberFormat = fmtInp.value;
      });
      numWrap.append(numCheckRow, fmtInp);

      const stampWrap = el('label', 'block space-y-1.5');
      stampWrap.appendChild(el('span', 'text-xs font-medium text-[#0F172A] dark:text-[#F8FAFC]', 'Optional header / footer text stamp'));
      const stampInp = el(
        'input',
        'w-full h-9 px-3 rounded-lg border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.22)] bg-[#FFFFFF] dark:bg-[#060C1A] text-sm',
      );
      stampInp.value = stampText;
      stampInp.placeholder = 'e.g. Approved Copy · Internal Review';
      stampInp.addEventListener('input', () => {
        stampText = stampInp.value;
      });
      stampWrap.appendChild(stampInp);
      controls.append(numWrap, stampWrap);
      panel.appendChild(controls);
    } else if (activeTab === 'sign') {
      const modeRow = el('div', 'flex items-center gap-2');
      for (const [m, label] of [
        ['draw', 'Draw Signature'],
        ['type', 'Type Signature'],
      ] as const) {
        const b = el(
          'button',
          `px-3.5 py-1.5 rounded-lg border text-xs font-medium ${
            signMode === m
              ? 'border-[#2563EB] dark:border-[#60A5FA] bg-[#2563EB]/12 text-[#2563EB] dark:text-[#93C5FD]'
              : 'border-[#E2E8F0] dark:border-[rgba(148,163,184,0.18)] text-[#334155] dark:text-[#CBD5E1]'
          }`,
          label,
        );
        b.type = 'button';
        b.addEventListener('click', () => {
          signMode = m;
          render();
        });
        modeRow.appendChild(b);
      }
      panel.appendChild(modeRow);

      if (signMode === 'draw') {
        const padBox = el('div', 'space-y-2');
        const canvas = el(
          'canvas',
          'w-full h-36 rounded-xl border border-[#CBD5E1] dark:border-[rgba(148,163,184,0.26)] bg-[#FFFFFF] cursor-crosshair touch-none',
        );
        canvas.width = 560;
        canvas.height = 160;
        const c2d = canvas.getContext('2d');
        let drawing = false;
        const ptFromEvent = (e: PointerEvent) => {
          const rect = canvas.getBoundingClientRect();
          return {
            x: ((e.clientX - rect.left) / Math.max(1, rect.width)) * canvas.width,
            y: ((e.clientY - rect.top) / Math.max(1, rect.height)) * canvas.height,
          };
        };
        const capturePng = () => {
          canvas.toBlob(async (blob) => {
            if (blob) lastCanvasPng = new Uint8Array(await blob.arrayBuffer());
          }, 'image/png');
        };
        canvas.addEventListener('pointerdown', (e) => {
          if (!c2d) return;
          drawing = true;
          canvas.setPointerCapture(e.pointerId);
          const pt = ptFromEvent(e);
          c2d.strokeStyle = sigInk;
          c2d.lineWidth = 3;
          c2d.lineCap = 'round';
          c2d.lineJoin = 'round';
          c2d.beginPath();
          c2d.moveTo(pt.x, pt.y);
        });
        canvas.addEventListener('pointermove', (e) => {
          if (!drawing || !c2d) return;
          const pt = ptFromEvent(e);
          c2d.lineTo(pt.x, pt.y);
          c2d.stroke();
        });
        const endStroke = () => {
          if (!drawing) return;
          drawing = false;
          capturePng();
        };
        canvas.addEventListener('pointerup', endStroke);
        canvas.addEventListener('pointercancel', endStroke);

        const padBar = el('div', 'flex items-center justify-between text-xs text-[#64748B] dark:text-[#94A3B8]');
        padBar.appendChild(el('span', '', 'Draw your signature above with mouse or touch.'));
        const clearBtn = el('button', 'text-[#2563EB] dark:text-[#60A5FA] hover:underline font-medium', 'Clear Pad');
        clearBtn.type = 'button';
        clearBtn.addEventListener('click', () => {
          c2d?.clearRect(0, 0, canvas.width, canvas.height);
          lastCanvasPng = null;
        });
        padBar.appendChild(clearBtn);
        padBox.append(canvas, padBar);
        panel.appendChild(padBox);
      } else {
        const wrap = el('label', 'block space-y-1.5 max-w-md');
        wrap.appendChild(el('span', 'text-xs text-[#64748B] dark:text-[#94A3B8]', 'Typed signature text'));
        const inp = el(
          'input',
          'w-full h-10 px-3 rounded-lg border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.22)] bg-[#FFFFFF] dark:bg-[#060C1A] text-base italic',
        );
        inp.value = typedSig;
        inp.addEventListener('input', () => {
          typedSig = inp.value;
        });
        wrap.appendChild(inp);
        panel.appendChild(wrap);
      }

      const wmGrid = el('div', 'grid grid-cols-1 sm:grid-cols-3 gap-3');
      const wmWrap = el('label', 'block space-y-1');
      wmWrap.appendChild(el('span', 'text-xs text-[#64748B] dark:text-[#94A3B8]', 'Watermark text (optional)'));
      const wmInp = el(
        'input',
        'w-full h-9 px-3 rounded-lg border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.22)] bg-[#FFFFFF] dark:bg-[#060C1A] text-sm',
      );
      wmInp.value = watermarkText;
      wmInp.placeholder = 'CONFIDENTIAL';
      wmInp.addEventListener('input', () => {
        watermarkText = wmInp.value;
      });
      wmWrap.appendChild(wmInp);

      const pageWrap = el('label', 'block space-y-1');
      pageWrap.appendChild(el('span', 'text-xs text-[#64748B] dark:text-[#94A3B8]', 'Signature pages'));
      const pageInp = el(
        'input',
        'w-full h-9 px-3 rounded-lg border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.22)] bg-[#FFFFFF] dark:bg-[#060C1A] text-sm font-mono',
      );
      pageInp.value = sigPageSpec;
      pageInp.placeholder = 'last, 1, or all';
      pageInp.addEventListener('input', () => {
        sigPageSpec = pageInp.value;
      });
      pageWrap.appendChild(pageInp);

      const styleWrap = el('label', 'block space-y-1');
      styleWrap.appendChild(el('span', 'text-xs text-[#64748B] dark:text-[#94A3B8]', 'Watermark style'));
      const styleSel = el(
        'select',
        'w-full h-9 px-2.5 rounded-lg border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.22)] bg-[#FFFFFF] dark:bg-[#060C1A] text-sm',
      );
      for (const [v, lbl] of [
        ['diagonal', 'Single Diagonal'],
        ['tiled', 'Tiled Across Page'],
      ]) {
        const o = el('option', '', lbl);
        o.value = v;
        if (watermarkMode === v) o.selected = true;
        styleSel.appendChild(o);
      }
      styleSel.addEventListener('change', () => {
        watermarkMode = styleSel.value === 'tiled' ? 'tiled' : 'diagonal';
      });
      styleWrap.appendChild(styleSel);
      wmGrid.append(wmWrap, pageWrap, styleWrap);
      panel.appendChild(wmGrid);
    } else if (activeTab === 'redact') {
      const box = el('div', 'space-y-3');
      const header = el('div', 'flex items-center justify-between gap-2');
      header.appendChild(el('span', 'text-xs font-medium text-[#64748B] dark:text-[#94A3B8]', 'Permanent Redaction Masks (% of page)'));
      const addBtn = el(
        'button',
        'h-7 px-2.5 rounded-md border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.22)] text-xs font-medium text-[#2563EB] dark:text-[#60A5FA]',
        '+ Add Box',
      );
      addBtn.type = 'button';
      addBtn.addEventListener('click', () => {
        redactBoxes.push({ page: 1, xPct: 10, yPct: 20, wPct: 40, hPct: 6 });
        render();
      });
      header.appendChild(addBtn);
      box.appendChild(header);

      redactBoxes.forEach((rb, idx) => {
        const row = el('div', 'grid grid-cols-6 gap-2 items-center');
        const makeNum = (label: string, val: number, onSet: (n: number) => void) => {
          const w = el('label', 'block space-y-0.5');
          w.appendChild(el('span', 'text-[10px] text-[#64748B] dark:text-[#94A3B8]', label));
          const i = el(
            'input',
            'w-full h-8 px-2 rounded-md border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.22)] bg-[#FFFFFF] dark:bg-[#060C1A] text-xs font-mono',
          );
          i.type = 'number';
          i.value = String(val);
          i.addEventListener('input', () => onSet(Number.parseFloat(i.value || '0') || 0));
          w.appendChild(i);
          return w;
        };
        row.append(
          makeNum('Page', rb.page, (n) => (rb.page = Math.max(1, Math.round(n)))),
          makeNum('Left %', rb.xPct, (n) => (rb.xPct = n)),
          makeNum('Top %', rb.yPct, (n) => (rb.yPct = n)),
          makeNum('Width %', rb.wPct, (n) => (rb.wPct = n)),
          makeNum('Height %', rb.hPct, (n) => (rb.hPct = n)),
        );
        const del = el(
          'button',
          'mt-4 h-8 rounded-md border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.2)] text-xs text-[#64748B] hover:text-red-500',
          'Remove',
        );
        del.type = 'button';
        del.addEventListener('click', () => {
          redactBoxes.splice(idx, 1);
          render();
        });
        row.appendChild(del);
        box.appendChild(row);
      });

      const checks = el('div', 'flex flex-wrap gap-5 pt-2 text-xs text-[#334155] dark:text-[#CBD5E1]');
      const makeChk = (lbl: string, val: boolean, set: (v: boolean) => void) => {
        const l = el('label', 'flex items-center gap-2');
        const c = el('input', 'rounded');
        c.type = 'checkbox';
        c.checked = val;
        c.addEventListener('change', () => set(c.checked));
        l.append(c, el('span', '', lbl));
        return l;
      };
      checks.append(
        makeChk('Scrub all author, software & date metadata', redactStripMeta, (v) => (redactStripMeta = v)),
        makeChk('Flatten interactive forms permanently', redactFlatten, (v) => (redactFlatten = v)),
      );
      box.appendChild(checks);
      panel.appendChild(box);
    } else if (activeTab === 'convert') {
      const modeRow = el('div', 'flex flex-wrap gap-2');
      for (const [m, label] of [
        ['markdown', 'Markdown / Text → PDF'],
        ['images', 'Images (PNG/JPG) → PDF'],
        ['report', 'PDF → Structured JSON Report'],
      ] as const) {
        const b = el(
          'button',
          `px-3.5 py-1.5 rounded-lg border text-xs font-medium ${
            convertMode === m
              ? 'border-[#2563EB] dark:border-[#60A5FA] bg-[#2563EB]/12 text-[#2563EB] dark:text-[#93C5FD]'
              : 'border-[#E2E8F0] dark:border-[rgba(148,163,184,0.18)] text-[#334155] dark:text-[#CBD5E1]'
          }`,
          label,
        );
        b.type = 'button';
        b.addEventListener('click', () => {
          convertMode = m;
          render();
        });
        modeRow.appendChild(b);
      }
      panel.appendChild(modeRow);

      if (convertMode === 'markdown') {
        const ta = el(
          'textarea',
          'w-full h-44 p-3.5 rounded-xl border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.22)] bg-[#FFFFFF] dark:bg-[#060C1A] text-sm font-mono text-[#0F172A] dark:text-[#F8FAFC]',
        );
        ta.value = markdownSource;
        ta.addEventListener('input', () => {
          markdownSource = ta.value;
        });
        panel.appendChild(ta);
      } else if (convertMode === 'images') {
        const imgBox = el(
          'label',
          'block p-6 rounded-xl border-2 border-dashed border-[#CBD5E1] dark:border-[rgba(148,163,184,0.26)] text-center cursor-pointer hover:border-[#2563EB] space-y-1',
        );
        const inp = el('input', 'sr-only');
        inp.type = 'file';
        inp.accept = 'image/png,image/jpeg';
        inp.multiple = true;
        inp.addEventListener('change', async () => {
          const picked = Array.from(inp.files || []);
          const next: Array<{ name: string; mime: string; bytes: Uint8Array }> = [];
          for (const f of picked) {
            next.push({ name: f.name, mime: f.type || 'image/png', bytes: new Uint8Array(await f.arrayBuffer()) });
          }
          imageFiles = next;
          render();
        });
        imgBox.append(
          inp,
          el('span', 'block text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC]', 'Choose PNG or JPG images to combine into a PDF'),
          el(
            'span',
            'block text-xs text-[#64748B] dark:text-[#94A3B8]',
            imageFiles.length
              ? `Loaded ${imageFiles.length} image(s): ${imageFiles.map((i) => i.name).join(', ')}`
              : 'Each image becomes one crisp page scaled cleanly inside your chosen page size.',
          ),
        );
        panel.appendChild(imgBox);
      } else {
        panel.appendChild(
          el(
            'p',
            'text-sm text-[#334155] dark:text-[#CBD5E1]',
            docs[0]
              ? `Ready to export full page dimensions, metadata, and form field structure for "${docs[0].name}".`
              : 'Load any PDF above (or click Load Sample PDFs) to export its structured inspection report.',
          ),
        );
      }
    } else if (activeTab === 'inspect') {
      if (docs[0]) {
        const insp = docs[0].inspection;
        const summary = el('div', 'grid grid-cols-2 sm:grid-cols-4 gap-3');
        const stats: Array<[string, string]> = [
          ['Pages', String(insp.pageCount)],
          ['File Size', formatBytes(insp.sizeBytes)],
          ['Form Fields', String(insp.fields.length)],
          ['2-Up Spreads', insp.hasSpreadPages ? 'Detected' : 'None'],
        ];
        for (const [k, v] of stats) {
          const tile = el('div', 'p-3 rounded-xl sq-surface-alt');
          tile.appendChild(el('div', 'text-[11px] text-[#64748B] dark:text-[#94A3B8]', k));
          tile.appendChild(el('div', 'font-mono text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC] mt-0.5', v));
          summary.appendChild(tile);
        }
        panel.appendChild(summary);

        // Page dimensions table
        const tableWrap = el('div', 'rounded-xl border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.16)] overflow-x-auto');
        const tbl = el('table', 'w-full text-start text-xs');
        const thead = el('thead', 'bg-[#F8FAFC] dark:bg-[#0F1D32] text-[#64748B] dark:text-[#93C5FD]');
        const hr = el('tr');
        for (const col of ['Page', 'Dimensions (mm)', 'Orientation', 'Rotation', 'Spread']) {
          hr.appendChild(el('th', 'py-2 px-3 text-start font-medium', col));
        }
        thead.appendChild(hr);
        const tbody = el('tbody', 'divide-y divide-[#E2E8F0] dark:divide-[rgba(148,163,184,0.14)]');
        for (const p of insp.pages) {
          const tr = el('tr');
          tr.append(
            el('td', 'py-2 px-3 font-mono whitespace-nowrap', String(p.pageNumber)),
            el('td', 'py-2 px-3 font-mono whitespace-nowrap', `${p.widthMm} × ${p.heightMm}`),
            el('td', 'py-2 px-3 capitalize whitespace-nowrap', p.orientation),
            el('td', 'py-2 px-3 font-mono whitespace-nowrap', `${p.rotation}°`),
            el('td', 'py-2 px-3 whitespace-nowrap', p.isLikelySpread ? '2-Up Spread' : 'Single Page'),
          );
          tbody.appendChild(tr);
        }
        tbl.append(thead, tbody);
        tableWrap.appendChild(tbl);
        panel.appendChild(tableWrap);

        if (docs.length >= 2) {
          panel.appendChild(
            el(
              'p',
              'text-xs text-[#2563EB] dark:text-[#93C5FD]',
              `2 PDFs loaded ("${docs[0].name}" vs. "${docs[1].name}") — click Run Spread Split & Compare to split any 2-up spreads and compare both documents side by side.`,
            ),
          );
        }
      } else {
        panel.appendChild(
          el(
            'p',
            'text-sm text-[#334155] dark:text-[#CBD5E1]',
            'Load one PDF to inspect page sizes & split 2-up spreads, or load two PDFs (or click Load Sample PDFs) to compare them side by side.',
          ),
        );
      }
    }

    return panel;
  };

  const render = () => {
    container.textContent = '';

    const root = el('div', 'space-y-6');

    // Top Action Row: Load Sample + Clear
    const topBar = el('div', 'flex flex-wrap items-center justify-between gap-3');
    const docSummary = el(
      'div',
      'text-xs font-mono text-[#64748B] dark:text-[#93C5FD]',
      docs.length
        ? `${docs.length} ${docs.length === 1 ? 'PDF' : 'PDFs'} in memory · ${pagePlan.length} ${pagePlan.length === 1 ? 'page' : 'pages'} · ${formatBytes(docs.reduce((s, d) => s + d.bytes.byteLength, 0))}`
        : 'No PDF loaded yet — drop files below or try instant samples',
    );
    const topBtns = el('div', 'flex items-center gap-2');
    const sampleBtn = el(
      'button',
      'h-9 px-3.5 rounded-lg border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.22)] bg-[#F8FAFC] dark:bg-[#0F1D32] hover:border-[#2563EB] dark:hover:border-[#60A5FA] text-xs font-medium text-[#0F172A] dark:text-[#F8FAFC] transition-colors',
      'Load Sample PDFs',
    );
    sampleBtn.type = 'button';
    sampleBtn.addEventListener('click', () => void loadSample());
    topBtns.appendChild(sampleBtn);

    if (docs.length > 0) {
      const clearBtn = el(
        'button',
        'h-9 px-3 rounded-lg border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.2)] text-xs text-[#64748B] dark:text-[#94A3B8] hover:text-red-500 transition-colors',
        'Clear',
      );
      clearBtn.type = 'button';
      clearBtn.addEventListener('click', () => {
        docs = [];
        pagePlan = [];
        lastOutput = null;
        errorMsg = '';
        render();
      });
      topBtns.appendChild(clearBtn);
    }
    topBar.append(docSummary, topBtns);
    root.appendChild(topBar);

    // Dominant Drag-and-Drop Zone
    const dropZone = el(
      'label',
      'block rounded-xl border-2 border-dashed border-[#CBD5E1] dark:border-[rgba(148,163,184,0.26)] bg-[#F8FAFC] dark:bg-[#060C1A]/60 p-7 text-center space-y-1.5 hover:border-[#2563EB] dark:hover:border-[#60A5FA] cursor-pointer transition-colors',
    );
    const fileInput = el('input', 'sr-only');
    fileInput.type = 'file';
    fileInput.accept = 'application/pdf,.pdf';
    fileInput.multiple = true;
    fileInput.addEventListener('change', () => {
      if (fileInput.files?.length) void addPdfFiles(fileInput.files);
    });
    dropZone.addEventListener('dragover', (e) => {
      e.preventDefault();
      dropZone.classList.add('border-[#2563EB]');
    });
    dropZone.addEventListener('dragleave', () => {
      dropZone.classList.remove('border-[#2563EB]');
    });
    dropZone.addEventListener('drop', (e) => {
      e.preventDefault();
      dropZone.classList.remove('border-[#2563EB]');
      if (e.dataTransfer?.files?.length) void addPdfFiles(e.dataTransfer.files);
    });
    dropZone.append(
      fileInput,
      el('span', 'block font-display font-semibold text-base text-[#0F172A] dark:text-[#F8FAFC]', 'Drop PDF files here or browse from your device'),
      el('span', 'block text-xs sm:text-sm text-[#64748B] dark:text-[#94A3B8]', 'Your loaded PDFs remain in browser memory as you move across every tab.'),
    );
    root.appendChild(dropZone);

    // Loaded Document Chips (when >= 1 doc loaded)
    if (docs.length > 0) {
      const tray = el('div', 'flex flex-wrap gap-2');
      docs.forEach((d, idx) => {
        const chip = el(
          'div',
          'inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.2)] bg-[#F8FAFC] dark:bg-[#0F1D32] text-xs',
        );
        chip.appendChild(el('span', 'font-medium text-[#0F172A] dark:text-[#F8FAFC] max-w-[200px] truncate', d.name));
        chip.appendChild(
          el('span', 'font-mono text-[#64748B] dark:text-[#93C5FD]', `${d.inspection.pageCount}p · ${formatBytes(d.bytes.byteLength)}`),
        );
        const rm = el('button', 'text-[#64748B] hover:text-red-500 ps-1', '×');
        rm.type = 'button';
        rm.ariaLabel = `Remove ${d.name}`;
        rm.addEventListener('click', () => {
          docs.splice(idx, 1);
          rebuildDefaultPlan();
          render();
        });
        chip.appendChild(rm);
        tray.appendChild(chip);
      });
      root.appendChild(tray);
    }

    // Active Tab Workspace Controls
    root.appendChild(renderTabControls());

    // 3 Plain-Language Quick Presets
    const presetWrap = el('div', 'space-y-2');
    presetWrap.appendChild(el('div', 'text-xs font-medium text-[#64748B] dark:text-[#94A3B8]', 'Quick Presets'));
    const presetGrid = el('div', 'grid grid-cols-1 sm:grid-cols-3 gap-3');
    const presetItems: Array<['balanced' | 'compact' | 'archival', string, string]> = [
      ['balanced', 'Balanced', 'Clean everyday quality with smart defaults'],
      ['compact', 'Compact', 'Smaller file size with stream optimization'],
      ['archival', 'Highest Clarity', 'Preserve original layout and full fidelity'],
    ];
    for (const [id, label, hint] of presetItems) {
      const b = el(
        'button',
        `text-start p-3.5 rounded-xl border transition-colors ${
          preset === id
            ? 'border-[#2563EB] dark:border-[#60A5FA] bg-[#2563EB]/10'
            : 'border-[#E2E8F0] dark:border-[rgba(148,163,184,0.18)] bg-[#F8FAFC] dark:bg-[#0F1D32]/50 hover:border-[#2563EB]'
        }`,
      );
      b.type = 'button';
      b.appendChild(el('span', 'block text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC]', label));
      b.appendChild(el('span', 'block text-xs text-[#64748B] dark:text-[#94A3B8] mt-0.5', hint));
      b.addEventListener('click', () => applyPreset(id));
      presetGrid.appendChild(b);
    }
    presetWrap.appendChild(presetGrid);
    root.appendChild(presetWrap);

    // Level 2: Clearly Labeled Detailed Drawer ("Quality & output options")
    const drawer = el('details', 'rounded-xl border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.16)] bg-[#F8FAFC] dark:bg-[#0F1D32]/50');
    drawer.open = detailedOpen;
    drawer.addEventListener('toggle', () => {
      detailedOpen = drawer.open;
      try {
        localStorage.setItem('solviqua_detailed_open', detailedOpen ? 'open' : 'closed');
      } catch {
        // Ignore
      }
    });
    const sum = el(
      'summary',
      'cursor-pointer select-none px-4 py-3.5 text-sm font-medium text-[#0F172A] dark:text-[#F8FAFC] flex items-center justify-between',
    );
    sum.append(
      el('span', '', 'Quality & output options'),
      el('span', 'text-xs text-[#64748B] dark:text-[#94A3B8]', 'Customize before exporting'),
    );
    const body = el('div', 'px-4 pb-4 pt-3 border-t border-[#E2E8F0] dark:border-[rgba(148,163,184,0.14)] grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm');
    const prefixWrap = el('label', 'block space-y-1');
    prefixWrap.appendChild(el('span', 'text-xs text-[#64748B] dark:text-[#94A3B8]', 'Output filename prefix'));
    const prefixInp = el(
      'input',
      'w-full h-9 px-3 rounded-lg border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.22)] bg-[#FFFFFF] dark:bg-[#0A1728] text-sm',
    );
    prefixInp.value = outputPrefix;
    prefixInp.addEventListener('input', () => {
      outputPrefix = prefixInp.value;
    });
    prefixWrap.appendChild(prefixInp);

    const optCheckWrap = el('label', 'flex items-center gap-2.5 pt-5');
    const optCheck = el('input', 'rounded');
    optCheck.type = 'checkbox';
    optCheck.checked = activeTab === 'edit' ? flattenForms : stripMetaOnCompress;
    optCheck.addEventListener('change', () => {
      if (activeTab === 'edit') flattenForms = optCheck.checked;
      else stripMetaOnCompress = optCheck.checked;
    });
    optCheckWrap.append(
      optCheck,
      el('span', 'text-xs text-[#334155] dark:text-[#CBD5E1]', activeTab === 'edit' ? 'Flatten interactive forms on export' : 'Remove hidden document metadata on export'),
    );
    body.append(prefixWrap, optCheckWrap);
    if (activeTab === 'convert') {
      const sizeWrap = el('label', 'block space-y-1');
      sizeWrap.appendChild(el('span', 'text-xs text-[#64748B] dark:text-[#94A3B8]', 'Paper size'));
      const sizeSel = el(
        'select',
        'w-full h-9 px-3 rounded-lg border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.22)] bg-[#FFFFFF] dark:bg-[#0A1728] text-sm',
      );
      for (const [val, label] of [
        ['a4', 'ISO A4 (210 × 297 mm)'],
        ['letter', 'US Letter (8.5 × 11 in)'],
        ['auto', 'Auto / Fit Image'],
      ] as const) {
        const opt = el('option', '', label);
        opt.value = val;
        opt.selected = convertPageSize === val;
        sizeSel.appendChild(opt);
      }
      sizeSel.addEventListener('change', () => {
        const nextVal = sizeSel.value;
        convertPageSize = nextVal === 'letter' ? 'letter' : nextVal === 'auto' ? 'auto' : 'a4';
      });
      sizeWrap.appendChild(sizeSel);
      body.appendChild(sizeWrap);
    }
    drawer.append(sum, body);
    root.appendChild(drawer);

    // Primary CTA Row
    const ctaRow = el('div', 'flex flex-wrap items-center justify-between gap-4 pt-1');
    const shortcutNote = el('span', 'text-xs text-[#64748B] dark:text-[#94A3B8]');
    shortcutNote.append(
      document.createTextNode('Shortcut: '),
      el('kbd', 'font-mono px-1.5 py-0.5 rounded border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.2)]', '⌘Enter'),
      document.createTextNode(' to run'),
    );
    const ctaLabels: Record<string, string> = {
      organize: organizeMode === 'merge' ? 'Build Organized PDF' : organizeMode === 'range' ? 'Extract Pages' : 'Split PDF',
      compress: 'Optimize PDF',
      edit: 'Apply Edits & Numbers',
      sign: 'Sign & Watermark PDF',
      redact: 'Redact & Sanitize PDF',
      convert: convertMode === 'report' ? 'Generate Report' : 'Create PDF',
      inspect: 'Run Spread Split & Compare',
    };
    const runBtn = el('button', 'h-11 px-6 rounded-lg sq-btn-primary text-sm font-semibold disabled:opacity-60', busy ? 'Working…' : ctaLabels[activeTab] || 'Run Action');
    runBtn.type = 'button';
    runBtn.disabled = busy;
    runBtn.addEventListener('click', () => void runAction());
    ctaRow.append(shortcutNote, runBtn);
    root.appendChild(ctaRow);

    // Error Banner
    if (errorMsg) {
      const errBox = el('div', 'p-4 rounded-xl border border-red-500/40 bg-red-500/10 text-sm text-red-700 dark:text-red-300', errorMsg);
      errBox.setAttribute('role', 'alert');
      root.appendChild(errBox);
    }

    // Dedicated Interactive Output Stage
    if (lastOutput) {
      const stage = el('div', 'rounded-xl sq-surface-alt p-5 space-y-4');
      stage.setAttribute('aria-live', 'polite');

      const head = el('div', 'flex flex-wrap items-center justify-between gap-3');
      head.appendChild(el('h3', 'font-display font-semibold text-sm text-[#0F172A] dark:text-[#F8FAFC]', 'Output Preview'));

      const outBtns = el('div', 'flex flex-wrap items-center gap-2');
      if (lastOutput.bytes && isValidPdfHeader(lastOutput.bytes)) {
        const chainBtn = el(
          'button',
          'h-8 px-3 rounded-lg border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.22)] bg-[#FFFFFF] dark:bg-[#0A1728] text-xs font-medium text-[#0F172A] dark:text-[#F8FAFC] hover:border-[#2563EB]',
          'Use Output in Workspace',
        );
        chainBtn.type = 'button';
        chainBtn.addEventListener('click', () => void useOutputInWorkspace());
        outBtns.appendChild(chainBtn);
      }
      if (lastOutput.textReport) {
        const copyBtn = el(
          'button',
          'h-8 px-3 rounded-lg border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.22)] text-xs font-medium text-[#0F172A] dark:text-[#F8FAFC]',
          'Copy JSON',
        );
        copyBtn.type = 'button';
        copyBtn.addEventListener('click', async () => {
          try {
            await navigator.clipboard.writeText(lastOutput?.textReport || '');
            copyBtn.textContent = 'Copied';
            setTimeout(() => {
              copyBtn.textContent = 'Copy JSON';
            }, 1400);
          } catch {
            // Ignore
          }
        });
        outBtns.appendChild(copyBtn);
      }
      if (lastOutput.bytes && lastOutput.fileName) {
        const dlBtn = el('button', 'h-8 px-3.5 rounded-lg sq-btn-primary text-xs font-semibold', 'Download');
        dlBtn.type = 'button';
        const dlBytes = lastOutput.bytes;
        const dlName = lastOutput.fileName;
        const dlMime = lastOutput.mime || 'application/pdf';
        dlBtn.addEventListener('click', () => triggerDownload(dlBytes, dlName, dlMime));
        outBtns.appendChild(dlBtn);
      }
      head.appendChild(outBtns);
      stage.appendChild(head);

      stage.appendChild(el('p', 'text-sm font-medium text-[#0F172A] dark:text-[#F8FAFC]', lastOutput.summary));
      if (lastOutput.detail) {
        stage.appendChild(el('p', 'text-xs text-[#334155] dark:text-[#CBD5E1]', lastOutput.detail));
      }

      if (lastOutput.metrics?.length) {
        const mGrid = el('div', 'grid grid-cols-2 sm:grid-cols-4 gap-2.5');
        for (const [k, v] of lastOutput.metrics) {
          const card = el('div', 'p-2.5 rounded-lg border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.16)] bg-[#FFFFFF] dark:bg-[#0A1728]');
          card.appendChild(el('div', 'text-[11px] text-[#64748B] dark:text-[#94A3B8]', k));
          card.appendChild(el('div', 'font-mono text-xs font-semibold text-[#0F172A] dark:text-[#F8FAFC] mt-0.5', v));
          mGrid.appendChild(card);
        }
        stage.appendChild(mGrid);
      }

      if (lastOutput.extraDownloads && lastOutput.extraDownloads.length > 1) {
        const partList = el('div', 'flex flex-wrap gap-2 pt-1');
        for (const part of lastOutput.extraDownloads) {
          const pb = el(
            'button',
            'h-8 px-3 rounded-lg border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.2)] bg-[#FFFFFF] dark:bg-[#0A1728] text-xs font-mono text-[#2563EB] dark:text-[#93C5FD] hover:border-[#2563EB]',
            `Download ${part.label}.pdf (${formatBytes(part.bytes.byteLength)})`,
          );
          pb.type = 'button';
          pb.addEventListener('click', () => triggerDownload(part.bytes, `${safePrefix()}-${part.label}.pdf`));
          partList.appendChild(pb);
        }
        stage.appendChild(partList);
      }

      if (lastOutput.comparison) {
        const cmp = lastOutput.comparison;
        const cmpBox = el('div', 'pt-3 border-t border-[#E2E8F0] dark:border-[rgba(148,163,184,0.16)] space-y-2');
        cmpBox.appendChild(
          el(
            'div',
            'text-xs font-semibold text-[#0F172A] dark:text-[#F8FAFC]',
            `Comparison: ${cmp.leftName} (${cmp.leftPageCount}p) vs. ${cmp.rightName} (${cmp.rightPageCount}p)`,
          ),
        );
        const list = el('ul', 'space-y-1 text-xs text-[#334155] dark:text-[#CBD5E1]');
        for (const pd of cmp.pageDiffs) {
          list.appendChild(el('li', 'font-mono', `Page ${pd.pageNumber}: ${pd.detail}`));
        }
        cmpBox.appendChild(list);
        stage.appendChild(cmpBox);
      }

      if (lastOutput.textReport) {
        const pre = el('pre', 'p-3 rounded-lg bg-[#060C1A] text-[#CBD5E1] text-xs font-mono overflow-x-auto max-h-56');
        pre.textContent = lastOutput.textReport;
        stage.appendChild(pre);
      }

      root.appendChild(stage);
    }

    container.appendChild(root);
  };

  render();

  return {
    setTab(tabId: string) {
      activeTab = tabId || 'organize';
      errorMsg = '';
      render();
    },
    loadSample,
    destroy() {
      document.removeEventListener('keydown', onKeyDown);
      container.textContent = '';
    },
  };
}

// Register globally so both React StudioShell and FastAPI SSR can mount seamlessly
window.SolviquaStudios = window.SolviquaStudios || {};
window.SolviquaStudios.universal_pdf_studio = {
  mount: mountUniversalPdfStudio,
};

// Auto-mount when running inside FastAPI SSR (`templates/tool.html`)
if (typeof document !== 'undefined') {
  const autoMountSsr = () => {
    const shell = document.getElementById('sq-studio-shell');
    if (!shell || shell.dataset.studioSlug !== 'universal_pdf_studio') return;
    if (shell.dataset.sqMounted === '1') return;
    const card = shell.querySelector('section .sq-surface') as HTMLElement | null;
    if (!card) return;
    shell.dataset.sqMounted = '1';

    const host = document.createElement('div');
    host.id = 'sq-studio-interactive-host';
    // Preserve active tab heading, replace generic dropzone/drawer with real interactive PDF studio
    const headerRow = card.firstElementChild;
    card.textContent = '';
    if (headerRow) card.appendChild(headerRow);
    card.appendChild(host);

    const handle = mountUniversalPdfStudio(host, {
      activeTab: shell.dataset.activeTab || 'organize',
    });

    shell.querySelectorAll<HTMLButtonElement>('[data-subtool-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.dataset.subtoolTab) handle.setTab(btn.dataset.subtoolTab);
      });
    });
    document.querySelectorAll('[data-guide-load-sample="true"]').forEach((btn) => {
      btn.addEventListener('click', () => void handle.loadSample());
    });
    document.getElementById('sq-load-sample')?.addEventListener('click', () => void handle.loadSample());
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', autoMountSsr);
  } else {
    autoMountSsr();
  }
}
