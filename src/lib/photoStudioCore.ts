/**
 * Pure, decoupled image-processing & binary metadata core for Solviqua's
 * All-in-One Photo & AI Image Studio.
 *
 * Works identically in headless Node (`node:test`) and browser Canvas/ImageData
 * environments with zero DOM globals required.
 */

export interface RgbaBuffer {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

export interface CropRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ColorGradeOptions {
  exposure: number; // -100..100
  contrast: number; // -100..100
  saturation: number; // -100..100
  warmth: number; // -100..100
  highlights: number; // -50..50
  shadows: number; // -50..50
  sharpness: number; // 0..100
  vignette: number; // 0..100
  grayscale?: boolean;
  autoEnhance?: boolean;
}

export interface CutoutOptions {
  tolerance: number; // 5..140 RGB Euclidean distance
  feather: number; // 0..40 transition band
  seedColor?: [number, number, number];
  invertMask?: boolean;
  contiguousBorder?: boolean; // Flood-fill from outer border vs global color key
  decontaminateEdges?: boolean;
}

export interface CutoutStats {
  removedPixels: number;
  totalPixels: number;
  removedPercent: number;
  detectedSeed: [number, number, number];
}

export interface PaletteSwatch {
  hex: string;
  rgb: [number, number, number];
  hsl: [number, number, number];
  sharePercent: number;
  contrastOnWhite: number;
  contrastOnDark: number;
  wcagOnWhite: 'AAA' | 'AA' | 'AA Large' | 'Fail';
  wcagOnDark: 'AAA' | 'AA' | 'AA Large' | 'Fail';
}

export interface PixelateRect {
  xPct: number;
  yPct: number;
  wPct: number;
  hPct: number;
  blockSize: number; // 4..48 px
}

export interface ImageBinaryInspection {
  fileName: string;
  format: 'png' | 'jpeg' | 'webp' | 'gif' | 'unknown';
  sizeBytes: number;
  width: number;
  height: number;
  megapixels: number;
  aspectRatioLabel: string;
  hasExif: boolean;
  hasGpsTag: boolean;
  hasTextMetadata: boolean;
  hasIccProfile: boolean;
  metadataFindings: string[];
}

export interface HistogramData {
  r: Uint32Array;
  g: Uint32Array;
  b: Uint32Array;
  luma: Uint32Array;
  maxBin: number;
  transparentPixels: number;
  avgBrightness: number;
}

export function clampByte(v: number): number {
  if (v <= 0) return 0;
  if (v >= 255) return 255;
  return Math.round(v);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) => clampByte(n).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

export function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.trim().replace(/^#/, '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) {
    return [15, 23, 42];
  }
  return [
    Number.parseInt(full.slice(0, 2), 16),
    Number.parseInt(full.slice(2, 4), 16),
    Number.parseInt(full.slice(4, 6), 16),
  ];
}

export function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  const l = (max + min) / 2;
  let s = 0;
  if (d !== 0) {
    s = d / (1 - Math.abs(2 * l - 1));
    switch (max) {
      case rn:
        h = ((gn - bn) / d) % 6;
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      default:
        h = (rn - gn) / d + 4;
        break;
    }
    h = Math.round(h * 60);
    if (h < 0) h += 360;
  }
  return [Math.round(h), Math.round(s * 100), Math.round(l * 100)];
}

