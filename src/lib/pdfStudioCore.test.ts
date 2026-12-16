import assert from 'node:assert/strict';
import test from 'node:test';
import {
  compareTwoPdfs,
  compressPdfBytes,
  convertImagesToPdf,
  convertMarkdownToPdf,
  createSamplePdfSet,
  editAndNumberPdf,
  inspectPdfBytes,
  isValidPdfHeader,
  mergeAndOrganizePdf,
  parsePageRanges,
  redactAndSanitizePdf,
  signAndWatermarkPdf,
  splitPdfByRanges,
  splitPdfEveryN,
  splitSpreadsPdf,
} from './pdfStudioCore';

// Minimal valid 1x1 royal-blue PNG binary for Image -> PDF test
const TINY_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGNg+M8AAAICAQB7CYF4AAAAAElFTkSuQmCC';

test('parsePageRanges handles ranges, keywords, reverse order, and rejects invalid specs', () => {
  assert.deepEqual(parsePageRanges('1-3, 5', 6), [1, 2, 3, 5]);
  assert.deepEqual(parsePageRanges('even', 6), [2, 4, 6]);
  assert.deepEqual(parsePageRanges('odd', 5), [1, 3, 5]);
  assert.deepEqual(parsePageRanges('last', 5), [5]);
  assert.deepEqual(parsePageRanges('3-1', 5), [3, 2, 1]);
  assert.throws(() => parsePageRanges('abc', 5));
});

test('createSamplePdfSet & inspectPdfBytes expose pages, AcroForm fields, metadata, and 2-up spread', async () => {
  const { primary, secondary } = await createSamplePdfSet();
  assert.equal(isValidPdfHeader(primary), true);
  assert.equal(isValidPdfHeader(secondary), true);

  const insp = await inspectPdfBytes(primary, 'sample-1.pdf');
  assert.equal(insp.pageCount, 3);
  assert.equal(insp.fields.length, 3);
  assert.equal(insp.hasSpreadPages, true);
  assert.equal(insp.pages[2].isLikelySpread, true);
  assert.equal(insp.metadata.author, 'Solviqua Sample Studio');
});

test('mergeAndOrganizePdf combines multiple PDFs, rotates, duplicates, and reorders pages', async () => {
  const { primary, secondary } = await createSamplePdfSet();
  const merged = await mergeAndOrganizePdf(
    [
      { bytes: primary, name: 'a.pdf' },
      { bytes: secondary, name: 'b.pdf' },
    ],
    [
      { docIndex: 1, pageIndex: 0, rotationDelta: 90 },
      { docIndex: 0, pageIndex: 0, rotationDelta: 0 },
      { docIndex: 0, pageIndex: 0, rotationDelta: 180 },
    ],
  );
  const insp = await inspectPdfBytes(merged, 'merged.pdf');
  assert.equal(insp.pageCount, 3);
  assert.equal(insp.pages[0].rotation, 90);
  assert.equal(insp.pages[2].rotation, 180);
});

test('splitPdfByRanges and splitPdfEveryN split documents cleanly', async () => {
  const { primary } = await createSamplePdfSet();
  const extracted = await splitPdfByRanges(primary, '1, 3');
  const extInsp = await inspectPdfBytes(extracted);
  assert.equal(extInsp.pageCount, 2);

  const chunks = await splitPdfEveryN(primary, 2);
  assert.equal(chunks.length, 2);
  assert.equal((await inspectPdfBytes(chunks[0].bytes)).pageCount, 2);
  assert.equal((await inspectPdfBytes(chunks[1].bytes)).pageCount, 1);
});

test('compressPdfBytes optimizes streams and scrubs metadata when requested', async () => {
  const { primary } = await createSamplePdfSet();
  const res = await compressPdfBytes(primary, {
    profile: 'screen',
    stripMetadata: true,
    useObjectStreams: true,
  });
  assert.equal(isValidPdfHeader(res.bytes), true);
  assert.ok(res.outputBytes <= res.originalBytes, 'Object-stream compression should shrink uncompressed sample PDF');

  const insp = await inspectPdfBytes(res.bytes);
  assert.equal(insp.metadata.author, '');
  assert.equal(insp.pageCount, 3);
});

