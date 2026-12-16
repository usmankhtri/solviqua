/**
 * Solviqua Giant Studio #2 — All-in-One Photo & AI Image Studio (Browser Bundle).
 *
 * Bundled automatically to `static/studios/photo_image_studio.js` and mounted
 * lazily by both FastAPI SSR (`templates/tool.html`) and preview `StudioShell`.
 * Runs 100% locally in browser memory with zero external uploads or watermarks.
 */

import {
  applyColorGrade,
  applyPrivacyPixelate,
  applySmartCutout,
  computeAspectCropRect,
  computeHistogram,
  createSyntheticLandscapeBuffer,
  createSyntheticProductBuffer,
  detectBorderBackdropColor,
  extractDominantPalette,
  formatBytes,
  hexToRgb,
  inspectImageBinary,
  rgbToHex,
  type ColorGradeOptions,
  type ImageBinaryInspection,
  type PaletteSwatch,
  type RgbaBuffer,
} from '../lib/photoStudioCore';

interface StudioMountContext {
  slug?: string;
  activeTab: string;
  onTabChange?: (tabId: string) => void;
  registerLoadSample?: (fn: () => Promise<void>) => void;
}

interface StudioMountHandle {
  setTab: (tabId: string) => void;
  loadSample: () => Promise<void>;
  destroy: () => void;
}

interface LoadedPhoto {
  id: string;
  name: string;
  mime: string;
  bytes: Uint8Array;
  width: number;
  height: number;
  previewUrl: string;
  inspection: ImageBinaryInspection;
  rgba: RgbaBuffer;
}

interface OutputResult {
  summary: string;
  detail?: string;
  bytes?: Uint8Array;
  fileName?: string;
  mime?: string;
  previewUrl?: string;
  isTransparentPreview?: boolean;
  metrics?: Array<[string, string]>;
  extraDownloads?: Array<{ label: string; bytes: Uint8Array; fileName: string; mime: string }>;
  swatches?: PaletteSwatch[];
  copyText?: { label: string; content: string };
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

function triggerDownload(bytes: Uint8Array, fileName: string, mime: string) {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function canvasToBytes(canvas: HTMLCanvasElement, mime: string, quality?: number): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      async (blob) => {
        if (!blob) {
          reject(new Error(`Unable to encode image as ${mime}.`));
          return;
        }
        resolve(new Uint8Array(await blob.arrayBuffer()));
      },
      mime,
      quality,
    );
  });
}

function bufferToCanvas(buf: RgbaBuffer): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = buf.width;
  c.height = buf.height;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context is unavailable in this browser.');
  const imgData = new ImageData(new Uint8ClampedArray(buf.data), buf.width, buf.height);
  ctx.putImageData(imgData, 0, 0);
  return c;
}

async function decodeImageBytes(bytes: Uint8Array, fileName: string, mimeHint = 'image/png'): Promise<LoadedPhoto> {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy], { type: mimeHint || 'image/png' });
  const url = URL.createObjectURL(blob);

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const i = new Image();
    i.onload = () => resolve(i);
    i.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error(`"${fileName}" could not be decoded as an image. Try PNG, JPEG, WebP, or GIF.`));
    };
    i.src = url;
  });

  const maxDim = 2400;
  let w = img.naturalWidth || img.width || 1;
  let h = img.naturalHeight || img.height || 1;
  if (w > maxDim || h > maxDim) {
    const ratio = Math.min(maxDim / w, maxDim / h);
    w = Math.max(1, Math.round(w * ratio));
    h = Math.max(1, Math.round(h * ratio));
  }

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas 2D context is unavailable.');
  ctx.drawImage(img, 0, 0, w, h);
  const imgData = ctx.getImageData(0, 0, w, h);
  const inspection = inspectImageBinary(bytes, fileName);
  if (!inspection.width || !inspection.height) {
    inspection.width = w;
    inspection.height = h;
    inspection.megapixels = Math.round(((w * h) / 1_000_000) * 100) / 100;
  }

  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: fileName,
    mime: mimeHint || (inspection.format === 'jpeg' ? 'image/jpeg' : inspection.format === 'webp' ? 'image/webp' : 'image/png'),
    bytes,
    width: w,
    height: h,
    previewUrl: url,
    inspection,
    rgba: { width: w, height: h, data: new Uint8ClampedArray(imgData.data) },
  };
}

function drawHistogramCanvas(buf: RgbaBuffer): HTMLCanvasElement {
  const hist = computeHistogram(buf);
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 76;
  c.className = 'w-full h-20 rounded-lg border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.18)] bg-[#060C1A]';
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  ctx.fillStyle = '#060C1A';
  ctx.fillRect(0, 0, 256, 76);

  const drawCurve = (bins: Uint32Array, color: string) => {
    ctx.fillStyle = color;
    for (let x = 0; x < 256; x++) {
      const h = Math.min(72, Math.round((bins[x] / Math.max(1, hist.maxBin)) * 68));
      if (h > 0) ctx.fillRect(x, 76 - h, 1, h);
    }
  };
  drawCurve(hist.r, 'rgba(248, 113, 113, 0.36)');
  drawCurve(hist.g, 'rgba(52, 211, 153, 0.34)');
  drawCurve(hist.b, 'rgba(96, 165, 250, 0.42)');
  drawCurve(hist.luma, 'rgba(248, 250, 252, 0.48)');
  return c;
}

const CHECKER_STYLE =
  'background-image: linear-gradient(45deg, rgba(148,163,184,0.22) 25%, transparent 25%), linear-gradient(-45deg, rgba(148,163,184,0.22) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(148,163,184,0.22) 75%), linear-gradient(-45deg, transparent 75%, rgba(148,163,184,0.22) 75%); background-size: 16px 16px; background-position: 0 0, 0 8px, 8px -8px, -8px 0px;';

const LOOK_PRESETS: Record<string, { label: string; opts: ColorGradeOptions }> = {
  natural: {
    label: 'Natural',
    opts: { exposure: 0, contrast: 0, saturation: 0, warmth: 0, highlights: 0, shadows: 0, sharpness: 0, vignette: 0 },
  },
  auto: {
    label: 'Auto Enhance',
    opts: { exposure: 4, contrast: 12, saturation: 14, warmth: 4, highlights: -6, shadows: 14, sharpness: 18, vignette: 0, autoEnhance: true },
  },
  studio: {
    label: 'Crisp Studio',
    opts: { exposure: 8, contrast: 18, saturation: 10, warmth: -4, highlights: -4, shadows: 10, sharpness: 30, vignette: 10 },
  },
  warm_film: {
    label: 'Warm Film',
    opts: { exposure: 4, contrast: 14, saturation: 16, warmth: 26, highlights: -10, shadows: 12, sharpness: 10, vignette: 24 },
  },
  mono: {
    label: 'High-Contrast Mono',
    opts: { exposure: 2, contrast: 32, saturation: -100, warmth: 0, highlights: 4, shadows: -6, sharpness: 22, vignette: 20, grayscale: true },
  },
  nordic: {
    label: 'Nordic Cool',
    opts: { exposure: 6, contrast: 12, saturation: -12, warmth: -22, highlights: 0, shadows: 8, sharpness: 16, vignette: 14 },
  },
  golden: {
    label: 'Golden Hour',
    opts: { exposure: 8, contrast: 10, saturation: 24, warmth: 34, highlights: -8, shadows: 16, sharpness: 8, vignette: 18 },
  },
};