export function relativeLuminance(r: number, g: number, b: number): number {
  const linearize = (v: number) => {
    const s = clampByte(v) / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * linearize(r) + 0.7152 * linearize(g) + 0.0722 * linearize(b);
}

export function contrastRatio(rgbA: [number, number, number], rgbB: [number, number, number]): number {
  const l1 = relativeLuminance(rgbA[0], rgbA[1], rgbA[2]);
  const l2 = relativeLuminance(rgbB[0], rgbB[1], rgbB[2]);
  const hi = Math.max(l1, l2);
  const lo = Math.min(l1, l2);
  return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100;
}

export function wcagGrade(ratio: number): 'AAA' | 'AA' | 'AA Large' | 'Fail' {
  if (ratio >= 7) return 'AAA';
  if (ratio >= 4.5) return 'AA';
  if (ratio >= 3) return 'AA Large';
  return 'Fail';
}

export function computeAspectCropRect(
  srcW: number,
  srcH: number,
  aspectRatio: number | null,
): CropRect {
  if (!aspectRatio || aspectRatio <= 0 || srcW <= 0 || srcH <= 0) {
    return { x: 0, y: 0, width: Math.max(1, srcW), height: Math.max(1, srcH) };
  }
  const current = srcW / srcH;
  if (Math.abs(current - aspectRatio) < 0.002) {
    return { x: 0, y: 0, width: srcW, height: srcH };
  }
  if (current > aspectRatio) {
    const newW = Math.max(1, Math.round(srcH * aspectRatio));
    return { x: Math.floor((srcW - newW) / 2), y: 0, width: newW, height: srcH };
  }
  const newH = Math.max(1, Math.round(srcW / aspectRatio));
  return { x: 0, y: Math.floor((srcH - newH) / 2), width: srcW, height: newH };
}

export function formatAspectRatio(width: number, height: number): string {
  if (!width || !height) return 'Unknown';
  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
  const d = gcd(width, height);
  const rw = width / d;
  const rh = height / d;
  if (rw <= 32 && rh <= 32) return `${rw}:${rh}`;
  return `${(width / height).toFixed(2)}:1`;
}

export function computeHistogram(buf: RgbaBuffer): HistogramData {
  const r = new Uint32Array(256);
  const g = new Uint32Array(256);
  const b = new Uint32Array(256);
  const luma = new Uint32Array(256);
  const d = buf.data;
  let transparentPixels = 0;
  let lumaSum = 0;
  let visibleCount = 0;

  for (let i = 0; i < d.length; i += 4) {
    const a = d[i + 3];
    if (a < 250) transparentPixels++;
    if (a === 0) continue;
    const rv = d[i];
    const gv = d[i + 1];
    const bv = d[i + 2];
    const lv = clampByte(0.299 * rv + 0.587 * gv + 0.114 * bv);
    r[rv]++;
    g[gv]++;
    b[bv]++;
    luma[lv]++;
    lumaSum += lv;
    visibleCount++;
  }

  let maxBin = 1;
  for (let i = 0; i < 256; i++) {
    if (luma[i] > maxBin) maxBin = luma[i];
  }

  return {
    r,
    g,
    b,
    luma,
    maxBin,
    transparentPixels,
    avgBrightness: visibleCount > 0 ? Math.round((lumaSum / visibleCount / 255) * 100) : 0,
  };
}

/**
 * Sample median corner color to infer studio / product background automatically.
 */
export function detectBorderBackdropColor(buf: RgbaBuffer): [number, number, number] {
  const { width, height, data } = buf;
  const coords: Array<[number, number]> = [
    [0, 0],
    [Math.max(0, width - 1), 0],
    [0, Math.max(0, height - 1)],
    [Math.max(0, width - 1), Math.max(0, height - 1)],
    [Math.floor(width / 2), 0],
    [Math.floor(width / 2), Math.max(0, height - 1)],
    [0, Math.floor(height / 2)],
    [Math.max(0, width - 1), Math.floor(height / 2)],
  ];
  const rs: number[] = [];
  const gs: number[] = [];
  const bs: number[] = [];
  for (const [x, y] of coords) {
    const idx = (y * width + x) * 4;
    if (data[idx + 3] > 20) {
      rs.push(data[idx]);
      gs.push(data[idx + 1]);
      bs.push(data[idx + 2]);
    }
  }
  if (!rs.length) return [255, 255, 255];
  rs.sort((a, b) => a - b);
  gs.sort((a, b) => a - b);
  bs.sort((a, b) => a - b);
  const mid = Math.floor(rs.length / 2);
  return [rs[mid], gs[mid], bs[mid]];
}

/**
 * Smart on-device background cutout using border-seeded BFS flood-fill (so
 * interior highlights of the same color as the backdrop are preserved!) plus
 * feathered distance matte and edge halo decontamination.
 */
export function applySmartCutout(
  src: RgbaBuffer,
  opts: CutoutOptions,
): { output: RgbaBuffer; stats: CutoutStats } {
  const { width, height } = src;
  const outData = new Uint8ClampedArray(src.data);
  const seed = opts.seedColor ?? detectBorderBackdropColor(src);
  const tol = Math.max(4, Math.min(220, opts.tolerance));
  const feather = Math.max(0, Math.min(60, opts.feather));
  const softLimit = tol + feather;
  const totalPixels = width * height;
  const contiguous = opts.contiguousBorder !== false;

  const colorDist = (pixelIndex: number): number => {
    const i = pixelIndex * 4;
    const dr = src.data[i] - seed[0];
    const dg = src.data[i + 1] - seed[1];
    const db = src.data[i + 2] - seed[2];
    // Perceptually weighted Euclidean distance
    return Math.sqrt(0.30 * dr * dr + 0.59 * dg * dg + 0.11 * db * db) * 1.732;
  };

  // Build matte mask: 0 = fully background, 255 = fully foreground
  const alphaMask = new Uint8Array(totalPixels);
  alphaMask.fill(255);

  if (contiguous) {
    const visited = new Uint8Array(totalPixels);
    const queue = new Int32Array(totalPixels);
    let head = 0;
    let tail = 0;

    const tryEnqueue = (x: number, y: number) => {
      const p = y * width + x;
      if (visited[p]) return;
      const dist = colorDist(p);
      if (dist <= softLimit) {
        visited[p] = 1;
        queue[tail++] = p;
      }
    };

    for (let x = 0; x < width; x++) {
      tryEnqueue(x, 0);
      tryEnqueue(x, height - 1);
    }
    for (let y = 1; y < height - 1; y++) {
      tryEnqueue(0, y);
      tryEnqueue(width - 1, y);
    }

    while (head < tail) {
      const p = queue[head++];
      const dist = colorDist(p);
      if (dist <= tol) {
        alphaMask[p] = 0;
      } else if (feather > 0) {
        const t = (dist - tol) / feather;
        alphaMask[p] = clampByte(t * 255);
      } else {
        alphaMask[p] = 0;
      }

      // Only continue flood-fill through pixels strongly matching background
      if (dist <= tol + feather * 0.65) {
        const x = p % width;
        const y = (p - x) / width;
        if (x > 0) tryEnqueue(x - 1, y);
        if (x + 1 < width) tryEnqueue(x + 1, y);
        if (y > 0) tryEnqueue(x, y - 1);
        if (y + 1 < height) tryEnqueue(x, y + 1);
      }
    }
  } else {
    for (let p = 0; p < totalPixels; p++) {
      const dist = colorDist(p);
      if (dist <= tol) {
        alphaMask[p] = 0;
      } else if (feather > 0 && dist < softLimit) {
        alphaMask[p] = clampByte(((dist - tol) / feather) * 255);
      }
    }
  }

  let removedPixels = 0;
  for (let p = 0; p < totalPixels; p++) {
    let m = alphaMask[p];
    if (opts.invertMask) m = 255 - m;
    const i = p * 4;
    const nextAlpha = Math.round((src.data[i + 3] * m) / 255);
    outData[i + 3] = nextAlpha;
    if (nextAlpha < 128) removedPixels++;

    // Subtle color-spill edge decontamination on semi-transparent boundary pixels
    if (opts.decontaminateEdges !== false && nextAlpha > 0 && nextAlpha < 235) {
      const aNorm = nextAlpha / 255;
      outData[i] = clampByte((outData[i] - seed[0] * (1 - aNorm) * 0.45) / Math.max(0.35, aNorm + 0.35));
      outData[i + 1] = clampByte((outData[i + 1] - seed[1] * (1 - aNorm) * 0.45) / Math.max(0.35, aNorm + 0.35));
      outData[i + 2] = clampByte((outData[i + 2] - seed[2] * (1 - aNorm) * 0.45) / Math.max(0.35, aNorm + 0.35));
    }
  }

  return {
    output: { width, height, data: outData },
    stats: {
      removedPixels,
      totalPixels,
      removedPercent: totalPixels > 0 ? Math.round((removedPixels / totalPixels) * 1000) / 10 : 0,
      detectedSeed: seed,
    },
  };
}

/**
 * Pure pixel-level color grading, auto-enhance histogram stretch, 3x3 unsharp
 * sharpening, and radial vignette.
 */
export function applyColorGrade(src: RgbaBuffer, opts: ColorGradeOptions): RgbaBuffer {
  const { width, height } = src;
  const out = new Uint8ClampedArray(src.data);

  // Optional percentile auto-enhance stretch
  let minL = 0;
  let maxL = 255;
  if (opts.autoEnhance) {
    const hist = computeHistogram(src);
    const total = Math.max(1, width * height - hist.transparentPixels);
    const loTarget = total * 0.015;
    const hiTarget = total * 0.985;
    let acc = 0;
    for (let i = 0; i < 256; i++) {
      acc += hist.luma[i];
      if (acc >= loTarget) {
        minL = i;
        break;
      }
    }
    acc = 0;
    for (let i = 0; i < 256; i++) {
      acc += hist.luma[i];
      if (acc >= hiTarget) {
        maxL = i;
        break;
      }
    }
    if (maxL - minL < 24) {
      minL = 0;
      maxL = 255;
    }
  }

  const expMult = Math.pow(2, opts.exposure / 65);
  const contrastFactor = (259 * (opts.contrast * 2.55 + 255)) / (255 * (259 - opts.contrast * 2.55));
  const satMult = opts.grayscale ? 0 : 1 + opts.saturation / 100;
  const warmShift = opts.warmth * 0.55;
  const shadowBoost = opts.shadows * 0.8;
  const highlightAdjust = opts.highlights * 0.8;
  const vigStrength = Math.max(0, Math.min(1, opts.vignette / 100));
  const halfW = width / 2;
  const halfH = height / 2;
  const maxR = Math.sqrt(halfW * halfW + halfH * halfH) || 1;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      if (out[i + 3] === 0) continue;

      let r = out[i];
      let g = out[i + 1];
      let b = out[i + 2];

      if (opts.autoEnhance && maxL > minL) {
        const scale = 255 / (maxL - minL);
        r = (r - minL) * scale;
        g = (g - minL) * scale;
        b = (b - minL) * scale;
      }

      // Exposure
      r *= expMult;
      g *= expMult;
      b *= expMult;

      // Shadows & Highlights recovery
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      if (shadowBoost !== 0 && luma < 128) {
        const w = (128 - luma) / 128;
        const delta = shadowBoost * w * w;
        r += delta;
        g += delta;
        b += delta;
      }
      if (highlightAdjust !== 0 && luma > 128) {
        const w = (luma - 128) / 127;
        const delta = highlightAdjust * w * w;
        r += delta;
        g += delta;
        b += delta;
      }

      // Contrast
      r = contrastFactor * (r - 128) + 128;
      g = contrastFactor * (g - 128) + 128;
      b = contrastFactor * (b - 128) + 128;

      // Warmth
      r += warmShift;
      b -= warmShift * 0.85;

      // Saturation / Monochrome
      const gray = 0.299 * r + 0.587 * g + 0.114 * b;
      r = gray + (r - gray) * satMult;
      g = gray + (g - gray) * satMult;
      b = gray + (b - gray) * satMult;

      // Vignette
      if (vigStrength > 0) {
        const dx = x - halfW;
        const dy = y - halfH;
        const distNorm = Math.sqrt(dx * dx + dy * dy) / maxR;
        const factor = Math.max(0.25, 1 - vigStrength * 0.65 * distNorm * distNorm);
        r *= factor;
        g *= factor;
        b *= factor;
      }

      out[i] = clampByte(r);
      out[i + 1] = clampByte(g);
      out[i + 2] = clampByte(b);
    }
  }

  // Optional 3x3 unsharp-mask convolution kernel
  if (opts.sharpness > 0 && width >= 3 && height >= 3) {
    const amount = Math.min(1.5, (opts.sharpness / 100) * 1.1);
    const snap = new Uint8ClampedArray(out);
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const idx = (y * width + x) * 4;
        if (snap[idx + 3] === 0) continue;
        for (let c = 0; c < 3; c++) {
          const center = snap[idx + c];
          const avg =
            (snap[idx - 4 + c] +
              snap[idx + 4 + c] +
              snap[idx - width * 4 + c] +
              snap[idx + width * 4 + c]) *
            0.25;
          out[idx + c] = clampByte(center + (center - avg) * amount);
        }
      }
    }
  }

  return { width, height, data: out };
}

