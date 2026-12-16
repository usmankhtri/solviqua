import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyColorGrade,
  applyPrivacyPixelate,
  applySmartCutout,
  computeAspectCropRect,
  computeHistogram,
  contrastRatio,
  createSyntheticLandscapeBuffer,
  createSyntheticProductBuffer,
  detectBorderBackdropColor,
  extractDominantPalette,
  formatAspectRatio,
  formatBytes,
  hexToRgb,
  inspectImageBinary,
  rgbToHex,
  rgbToHsl,
  wcagGrade,
} from './photoStudioCore';

test('color math, contrast ratios, WCAG grades, and aspect crop calculations are exact', () => {
  assert.equal(rgbToHex(37, 99, 235), '#2563EB');
  assert.deepEqual(hexToRgb('#2563EB'), [37, 99, 235]);
  assert.deepEqual(rgbToHsl(255, 0, 0), [0, 100, 50]);

  const bwRatio = contrastRatio([0, 0, 0], [255, 255, 255]);
  assert.equal(bwRatio, 21);
  assert.equal(wcagGrade(bwRatio), 'AAA');
  assert.equal(wcagGrade(4.6), 'AA');
  assert.equal(wcagGrade(1.5), 'Fail');

  assert.equal(formatAspectRatio(1920, 1080), '16:9');
  assert.equal(formatBytes(1536), '1.5 KB');

  const sqCrop = computeAspectCropRect(800, 400, 1);
  assert.deepEqual(sqCrop, { x: 200, y: 0, width: 400, height: 400 });
});

test('smart background cutout removes studio backdrop while preserving interior white label', () => {
  const prod = createSyntheticProductBuffer(180, 130);
  const seed = detectBorderBackdropColor(prod);
  assert.equal(seed[0], 244);
  assert.equal(seed[1], 247);
  assert.equal(seed[2], 252);

  const { output, stats } = applySmartCutout(prod, {
    tolerance: 36,
    feather: 10,
    contiguousBorder: true,
    decontaminateEdges: true,
  });

  // Top-left corner (background) must become fully transparent
  assert.equal(output.data[3], 0);
  // Center pixel (white bottle label surrounded by blue bottle) must stay opaque!
  const centerIdx = (Math.floor(prod.height / 2 + 12) * prod.width + Math.floor(prod.width / 2)) * 4;
  assert.equal(output.data[centerIdx + 3], 255);
  assert.ok(stats.removedPercent > 50 && stats.removedPercent < 90);
});

test('color grading, auto-enhance, unsharp sharpening, and histogram run cleanly on synthetic landscape', () => {
  const land = createSyntheticLandscapeBuffer(160, 100);
  const beforeHist = computeHistogram(land);
  assert.equal(beforeHist.transparentPixels, 0);
  assert.ok(beforeHist.avgBrightness > 15 && beforeHist.avgBrightness < 85);

  const mono = applyColorGrade(land, {
    exposure: 5,
    contrast: 25,
    saturation: -100,
    warmth: 0,
    highlights: 0,
    shadows: 10,
    sharpness: 30,
    vignette: 20,
    grayscale: true,
    autoEnhance: true,
  });

  // Verify grayscale neutrality on an interior pixel
  const pIdx = (40 * land.width + 60) * 4;
  assert.equal(mono.data[pIdx], mono.data[pIdx + 1]);
  assert.equal(mono.data[pIdx + 1], mono.data[pIdx + 2]);
});

test('privacy pixelation averages target region into uniform blocks while leaving outside untouched', () => {
  const land = createSyntheticLandscapeBuffer(100, 100);
  const redacted = applyPrivacyPixelate(land, {
    xPct: 20,
    yPct: 20,
    wPct: 20,
    hPct: 20,
    blockSize: 10,
  });

  // Pixel (21,21) and (25,25) inside the same 10x10 block must be identical
  const a = (21 * 100 + 21) * 4;
  const b = (25 * 100 + 25) * 4;
  assert.equal(redacted.data[a], redacted.data[b]);
  assert.equal(redacted.data[a + 1], redacted.data[b + 1]);
  assert.equal(redacted.data[a + 2], redacted.data[b + 2]);

  // Outside pixel (5,5) must remain unchanged
  const outIdx = (5 * 100 + 5) * 4;
  assert.equal(redacted.data[outIdx], land.data[outIdx]);
});