function mountPhotoImageStudio(container: HTMLElement, ctx: StudioMountContext): StudioMountHandle {
  let activeTab = ctx.activeTab || 'crop_resize';
  let photos: LoadedPhoto[] = [];
  let activeIndex = 0;
  let preset: 'balanced' | 'compact' | 'archival' = 'balanced';
  let detailedOpen = false;
  try {
    detailedOpen = localStorage.getItem('solviqua_detailed_open') === 'open';
  } catch {
    // Ignore restricted storage
  }

  // Tab 1: Crop, Resize & Transform
  let aspectKey: 'original' | '1:1' | '16:9' | '4:3' | '9:16' | '3:2' = 'original';
  let targetWidth = 0;
  let targetHeight = 0;
  let lockAspect = true;
  let rotateDeg = 0;
  let flipH = false;
  let flipV = false;

  // Tab 2: Smart Background Cutout
  let cutoutTolerance = 36;
  let cutoutFeather = 12;
  let cutoutContiguous = true;
  let cutoutInvert = false;
  let cutoutCustomSeed: [number, number, number] | null = null;
  let cutoutBackdrop: 'transparent' | 'white' | 'navy' | 'gradient' | 'custom' = 'transparent';
  let cutoutCustomHex = '#EEF2FF';

  // Tab 3: Filters, Tone & Color Grade
  let activeLook = 'studio';
  let grade: ColorGradeOptions = { ...LOOK_PRESETS.studio.opts };

  // Tab 4: Text, Watermark, Blur & Frame
  let overlayText = 'SOLVIQUA STUDIO';
  let overlayPosition: 'bottom-right' | 'bottom-center' | 'top-left' | 'center' = 'bottom-right';
  let overlayOpacity = 0.85;
  let overlayColor = '#FFFFFF';
  let tiledWatermark = false;
  let addStudioFrame = false;
  let frameBgHex = '#0F1D32';
  let enablePrivacyBlur = false;
  let blurX = 32;
  let blurY = 36;
  let blurW = 36;
  let blurH = 22;
  let blurBlock = 16;

  // Tab 5: Compress (Target KB) & Convert
  let exportFormat: 'image/webp' | 'image/png' | 'image/jpeg' | 'favicon_pack' = 'image/webp';
  let exportQuality = 84;
  let targetKb = 0; // 0 = manual quality

  // Tab 6: Palette
  let paletteCount = 6;
  let livePalette: PaletteSwatch[] = [];

  // Shared options & output
  let outputPrefix = 'solviqua-photo';
  let busy = false;
  let errorMsg = '';
  let lastOutput: OutputResult | null = null;

  const activePhoto = (): LoadedPhoto | null => photos[activeIndex] || photos[0] || null;

  const safePrefix = () =>
    (outputPrefix || 'solviqua-photo')
      .trim()
      .replace(/[^a-zA-Z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'solviqua-photo';

  const syncDimensionsFromActive = () => {
    const p = activePhoto();
    if (!p) {
      targetWidth = 0;
      targetHeight = 0;
      livePalette = [];
      return;
    }
    targetWidth = p.width;
    targetHeight = p.height;
    cutoutCustomSeed = null;
    livePalette = extractDominantPalette(p.rgba, paletteCount);
  };

  const applyPreset = (id: 'balanced' | 'compact' | 'archival') => {
    preset = id;
    if (id === 'compact') {
      exportFormat = 'image/webp';
      exportQuality = 72;
      targetKb = 45;
    } else if (id === 'archival') {
      exportFormat = 'image/png';
      exportQuality = 98;
      targetKb = 0;
    } else {
      exportFormat = 'image/webp';
      exportQuality = 84;
      targetKb = 0;
    }
    render();
  };

  const loadSample = async () => {
    busy = true;
    errorMsg = '';
    render();
    try {
      const prodBuf = createSyntheticProductBuffer(720, 520);
      const landBuf = createSyntheticLandscapeBuffer(800, 520);
      const prodBytes = await canvasToBytes(bufferToCanvas(prodBuf), 'image/png');
      const landBytes = await canvasToBytes(bufferToCanvas(landBuf), 'image/png');
      for (const p of photos) URL.revokeObjectURL(p.previewUrl);
      const loaded1 = await decodeImageBytes(prodBytes, 'ceramic-product-sample.png', 'image/png');
      const loaded2 = await decodeImageBytes(landBytes, 'coastal-sunset-sample.png', 'image/png');
      photos = [loaded1, loaded2];
      activeIndex = 0;
      syncDimensionsFromActive();
      lastOutput = null;
    } catch (err) {
      errorMsg = err instanceof Error ? err.message : 'Unable to generate sample photos.';
    } finally {
      busy = false;
      render();
    }
  };

  const ingestFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (!files.length) return;
    busy = true;
    errorMsg = '';
    render();
    try {
      for (const file of files) {
        if (file.size > 40 * 1024 * 1024) {
          throw new Error(`"${file.name}" exceeds the 40 MB browser workspace limit.`);
        }
        const bytes = new Uint8Array(await file.arrayBuffer());
        const loaded = await decodeImageBytes(bytes, file.name, file.type || 'image/png');
        photos.push(loaded);
      }
      activeIndex = photos.length - 1;
      syncDimensionsFromActive();
    } catch (err) {
      errorMsg = err instanceof Error ? err.message : 'Unable to load the selected image.';
    } finally {
      busy = false;
      render();
    }
  };

  const aspectNumber = (): number | null => {
    if (aspectKey === '1:1') return 1;
    if (aspectKey === '16:9') return 16 / 9;
    if (aspectKey === '4:3') return 4 / 3;
    if (aspectKey === '9:16') return 9 / 16;
    if (aspectKey === '3:2') return 3 / 2;
    return null;
  };

  const setOutput = (res: OutputResult) => {
    if (lastOutput?.previewUrl) URL.revokeObjectURL(lastOutput.previewUrl);
    lastOutput = res;
  };

  const makePreviewUrl = (bytes: Uint8Array, mime: string) => {
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    return URL.createObjectURL(new Blob([copy], { type: mime }));
  };

  const runAction = async () => {
    const current = activePhoto();
    if (!current) {
      errorMsg = 'Drop an image above or click Load Sample Photos to begin.';
      render();
      return;
    }

    busy = true;
    errorMsg = '';
    render();

    try {
      if (activeTab === 'crop_resize') {
        const srcCanvas = bufferToCanvas(current.rgba);
        const crop = computeAspectCropRect(current.width, current.height, aspectNumber());
        const swapped = rotateDeg % 180 !== 0;
        const outW = Math.max(16, Math.min(4096, targetWidth > 0 ? targetWidth : crop.width));
        const outH = Math.max(16, Math.min(4096, targetHeight > 0 ? targetHeight : crop.height));
        const canvas = document.createElement('canvas');
        canvas.width = swapped ? outH : outW;
        canvas.height = swapped ? outW : outH;
        const c2d = canvas.getContext('2d');
        if (!c2d) throw new Error('Canvas 2D unavailable.');
        c2d.imageSmoothingEnabled = true;
        c2d.imageSmoothingQuality = 'high';
        c2d.save();
        c2d.translate(canvas.width / 2, canvas.height / 2);
        c2d.rotate((rotateDeg * Math.PI) / 180);
        c2d.scale(flipH ? -1 : 1, flipV ? -1 : 1);
        c2d.drawImage(srcCanvas, crop.x, crop.y, crop.width, crop.height, -outW / 2, -outH / 2, outW, outH);
        c2d.restore();

        const mime = preset === 'compact' ? 'image/webp' : 'image/png';
        const ext = mime === 'image/webp' ? 'webp' : 'png';
        const bytes = await canvasToBytes(canvas, mime, preset === 'compact' ? 0.85 : undefined);
        setOutput({
          summary: `Exported transformed image (${canvas.width} × ${canvas.height} px).`,
          bytes,
          fileName: `${safePrefix()}-resized.${ext}`,
          mime,
          previewUrl: makePreviewUrl(bytes, mime),
          metrics: [
            ['Dimensions', `${canvas.width} × ${canvas.height} px`],
            ['Rotation / Flip', `${rotateDeg}°${flipH ? ' · Flip H' : ''}${flipV ? ' · Flip V' : ''}`],
            ['Output Size', formatBytes(bytes.byteLength)],
          ],
        });
      } else if (activeTab === 'cutout') {
        const { output, stats } = applySmartCutout(current.rgba, {
          tolerance: cutoutTolerance,
          feather: cutoutFeather,
          seedColor: cutoutCustomSeed ?? undefined,
          invertMask: cutoutInvert,
          contiguousBorder: cutoutContiguous,
          decontaminateEdges: true,
        });
        const fgCanvas = bufferToCanvas(output);
        const outCanvas = document.createElement('canvas');
        outCanvas.width = output.width;
        outCanvas.height = output.height;
        const c2d = outCanvas.getContext('2d');
        if (!c2d) throw new Error('Canvas 2D unavailable.');

        if (cutoutBackdrop === 'white') {
          c2d.fillStyle = '#FFFFFF';
          c2d.fillRect(0, 0, outCanvas.width, outCanvas.height);
        } else if (cutoutBackdrop === 'navy') {
          c2d.fillStyle = '#060C1A';
          c2d.fillRect(0, 0, outCanvas.width, outCanvas.height);
        } else if (cutoutBackdrop === 'gradient') {
          const grad = c2d.createLinearGradient(0, 0, outCanvas.width, outCanvas.height);
          grad.addColorStop(0, '#0F1D32');
          grad.addColorStop(1, '#1E3A8A');
          c2d.fillStyle = grad;
          c2d.fillRect(0, 0, outCanvas.width, outCanvas.height);
        } else if (cutoutBackdrop === 'custom') {
          c2d.fillStyle = cutoutCustomHex;
          c2d.fillRect(0, 0, outCanvas.width, outCanvas.height);
        }
        c2d.drawImage(fgCanvas, 0, 0);

        const bytes = await canvasToBytes(outCanvas, 'image/png');
        const seedHex = rgbToHex(stats.detectedSeed[0], stats.detectedSeed[1], stats.detectedSeed[2]);
        setOutput({
          summary: `Removed ${stats.removedPercent}% background area${cutoutBackdrop === 'transparent' ? ' into a clean transparent PNG' : ` and applied ${cutoutBackdrop} backdrop`}.`,
          detail: `Sampled backdrop color ${seedHex} with tolerance ${cutoutTolerance} and feather ${cutoutFeather}.`,
          bytes,
          fileName: `${safePrefix()}-cutout.png`,
          mime: 'image/png',
          previewUrl: makePreviewUrl(bytes, 'image/png'),
          isTransparentPreview: cutoutBackdrop === 'transparent',
          metrics: [
            ['Background Removed', `${stats.removedPercent}%`],
            ['Backdrop Key', seedHex],
            ['Output Size', formatBytes(bytes.byteLength)],
          ],
        });
      } else if (activeTab === 'color_filters') {
        const graded = applyColorGrade(current.rgba, grade);
        const canvas = bufferToCanvas(graded);
        const mime = preset === 'compact' ? 'image/webp' : 'image/png';
        const ext = mime === 'image/webp' ? 'webp' : 'png';
        const bytes = await canvasToBytes(canvas, mime, preset === 'compact' ? 0.86 : undefined);
        const hist = computeHistogram(graded);
        setOutput({
          summary: `Applied color grade (${LOOK_PRESETS[activeLook]?.label || 'Custom'}) to "${current.name}".`,
          bytes,
          fileName: `${safePrefix()}-graded.${ext}`,
          mime,
          previewUrl: makePreviewUrl(bytes, mime),
          metrics: [
            ['Avg Brightness', `${hist.avgBrightness}%`],
            ['Sharpness / Vignette', `${grade.sharpness}% / ${grade.vignette}%`],
            ['Output Size', formatBytes(bytes.byteLength)],
          ],
        });
      } else if (activeTab === 'retouch_text') {
        let working = current.rgba;
        if (enablePrivacyBlur) {
          working = applyPrivacyPixelate(working, {
            xPct: blurX,
            yPct: blurY,
            wPct: blurW,
            hPct: blurH,
            blockSize: blurBlock,
          });
        }
        const srcCanvas = bufferToCanvas(working);
        const pad = addStudioFrame ? Math.round(Math.min(working.width, working.height) * 0.09) : 0;
        const canvas = document.createElement('canvas');
        canvas.width = working.width + pad * 2;
        canvas.height = working.height + pad * 2;
        const c2d = canvas.getContext('2d');
        if (!c2d) throw new Error('Canvas 2D unavailable.');

        if (addStudioFrame) {
          const [fr, fg, fb] = hexToRgb(frameBgHex);
          const grad = c2d.createLinearGradient(0, 0, canvas.width, canvas.height);
          grad.addColorStop(0, `rgb(${fr}, ${fg}, ${fb})`);
          grad.addColorStop(1, `rgb(${Math.max(0, fr - 18)}, ${Math.max(0, fg - 18)}, ${Math.max(0, fb - 12)})`);
          c2d.fillStyle = grad;
          c2d.fillRect(0, 0, canvas.width, canvas.height);

          c2d.save();
          c2d.shadowColor = 'rgba(0, 0, 0, 0.45)';
          c2d.shadowBlur = 28;
          c2d.shadowOffsetY = 12;
          const r = 18;
          c2d.beginPath();
          c2d.roundRect(pad, pad, working.width, working.height, r);
          c2d.fillStyle = '#FFFFFF';
          c2d.fill();
          c2d.restore();

          c2d.save();
          c2d.beginPath();
          c2d.roundRect(pad, pad, working.width, working.height, r);
          c2d.clip();
          c2d.drawImage(srcCanvas, pad, pad);
          c2d.restore();
        } else {
          c2d.drawImage(srcCanvas, 0, 0);
        }

        const cleanText = overlayText.trim();
        if (cleanText) {
          c2d.save();
          c2d.globalAlpha = Math.max(0.1, Math.min(1, overlayOpacity));
          const fontSize = Math.max(14, Math.round(canvas.width * 0.032));
          c2d.font = `600 ${fontSize}px Inter, system-ui, sans-serif`;

          if (tiledWatermark) {
            c2d.fillStyle = overlayColor;
            c2d.translate(canvas.width / 2, canvas.height / 2);
            c2d.rotate((-24 * Math.PI) / 180);
            const stepX = Math.max(180, c2d.measureText(cleanText).width + 72);
            const stepY = fontSize * 3.8;
            for (let y = -canvas.height; y < canvas.height; y += stepY) {
              for (let x = -canvas.width; x < canvas.width; x += stepX) {
                c2d.fillText(cleanText, x, y);
              }
            }
          } else {
            const metrics = c2d.measureText(cleanText);
            const pillW = metrics.width + 24;
            const pillH = fontSize + 14;
            let tx = canvas.width - pillW - 20;
            let ty = canvas.height - pillH - 20;
            if (overlayPosition === 'bottom-center') {
              tx = (canvas.width - pillW) / 2;
            } else if (overlayPosition === 'top-left') {
              tx = 20;
              ty = 20;
            } else if (overlayPosition === 'center') {
              tx = (canvas.width - pillW) / 2;
              ty = (canvas.height - pillH) / 2;
            }
            c2d.fillStyle = 'rgba(6, 12, 26, 0.72)';
            c2d.beginPath();
            c2d.roundRect(tx, ty, pillW, pillH, 8);
            c2d.fill();
            c2d.fillStyle = overlayColor;
            c2d.textBaseline = 'middle';
            c2d.fillText(cleanText, tx + 12, ty + pillH / 2 + 1);
          }
          c2d.restore();
        }

        const bytes = await canvasToBytes(canvas, 'image/png');
        const appliedList: string[] = [];
        if (enablePrivacyBlur) appliedList.push('privacy pixelation');
        if (addStudioFrame) appliedList.push('studio mockup frame');
        if (cleanText) appliedList.push(tiledWatermark ? 'tiled watermark' : 'caption overlay');
        setOutput({
          summary: `Exported styled image with ${appliedList.length ? appliedList.join(', ') : 'clean copy'}.`,
          bytes,
          fileName: `${safePrefix()}-annotated.png`,
          mime: 'image/png',
          previewUrl: makePreviewUrl(bytes, 'image/png'),
          metrics: [
            ['Dimensions', `${canvas.width} × ${canvas.height} px`],
            ['Privacy Blur', enablePrivacyBlur ? `${blurBlock}px blocks` : 'Off'],
            ['Output Size', formatBytes(bytes.byteLength)],
          ],
        });
      } else if (activeTab === 'compress_convert') {
        const srcCanvas = bufferToCanvas(current.rgba);

        if (exportFormat === 'favicon_pack') {
          const sizes = [16, 32, 180, 512];
          const extras: Array<{ label: string; bytes: Uint8Array; fileName: string; mime: string }> = [];
          let mainBytes: Uint8Array = new Uint8Array();
          for (const sz of sizes) {
            const c = document.createElement('canvas');
            c.width = sz;
            c.height = sz;
            const c2d = c.getContext('2d');
            if (!c2d) throw new Error('Canvas 2D unavailable.');
            const crop = computeAspectCropRect(current.width, current.height, 1);
            c2d.imageSmoothingEnabled = true;
            c2d.imageSmoothingQuality = 'high';
            c2d.drawImage(srcCanvas, crop.x, crop.y, crop.width, crop.height, 0, 0, sz, sz);
            const b = await canvasToBytes(c, 'image/png');
            if (sz === 180) mainBytes = b;
            extras.push({ label: `Download ${sz}×${sz} PNG`, bytes: b, fileName: `${safePrefix()}-icon-${sz}x${sz}.png`, mime: 'image/png' });
          }
          setOutput({
            summary: `Generated 4 crisp square icon PNGs (16px, 32px, 180px Apple Touch, 512px PWA).`,
            bytes: mainBytes,
            fileName: `${safePrefix()}-icon-180x180.png`,
            mime: 'image/png',
            previewUrl: makePreviewUrl(mainBytes, 'image/png'),
            extraDownloads: extras,
            metrics: [
              ['Icon Sizes', '16, 32, 180, 512 px'],
              ['Format', 'PNG (Square Crop)'],
              ['180px Icon Size', formatBytes(mainBytes.byteLength)],
            ],
          });
        } else {
          const mime = exportFormat;
          const ext = mime === 'image/jpeg' ? 'jpg' : mime === 'image/webp' ? 'webp' : 'png';
          let finalBytes: Uint8Array;
          let usedQuality = exportQuality;
          let usedScale = 1;

          const encodeAt = async (scale: number, q: number): Promise<Uint8Array> => {
            const c = document.createElement('canvas');
            c.width = Math.max(16, Math.round(current.width * scale));
            c.height = Math.max(16, Math.round(current.height * scale));
            const c2d = c.getContext('2d');
            if (!c2d) throw new Error('Canvas 2D unavailable.');
            if (mime === 'image/jpeg') {
              c2d.fillStyle = '#FFFFFF';
              c2d.fillRect(0, 0, c.width, c.height);
            }
            c2d.imageSmoothingEnabled = true;
            c2d.imageSmoothingQuality = 'high';
            c2d.drawImage(srcCanvas, 0, 0, c.width, c.height);
            return canvasToBytes(c, mime, mime === 'image/png' ? undefined : q / 100);
          };

          if (targetKb > 0 && mime !== 'image/png') {
            const limitBytes = targetKb * 1024;
            let lo = 12;
            let hi = 96;
            let bestBytes = await encodeAt(1, 75);
            let bestQ = 75;
            for (let step = 0; step < 7; step++) {
              const mid = Math.round((lo + hi) / 2);
              const candidate = await encodeAt(1, mid);
              if (candidate.byteLength <= limitBytes) {
                bestBytes = candidate;
                bestQ = mid;
                lo = mid + 1;
              } else {
                hi = mid - 1;
                if (bestBytes.byteLength > limitBytes && candidate.byteLength < bestBytes.byteLength) {
                  bestBytes = candidate;
                  bestQ = mid;
                }
              }
            }
            // Gentle downscale if lowest quality still exceeds strict KB budget
            while (bestBytes.byteLength > limitBytes && usedScale > 0.35) {
              usedScale = Math.round((usedScale - 0.15) * 100) / 100;
              bestBytes = await encodeAt(usedScale, Math.max(25, bestQ));
            }
            finalBytes = bestBytes;
            usedQuality = bestQ;
          } else {
            finalBytes = await encodeAt(1, exportQuality);
          }

          const diffPct = Math.round((1 - finalBytes.byteLength / Math.max(1, current.bytes.byteLength)) * 100);
          const changeLabel =
            diffPct > 0 ? `${diffPct}% smaller` : diffPct < 0 ? `${Math.abs(diffPct)}% larger` : 'Same size';

          setOutput({
            summary: `Converted "${current.name}" to ${ext.toUpperCase()} (${formatBytes(finalBytes.byteLength)}, ${changeLabel}).`,
            detail:
              targetKb > 0 && mime !== 'image/png'
                ? `Target budget: ${targetKb} KB · Settled at quality ${usedQuality}%${usedScale < 1 ? ` · scaled to ${Math.round(usedScale * 100)}%` : ''}.`
                : `Exported at quality ${usedQuality}% (${current.width} × ${current.height} px).`,
            bytes: finalBytes,
            fileName: `${safePrefix()}-optimized.${ext}`,
            mime,
            previewUrl: makePreviewUrl(finalBytes, mime),
            metrics: [
              ['Original Size', formatBytes(current.bytes.byteLength)],
              ['Output Size', formatBytes(finalBytes.byteLength)],
              ['Change', changeLabel],
            ],
          });
        }
      } else if (activeTab === 'palette_mockup') {
        livePalette = extractDominantPalette(current.rgba, paletteCount);
        // Generate downloadable swatch card PNG
        const cardW = 840;
        const cardH = 300;
        const c = document.createElement('canvas');
        c.width = cardW;
        c.height = cardH;
        const c2d = c.getContext('2d');
        if (!c2d) throw new Error('Canvas 2D unavailable.');
        c2d.fillStyle = '#060C1A';
        c2d.fillRect(0, 0, cardW, cardH);
        const colW = (cardW - 48 - (livePalette.length - 1) * 12) / Math.max(1, livePalette.length);
        livePalette.forEach((sw, idx) => {
          const x = 24 + idx * (colW + 12);
          c2d.fillStyle = sw.hex;
          c2d.beginPath();
          c2d.roundRect(x, 24, colW, 190, 12);
          c2d.fill();
          c2d.fillStyle = '#F8FAFC';
          c2d.font = '600 14px monospace';
          c2d.fillText(sw.hex, x + 4, 240);
          c2d.fillStyle = '#94A3B8';
          c2d.font = '400 12px Inter, sans-serif';
          c2d.fillText(`${sw.sharePercent}% · W:${sw.wcagOnWhite}`, x + 4, 262);
        });
        const cardBytes = await canvasToBytes(c, 'image/png');
        const cssVars = `:root {\n${livePalette.map((s, i) => `  --palette-${i + 1}: ${s.hex}; /* ${s.sharePercent}% */`).join('\n')}\n}`;
        setOutput({
          summary: `Extracted ${livePalette.length} dominant colors from "${current.name}" with WCAG contrast ratings.`,
          bytes: cardBytes,
          fileName: `${safePrefix()}-palette.png`,
          mime: 'image/png',
          previewUrl: makePreviewUrl(cardBytes, 'image/png'),
          swatches: livePalette,
          copyText: { label: 'Copy CSS Variables', content: cssVars },
          metrics: [
            ['Dominant Color', livePalette[0]?.hex || 'N/A'],
            ['Swatches Extracted', String(livePalette.length)],
            ['Top Coverage', `${livePalette[0]?.sharePercent || 0}%`],
          ],
        });
      } else if (activeTab === 'exif_inspect') {
        const cleanCanvas = bufferToCanvas(current.rgba);
        const targetMime = current.mime === 'image/jpeg' ? 'image/jpeg' : 'image/png';
        const ext = targetMime === 'image/jpeg' ? 'jpg' : 'png';
        const cleanBytes = await canvasToBytes(cleanCanvas, targetMime, targetMime === 'image/jpeg' ? 0.94 : undefined);
        const verifiedClean = inspectImageBinary(cleanBytes, `${safePrefix()}-clean.${ext}`);
        const report = JSON.stringify(
          {
            original: current.inspection,
            scrubbed: verifiedClean,
          },
          null,
          2,
        );
        setOutput({
          summary: `Scrubbed all hidden metadata and re-encoded a clean ${ext.toUpperCase()} copy.`,
          detail: verifiedClean.metadataFindings.join(' · '),
          bytes: cleanBytes,
          fileName: `${safePrefix()}-clean.${ext}`,
          mime: targetMime,
          previewUrl: makePreviewUrl(cleanBytes, targetMime),
          copyText: { label: 'Copy JSON Audit', content: report },
          metrics: [
            ['EXIF / GPS After Scrub', verifiedClean.hasExif || verifiedClean.hasGpsTag ? 'Review' : 'Cleared'],
            ['Dimensions', `${current.width} × ${current.height} px`],
            ['Clean File Size', formatBytes(cleanBytes.byteLength)],
          ],
        });
      }
    } catch (err) {
      errorMsg = err instanceof Error ? err.message : 'Something went wrong while processing your image.';
    } finally {
      busy = false;
      render();
    }
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && !busy) {
      e.preventDefault();
      void runAction();
    }
  };
  document.addEventListener('keydown', onKeyDown);

  const makeRangeControl = (
    label: string,
    value: number,
    min: number,
    max: number,
    suffix: string,
    onChange: (next: number) => void,
  ): HTMLElement => {
    const wrap = el('label', 'block space-y-1.5');
    const row = el('div', 'flex items-center justify-between text-xs');
    row.append(
      el('span', 'text-[#64748B] dark:text-[#94A3B8]', label),
      el('span', 'font-mono text-[#0F172A] dark:text-[#F8FAFC]', `${value}${suffix}`),
    );
    const inp = el('input', 'w-full accent-[#2563EB]');
    inp.type = 'range';
    inp.min = String(min);
    inp.max = String(max);
    inp.value = String(value);
    inp.addEventListener('input', () => {
      const nextVal = Number(inp.value);
      onChange(nextVal);
      row.lastChild!.textContent = `${nextVal}${suffix}`;
    });
    wrap.append(row, inp);
    return wrap;
  };

  const renderInteractiveStage = (photo: LoadedPhoto): HTMLElement => {
    const stage = el('div', 'grid grid-cols-1 md:grid-cols-12 gap-4 items-start');

    // Interactive Canvas / Visual Preview
    const previewWrap = el(
      'div',
      'md:col-span-7 rounded-xl border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.18)] overflow-hidden bg-[#F8FAFC] dark:bg-[#060C1A] p-3 flex flex-col items-center justify-center gap-2',
    );
    const canvasHost = el('div', 'relative rounded-lg overflow-hidden max-h-64 flex items-center justify-center w-full');
    canvasHost.setAttribute('style', CHECKER_STYLE);

    const previewCanvas = bufferToCanvas(photo.rgba);
    previewCanvas.className = `max-h-60 max-w-full w-auto h-auto object-contain ${
      activeTab === 'cutout' ? 'cursor-crosshair' : ''
    }`;
    previewCanvas.setAttribute('data-testid', 'photo-live-canvas');

    if (activeTab === 'cutout') {
      previewCanvas.title = 'Click anywhere on the image to sample a custom background color';
      previewCanvas.addEventListener('click', (ev) => {
        const rect = previewCanvas.getBoundingClientRect();
        const px = Math.max(0, Math.min(photo.width - 1, Math.floor(((ev.clientX - rect.left) / rect.width) * photo.width)));
        const py = Math.max(0, Math.min(photo.height - 1, Math.floor(((ev.clientY - rect.top) / rect.height) * photo.height)));
        const idx = (py * photo.width + px) * 4;
        cutoutCustomSeed = [photo.rgba.data[idx], photo.rgba.data[idx + 1], photo.rgba.data[idx + 2]];
        render();
      });
    }
    canvasHost.appendChild(previewCanvas);
    previewWrap.appendChild(canvasHost);

    const metaStrip = el('div', 'w-full flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[#64748B] dark:text-[#94A3B8]');
    metaStrip.append(
      el('span', '', `${photo.name} · ${photo.width}×${photo.height}px`),
      el('span', '', `${photo.inspection.aspectRatioLabel} · ${formatBytes(photo.bytes.byteLength)}`),
    );
    previewWrap.appendChild(metaStrip);

    // Side Telemetry / Histogram Panel
    const side = el('div', 'md:col-span-5 space-y-3');
    const histBox = el('div', 'p-3 rounded-xl sq-surface-alt space-y-2');
    histBox.appendChild(el('div', 'text-[11px] font-medium text-[#64748B] dark:text-[#93C5FD]', 'Live RGB & Luminance Histogram'));
    histBox.appendChild(drawHistogramCanvas(photo.rgba));
    side.appendChild(histBox);

    const quickStats = el('div', 'grid grid-cols-2 gap-2');
    const tiles: Array<[string, string]> = [
      ['Format', photo.inspection.format.toUpperCase()],
      ['Resolution', `${photo.inspection.megapixels} MP`],
      ['EXIF / GPS', photo.inspection.hasExif || photo.inspection.hasGpsTag ? 'Present' : 'Clean'],
      ['Aspect', photo.inspection.aspectRatioLabel],
    ];
    for (const [k, v] of tiles) {
      const tile = el('div', 'p-2.5 rounded-lg sq-surface-alt');
      tile.append(
        el('div', 'text-[10px] text-[#64748B] dark:text-[#94A3B8]', k),
        el('div', 'font-mono text-xs font-semibold text-[#0F172A] dark:text-[#F8FAFC] mt-0.5', v),
      );
      quickStats.appendChild(tile);
    }
    side.appendChild(quickStats);

    stage.append(previewWrap, side);
    return stage;
  };

  const renderTabControls = (): HTMLElement => {
    const panel = el('div', 'space-y-5');
    const current = activePhoto();

    if (current) {
      panel.appendChild(renderInteractiveStage(current));
    }

    if (activeTab === 'crop_resize') {
      const ratioRow = el('div', 'flex flex-wrap items-center gap-2');
      const ratios: Array<[typeof aspectKey, string]> = [
        ['original', 'Original Ratio'],
        ['1:1', '1:1 Square'],
        ['16:9', '16:9 Widescreen'],
        ['4:3', '4:3 Classic'],
        ['9:16', '9:16 Vertical'],
        ['3:2', '3:2 Photo'],
      ];
      for (const [key, label] of ratios) {
        const b = el(
          'button',
          `px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
            aspectKey === key
              ? 'border-[#2563EB] dark:border-[#60A5FA] bg-[#2563EB]/12 text-[#2563EB] dark:text-[#93C5FD]'
              : 'border-[#E2E8F0] dark:border-[rgba(148,163,184,0.18)] text-[#334155] dark:text-[#CBD5E1]'
          }`,
          label,
        );
        b.type = 'button';
        b.addEventListener('click', () => {
          aspectKey = key;
          if (current) {
            const c = computeAspectCropRect(current.width, current.height, aspectNumber());
            targetWidth = c.width;
            targetHeight = c.height;
          }
          render();
        });
        ratioRow.appendChild(b);
      }
      panel.appendChild(ratioRow);

      const grid = el('div', 'grid grid-cols-1 sm:grid-cols-3 gap-4 items-end');
      const wWrap = el('label', 'block space-y-1.5');
      wWrap.appendChild(el('span', 'text-xs text-[#64748B] dark:text-[#94A3B8]', 'Width (px)'));
      const wInp = el('input', 'w-full h-10 px-3 rounded-lg border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.22)] bg-[#FFFFFF] dark:bg-[#060C1A] text-sm font-mono');
      wInp.type = 'number';
      wInp.min = '16';
      wInp.max = '4096';
      wInp.value = String(targetWidth || current?.width || 800);
      wInp.addEventListener('input', () => {
        const nextW = Math.max(16, Number.parseInt(wInp.value || '16', 10) || 16);
        targetWidth = nextW;
        if (lockAspect && current) {
          const ratio = aspectNumber() || current.width / Math.max(1, current.height);
          targetHeight = Math.max(16, Math.round(nextW / ratio));
          hInp.value = String(targetHeight);
        }
      });
      wWrap.appendChild(wInp);

      const hWrap = el('label', 'block space-y-1.5');
      hWrap.appendChild(el('span', 'text-xs text-[#64748B] dark:text-[#94A3B8]', 'Height (px)'));
      const hInp = el('input', 'w-full h-10 px-3 rounded-lg border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.22)] bg-[#FFFFFF] dark:bg-[#060C1A] text-sm font-mono');
      hInp.type = 'number';
      hInp.min = '16';
      hInp.max = '4096';
      hInp.value = String(targetHeight || current?.height || 600);
      hInp.addEventListener('input', () => {
        const nextH = Math.max(16, Number.parseInt(hInp.value || '16', 10) || 16);
        targetHeight = nextH;
        if (lockAspect && current) {
          const ratio = aspectNumber() || current.width / Math.max(1, current.height);
          targetWidth = Math.max(16, Math.round(nextH * ratio));
          wInp.value = String(targetWidth);
        }
      });
      hWrap.appendChild(hInp);

      const lockWrap = el('label', 'flex items-center gap-2 h-10');
      const lockCb = el('input', 'rounded');
      lockCb.type = 'checkbox';
      lockCb.checked = lockAspect;
      lockCb.addEventListener('change', () => {
        lockAspect = lockCb.checked;
      });
      lockWrap.append(lockCb, el('span', 'text-xs text-[#334155] dark:text-[#CBD5E1]', 'Lock aspect ratio'));

      grid.append(wWrap, hWrap, lockWrap);
      panel.appendChild(grid);

      const xformRow = el('div', 'flex flex-wrap items-center gap-2');
      const actions: Array<[string, () => void]> = [
        ['Rotate 90° Right', () => { rotateDeg = (rotateDeg + 90) % 360; render(); }],
        ['Rotate 90° Left', () => { rotateDeg = (rotateDeg + 270) % 360; render(); }],
        [`Flip Horizontal${flipH ? ' ✓' : ''}`, () => { flipH = !flipH; render(); }],
        [`Flip Vertical${flipV ? ' ✓' : ''}`, () => { flipV = !flipV; render(); }],
        ['Reset Transform', () => { rotateDeg = 0; flipH = false; flipV = false; aspectKey = 'original'; syncDimensionsFromActive(); render(); }],
      ];
      for (const [label, handler] of actions) {
        const b = el('button', 'h-8 px-3 rounded-lg border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.2)] text-xs text-[#334155] dark:text-[#CBD5E1] hover:border-[#2563EB]', label);
        b.type = 'button';
        b.addEventListener('click', handler);
        xformRow.appendChild(b);
      }
      panel.appendChild(xformRow);
    } else if (activeTab === 'cutout') {
      const seedRgb = cutoutCustomSeed ?? (current ? detectBorderBackdropColor(current.rgba) : [244, 247, 252]);
      const seedHex = rgbToHex(seedRgb[0], seedRgb[1], seedRgb[2]);

      const infoRow = el('div', 'flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl sq-surface-alt');
      const left = el('div', 'flex items-center gap-2.5');
      const sw = el('span', 'w-6 h-6 rounded-md border border-[#CBD5E1] dark:border-[rgba(148,163,184,0.3)] shrink-0');
      sw.setAttribute('style', `background-color: ${seedHex}`);
      left.append(
        sw,
        el(
          'span',
          'text-xs text-[#334155] dark:text-[#CBD5E1]',
          `Active backdrop key: ${seedHex} (${cutoutCustomSeed ? 'picked from image' : 'auto-detected from corners — click image above to sample'})`,
        ),
      );
      infoRow.appendChild(left);
      if (cutoutCustomSeed) {
        const resetSeed = el('button', 'text-xs text-[#2563EB] dark:text-[#60A5FA] hover:underline', 'Auto-detect');
        resetSeed.type = 'button';
        resetSeed.addEventListener('click', () => {
          cutoutCustomSeed = null;
          render();
        });
        infoRow.appendChild(resetSeed);
      }
      panel.appendChild(infoRow);

      const sliders = el('div', 'grid grid-cols-1 sm:grid-cols-2 gap-4');
      sliders.append(
        makeRangeControl('Color tolerance', cutoutTolerance, 6, 130, '', (v) => { cutoutTolerance = v; }),
        makeRangeControl('Edge feathering', cutoutFeather, 0, 35, 'px', (v) => { cutoutFeather = v; }),
      );
      panel.appendChild(sliders);

      const toggles = el('div', 'flex flex-wrap items-center gap-5 text-xs');
      const contigWrap = el('label', 'flex items-center gap-2');
      const contigCb = el('input', 'rounded');
      contigCb.type = 'checkbox';
      contigCb.checked = cutoutContiguous;
      contigCb.addEventListener('change', () => { cutoutContiguous = contigCb.checked; });
      contigWrap.append(contigCb, el('span', 'text-[#334155] dark:text-[#CBD5E1]', 'Protect interior highlights (border-connected cutout)'));

      const invWrap = el('label', 'flex items-center gap-2');
      const invCb = el('input', 'rounded');
      invCb.type = 'checkbox';
      invCb.checked = cutoutInvert;
      invCb.addEventListener('change', () => { cutoutInvert = invCb.checked; });
      invWrap.append(invCb, el('span', 'text-[#334155] dark:text-[#CBD5E1]', 'Invert cutout mask'));
      toggles.append(contigWrap, invWrap);
      panel.appendChild(toggles);

      const bgWrap = el('div', 'space-y-2');
      bgWrap.appendChild(el('span', 'block text-xs font-medium text-[#64748B] dark:text-[#94A3B8]', 'Replacement Backdrop'));
      const bgRow = el('div', 'flex flex-wrap items-center gap-2');
      const bgs: Array<[typeof cutoutBackdrop, string]> = [
        ['transparent', 'Transparent PNG'],
        ['white', 'Clean White'],
        ['navy', 'Midnight Navy'],
        ['gradient', 'Studio Gradient'],
        ['custom', 'Custom Color'],
      ];
      for (const [key, label] of bgs) {
        const b = el(
          'button',
          `px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
            cutoutBackdrop === key
              ? 'border-[#2563EB] dark:border-[#60A5FA] bg-[#2563EB]/12 text-[#2563EB] dark:text-[#93C5FD]'
              : 'border-[#E2E8F0] dark:border-[rgba(148,163,184,0.18)] text-[#334155] dark:text-[#CBD5E1]'
          }`,
          label,
        );
        b.type = 'button';
        b.addEventListener('click', () => {
          cutoutBackdrop = key;
          render();
        });
        bgRow.appendChild(b);
      }
      if (cutoutBackdrop === 'custom') {
        const colInp = el('input', 'h-8 w-12 rounded border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.22)] cursor-pointer');
        colInp.type = 'color';
        colInp.value = cutoutCustomHex;
        colInp.addEventListener('input', () => { cutoutCustomHex = colInp.value; });
        bgRow.appendChild(colInp);
      }
      bgWrap.appendChild(bgRow);
      panel.appendChild(bgWrap);
    } else if (activeTab === 'color_filters') {
      const lookRow = el('div', 'flex flex-wrap items-center gap-2');
      for (const [key, item] of Object.entries(LOOK_PRESETS)) {
        const b = el(
          'button',
          `px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
            activeLook === key
              ? 'border-[#2563EB] dark:border-[#60A5FA] bg-[#2563EB]/12 text-[#2563EB] dark:text-[#93C5FD]'
              : 'border-[#E2E8F0] dark:border-[rgba(148,163,184,0.18)] text-[#334155] dark:text-[#CBD5E1]'
          }`,
          item.label,
        );
        b.type = 'button';
        b.addEventListener('click', () => {
          activeLook = key;
          grade = { ...item.opts };
          render();
        });
        lookRow.appendChild(b);
      }
      panel.appendChild(lookRow);

      const grid = el('div', 'grid grid-cols-1 sm:grid-cols-2 gap-4');
      grid.append(
        makeRangeControl('Exposure', grade.exposure, -60, 60, '', (v) => { activeLook = 'custom'; grade.exposure = v; }),
        makeRangeControl('Contrast', grade.contrast, -60, 60, '', (v) => { activeLook = 'custom'; grade.contrast = v; }),
        makeRangeControl('Saturation', grade.saturation, -100, 100, '', (v) => { activeLook = 'custom'; grade.saturation = v; grade.grayscale = false; }),
        makeRangeControl('Warmth / Temperature', grade.warmth, -60, 60, '', (v) => { activeLook = 'custom'; grade.warmth = v; }),
        makeRangeControl('Shadows Recovery', grade.shadows, -40, 40, '', (v) => { activeLook = 'custom'; grade.shadows = v; }),
        makeRangeControl('Highlights Recovery', grade.highlights, -40, 40, '', (v) => { activeLook = 'custom'; grade.highlights = v; }),
        makeRangeControl('Sharpness (Unsharp)', grade.sharpness, 0, 100, '%', (v) => { activeLook = 'custom'; grade.sharpness = v; }),
        makeRangeControl('Vignette', grade.vignette, 0, 100, '%', (v) => { activeLook = 'custom'; grade.vignette = v; }),
      );
      panel.appendChild(grid);
    } else if (activeTab === 'retouch_text') {
      const textRow = el('div', 'grid grid-cols-1 sm:grid-cols-3 gap-4');
      const txtWrap = el('label', 'block space-y-1.5 sm:col-span-2');
      txtWrap.appendChild(el('span', 'text-xs text-[#64748B] dark:text-[#94A3B8]', 'Caption or Watermark Text (leave blank for none)'));
      const txtInp = el('input', 'w-full h-10 px-3 rounded-lg border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.22)] bg-[#FFFFFF] dark:bg-[#060C1A] text-sm');
      txtInp.value = overlayText;
      txtInp.addEventListener('input', () => { overlayText = txtInp.value; });
      txtWrap.appendChild(txtInp);

      const posWrap = el('label', 'block space-y-1.5');
      posWrap.appendChild(el('span', 'text-xs text-[#64748B] dark:text-[#94A3B8]', 'Placement'));
      const posSel = el('select', 'w-full h-10 px-3 rounded-lg border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.22)] bg-[#FFFFFF] dark:bg-[#060C1A] text-sm');
      for (const [val, lbl] of [
        ['bottom-right', 'Bottom Right'],
        ['bottom-center', 'Bottom Center'],
        ['top-left', 'Top Left'],
        ['center', 'Center'],
      ] as const) {
        const opt = el('option', '', lbl);
        opt.value = val;
        opt.selected = overlayPosition === val;
        posSel.appendChild(opt);
      }
      posSel.addEventListener('change', () => {
        overlayPosition = posSel.value as typeof overlayPosition;
      });
      posWrap.appendChild(posSel);
      textRow.append(txtWrap, posWrap);
      panel.appendChild(textRow);

      const styleRow = el('div', 'grid grid-cols-1 sm:grid-cols-2 gap-4 items-center');
      styleRow.appendChild(
        makeRangeControl('Text opacity', Math.round(overlayOpacity * 100), 15, 100, '%', (v) => { overlayOpacity = v / 100; }),
      );
      const colRow = el('div', 'flex flex-wrap items-center gap-4 text-xs');
      const colPick = el('label', 'flex items-center gap-2');
      const colInp = el('input', 'h-7 w-10 rounded border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.22)]');
      colInp.type = 'color';
      colInp.value = overlayColor;
      colInp.addEventListener('input', () => { overlayColor = colInp.value; });
      colPick.append(el('span', 'text-[#64748B] dark:text-[#94A3B8]', 'Ink'), colInp);

      const tileWrap = el('label', 'flex items-center gap-2');
      const tileCb = el('input', 'rounded');
      tileCb.type = 'checkbox';
      tileCb.checked = tiledWatermark;
      tileCb.addEventListener('change', () => { tiledWatermark = tileCb.checked; });
      tileWrap.append(tileCb, el('span', 'text-[#334155] dark:text-[#CBD5E1]', 'Tile diagonally'));
      colRow.append(colPick, tileWrap);
      styleRow.appendChild(colRow);
      panel.appendChild(styleRow);

      // Studio Mockup Frame + Privacy Blur
      const extraToggles = el('div', 'grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-xl sq-surface-alt');
      const frameBox = el('div', 'space-y-2');
      const frameLbl = el('label', 'flex items-center gap-2 text-xs font-medium text-[#0F172A] dark:text-[#F8FAFC]');
      const frameCb = el('input', 'rounded');
      frameCb.type = 'checkbox';
      frameCb.checked = addStudioFrame;
      frameCb.addEventListener('change', () => { addStudioFrame = frameCb.checked; render(); });
      frameLbl.append(frameCb, el('span', '', 'Wrap in rounded studio mockup frame'));
      frameBox.appendChild(frameLbl);
      if (addStudioFrame) {
        const bgPick = el('label', 'flex items-center gap-2 text-xs text-[#64748B] dark:text-[#94A3B8]');
        const bgInp = el('input', 'h-7 w-10 rounded');
        bgInp.type = 'color';
        bgInp.value = frameBgHex;
        bgInp.addEventListener('input', () => { frameBgHex = bgInp.value; });
        bgPick.append(el('span', '', 'Backdrop color'), bgInp);
        frameBox.appendChild(bgPick);
      }

      const blurBox = el('div', 'space-y-2');
      const blurLbl = el('label', 'flex items-center gap-2 text-xs font-medium text-[#0F172A] dark:text-[#F8FAFC]');
      const blurCb = el('input', 'rounded');
      blurCb.type = 'checkbox';
      blurCb.checked = enablePrivacyBlur;
      blurCb.addEventListener('change', () => { enablePrivacyBlur = blurCb.checked; render(); });
      blurLbl.append(blurCb, el('span', '', 'Apply permanent privacy pixelation box'));
      blurBox.appendChild(blurLbl);
      if (enablePrivacyBlur) {
        const bGrid = el('div', 'grid grid-cols-2 gap-2 pt-1');
        bGrid.append(
          makeRangeControl('Left X', blurX, 0, 90, '%', (v) => { blurX = v; }),
          makeRangeControl('Top Y', blurY, 0, 90, '%', (v) => { blurY = v; }),
          makeRangeControl('Width', blurW, 8, 95, '%', (v) => { blurW = v; }),
          makeRangeControl('Height', blurH, 8, 95, '%', (v) => { blurH = v; }),
        );
        blurBox.append(bGrid, makeRangeControl('Pixel block size', blurBlock, 6, 40, 'px', (v) => { blurBlock = v; }));
      }
      extraToggles.append(frameBox, blurBox);
      panel.appendChild(extraToggles);
    } else if (activeTab === 'compress_convert') {
      const fmtRow = el('div', 'flex flex-wrap items-center gap-2');
      const fmts: Array<[typeof exportFormat, string]> = [
        ['image/webp', 'WebP (Smallest Web)'],
        ['image/jpeg', 'JPEG (Universal Photo)'],
        ['image/png', 'PNG (Lossless / Alpha)'],
        ['favicon_pack', 'Favicon PNG Pack (4 sizes)'],
      ];
      for (const [val, label] of fmts) {
        const b = el(
          'button',
          `px-3.5 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
            exportFormat === val
              ? 'border-[#2563EB] dark:border-[#60A5FA] bg-[#2563EB]/12 text-[#2563EB] dark:text-[#93C5FD]'
              : 'border-[#E2E8F0] dark:border-[rgba(148,163,184,0.18)] text-[#334155] dark:text-[#CBD5E1]'
          }`,
          label,
        );
        b.type = 'button';
        b.addEventListener('click', () => {
          exportFormat = val;
          render();
        });
        fmtRow.appendChild(b);
      }
      panel.appendChild(fmtRow);

      if (exportFormat !== 'favicon_pack') {
        const grid = el('div', 'grid grid-cols-1 sm:grid-cols-2 gap-4');
        grid.appendChild(
          makeRangeControl('Encoding quality', exportQuality, 15, 100, '%', (v) => { exportQuality = v; }),
        );
        const kbWrap = el('label', 'block space-y-1.5');
        kbWrap.appendChild(el('span', 'text-xs text-[#64748B] dark:text-[#94A3B8]', 'Target File Size Budget in KB (0 = use quality slider)'));
        const kbInp = el('input', 'w-full h-10 px-3 rounded-lg border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.22)] bg-[#FFFFFF] dark:bg-[#060C1A] text-sm font-mono');
        kbInp.type = 'number';
        kbInp.min = '0';
        kbInp.max = '10000';
        kbInp.value = String(targetKb);
        kbInp.addEventListener('input', () => {
          targetKb = Math.max(0, Number.parseInt(kbInp.value || '0', 10) || 0);
        });
        kbWrap.appendChild(kbInp);
        grid.appendChild(kbWrap);
        panel.appendChild(grid);
      }
    } else if (activeTab === 'palette_mockup') {
      const bar = el('div', 'flex flex-wrap items-center justify-between gap-3');
      bar.appendChild(
        makeRangeControl('Palette swatches', paletteCount, 3, 8, '', (v) => {
          paletteCount = v;
          if (current) livePalette = extractDominantPalette(current.rgba, paletteCount);
          render();
        }),
      );
      panel.appendChild(bar);

      if (livePalette.length > 0) {
        const grid = el('div', 'grid grid-cols-2 sm:grid-cols-3 gap-3');
        for (const sw of livePalette) {
          const card = el('div', 'rounded-xl border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.18)] overflow-hidden bg-[#FFFFFF] dark:bg-[#0A1728]');
          const chip = el('div', 'h-16 w-full');
          chip.setAttribute('style', `background-color: ${sw.hex}`);
          const info = el('div', 'p-3 space-y-1');
          const top = el('div', 'flex items-center justify-between');
          top.append(
            el('span', 'font-mono text-xs font-semibold text-[#0F172A] dark:text-[#F8FAFC]', sw.hex),
            el('span', 'font-mono text-[11px] text-[#64748B] dark:text-[#94A3B8]', `${sw.sharePercent}%`),
          );
          info.append(
            top,
            el('div', 'font-mono text-[10px] text-[#64748B] dark:text-[#94A3B8]', `hsl(${sw.hsl[0]}°, ${sw.hsl[1]}%, ${sw.hsl[2]}%)`),
            el(
              'div',
              'text-[10px] text-[#334155] dark:text-[#CBD5E1]',
              `White ${sw.contrastOnWhite}:1 (${sw.wcagOnWhite}) · Dark ${sw.contrastOnDark}:1 (${sw.wcagOnDark})`,
            ),
          );
          card.append(chip, info);
          grid.appendChild(card);
        }
        panel.appendChild(grid);
      }
    } else if (activeTab === 'exif_inspect') {
      if (current) {
        const findingsBox = el('div', 'p-4 rounded-xl sq-surface-alt space-y-2');
        findingsBox.appendChild(el('div', 'text-xs font-semibold text-[#0F172A] dark:text-[#F8FAFC]', 'Privacy & Metadata Audit'));
        const list = el('ul', 'list-disc ps-5 space-y-1 text-xs text-[#334155] dark:text-[#CBD5E1]');
        for (const finding of current.inspection.metadataFindings) {
          list.appendChild(el('li', '', finding));
        }
        findingsBox.appendChild(list);
        panel.appendChild(findingsBox);
      } else {
        panel.appendChild(
          el(
            'p',
            'text-sm text-[#334155] dark:text-[#CBD5E1]',
            'Drop any photo above (or click Load Sample Photos) to inspect camera EXIF, GPS tags, ICC profiles, and export a scrubbed copy.',
          ),
        );
      }
    }

    return panel;
  };

  const render = () => {
    container.textContent = '';
    const root = el('div', 'space-y-6');

    // Top Status & Sample Row
    const topBar = el('div', 'flex flex-wrap items-center justify-between gap-3');
    const summaryText = photos.length
      ? `${photos.length} ${photos.length === 1 ? 'photo' : 'photos'} in memory · ${formatBytes(photos.reduce((s, p) => s + p.bytes.byteLength, 0))}`
      : 'No photo loaded yet — drop images below or try instant samples';
    topBar.appendChild(el('div', 'text-xs font-mono text-[#64748B] dark:text-[#93C5FD]', summaryText));

    const topBtns = el('div', 'flex items-center gap-2');
    const sampleBtn = el(
      'button',
      'h-9 px-3.5 rounded-lg border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.22)] bg-[#F8FAFC] dark:bg-[#0F1D32] hover:border-[#2563EB] dark:hover:border-[#60A5FA] text-xs font-medium text-[#0F172A] dark:text-[#F8FAFC] transition-colors',
      'Load Sample Photos',
    );
    sampleBtn.type = 'button';
    sampleBtn.addEventListener('click', () => void loadSample());
    topBtns.appendChild(sampleBtn);

    if (photos.length > 0) {
      const clearBtn = el(
        'button',
        'h-9 px-3 rounded-lg border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.2)] text-xs text-[#64748B] dark:text-[#94A3B8] hover:text-red-500 transition-colors',
        'Clear',
      );
      clearBtn.type = 'button';
      clearBtn.addEventListener('click', () => {
        for (const p of photos) URL.revokeObjectURL(p.previewUrl);
        photos = [];
        activeIndex = 0;
        livePalette = [];
        setOutput({ summary: '' });
        lastOutput = null;
        errorMsg = '';
        render();
      });
      topBtns.appendChild(clearBtn);
    }
    topBar.appendChild(topBtns);
    root.appendChild(topBar);

    // Drag & Drop Zone
    const dropZone = el(
      'label',
      'block rounded-xl border-2 border-dashed border-[#CBD5E1] dark:border-[rgba(148,163,184,0.26)] bg-[#F8FAFC] dark:bg-[#060C1A]/60 hover:border-[#2563EB] dark:hover:border-[#60A5FA] p-6 text-center cursor-pointer transition-colors space-y-1.5',
    );
    const fileInput = el('input', 'sr-only');
    fileInput.type = 'file';
    fileInput.accept = 'image/png,image/jpeg,image/webp,image/gif,image/bmp,image/svg+xml';
    fileInput.multiple = true;
    fileInput.addEventListener('change', () => {
      if (fileInput.files) void ingestFiles(fileInput.files);
      fileInput.value = '';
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
      if (e.dataTransfer?.files) void ingestFiles(e.dataTransfer.files);
    });
    dropZone.append(
      fileInput,
      el('div', 'font-display font-semibold text-base text-[#0F172A] dark:text-[#F8FAFC]', 'Drop photos here or browse from your device'),
      el('div', 'text-xs text-[#64748B] dark:text-[#94A3B8]', 'PNG, JPG, WebP, GIF, or SVG — stays in browser memory across every tab.'),
    );
    root.appendChild(dropZone);

    // Multi-Photo Shared Tray
    if (photos.length > 0) {
      const tray = el('div', 'flex flex-wrap items-center gap-2');
      photos.forEach((p, idx) => {
        const isCurrent = idx === activeIndex;
        const chip = el(
          'div',
          `inline-flex items-center gap-2 ps-2.5 pe-2 py-1.5 rounded-lg border text-xs transition-colors ${
            isCurrent
              ? 'border-[#2563EB] dark:border-[#60A5FA] bg-[#2563EB]/12 text-[#0F172A] dark:text-[#F8FAFC]'
              : 'border-[#E2E8F0] dark:border-[rgba(148,163,184,0.18)] bg-[#F8FAFC] dark:bg-[#0F1D32]/60 text-[#334155] dark:text-[#CBD5E1]'
          }`,
        );
        const selBtn = el('button', 'inline-flex items-center gap-2 text-start', '');
        selBtn.type = 'button';
        selBtn.append(
          el('span', 'font-medium truncate max-w-[190px]', p.name),
          el('span', 'font-mono text-[11px] text-[#64748B] dark:text-[#93C5FD]', `${p.width}×${p.height}`),
        );
        selBtn.addEventListener('click', () => {
          activeIndex = idx;
          syncDimensionsFromActive();
          render();
        });
        const rmBtn = el('button', 'px-1 text-[#64748B] hover:text-red-500', '×');
        rmBtn.type = 'button';
        rmBtn.setAttribute('aria-label', `Remove ${p.name}`);
        rmBtn.addEventListener('click', () => {
          URL.revokeObjectURL(p.previewUrl);
          photos.splice(idx, 1);
          activeIndex = Math.max(0, Math.min(activeIndex, photos.length - 1));
          syncDimensionsFromActive();
          render();
        });
        chip.append(selBtn, rmBtn);
        tray.appendChild(chip);
      });
      root.appendChild(tray);
    }

    // Error Banner
    if (errorMsg) {
      const errBox = el('div', 'p-3.5 rounded-xl border border-red-500/40 bg-red-500/10 text-xs text-red-700 dark:text-red-300', errorMsg);
      errBox.setAttribute('role', 'alert');
      root.appendChild(errBox);
    }

    // Active Tab Workspace Controls
    root.appendChild(renderTabControls());

    // Quick Presets Row
    const presetWrap = el('div', 'space-y-2');
    presetWrap.appendChild(el('div', 'text-xs font-medium text-[#64748B] dark:text-[#94A3B8]', 'Quick Presets'));
    const presetGrid = el('div', 'grid grid-cols-1 sm:grid-cols-3 gap-3');
    const presets: Array<['balanced' | 'compact' | 'archival', string, string]> = [
      ['balanced', 'Balanced', 'Sharp everyday output with clean WebP/PNG sizing'],
      ['compact', 'Compact Web', 'Fast web-ready compression targeting smaller KB budgets'],
      ['archival', 'Lossless Studio', 'Full-resolution lossless PNG export with crisp details'],
    ];
    for (const [id, label, hint] of presets) {
      const b = el(
        'button',
        `text-start p-3.5 rounded-xl border transition-colors ${
          preset === id
            ? 'border-[#2563EB] dark:border-[#60A5FA] bg-[#2563EB]/10'
            : 'border-[#E2E8F0] dark:border-[rgba(148,163,184,0.18)] bg-[#F8FAFC] dark:bg-[#0F1D32]/50 hover:border-[#2563EB]'
        }`,
      );
      b.type = 'button';
      b.append(
        el('span', 'block text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC]', label),
        el('span', 'block text-xs text-[#64748B] dark:text-[#94A3B8] mt-0.5', hint),
      );
      b.addEventListener('click', () => applyPreset(id));
      presetGrid.appendChild(b);
    }
    presetWrap.appendChild(presetGrid);
    root.appendChild(presetWrap);

    // Progressive Disclosure Drawer ("Quality & output options")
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
    const prefixInp = el('input', 'w-full h-9 px-3 rounded-lg border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.22)] bg-[#FFFFFF] dark:bg-[#0A1728] text-sm');
    prefixInp.value = outputPrefix;
    prefixInp.addEventListener('input', () => { outputPrefix = prefixInp.value; });
    prefixWrap.appendChild(prefixInp);
    body.appendChild(prefixWrap);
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
      crop_resize: 'Apply Crop & Resize',
      cutout: 'Remove Background',
      color_filters: 'Apply Color Grade',
      retouch_text: 'Export Styled Image',
      compress_convert: exportFormat === 'favicon_pack' ? 'Generate Favicon Pack' : 'Compress & Convert',
      palette_mockup: 'Extract Palette & Swatch Card',
      exif_inspect: 'Scrub Metadata & Export Clean Copy',
    };
    const runBtn = el(
      'button',
      'h-11 px-6 rounded-lg sq-btn-primary text-sm font-semibold disabled:opacity-60',
      busy ? 'Working…' : ctaLabels[activeTab] || 'Run Action',
    );
    runBtn.type = 'button';
    runBtn.disabled = busy;
    runBtn.addEventListener('click', () => void runAction());
    ctaRow.append(shortcutNote, runBtn);
    root.appendChild(ctaRow);

    // Interactive Output Preview Stage
    if (lastOutput) {
      const outBox = el('div', 'p-5 rounded-xl border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.2)] bg-[#F8FAFC] dark:bg-[#060C1A]/80 space-y-4');
      const outHead = el('div', 'flex flex-wrap items-center justify-between gap-3');
      outHead.appendChild(el('h3', 'font-display font-semibold text-base text-[#0F172A] dark:text-[#F8FAFC]', 'Output Preview'));

      const outBtns = el('div', 'flex flex-wrap items-center gap-2');
      if (lastOutput.copyText) {
        const copySpec = lastOutput.copyText;
        const cpBtn = el('button', 'h-9 px-3.5 rounded-lg border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.22)] text-xs font-medium text-[#0F172A] dark:text-[#F8FAFC] hover:border-[#2563EB]', copySpec.label);
        cpBtn.type = 'button';
        cpBtn.addEventListener('click', async () => {
          try {
            await navigator.clipboard.writeText(copySpec.content);
            cpBtn.textContent = 'Copied!';
            setTimeout(() => { cpBtn.textContent = copySpec.label; }, 1800);
          } catch {
            // Ignore clipboard denial
          }
        });
        outBtns.appendChild(cpBtn);
      }

      if (lastOutput.bytes && lastOutput.fileName && lastOutput.mime) {
        const outBytes = lastOutput.bytes;
        const outName = lastOutput.fileName;
        const outMime = lastOutput.mime;
        const useBtn = el('button', 'h-9 px-3.5 rounded-lg border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.22)] text-xs font-medium text-[#0F172A] dark:text-[#F8FAFC] hover:border-[#2563EB]', 'Use Output in Workspace');
        useBtn.type = 'button';
        useBtn.addEventListener('click', async () => {
          const decoded = await decodeImageBytes(outBytes, outName, outMime);
          photos.push(decoded);
          activeIndex = photos.length - 1;
          syncDimensionsFromActive();
          render();
        });
        const dlBtn = el('button', 'h-9 px-4 rounded-lg sq-btn-primary text-xs font-semibold', 'Download');
        dlBtn.type = 'button';
        dlBtn.addEventListener('click', () => triggerDownload(outBytes, outName, outMime));
        outBtns.append(useBtn, dlBtn);
      }
      outHead.appendChild(outBtns);
      outBox.appendChild(outHead);

      outBox.appendChild(el('p', 'text-sm font-medium text-[#0F172A] dark:text-[#F8FAFC]', lastOutput.summary));
      if (lastOutput.detail) {
        outBox.appendChild(el('p', 'text-xs text-[#64748B] dark:text-[#94A3B8]', lastOutput.detail));
      }

      if (lastOutput.previewUrl) {
        const imgFrame = el('div', 'rounded-xl overflow-hidden border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.18)] p-3 flex items-center justify-center');
        if (lastOutput.isTransparentPreview) imgFrame.setAttribute('style', CHECKER_STYLE);
        const img = el('img', 'max-h-72 max-w-full w-auto h-auto rounded-lg object-contain');
        img.src = lastOutput.previewUrl;
        img.alt = lastOutput.summary;
        imgFrame.appendChild(img);
        outBox.appendChild(imgFrame);
      }

      if (lastOutput.metrics && lastOutput.metrics.length > 0) {
        const mGrid = el('div', 'grid grid-cols-1 sm:grid-cols-3 gap-3');
        for (const [k, v] of lastOutput.metrics) {
          const tile = el('div', 'p-3 rounded-xl sq-surface-alt');
          tile.append(
            el('div', 'text-[11px] text-[#64748B] dark:text-[#94A3B8]', k),
            el('div', 'font-mono text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC] mt-0.5', v),
          );
          mGrid.appendChild(tile);
        }
        outBox.appendChild(mGrid);
      }

      if (lastOutput.extraDownloads && lastOutput.extraDownloads.length > 0) {
        const exRow = el('div', 'flex flex-wrap items-center gap-2 pt-1');
        for (const ex of lastOutput.extraDownloads) {
          const eb = el('button', 'h-8 px-3 rounded-lg border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.2)] text-xs text-[#334155] dark:text-[#CBD5E1] hover:border-[#2563EB]', ex.label);
          eb.type = 'button';
          eb.addEventListener('click', () => triggerDownload(ex.bytes, ex.fileName, ex.mime));
          exRow.appendChild(eb);
        }
        outBox.appendChild(exRow);
      }

      root.appendChild(outBox);
    }

    container.appendChild(root);
  };

  ctx.registerLoadSample?.(loadSample);
  render();

  return {
    setTab: (nextTab: string) => {
      activeTab = nextTab;
      if (activeTab === 'palette_mockup' && activePhoto()) {
        livePalette = extractDominantPalette(activePhoto()!.rgba, paletteCount);
      }
      render();
    },
    loadSample,
    destroy: () => {
      document.removeEventListener('keydown', onKeyDown);
      for (const p of photos) URL.revokeObjectURL(p.previewUrl);
      if (lastOutput?.previewUrl) URL.revokeObjectURL(lastOutput.previewUrl);
    },
  };
}