/**
 * Permanently pixelate / redact a rectangular region (e.g. face, badge, email).
 */
export function applyPrivacyPixelate(src: RgbaBuffer, rect: PixelateRect): RgbaBuffer {
  const { width, height } = src;
  const out = new Uint8ClampedArray(src.data);
  const startX = Math.max(0, Math.floor((rect.xPct / 100) * width));
  const startY = Math.max(0, Math.floor((rect.yPct / 100) * height));
  const endX = Math.min(width, Math.ceil(((rect.xPct + rect.wPct) / 100) * width));
  const endY = Math.min(height, Math.ceil(((rect.yPct + rect.hPct) / 100) * height));
  const step = Math.max(4, Math.min(48, Math.round(rect.blockSize)));

  for (let by = startY; by < endY; by += step) {
    for (let bx = startX; bx < endX; bx += step) {
      let rSum = 0;
      let gSum = 0;
      let bSum = 0;
      let aSum = 0;
      let count = 0;
      const yLim = Math.min(endY, by + step);
      const xLim = Math.min(endX, bx + step);
      for (let y = by; y < yLim; y++) {
        for (let x = bx; x < xLim; x++) {
          const idx = (y * width + x) * 4;
          rSum += out[idx];
          gSum += out[idx + 1];
          bSum += out[idx + 2];
          aSum += out[idx + 3];
          count++;
        }
      }
      if (!count) continue;
      const rAvg = Math.round(rSum / count);
      const gAvg = Math.round(gSum / count);
      const bAvg = Math.round(bSum / count);
      const aAvg = Math.round(aSum / count);
      for (let y = by; y < yLim; y++) {
        for (let x = bx; x < xLim; x++) {
          const idx = (y * width + x) * 4;
          out[idx] = rAvg;
          out[idx + 1] = gAvg;
          out[idx + 2] = bAvg;
          out[idx + 3] = aAvg;
        }
      }
    }
  }

  return { width, height, data: out };
}