test('editAndNumberPdf updates and flattens AcroForms and stamps Bates page numbers', async () => {
  const { primary } = await createSamplePdfSet();
  const edited = await editAndNumberPdf(primary, {
    formValues: { reviewer_name: 'Jordan Lee', approved_release: false },
    flattenForms: true,
    stampText: 'APPROVED',
    addPageNumbers: true,
    pageNumberFormat: 'EX-{bates}',
    batesStart: 10,
  });
  const insp = await inspectPdfBytes(edited);
  assert.equal(insp.pageCount, 3);
  assert.equal(insp.fields.length, 0, 'Flattened forms should leave 0 interactive form fields');
});

test('signAndWatermarkPdf and redactAndSanitizePdf produce valid protected outputs', async () => {
  const { primary } = await createSamplePdfSet();
  const signed = await signAndWatermarkPdf(primary, {
    signatureText: 'Alex Morgan',
    signaturePageSpec: '1, last',
    watermarkText: 'CONFIDENTIAL',
    watermarkMode: 'tiled',
    watermarkOpacity: 0.2,
  });
  assert.equal((await inspectPdfBytes(signed)).pageCount, 3);

  const redacted = await redactAndSanitizePdf(primary, {
    boxes: [{ page: 1, xPct: 8, yPct: 41, wPct: 84, hPct: 10 }],
    maskHeaderBandPct: 5,
    stripMetadata: true,
    flattenForms: true,
  });
  const redInsp = await inspectPdfBytes(redacted);
  assert.equal(redInsp.pageCount, 3);
  assert.equal(redInsp.metadata.title, '');
  assert.equal(redInsp.metadata.author, '');
  assert.equal(redInsp.fields.length, 0);
});

test('convertMarkdownToPdf and convertImagesToPdf create valid PDFs', async () => {
  const mdPdf = await convertMarkdownToPdf(
    '# Solviqua Notes\n\n## Overview\n- Fast on-device PDF creation\n- Zero watermarks\n\nClean paragraph text.',
    { title: 'Notes', pageSize: 'a4' },
  );
  assert.equal((await inspectPdfBytes(mdPdf)).pageCount, 1);

  const pngBytes = new Uint8Array(Buffer.from(TINY_PNG_BASE64, 'base64'));
  const imgPdf = await convertImagesToPdf(
    [
      { bytes: pngBytes, mime: 'image/png', name: 'dot1.png' },
      { bytes: pngBytes, mime: 'image/png', name: 'dot2.png' },
    ],
    { pageSize: 'letter' },
  );
  assert.equal((await inspectPdfBytes(imgPdf)).pageCount, 2);
});

test('splitSpreadsPdf slices landscape 2-up spread and compareTwoPdfs detects structural diffs', async () => {
  const { primary, secondary } = await createSamplePdfSet();
  const splitRes = await splitSpreadsPdf(primary, { onlyLandscape: true });
  assert.equal(splitRes.splitCount, 1);
  const splitInsp = await inspectPdfBytes(splitRes.bytes);
  assert.equal(splitInsp.pageCount, 4, '3-page PDF with one 2-up spread should become 4 portrait pages');

  const cmp = await compareTwoPdfs(primary, secondary, 'Brief.pdf', 'Appendix.pdf');
  assert.equal(cmp.leftPageCount, 3);
  assert.equal(cmp.rightPageCount, 2);
  assert.equal(cmp.pageCountDelta, -1);
  assert.equal(cmp.identicalStructure, false);
  assert.ok(cmp.metadataDiffs.length > 0);
  assert.equal(cmp.pageDiffs[1].status, 'size-diff');
});