// Register globally for StudioShell + FastAPI SSR hydration
if (typeof window !== 'undefined') {
  window.SolviquaStudios = window.SolviquaStudios || {};
  window.SolviquaStudios.photo_image_studio = {
    mount: mountPhotoImageStudio,
  };

  // Auto-mount on FastAPI SSR pages (`templates/tool.html`)
  const autoMount = () => {
    const ssrStage = document.querySelector<HTMLElement>('[data-studio-mount="photo_image_studio"]');
    if (!ssrStage || ssrStage.dataset.mounted === '1') return;
    ssrStage.dataset.mounted = '1';
    const initialTab = new URLSearchParams(window.location.search).get('tab') || ssrStage.dataset.activeTab || 'crop_resize';
    const handle = mountPhotoImageStudio(ssrStage, {
      slug: 'photo_image_studio',
      activeTab: initialTab,
    });
    document.querySelectorAll<HTMLElement>('[data-studio-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextTab = btn.dataset.studioTab;
        if (nextTab) handle.setTab(nextTab);
      });
    });
    document.querySelectorAll<HTMLElement>('[data-guide-load-sample]').forEach((btn) => {
      btn.addEventListener('click', () => void handle.loadSample());
    });
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', autoMount);
  } else {
    autoMount();
  }
}

export { mountPhotoImageStudio };