/**
 * Deterministic K-Means dominant palette extractor with WCAG contrast checks.
 */
export function extractDominantPalette(buf: RgbaBuffer, count = 6): PaletteSwatch[] {
  const k = Math.max(2, Math.min(10, count));
  const { width, height, data } = buf;
  const totalPixels = width * height;
  const stride = Math.max(1, Math.floor(totalPixels / 3500));
  const samples: Array<[number, number, number]> = [];

  for (let p = 0; p < totalPixels; p += stride) {
    const i = p * 4;
    if (data[i + 3] < 128) continue;
    samples.push([data[i], data[i + 1], data[i + 2]]);
  }
  if (!samples.length) return [];

  // Deterministic evenly spaced initialization across sorted luma samples
  const sorted = [...samples].sort((a, b) => a[0] + a[1] + a[2] - (b[0] + b[1] + b[2]));
  const centroids: Array<[number, number, number]> = [];
  for (let c = 0; c < k; c++) {
    const idx = Math.min(sorted.length - 1, Math.floor(((c + 0.5) / k) * sorted.length));
    centroids.push([...sorted[idx]]);
  }

  const assignments = new Int32Array(samples.length);
  for (let iter = 0; iter < 10; iter++) {
    for (let s = 0; s < samples.length; s++) {
      const [sr, sg, sb] = samples[s];
      let bestC = 0;
      let bestDist = Infinity;
      for (let c = 0; c < centroids.length; c++) {
        const dr = sr - centroids[c][0];
        const dg = sg - centroids[c][1];
        const db = sb - centroids[c][2];
        const d2 = dr * dr + dg * dg + db * db;
        if (d2 < bestDist) {
          bestDist = d2;
          bestC = c;
        }
      }
      assignments[s] = bestC;
    }

    const sums = Array.from({ length: centroids.length }, () => [0, 0, 0, 0]);
    for (let s = 0; s < samples.length; s++) {
      const c = assignments[s];
      sums[c][0] += samples[s][0];
      sums[c][1] += samples[s][1];
      sums[c][2] += samples[s][2];
      sums[c][3] += 1;
    }
    for (let c = 0; c < centroids.length; c++) {
      if (sums[c][3] > 0) {
        centroids[c] = [
          Math.round(sums[c][0] / sums[c][3]),
          Math.round(sums[c][1] / sums[c][3]),
          Math.round(sums[c][2] / sums[c][3]),
        ];
      }
    }
  }

  const counts = new Array<number>(centroids.length).fill(0);
  for (let s = 0; s < samples.length; s++) counts[assignments[s]]++;

  // Deduplicate near-identical hex colors
  const merged = new Map<string, { rgb: [number, number, number]; count: number }>();
  centroids.forEach((rgb, idx) => {
    if (counts[idx] <= 0) return;
    const hex = rgbToHex(rgb[0], rgb[1], rgb[2]);
    const prev = merged.get(hex);
    if (prev) prev.count += counts[idx];
    else merged.set(hex, { rgb, count: counts[idx] });
  });

  const swatches: PaletteSwatch[] = [];
  for (const [hex, entry] of merged.entries()) {
    const cWhite = contrastRatio(entry.rgb, [255, 255, 255]);
    const cDark = contrastRatio(entry.rgb, [6, 12, 26]);
    swatches.push({
      hex,
      rgb: entry.rgb,
      hsl: rgbToHsl(entry.rgb[0], entry.rgb[1], entry.rgb[2]),
      sharePercent: Math.round((entry.count / samples.length) * 1000) / 10,
      contrastOnWhite: cWhite,
      contrastOnDark: cDark,
      wcagOnWhite: wcagGrade(cWhite),
      wcagOnDark: wcagGrade(cDark),
    });
  }

  return swatches.sort((a, b) => b.sharePercent - a.sharePercent);
}