test('K-Means dominant palette extractor returns sorted swatches with valid coverage and WCAG contrast', () => {
  const land = createSyntheticLandscapeBuffer(180, 120);
  const palette = extractDominantPalette(land, 6);
  assert.ok(palette.length >= 3 && palette.length <= 6);
  const totalShare = palette.reduce((s, p) => s + p.sharePercent, 0);
  assert.ok(totalShare > 98 && totalShare <= 101);
  assert.match(palette[0].hex, /^#[0-9A-F]{6}$/);
  assert.ok(palette[0].contrastOnWhite >= 1);
  assert.ok(palette[0].contrastOnDark >= 1);
});

test('inspectImageBinary detects PNG dimensions/text chunks and ignores IDAT pixel noise, plus JPEG EXIF/GPS markers', () => {
  const makeChunk = (type: string, payload: Uint8Array): Uint8Array => {
    const buf = new Uint8Array(12 + payload.length);
    const dv = new DataView(buf.buffer);
    dv.setUint32(0, payload.length, false);
    for (let i = 0; i < 4; i++) buf[4 + i] = type.charCodeAt(i);
    buf.set(payload, 8);
    return buf;
  };

  const ihdrPayload = new Uint8Array(13);
  const ihdrView = new DataView(ihdrPayload.buffer);
  ihdrView.setUint32(0, 640, false);
  ihdrView.setUint32(4, 480, false);
  ihdrPayload[8] = 8;
  ihdrPayload[9] = 6;

  const sig = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = makeChunk('IHDR', ihdrPayload);
  // Put ASCII "GPS" inside IDAT compressed pixel data — must NOT trigger false GPS alert!
  const idat = makeChunk('IDAT', new TextEncoder().encode('compressed_GPS_pixel_bytes'));
  const text = makeChunk('tEXt', new TextEncoder().encode('Author\u0000Solviqua'));
  const iend = makeChunk('IEND', new Uint8Array(0));

  const png = new Uint8Array(sig.length + ihdr.length + idat.length + text.length + iend.length);
  let off = 0;
  for (const part of [sig, ihdr, idat, text, iend]) {
    png.set(part, off);
    off += part.length;
  }

  const pngInfo = inspectImageBinary(png, 'hero.png');
  assert.equal(pngInfo.format, 'png');
  assert.equal(pngInfo.width, 640);
  assert.equal(pngInfo.height, 480);
  assert.equal(pngInfo.aspectRatioLabel, '4:3');
  assert.equal(pngInfo.hasTextMetadata, true);
  assert.equal(pngInfo.hasGpsTag, false);

  // Minimal JPEG with Exif + GPS + SOF0 (1920x1080)
  const exifBytes = new TextEncoder().encode('Exif\u0000\u0000II*GPS');
  const jpg = new Uint8Array(2 + 4 + exifBytes.length + 11 + 2);
  let pos = 0;
  jpg[pos++] = 0xff;
  jpg[pos++] = 0xd8;
  jpg[pos++] = 0xff;
  jpg[pos++] = 0xe1;
  const jv = new DataView(jpg.buffer);
  jv.setUint16(pos, exifBytes.length + 2, false);
  pos += 2;
  jpg.set(exifBytes, pos);
  pos += exifBytes.length;
  jpg[pos++] = 0xff;
  jpg[pos++] = 0xc0;
  jv.setUint16(pos, 9, false);
  pos += 2;
  jpg[pos++] = 8;
  jv.setUint16(pos, 1080, false);
  pos += 2;
  jv.setUint16(pos, 1920, false);
  pos += 2;
  jpg[pos++] = 3;

  const jpgInfo = inspectImageBinary(jpg, 'trip.jpg');
  assert.equal(jpgInfo.format, 'jpeg');
  assert.equal(jpgInfo.width, 1920);
  assert.equal(jpgInfo.height, 1080);
  assert.equal(jpgInfo.hasExif, true);
  assert.equal(jpgInfo.hasGpsTag, true);
});