function bytesIncludeAscii(bytes: Uint8Array, needle: string, maxScan = 131072): boolean {
  const limit = Math.min(bytes.length, maxScan);
  const target = Array.from(needle, (ch) => ch.charCodeAt(0));
  const m = target.length;
  for (let i = 0; i <= limit - m; i++) {
    let ok = true;
    for (let j = 0; j < m; j++) {
      if (bytes[i + j] !== target[j]) {
        ok = false;
        break;
      }
    }
    if (ok) return true;
  }
  return false;
}

/**
 * Pure binary header & metadata inspector for PNG, JPEG, WebP, and GIF images.
 * Detects EXIF blocks, GPS hints, PNG text chunks, and embedded ICC profiles.
 */
export function inspectImageBinary(bytes: Uint8Array, fileName = 'image.png'): ImageBinaryInspection {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let format: ImageBinaryInspection['format'] = 'unknown';
  let width = 0;
  let height = 0;
  let hasExif = false;
  let hasGpsTag = false;
  let hasTextMetadata = false;
  let hasIccProfile = false;
  const findings: string[] = [];

  if (
    bytes.length >= 24 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    format = 'png';
    width = view.getUint32(16, false);
    height = view.getUint32(20, false);

    // Walk PNG chunks cleanly, skipping compressed IDAT image payloads
    let pos = 8;
    while (pos + 12 <= bytes.length) {
      const chunkLen = view.getUint32(pos, false);
      const chunkType = String.fromCharCode(
        bytes[pos + 4],
        bytes[pos + 5],
        bytes[pos + 6],
        bytes[pos + 7],
      );
      const dataStart = pos + 8;
      const dataEnd = Math.min(bytes.length, dataStart + chunkLen);
      if (chunkType === 'eXIf') {
        hasExif = true;
        if (bytesIncludeAscii(bytes.subarray(dataStart, dataEnd), 'GPS', chunkLen)) {
          hasGpsTag = true;
        }
      } else if (chunkType === 'tEXt' || chunkType === 'iTXt' || chunkType === 'zTXt') {
        hasTextMetadata = true;
        if (bytesIncludeAscii(bytes.subarray(dataStart, dataEnd), 'GPS', chunkLen)) {
          hasGpsTag = true;
        }
      } else if (chunkType === 'iCCP') {
        hasIccProfile = true;
      } else if (chunkType === 'IEND') {
        break;
      }
      const nextPos = pos + 12 + chunkLen;
      if (nextPos <= pos || nextPos > bytes.length) break;
      pos = nextPos;
    }
  } else if (bytes.length >= 12 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    format = 'jpeg';
    let pos = 2;
    while (pos + 4 <= bytes.length) {
      if (bytes[pos] !== 0xff) {
        pos++;
        continue;
      }
      const marker = bytes[pos + 1];
      if (marker === 0xd9 || marker === 0xda) break;
      if ((marker >= 0xd0 && marker <= 0xd8) || marker === 0x01) {
        pos += 2;
        continue;
      }
      const segLen = view.getUint16(pos + 2, false);
      const segStart = pos + 4;
      const segEnd = Math.min(bytes.length, pos + 2 + segLen);
      const segSlice = bytes.subarray(segStart, segEnd);

      if (marker === 0xe1) {
        if (bytesIncludeAscii(segSlice, 'Exif\u0000\u0000', segSlice.length)) hasExif = true;
        if (bytesIncludeAscii(segSlice, 'GPS', segSlice.length)) hasGpsTag = true;
        if (bytesIncludeAscii(segSlice, 'http://ns.adobe.com/xap', segSlice.length)) hasTextMetadata = true;
      } else if (marker === 0xe2) {
        if (bytesIncludeAscii(segSlice, 'ICC_PROFILE', segSlice.length)) hasIccProfile = true;
      } else if (marker === 0xed) {
        if (bytesIncludeAscii(segSlice, 'Photoshop', segSlice.length)) hasTextMetadata = true;
      } else if ((marker === 0xc0 || marker === 0xc1 || marker === 0xc2 || marker === 0xc3) && pos + 9 < bytes.length) {
        height = view.getUint16(pos + 5, false);
        width = view.getUint16(pos + 7, false);
      }
      pos += 2 + Math.max(2, segLen);
    }
  } else if (
    bytes.length >= 16 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    format = 'webp';
    hasExif = bytesIncludeAscii(bytes, 'EXIF');
    hasIccProfile = bytesIncludeAscii(bytes, 'ICCP');
    hasTextMetadata = bytesIncludeAscii(bytes, 'XMP ');
    if (bytes.length >= 30 && bytes[12] === 0x56 && bytes[13] === 0x50 && bytes[14] === 0x38 && bytes[15] === 0x58) {
      width = 1 + (bytes[24] | (bytes[25] << 8) | (bytes[26] << 16));
      height = 1 + (bytes[27] | (bytes[28] << 8) | (bytes[29] << 16));
    }
  } else if (bytes.length >= 10 && bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46) {
    format = 'gif';
    width = view.getUint16(6, true);
    height = view.getUint16(8, true);
  }

  if (hasExif) findings.push('EXIF camera/device header detected');
  if (hasGpsTag) findings.push('GPS location signature detected');
  if (hasTextMetadata) findings.push('Embedded text / XMP authoring metadata detected');
  if (hasIccProfile) findings.push('Embedded ICC color profile present');
  if (!findings.length) findings.push('Clean — no private EXIF, GPS, or authoring tags found');

  return {
    fileName,
    format,
    sizeBytes: bytes.byteLength,
    width,
    height,
    megapixels: width && height ? Math.round(((width * height) / 1_000_000) * 100) / 100 : 0,
    aspectRatioLabel: formatAspectRatio(width, height),
    hasExif,
    hasGpsTag,
    hasTextMetadata,
    hasIccProfile,
    metadataFindings: findings,
  };
}

/**
 * Generates a deterministic studio product buffer (clean cobalt ceramic bottle
 * centered on a soft studio alabaster backdrop) for testing & instant demos.
 */
export function createSyntheticProductBuffer(width = 360, height = 260): RgbaBuffer {
  const data = new Uint8ClampedArray(width * height * 4);
  const cx = width / 2;
  const cy = height / 2 + 12;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      // Soft off-white studio backdrop
      let r = 244;
      let g = 247;
      let b = 252;

      const dx = x - cx;
      const dy = y - cy;

      // Bottle body (rounded vertical silhouette)
      const inBody = Math.abs(dx) <= width * 0.16 && dy >= -height * 0.24 && dy <= height * 0.34;
      // Bottle neck & gold cap
      const inNeck = Math.abs(dx) <= width * 0.065 && dy >= -height * 0.37 && dy < -height * 0.24;
      const inCap = Math.abs(dx) <= width * 0.075 && dy >= -height * 0.44 && dy < -height * 0.37;
      // Subtle specular badge in center
      const inLabel = Math.abs(dx) <= width * 0.11 && dy >= -height * 0.06 && dy <= height * 0.14;

      if (inCap) {
        r = 217;
        g = 169;
        b = 76;
      } else if (inNeck) {
        r = 28;
        g = 63;
        b = 148;
      } else if (inBody) {
        // Cylindrical shading across cobalt vessel
        const shade = 1 - Math.abs(dx / (width * 0.16)) * 0.35;
        const spec = Math.exp(-Math.pow((dx + width * 0.055) / (width * 0.03), 2)) * 55;
        r = clampByte(24 * shade + spec);
        g = clampByte(78 * shade + spec);
        b = clampByte(208 * shade + spec * 0.9);
        if (inLabel) {
          r = 248;
          g = 250;
          b = 252;
        }
      }

      data[idx] = r;
      data[idx + 1] = g;
      data[idx + 2] = b;
      data[idx + 3] = 255;
    }
  }

  return { width, height, data };
}

/**
 * Generates a rich coastal sunset landscape buffer for color grading & palette demos.
 */
export function createSyntheticLandscapeBuffer(width = 400, height = 260): RgbaBuffer {
  const data = new Uint8ClampedArray(width * height * 4);
  const horizon = Math.floor(height * 0.58);
  const sunX = width * 0.68;
  const sunY = height * 0.36;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      let r = 0;
      let g = 0;
      let b = 0;

      if (y < horizon) {
        const t = y / horizon;
        r = clampByte(22 + t * 220);
        g = clampByte(44 + t * 102);
        b = clampByte(108 + (1 - t) * 58);

        // Glowing sun disc
        const dSun = Math.hypot(x - sunX, y - sunY);
        if (dSun < 28) {
          r = 255;
          g = 228;
          b = 146;
        } else if (dSun < 72) {
          const glow = Math.max(0, 1 - (dSun - 28) / 44) * 0.45;
          r = clampByte(r + 255 * glow);
          g = clampByte(g + 185 * glow);
          b = clampByte(b + 80 * glow);
        }

        // Layered mountain silhouette
        const ridge1 = horizon - 26 - Math.sin(x * 0.022) * 18 - Math.cos(x * 0.047) * 10;
        const ridge2 = horizon - 12 - Math.sin(x * 0.035 + 1.4) * 11;
        if (y >= ridge1) {
          r = 34;
          g = 46;
          b = 84;
        }
        if (y >= ridge2) {
          r = 16;
          g = 28;
          b = 54;
        }
      } else {
        // Deep ocean with warm sun reflection
        const t = (y - horizon) / Math.max(1, height - horizon);
        r = clampByte(18 + (1 - t) * 48);
        g = clampByte(48 + (1 - t) * 34);
        b = clampByte(96 + (1 - t) * 28);
        const shimmer = Math.exp(-Math.pow((x - sunX) / (18 + t * 42), 2));
        if (shimmer > 0.18 && (y + Math.floor(Math.sin(x * 0.25) * 2)) % 3 !== 0) {
          r = clampByte(r + shimmer * 195);
          g = clampByte(g + shimmer * 135);
          b = clampByte(b + shimmer * 55);
        }
      }

      data[idx] = r;
      data[idx + 1] = g;
      data[idx + 2] = b;
      data[idx + 3] = 255;
    }
  }

  return { width, height, data };
}
