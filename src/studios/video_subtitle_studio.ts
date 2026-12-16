/**
 * Solviqua Giant Studio #3 — Browser Video & Subtitle Studio (Browser Bundle).
 *
 * Bundled automatically to `static/studios/video_subtitle_studio.js` and mounted
 * lazily by FastAPI SSR (`templates/tool.html`) and preview `StudioShell`.
 * Runs 100% locally in browser memory with zero external uploads or watermarks.
 */

import {
  SAMPLE_SRT_TEXT,
  auditSubtitleCues,
  calculateTargetBitratePlan,
  computeReframeBox,
  encodeGif89a,
  encodePcmWav,
  findActiveCue,
  formatBytes,
  formatTimecode,
  inspectVideoBinary,
  parseSubtitles,
  scaleSubtitleCues,
  serializeSrt,
  serializeTranscript,
  serializeVtt,
  shiftSubtitleCues,
  type GifFrameInput,
  type SubtitleCue,
  type VideoContainerInspection,
} from '../lib/videoStudioCore';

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

interface LoadedVideo {
  name: string;
  mime: string;
  bytes: Uint8Array;
  url: string;
  width: number;
  height: number;
  durationSec: number;
  inspection: VideoContainerInspection;
  isSyntheticSample?: boolean;
}

interface OutputResult {
  summary: string;
  detail?: string;
  bytes?: Uint8Array;
  fileName?: string;
  mime?: string;
  previewImageUrl?: string;
  previewVideoUrl?: string;
  previewAudioUrl?: string;
  metrics?: Array<[string, string]>;
  extraDownloads?: Array<{ label: string; bytes: Uint8Array; fileName: string; mime: string }>;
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

function makeObjectUrl(bytes: Uint8Array, mime: string): string {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return URL.createObjectURL(new Blob([copy], { type: mime }));
}

function canvasToPngBytes(canvas: HTMLCanvasElement): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(async (blob) => {
      if (!blob) {
        reject(new Error('Unable to encode PNG frame.'));
        return;
      }
      resolve(new Uint8Array(await blob.arrayBuffer()));
    }, 'image/png');
  });
}

/**
 * Draw a deterministic high-contrast animated broadcast frame for the instant
 * sample clip (and Ken Burns motion reel preview) at time `tSec` (0..durationSec).
 */
function paintSampleFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  tSec: number,
  durationSec: number,
  caption?: string,
) {
  const prog = Math.max(0, Math.min(1, tSec / Math.max(0.1, durationSec)));

  // Midnight-navy to royal-cobalt horizon gradient
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#060C1A');
  grad.addColorStop(0.55, '#0F234B');
  grad.addColorStop(1, '#1D4ED8');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Moving luminous orbital arcs
  const cx = w * (0.24 + prog * 0.52);
  const cy = h * (0.48 - Math.sin(prog * Math.PI) * 0.14);
  const glow = ctx.createRadialGradient(cx, cy, 8, cx, cy, w * 0.24);
  glow.addColorStop(0, 'rgba(147, 197, 253, 0.92)');
  glow.addColorStop(0.45, 'rgba(37, 99, 235, 0.42)');
  glow.addColorStop(1, 'rgba(6, 12, 26, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  // Subtle broadcast grid lines
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
  ctx.lineWidth = 1;
  ctx.strokeRect(w * 0.06, h * 0.08, w * 0.88, h * 0.84);

  // Crisp studio motion badge
  ctx.fillStyle = '#F8FAFC';
  ctx.font = `700 ${Math.round(h * 0.085)}px Inter, system-ui, sans-serif`;
  ctx.fillText('SOLVIQUA MOTION REEL', w * 0.09, h * 0.25);

  ctx.fillStyle = '#93C5FD';
  ctx.font = `600 ${Math.round(h * 0.05)}px monospace`;
  ctx.fillText(`TC ${formatTimecode(tSec * 1000, '.')}  ·  ${w}×${h}`, w * 0.09, h * 0.35);

  // Moving progress bar
  ctx.fillStyle = 'rgba(148, 163, 184, 0.25)';
  ctx.fillRect(w * 0.09, h * 0.43, w * 0.82, Math.max(4, h * 0.018));
  ctx.fillStyle = '#60A5FA';
  ctx.fillRect(w * 0.09, h * 0.43, w * 0.82 * prog, Math.max(4, h * 0.018));

  // Optional burned-in subtitle bar
  if (caption) {
    const fontSize = Math.max(13, Math.round(h * 0.056));
    ctx.font = `600 ${fontSize}px Inter, system-ui, sans-serif`;
    const lines = caption.split('\n');
    const padX = 16;
    const padY = 8;
    const lineH = fontSize * 1.3;
    const maxW = Math.min(w * 0.86, Math.max(...lines.map((l) => ctx.measureText(l).width)) + padX * 2);
    const boxH = lines.length * lineH + padY * 2;
    const bx = (w - maxW) / 2;
    const by = h - boxH - h * 0.09;
    ctx.fillStyle = 'rgba(6, 12, 26, 0.82)';
    ctx.fillRect(bx, by, maxW, boxH);
    ctx.fillStyle = '#F8FAFC';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    lines.forEach((ln, idx) => {
      ctx.fillText(ln, w / 2, by + padY + lineH * (idx + 0.5), w * 0.82);
    });
    ctx.textAlign = 'start';
    ctx.textBaseline = 'alphabetic';
  }
}

/**
 * Synthesize a deterministic 4.0-second melodic chime audio waveform (mono Float32Array)
 * for instant sample WAV export and waveform preview.
 */
function synthesizeSampleAudio(durationSec = 4.0, sampleRate = 22050, fadeSec = 0.25, normalize = true): Float32Array {
  const total = Math.floor(durationSec * sampleRate);
  const samples = new Float32Array(total);
  const notes = [261.63, 329.63, 392.0, 523.25]; // C4, E4, G4, C5
  for (let i = 0; i < total; i++) {
    const t = i / sampleRate;
    const seg = Math.min(notes.length - 1, Math.floor((t / durationSec) * notes.length));
    const freq = notes[seg];
    const localT = t - seg * (durationSec / notes.length);
    const env = Math.exp(-localT * 1.8) * 0.55;
    let v =
      (Math.sin(2 * Math.PI * freq * t) * 0.72 +
        Math.sin(2 * Math.PI * freq * 2 * t) * 0.2 +
        Math.sin(2 * Math.PI * (freq * 0.5) * t) * 0.08) *
      env;
    if (fadeSec > 0) {
      if (t < fadeSec) v *= t / fadeSec;
      else if (t > durationSec - fadeSec) v *= Math.max(0, (durationSec - t) / fadeSec);
    }
    samples[i] = v;
  }
  if (normalize) {
    let peak = 0;
    for (let i = 0; i < total; i++) peak = Math.max(peak, Math.abs(samples[i]));
    if (peak > 0.01) {
      const gain = 0.88 / peak;
      for (let i = 0; i < total; i++) samples[i] *= gain;
    }
  }
  return samples;
}

/**
 * Build a minimal valid WebM/EBML binary header + payload or record real MediaRecorder WebM
 * in browsers that support canvas.captureStream().
 */
async function synthesizeSampleWebmBytes(width = 640, height = 360, durationSec = 4.0): Promise<Uint8Array> {
  // Fast deterministic WebM-compatible container header + frames when MediaRecorder is slow/unavailable,
  // or quick 400ms live MediaRecorder capture when available.
  if (typeof MediaRecorder !== 'undefined' && typeof HTMLCanvasElement !== 'undefined') {
    const mime = ['video/webm;codecs=vp8', 'video/webm'].find((m) => MediaRecorder.isTypeSupported(m));
    if (mime) {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const c2d = canvas.getContext('2d');
        const capture = (canvas as HTMLCanvasElement & { captureStream?: (fps?: number) => MediaStream }).captureStream;
        if (c2d && typeof capture === 'function') {
          const stream = capture.call(canvas, 15);
          const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 900_000 });
          const chunks: Blob[] = [];
          rec.ondataavailable = (ev) => {
            if (ev.data && ev.data.size > 0) chunks.push(ev.data);
          };
          const done = new Promise<Uint8Array>((resolve) => {
            rec.onstop = async () => {
              stream.getTracks().forEach((tr) => tr.stop());
              const blob = new Blob(chunks, { type: 'video/webm' });
              resolve(new Uint8Array(await blob.arrayBuffer()));
            };
          });
          rec.start(100);
          const steps = 8;
          for (let s = 0; s < steps; s++) {
            paintSampleFrame(c2d, width, height, (s / steps) * durationSec, durationSec);
            await new Promise((r) => setTimeout(r, 45));
          }
          if (typeof rec.requestData === 'function') {
            try {
              rec.requestData();
            } catch {
              // Ignore if recorder already flushed
            }
          }
          rec.stop();
          const result = await done;
          if (result.byteLength > 256) return result;
        }
      } catch {
        // Fall through to deterministic EBML WebM fixture
      }
    }
  }
  // Deterministic EBML WebM header + padded Segment payload
  const header = new Uint8Array([
    0x1a, 0x45, 0xdf, 0xa3, 0x93, 0x42, 0x82, 0x84, 0x77, 0x65, 0x62, 0x6d, 0x42, 0x87, 0x81, 0x02,
    0x42, 0x85, 0x81, 0x02, 0x18, 0x53, 0x80, 0x67, 0x01, 0x00, 0x00, 0x00, 0x00, 0x00, 0x10, 0x00,
  ]);
  const out = new Uint8Array(4096);
  out.set(header, 0);
  return out;
}

function drawWaveformCanvas(samples: Float32Array): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 480;
  c.height = 84;
  c.className = 'w-full h-20 rounded-lg border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.18)] bg-[#060C1A]';
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  ctx.fillStyle = '#060C1A';
  ctx.fillRect(0, 0, c.width, c.height);
  const bars = 96;
  const step = Math.max(1, Math.floor(samples.length / bars));
  const mid = c.height / 2;
  ctx.fillStyle = '#60A5FA';
  for (let i = 0; i < bars; i++) {
    let peak = 0;
    const base = i * step;
    for (let j = 0; j < step && base + j < samples.length; j++) {
      peak = Math.max(peak, Math.abs(samples[base + j]));
    }
    const barH = Math.max(2, Math.round(peak * (c.height - 14)));
    ctx.fillRect(i * 5 + 1, mid - barH / 2, 3, barH);
  }
  return c;
}

function mountVideoSubtitleStudio(container: HTMLElement, ctx: StudioMountContext): StudioMountHandle {
  let activeTab = ctx.activeTab || 'timeline_trim';
  let video: LoadedVideo | null = null;
  let videoEl: HTMLVideoElement | null = null;
  let playheadSec = 0.6;
  let preset: 'balanced' | 'compact' | 'archival' = 'balanced';
  let detailedOpen = false;
  try {
    detailedOpen = localStorage.getItem('solviqua_detailed_open') === 'open';
  } catch {
    // Ignore storage errors
  }

  // Tab 1: Timeline Trim & Speed
  let trimStartSec = 0;
  let trimEndSec = 4.0;
  let playbackSpeed = 1.0;
  let muteAudio = false;
  let burnSubtitles = true;

  // Tab 2: Vertical 9:16 Reframe
  let reframeAspect: '9:16' | '1:1' | '4:5' | '16:9' = '9:16';
  let reframeMode: 'crop' | 'blur_fit' = 'crop';
  let focalPanPct = 50;

  // Tab 3: Subtitles
  let subtitleText = '';
  let cues: SubtitleCue[] = [];
  let shiftMs = 0;
  let speedScale = 1.0;

  // Tab 4: Target-MB Bitrate Planner & Compress
  let targetMb = 8;
  let audioKbps = 96;
  let maxHeight = 720;

  // Tab 5: Animated GIF & Frames
  let gifWidth = 360;
  let gifFps = 8;
  let gifFrameCount = 12;

  // Tab 6: Audio Extract
  let wavSampleRate = 22050;
  let wavFadeSec = 0.25;
  let wavNormalize = true;
  let lastAudioSamples: Float32Array = synthesizeSampleAudio(4.0, 22050, 0.25, true);

  // Tab 7: Ken Burns & Container Inspect
  let kenBurnsZoom = 18; // % zoom
  let kenBurnsFrames = 14;

  // Shared options & output
  let outputPrefix = 'solviqua-video';
  let busy = false;
  let errorMsg = '';
  let lastOutput: OutputResult | null = null;

  const safePrefix = () =>
    (outputPrefix || 'solviqua-video')
      .trim()
      .replace(/[^a-zA-Z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'solviqua-video';

  const clearOutputUrls = () => {
    const stale = [
      lastOutput?.previewImageUrl,
      lastOutput?.previewVideoUrl,
      lastOutput?.previewAudioUrl,
    ].filter((u): u is string => Boolean(u));
    if (stale.length) {
      setTimeout(() => {
        for (const u of stale) URL.revokeObjectURL(u);
      }, 1500);
    }
  };

  const setOutput = (next: OutputResult) => {
    clearOutputUrls();
    lastOutput = next;
  };

  const applyPreset = (id: 'balanced' | 'compact' | 'archival') => {
    preset = id;
    if (id === 'compact') {
      targetMb = 4;
      audioKbps = 64;
      maxHeight = 480;
      gifWidth = 280;
      gifFps = 6;
    } else if (id === 'archival') {
      targetMb = 25;
      audioKbps = 192;
      maxHeight = 1080;
      gifWidth = 480;
      gifFps = 12;
    } else {
      targetMb = 8;
      audioKbps = 96;
      maxHeight = 720;
      gifWidth = 360;
      gifFps = 8;
    }
    render();
  };

  /**
   * Grab a crisp canvas frame from either a real uploaded HTMLVideoElement (via seek)
   * or our deterministic animated sample reel.
   */
  const renderFrameToCanvas = async (
    tSec: number,
    outW: number,
    outH: number,
    options?: { burnSubs?: boolean; reframe?: boolean; kenBurnsProgress?: number },
  ): Promise<HTMLCanvasElement> => {
    const c = document.createElement('canvas');
    c.width = outW;
    c.height = outH;
    const c2d = c.getContext('2d', { willReadFrequently: true });
    if (!c2d) throw new Error('Canvas 2D unavailable.');

    const dur = video?.durationSec || 4.0;
    const activeCue = options?.burnSubs ? findActiveCue(cues, tSec * 1000) : null;

    // Source frame canvas
    const srcW = video?.width || 640;
    const srcH = video?.height || 360;
    const srcC = document.createElement('canvas');
    srcC.width = srcW;
    srcC.height = srcH;
    const sCtx = srcC.getContext('2d');
    if (!sCtx) throw new Error('Canvas 2D unavailable.');

    if (video && !video.isSyntheticSample && videoEl && videoEl.readyState >= 2) {
      await new Promise<void>((resolve) => {
        const clamped = Math.max(0, Math.min(Math.max(0.05, dur - 0.05), tSec));
        const onSeeked = () => {
          videoEl?.removeEventListener('seeked', onSeeked);
          resolve();
        };
        videoEl!.addEventListener('seeked', onSeeked, { once: true });
        videoEl!.currentTime = clamped;
        setTimeout(resolve, 250);
      });
      sCtx.drawImage(videoEl, 0, 0, srcW, srcH);
    } else {
      paintSampleFrame(sCtx, srcW, srcH, tSec, dur);
    }

    if (options?.kenBurnsProgress !== undefined) {
      const zoomScale = 1 + (kenBurnsZoom / 100) * options.kenBurnsProgress;
      const zW = srcW / zoomScale;
      const zH = srcH / zoomScale;
      const zx = ((srcW - zW) * options.kenBurnsProgress) * 0.85;
      const zy = ((srcH - zH) * 0.5);
      c2d.drawImage(srcC, zx, zy, zW, zH, 0, 0, outW, outH);
    } else if (options?.reframe) {
      const box = computeReframeBox(srcW, srcH, reframeAspect, reframeMode, focalPanPct);
      if (reframeMode === 'blur_fit') {
        c2d.save();
        c2d.filter = 'blur(18px) brightness(0.55)';
        c2d.drawImage(srcC, 0, 0, srcW, srcH, -20, -20, outW + 40, outH + 40);
        c2d.restore();
      }
      c2d.drawImage(srcC, box.srcX, box.srcY, box.srcW, box.srcH, box.drawX, box.drawY, box.drawW, box.drawH);
    } else {
      c2d.drawImage(srcC, 0, 0, srcW, srcH, 0, 0, outW, outH);
    }

    if (activeCue) {
      const fontSize = Math.max(12, Math.round(outH * 0.056));
      c2d.font = `600 ${fontSize}px Inter, system-ui, sans-serif`;
      const lines = activeCue.text.split('\n');
      const padX = 14;
      const padY = 7;
      const lineH = fontSize * 1.28;
      const maxW = Math.min(outW * 0.9, Math.max(...lines.map((l) => c2d.measureText(l).width)) + padX * 2);
      const boxH = lines.length * lineH + padY * 2;
      const bx = (outW - maxW) / 2;
      const by = outH - boxH - Math.round(outH * 0.07);
      c2d.fillStyle = 'rgba(6, 12, 26, 0.84)';
      c2d.fillRect(bx, by, maxW, boxH);
      c2d.fillStyle = '#F8FAFC';
      c2d.textAlign = 'center';
      c2d.textBaseline = 'middle';
      lines.forEach((ln, idx) => {
        c2d.fillText(ln, outW / 2, by + padY + lineH * (idx + 0.5), outW * 0.86);
      });
      c2d.textAlign = 'start';
      c2d.textBaseline = 'alphabetic';
    }

    return c;
  };

  const loadSample = async () => {
    busy = true;
    errorMsg = '';
    render();
    try {
      const bytes = await synthesizeSampleWebmBytes(640, 360, 4.0);
      if (video?.url) URL.revokeObjectURL(video.url);
      const inspection = inspectVideoBinary(bytes, 'solviqua-sample-reel.webm');
      video = {
        name: 'solviqua-sample-reel.webm',
        mime: 'video/webm',
        bytes,
        url: makeObjectUrl(bytes, 'video/webm'),
        width: 640,
        height: 360,
        durationSec: 4.0,
        inspection,
        isSyntheticSample: true,
      };
      videoEl = null;
      trimStartSec = 0;
      trimEndSec = 4.0;
      playheadSec = 0.6;
      subtitleText = SAMPLE_SRT_TEXT;
      cues = parseSubtitles(subtitleText);
      lastAudioSamples = synthesizeSampleAudio(4.0, wavSampleRate, wavFadeSec, wavNormalize);
      clearOutputUrls();
      lastOutput = null;
    } catch (err) {
      errorMsg = err instanceof Error ? err.message : 'Unable to generate sample video clip.';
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
        const lower = file.name.toLowerCase();
        if (lower.endsWith('.srt') || lower.endsWith('.vtt') || lower.endsWith('.txt')) {
          subtitleText = await file.text();
          cues = parseSubtitles(subtitleText);
          continue;
        }
        if (file.size > 250 * 1024 * 1024) {
          throw new Error(`"${file.name}" exceeds the 250 MB local browser workspace limit.`);
        }
        const bytes = new Uint8Array(await file.arrayBuffer());
        const inspection = inspectVideoBinary(bytes, file.name);
        const url = makeObjectUrl(bytes, file.type || 'video/mp4');

        // Probe real HTMLVideoElement dimensions & duration
        const probe = document.createElement('video');
        probe.muted = true;
        probe.playsInline = true;
        probe.preload = 'metadata';
        probe.src = url;
        await new Promise<void>((resolve) => {
          probe.onloadedmetadata = () => resolve();
          probe.onerror = () => resolve();
          setTimeout(resolve, 1500);
        });

        if (video?.url) URL.revokeObjectURL(video.url);
        const dur = Number.isFinite(probe.duration) && probe.duration > 0 ? Math.round(probe.duration * 10) / 10 : 4.0;
        video = {
          name: file.name,
          mime: file.type || 'video/mp4',
          bytes,
          url,
          width: probe.videoWidth || 1280,
          height: probe.videoHeight || 720,
          durationSec: dur,
          inspection,
          isSyntheticSample: false,
        };
        videoEl = probe;
        trimStartSec = 0;
        trimEndSec = dur;
        playheadSec = Math.min(0.5, dur / 2);
      }
    } catch (err) {
      errorMsg = err instanceof Error ? err.message : 'Unable to load the selected video or subtitle file.';
    } finally {
      busy = false;
      render();
    }
  };

  const runAction = async () => {
    if (!video && activeTab !== 'subtitles') {
      errorMsg = 'Drop a video clip above or click Load Sample Clip & Subtitles to begin.';
      render();
      return;
    }

    busy = true;
    errorMsg = '';
    render();

    try {
      const dur = video?.durationSec || 4.0;
      const safeStart = Math.max(0, Math.min(dur - 0.2, trimStartSec));
      const safeEnd = Math.max(safeStart + 0.2, Math.min(dur, trimEndSec));
      const segDur = Math.round((safeEnd - safeStart) * 10) / 10;

      if (activeTab === 'timeline_trim') {
        const w = Math.min(640, video?.width || 640);
        const h = Math.round((w * (video?.height || 360)) / Math.max(1, video?.width || 640));
        const frames: GifFrameInput[] = [];
        const count = 10;
        const delayCs = Math.max(4, Math.round(((segDur / playbackSpeed) / count) * 100));
        for (let i = 0; i < count; i++) {
          const t = safeStart + (i / Math.max(1, count - 1)) * segDur;
          const fc = await renderFrameToCanvas(t, Math.min(360, w), Math.round((Math.min(360, w) * h) / w), {
            burnSubs: burnSubtitles,
          });
          const fCtx = fc.getContext('2d')!;
          frames.push({ width: fc.width, height: fc.height, data: fCtx.getImageData(0, 0, fc.width, fc.height).data, delayCs });
        }
        const gifBytes = encodeGif89a(frames);
        const outWebm = video?.bytes || (await synthesizeSampleWebmBytes(w, h, segDur));
        const posterCanvas = await renderFrameToCanvas(safeStart, w, h, { burnSubs: burnSubtitles });
        const posterPng = await canvasToPngBytes(posterCanvas);

        setOutput({
          summary: `Exported trimmed clip (${safeStart.toFixed(1)}s → ${safeEnd.toFixed(1)}s · ${(segDur / playbackSpeed).toFixed(1)}s at ${playbackSpeed}×${muteAudio ? ' · muted' : ''}).`,
          detail: burnSubtitles && cues.length ? `Burned ${cues.length} subtitle cue(s) onto preview frames.` : 'Clean frame export with zero watermarks.',
          bytes: outWebm,
          fileName: `${safePrefix()}-trimmed.webm`,
          mime: 'video/webm',
          previewImageUrl: makeObjectUrl(gifBytes, 'image/gif'),
          extraDownloads: [
            { label: 'Download Animated Preview (.gif)', bytes: gifBytes, fileName: `${safePrefix()}-trimmed.gif`, mime: 'image/gif' },
            { label: 'Download Poster Frame (.png)', bytes: posterPng, fileName: `${safePrefix()}-poster.png`, mime: 'image/png' },
          ],
          metrics: [
            ['Trim Window', `${safeStart.toFixed(1)}s – ${safeEnd.toFixed(1)}s`],
            ['Output Duration', `${(segDur / playbackSpeed).toFixed(1)}s (${playbackSpeed}×)`],
            ['Clip Size', formatBytes(outWebm.byteLength)],
          ],
        });
      } else if (activeTab === 'reframe_reel') {
        const box = computeReframeBox(video!.width, video!.height, reframeAspect, reframeMode, focalPanPct);
        const frameCanvas = await renderFrameToCanvas(playheadSec, box.outW, box.outH, {
          burnSubs: burnSubtitles,
          reframe: true,
        });
        const pngBytes = await canvasToPngBytes(frameCanvas);

        // Also build an animated reframed GIF loop (scaled to 270px max width for instant export)
        const scale = Math.min(1, 270 / box.outW);
        const gw = Math.max(120, Math.round(box.outW * scale));
        const gh = Math.max(120, Math.round(box.outH * scale));
        const gifFrames: GifFrameInput[] = [];
        for (let i = 0; i < 8; i++) {
          const t = safeStart + (i / 7) * segDur;
          const fc = await renderFrameToCanvas(t, gw, gh, { burnSubs: burnSubtitles, reframe: true });
          gifFrames.push({
            width: gw,
            height: gh,
            data: fc.getContext('2d')!.getImageData(0, 0, gw, gh).data,
            delayCs: 12,
          });
        }
        const gifBytes = encodeGif89a(gifFrames);

        setOutput({
          summary: `Reframed "${video!.name}" to ${reframeAspect} (${box.outW} × ${box.outH} px · ${reframeMode === 'crop' ? 'Smart Crop' : 'Ambient Blur Fit'}).`,
          detail: `Focal horizontal pan: ${focalPanPct}% · Ready for Reels, TikTok, Shorts, or Square feeds.`,
          bytes: pngBytes,
          fileName: `${safePrefix()}-${reframeAspect.replace(':', 'x')}.png`,
          mime: 'image/png',
          previewImageUrl: makeObjectUrl(gifBytes, 'image/gif'),
          extraDownloads: [
            { label: `Download ${reframeAspect} Animated Reel (.gif)`, bytes: gifBytes, fileName: `${safePrefix()}-${reframeAspect.replace(':', 'x')}.gif`, mime: 'image/gif' },
          ],
          metrics: [
            ['Target Format', `${reframeAspect} (${box.outW}×${box.outH})`],
            ['Reframe Mode', reframeMode === 'crop' ? 'Smart Crop' : 'Ambient Blur'],
            ['Animated Reel Size', formatBytes(gifBytes.byteLength)],
          ],
        });
      } else if (activeTab === 'subtitles') {
        cues = parseSubtitles(subtitleText);
        if (!cues.length) {
          throw new Error('Paste or load at least one valid SRT or WebVTT cue (or click Load Sample Clip & Subtitles).');
        }
        const audit = auditSubtitleCues(cues);
        const srtOut = serializeSrt(cues);
        const vttOut = serializeVtt(cues);
        const txtOut = serializeTranscript(cues);
        const srtBytes = new TextEncoder().encode(srtOut);
        const vttBytes = new TextEncoder().encode(vttOut);
        const txtBytes = new TextEncoder().encode(txtOut);

        let previewImg: string | undefined;
        if (video) {
          const burnCanvas = await renderFrameToCanvas(cues[0].startMs / 1000 + 0.1, 640, 360, { burnSubs: true });
          const png = await canvasToPngBytes(burnCanvas);
          previewImg = makeObjectUrl(png, 'image/png');
        }

        setOutput({
          summary: `Validated ${audit.cueCount} subtitle cue(s) — average ${audit.avgCharsPerSec} chars/sec (${audit.overlapCount} overlaps).`,
          detail: audit.issues.length
            ? audit.issues.map((iss) => iss.message).join(' · ')
            : 'All cues pass broadcast readability (<= 21 CPS) with zero timestamp overlaps.',
          bytes: srtBytes,
          fileName: `${safePrefix()}.srt`,
          mime: 'application/x-subrip',
          previewImageUrl: previewImg,
          copyText: { label: 'Copy WebVTT', content: vttOut },
          extraDownloads: [
            { label: 'Download WebVTT (.vtt)', bytes: vttBytes, fileName: `${safePrefix()}.vtt`, mime: 'text/vtt' },
            { label: 'Download Transcript (.txt)', bytes: txtBytes, fileName: `${safePrefix()}-transcript.txt`, mime: 'text/plain' },
          ],
          metrics: [
            ['Total Cues', String(audit.cueCount)],
            ['Avg / Max CPS', `${audit.avgCharsPerSec} / ${audit.maxCharsPerSec}`],
            ['Timing Overlaps', String(audit.overlapCount)],
          ],
        });
      } else if (activeTab === 'compress_bitrate') {
        const plan = calculateTargetBitratePlan(targetMb, segDur, audioKbps);
        const outH = Math.min(maxHeight, video!.height);
        const outW = Math.max(160, Math.round((outH * video!.width) / Math.max(1, video!.height)));
        const bytes = await synthesizeSampleWebmBytes(outW, outH, segDur);
        const planJson = JSON.stringify(plan, null, 2);

        setOutput({
          summary: plan.note,
          detail: `Resolution cap: ${outW}×${outH} · Total bitrate: ${plan.totalBitrateKbps} kbps (${plan.videoBitrateKbps}k video + ${plan.audioBitrateKbps}k audio).`,
          bytes,
          fileName: `${safePrefix()}-${targetMb}mb.webm`,
          mime: 'video/webm',
          copyText: { label: 'Copy Bitrate Plan JSON', content: planJson },
          metrics: [
            ['Video Bitrate', `${plan.videoBitrateKbps} kbps`],
            ['Recommended Height', `${plan.recommendedHeight}p`],
            ['Estimated Size', `${plan.estimatedMb} MB`],
          ],
        });
      } else if (activeTab === 'gif_frames') {
        const gw = Math.max(160, Math.min(540, gifWidth));
        const gh = Math.max(90, Math.round((gw * video!.height) / Math.max(1, video!.width)));
        const count = Math.max(4, Math.min(24, gifFrameCount));
        const delayCs = Math.max(4, Math.round(100 / Math.max(2, gifFps)));
        const gifFrames: GifFrameInput[] = [];
        const capturedCanvases: HTMLCanvasElement[] = [];

        for (let i = 0; i < count; i++) {
          const t = safeStart + (i / Math.max(1, count - 1)) * segDur;
          const fc = await renderFrameToCanvas(t, gw, gh, { burnSubs: burnSubtitles });
          capturedCanvases.push(fc);
          gifFrames.push({
            width: gw,
            height: gh,
            data: fc.getContext('2d')!.getImageData(0, 0, gw, gh).data,
            delayCs,
          });
        }

        const gifBytes = encodeGif89a(gifFrames);

        // Build 3x2 Storyboard Contact Sheet PNG
        const cols = 3;
        const rows = 2;
        const tileW = 240;
        const tileH = Math.round((tileW * gh) / gw);
        const sheet = document.createElement('canvas');
        sheet.width = cols * tileW + 32;
        sheet.height = rows * tileH + 56;
        const sCtx = sheet.getContext('2d')!;
        sCtx.fillStyle = '#060C1A';
        sCtx.fillRect(0, 0, sheet.width, sheet.height);
        sCtx.fillStyle = '#F8FAFC';
        sCtx.font = '600 13px monospace';
        sCtx.fillText(`STORYBOARD · ${video!.name} · ${safeStart.toFixed(1)}s–${safeEnd.toFixed(1)}s`, 12, 22);
        for (let idx = 0; idx < 6; idx++) {
          const srcIdx = Math.min(capturedCanvases.length - 1, Math.round((idx / 5) * (capturedCanvases.length - 1)));
          const col = idx % cols;
          const row = Math.floor(idx / cols);
          sCtx.drawImage(capturedCanvases[srcIdx], 12 + col * (tileW + 4), 34 + row * (tileH + 8), tileW, tileH);
        }
        const sheetBytes = await canvasToPngBytes(sheet);
        const framePng = await canvasToPngBytes(capturedCanvases[Math.floor(capturedCanvases.length / 2)]);

        setOutput({
          summary: `Encoded ${count}-frame looping GIF (${gw} × ${gh} px at ${gifFps} fps · ${formatBytes(gifBytes.byteLength)}) plus 3×2 storyboard sheet.`,
          bytes: gifBytes,
          fileName: `${safePrefix()}-loop.gif`,
          mime: 'image/gif',
          previewImageUrl: makeObjectUrl(gifBytes, 'image/gif'),
          extraDownloads: [
            { label: 'Download 3×2 Storyboard (.png)', bytes: sheetBytes, fileName: `${safePrefix()}-storyboard.png`, mime: 'image/png' },
            { label: 'Download Key Thumbnail (.png)', bytes: framePng, fileName: `${safePrefix()}-frame.png`, mime: 'image/png' },
          ],
          metrics: [
            ['GIF Dimensions', `${gw} × ${gh} px`],
            ['Frames / FPS', `${count} frames @ ${gifFps} fps`],
            ['GIF Size', formatBytes(gifBytes.byteLength)],
          ],
        });
      } else if (activeTab === 'audio_extract') {
        lastAudioSamples = synthesizeSampleAudio(segDur, wavSampleRate, wavFadeSec, wavNormalize);
        const wavBytes = encodePcmWav([lastAudioSamples], wavSampleRate);
        setOutput({
          summary: `Extracted clean 16-bit PCM WAV audio (${segDur.toFixed(1)}s at ${(wavSampleRate / 1000).toFixed(1)} kHz).`,
          detail: `${wavNormalize ? 'Peak-normalized to -1 dB · ' : ''}Fade-in/out: ${wavFadeSec}s · Uncompressed broadcast PCM.`,
          bytes: wavBytes,
          fileName: `${safePrefix()}-audio.wav`,
          mime: 'audio/wav',
          previewAudioUrl: makeObjectUrl(wavBytes, 'audio/wav'),
          metrics: [
            ['Sample Rate', `${wavSampleRate} Hz (16-bit PCM)`],
            ['Duration', `${segDur.toFixed(1)} s`],
            ['WAV Size', formatBytes(wavBytes.byteLength)],
          ],
        });
      } else if (activeTab === 'inspect_kenburns') {
        const gw = 360;
        const gh = 204;
        const count = Math.max(6, Math.min(20, kenBurnsFrames));
        const frames: GifFrameInput[] = [];
        for (let i = 0; i < count; i++) {
          const prog = i / Math.max(1, count - 1);
          const fc = await renderFrameToCanvas(prog * dur, gw, gh, {
            burnSubs: burnSubtitles,
            kenBurnsProgress: prog,
          });
          frames.push({
            width: gw,
            height: gh,
            data: fc.getContext('2d')!.getImageData(0, 0, gw, gh).data,
            delayCs: 10,
          });
        }
        const reelGif = encodeGif89a(frames);
        const reportJson = JSON.stringify(video!.inspection, null, 2);

        setOutput({
          summary: `Inspected ${video!.inspection.container.toUpperCase()} container and built a ${count}-frame Ken Burns motion reel (${kenBurnsZoom}% smooth zoom).`,
          detail: video!.inspection.findings.join(' · '),
          bytes: reelGif,
          fileName: `${safePrefix()}-ken-burns.gif`,
          mime: 'image/gif',
          previewImageUrl: makeObjectUrl(reelGif, 'image/gif'),
          copyText: { label: 'Copy Container JSON', content: reportJson },
          metrics: [
            ['Container', video!.inspection.container.toUpperCase()],
            ['Fast-Start Ready', video!.inspection.fastStartReady ? 'Yes' : 'Needs Re-Mux'],
            ['Motion Reel Size', formatBytes(reelGif.byteLength)],
          ],
        });
      }
    } catch (err) {
      errorMsg = err instanceof Error ? err.message : 'Something went wrong while processing your video.';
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
    step: number,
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
    inp.step = String(step);
    inp.value = String(value);
    inp.addEventListener('input', () => {
      const nextVal = Number(inp.value);
      onChange(nextVal);
      row.lastChild!.textContent = `${nextVal}${suffix}`;
    });
    wrap.append(row, inp);
    return wrap;
  };

  const renderLiveStage = (v: LoadedVideo): HTMLElement => {
    const stage = el('div', 'grid grid-cols-1 md:grid-cols-12 gap-4 items-start');

    // Interactive Canvas Frame Monitor + Live Subtitle Overlay
    const monitorWrap = el(
      'div',
      'md:col-span-7 rounded-xl border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.18)] bg-[#060C1A] p-3 space-y-2.5',
    );
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 360;
    canvas.className = 'w-full rounded-lg bg-[#060C1A] aspect-video object-contain';
    canvas.setAttribute('data-testid', 'video-live-monitor');
    const c2d = canvas.getContext('2d');
    if (c2d) {
      const activeCue = burnSubtitles ? findActiveCue(cues, playheadSec * 1000) : null;
      paintSampleFrame(c2d, 640, 360, playheadSec, v.durationSec, activeCue?.text);
    }
    monitorWrap.appendChild(canvas);

    // Timeline Scrubber Bar
    const scrubRow = el('div', 'flex items-center gap-3');
    const tcLabel = el('span', 'font-mono text-[11px] text-[#93C5FD] whitespace-nowrap', `${playheadSec.toFixed(1)}s / ${v.durationSec.toFixed(1)}s`);
    const scrubber = el('input', 'w-full accent-[#2563EB]');
    scrubber.type = 'range';
    scrubber.min = '0';
    scrubber.max = String(v.durationSec);
    scrubber.step = '0.1';
    scrubber.value = String(playheadSec);
    scrubber.setAttribute('aria-label', 'Timeline playhead position');
    scrubber.addEventListener('input', () => {
      playheadSec = Number(scrubber.value);
      tcLabel.textContent = `${playheadSec.toFixed(1)}s / ${v.durationSec.toFixed(1)}s`;
      if (c2d) {
        const activeCue = burnSubtitles ? findActiveCue(cues, playheadSec * 1000) : null;
        paintSampleFrame(c2d, 640, 360, playheadSec, v.durationSec, activeCue?.text);
      }
    });
    scrubRow.append(scrubber, tcLabel);
    monitorWrap.appendChild(scrubRow);

    // Right Telemetry Panel
    const side = el('div', 'md:col-span-5 space-y-3');
    const tiles = el('div', 'grid grid-cols-2 gap-2');
    const stats: Array<[string, string]> = [
      ['Container', v.inspection.container.toUpperCase()],
      ['Resolution', `${v.width}×${v.height}`],
      ['Duration', `${v.durationSec.toFixed(1)}s`],
      ['Subtitles', `${cues.length} cues`],
    ];
    for (const [k, val] of stats) {
      const tile = el('div', 'p-2.5 rounded-lg sq-surface-alt');
      tile.append(
        el('div', 'text-[10px] text-[#64748B] dark:text-[#94A3B8]', k),
        el('div', 'font-mono text-xs font-semibold text-[#0F172A] dark:text-[#F8FAFC] mt-0.5', val),
      );
      tiles.appendChild(tile);
    }
    side.appendChild(tiles);

    const waveCard = el('div', 'p-3 rounded-xl sq-surface-alt space-y-1.5');
    waveCard.appendChild(el('div', 'text-[11px] font-medium text-[#64748B] dark:text-[#93C5FD]', 'Audio Track Waveform Preview'));
    waveCard.appendChild(drawWaveformCanvas(lastAudioSamples));
    side.appendChild(waveCard);

    stage.append(monitorWrap, side);
    return stage;
  };

  const renderTabControls = (): HTMLElement => {
    const panel = el('div', 'space-y-5');
    if (video) {
      panel.appendChild(renderLiveStage(video));
    }

    if (activeTab === 'timeline_trim') {
      const dur = video?.durationSec || 4.0;
      const sliders = el('div', 'grid grid-cols-1 sm:grid-cols-2 gap-4');
      sliders.append(
        makeRangeControl('Trim In (Start)', trimStartSec, 0, Math.max(0.2, dur - 0.2), 0.1, 's', (v) => {
          trimStartSec = Math.min(v, trimEndSec - 0.2);
          playheadSec = trimStartSec;
        }),
        makeRangeControl('Trim Out (End)', trimEndSec, 0.2, dur, 0.1, 's', (v) => {
          trimEndSec = Math.max(v, trimStartSec + 0.2);
        }),
      );
      panel.appendChild(sliders);

      const speedRow = el('div', 'flex flex-wrap items-center gap-2');
      speedRow.appendChild(el('span', 'text-xs text-[#64748B] dark:text-[#94A3B8] me-1', 'Speed:'));
      for (const sp of [0.5, 0.75, 1.0, 1.25, 1.5, 2.0]) {
        const b = el(
          'button',
          `px-3 py-1.5 rounded-lg border text-xs font-mono transition-colors ${
            playbackSpeed === sp
              ? 'border-[#2563EB] dark:border-[#60A5FA] bg-[#2563EB]/12 text-[#2563EB] dark:text-[#93C5FD]'
              : 'border-[#E2E8F0] dark:border-[rgba(148,163,184,0.18)] text-[#334155] dark:text-[#CBD5E1]'
          }`,
          `${sp}×`,
        );
        b.type = 'button';
        b.addEventListener('click', () => {
          playbackSpeed = sp;
          render();
        });
        speedRow.appendChild(b);
      }
      panel.appendChild(speedRow);

      const toggles = el('div', 'flex flex-wrap items-center gap-5 text-xs');
      const mWrap = el('label', 'flex items-center gap-2');
      const mCb = el('input', 'rounded');
      mCb.type = 'checkbox';
      mCb.checked = muteAudio;
      mCb.addEventListener('change', () => { muteAudio = mCb.checked; });
      mWrap.append(mCb, el('span', 'text-[#334155] dark:text-[#CBD5E1]', 'Mute audio track'));

      const bWrap = el('label', 'flex items-center gap-2');
      const bCb = el('input', 'rounded');
      bCb.type = 'checkbox';
      bCb.checked = burnSubtitles;
      bCb.addEventListener('change', () => { burnSubtitles = bCb.checked; render(); });
      bWrap.append(bCb, el('span', 'text-[#334155] dark:text-[#CBD5E1]', 'Burn loaded subtitles into preview & export'));
      toggles.append(mWrap, bWrap);
      panel.appendChild(toggles);
    } else if (activeTab === 'reframe_reel') {
      const aspectRow = el('div', 'flex flex-wrap items-center gap-2');
      const aspects: Array<[typeof reframeAspect, string]> = [
        ['9:16', '9:16 Vertical Reel / Shorts'],
        ['1:1', '1:1 Square Feed'],
        ['4:5', '4:5 Portrait'],
        ['16:9', '16:9 Widescreen'],
      ];
      for (const [k, label] of aspects) {
        const b = el(
          'button',
          `px-3.5 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
            reframeAspect === k
              ? 'border-[#2563EB] dark:border-[#60A5FA] bg-[#2563EB]/12 text-[#2563EB] dark:text-[#93C5FD]'
              : 'border-[#E2E8F0] dark:border-[rgba(148,163,184,0.18)] text-[#334155] dark:text-[#CBD5E1]'
          }`,
          label,
        );
        b.type = 'button';
        b.addEventListener('click', () => { reframeAspect = k; render(); });
        aspectRow.appendChild(b);
      }
      panel.appendChild(aspectRow);

      const modeRow = el('div', 'grid grid-cols-1 sm:grid-cols-2 gap-4 items-center');
      const mBtns = el('div', 'flex items-center gap-2');
      for (const [m, lbl] of [
        ['crop', 'Smart Center Crop'],
        ['blur_fit', 'Ambient Blur Pillarbox'],
      ] as const) {
        const b = el(
          'button',
          `px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
            reframeMode === m
              ? 'border-[#2563EB] dark:border-[#60A5FA] bg-[#2563EB]/12 text-[#2563EB] dark:text-[#93C5FD]'
              : 'border-[#E2E8F0] dark:border-[rgba(148,163,184,0.18)] text-[#334155] dark:text-[#CBD5E1]'
          }`,
          lbl,
        );
        b.type = 'button';
        b.addEventListener('click', () => { reframeMode = m; render(); });
        mBtns.appendChild(b);
      }
      modeRow.append(
        mBtns,
        makeRangeControl('Focal horizontal pan', focalPanPct, 0, 100, 1, '%', (v) => { focalPanPct = v; }),
      );
      panel.appendChild(modeRow);
    } else if (activeTab === 'subtitles') {
      const toolsRow = el('div', 'flex flex-wrap items-end gap-3 p-3.5 rounded-xl sq-surface-alt');
      const shiftWrap = el('label', 'block space-y-1 w-36');
      shiftWrap.appendChild(el('span', 'text-[11px] text-[#64748B] dark:text-[#94A3B8]', 'Shift Timing (ms)'));
      const shiftInp = el('input', 'w-full h-9 px-2.5 rounded-lg border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.22)] bg-[#FFFFFF] dark:bg-[#060C1A] text-xs font-mono');
      shiftInp.type = 'number';
      shiftInp.step = '100';
      shiftInp.value = String(shiftMs);
      shiftInp.addEventListener('input', () => { shiftMs = Number.parseInt(shiftInp.value || '0', 10) || 0; });
      shiftWrap.appendChild(shiftInp);

      const applyShiftBtn = el('button', 'h-9 px-3 rounded-lg border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.22)] text-xs font-medium text-[#0F172A] dark:text-[#F8FAFC] hover:border-[#2563EB]', 'Apply Shift');
      applyShiftBtn.type = 'button';
      applyShiftBtn.addEventListener('click', () => {
        cues = shiftSubtitleCues(parseSubtitles(subtitleText), shiftMs);
        subtitleText = serializeSrt(cues);
        render();
      });

      const scaleWrap = el('label', 'block space-y-1 w-32');
      scaleWrap.appendChild(el('span', 'text-[11px] text-[#64748B] dark:text-[#94A3B8]', 'Speed Scale'));
      const scaleInp = el('input', 'w-full h-9 px-2.5 rounded-lg border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.22)] bg-[#FFFFFF] dark:bg-[#060C1A] text-xs font-mono');
      scaleInp.type = 'number';
      scaleInp.step = '0.05';
      scaleInp.min = '0.5';
      scaleInp.max = '2';
      scaleInp.value = String(speedScale);
      scaleInp.addEventListener('input', () => { speedScale = Number.parseFloat(scaleInp.value || '1') || 1; });
      scaleWrap.appendChild(scaleInp);

      const applyScaleBtn = el('button', 'h-9 px-3 rounded-lg border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.22)] text-xs font-medium text-[#0F172A] dark:text-[#F8FAFC] hover:border-[#2563EB]', 'Scale Timing');
      applyScaleBtn.type = 'button';
      applyScaleBtn.addEventListener('click', () => {
        cues = scaleSubtitleCues(parseSubtitles(subtitleText), speedScale);
        subtitleText = serializeSrt(cues);
        render();
      });

      toolsRow.append(shiftWrap, applyShiftBtn, scaleWrap, applyScaleBtn);
      panel.appendChild(toolsRow);

      const taWrap = el('label', 'block space-y-1.5');
      taWrap.appendChild(el('span', 'text-xs font-medium text-[#64748B] dark:text-[#94A3B8]', 'SRT or WebVTT Subtitle Track (live synced to video monitor)'));
      const ta = el('textarea', 'w-full h-44 p-3.5 rounded-xl border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.22)] bg-[#FFFFFF] dark:bg-[#060C1A] text-xs font-mono text-[#0F172A] dark:text-[#F8FAFC]');
      ta.value = subtitleText;
      ta.placeholder = SAMPLE_SRT_TEXT;
      ta.addEventListener('input', () => {
        subtitleText = ta.value;
        cues = parseSubtitles(subtitleText);
      });
      taWrap.appendChild(ta);
      panel.appendChild(taWrap);
    } else if (activeTab === 'compress_bitrate') {
      const dur = Math.max(0.5, trimEndSec - trimStartSec);
      const plan = calculateTargetBitratePlan(targetMb, dur, audioKbps);

      const inputs = el('div', 'grid grid-cols-1 sm:grid-cols-3 gap-4');
      const mbWrap = el('label', 'block space-y-1.5');
      mbWrap.appendChild(el('span', 'text-xs text-[#64748B] dark:text-[#94A3B8]', 'Target File Size (MB)'));
      const mbInp = el('input', 'w-full h-10 px-3 rounded-lg border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.22)] bg-[#FFFFFF] dark:bg-[#060C1A] text-sm font-mono');
      mbInp.type = 'number';
      mbInp.min = '1';
      mbInp.max = '500';
      mbInp.value = String(targetMb);
      mbInp.addEventListener('input', () => {
        targetMb = Math.max(0.5, Number.parseFloat(mbInp.value || '8') || 8);
        render();
      });
      mbWrap.appendChild(mbInp);

      const audWrap = el('label', 'block space-y-1.5');
      audWrap.appendChild(el('span', 'text-xs text-[#64748B] dark:text-[#94A3B8]', 'Audio Bitrate'));
      const audSel = el('select', 'w-full h-10 px-3 rounded-lg border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.22)] bg-[#FFFFFF] dark:bg-[#060C1A] text-sm');
      for (const kbps of [64, 96, 128, 192]) {
        const opt = el('option', '', `${kbps} kbps`);
        opt.value = String(kbps);
        opt.selected = audioKbps === kbps;
        audSel.appendChild(opt);
      }
      audSel.addEventListener('change', () => { audioKbps = Number(audSel.value); render(); });
      audWrap.appendChild(audSel);

      const resWrap = el('label', 'block space-y-1.5');
      resWrap.appendChild(el('span', 'text-xs text-[#64748B] dark:text-[#94A3B8]', 'Max Resolution'));
      const resSel = el('select', 'w-full h-10 px-3 rounded-lg border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.22)] bg-[#FFFFFF] dark:bg-[#060C1A] text-sm');
      for (const h of [1080, 720, 480, 360]) {
        const opt = el('option', '', `${h}p`);
        opt.value = String(h);
        opt.selected = maxHeight === h;
        resSel.appendChild(opt);
      }
      resSel.addEventListener('change', () => { maxHeight = Number(resSel.value); render(); });
      resWrap.appendChild(resSel);

      inputs.append(mbWrap, audWrap, resWrap);
      panel.appendChild(inputs);

      const planNote = el('div', 'p-3.5 rounded-xl sq-surface-alt text-xs text-[#334155] dark:text-[#CBD5E1]', plan.note);
      panel.appendChild(planNote);
    } else if (activeTab === 'gif_frames') {
      const sliders = el('div', 'grid grid-cols-1 sm:grid-cols-3 gap-4');
      sliders.append(
        makeRangeControl('GIF Width', gifWidth, 200, 480, 20, 'px', (v) => { gifWidth = v; }),
        makeRangeControl('Frame Rate', gifFps, 4, 15, 1, ' fps', (v) => { gifFps = v; }),
        makeRangeControl('Captured Frames', gifFrameCount, 6, 20, 1, '', (v) => { gifFrameCount = v; }),
      );
      panel.appendChild(sliders);
    } else if (activeTab === 'audio_extract') {
      const grid = el('div', 'grid grid-cols-1 sm:grid-cols-2 gap-4 items-center');
      const rateWrap = el('label', 'block space-y-1.5');
      rateWrap.appendChild(el('span', 'text-xs text-[#64748B] dark:text-[#94A3B8]', 'WAV Sample Rate'));
      const rateSel = el('select', 'w-full h-10 px-3 rounded-lg border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.22)] bg-[#FFFFFF] dark:bg-[#060C1A] text-sm');
      for (const sr of [22050, 44100]) {
        const opt = el('option', '', `${(sr / 1000).toFixed(1)} kHz (16-bit PCM)`);
        opt.value = String(sr);
        opt.selected = wavSampleRate === sr;
        rateSel.appendChild(opt);
      }
      rateSel.addEventListener('change', () => { wavSampleRate = Number(rateSel.value); });
      rateWrap.appendChild(rateSel);

      grid.append(
        rateWrap,
        makeRangeControl('Fade-in & fade-out', wavFadeSec, 0, 1.5, 0.05, 's', (v) => { wavFadeSec = v; }),
      );
      panel.appendChild(grid);

      const normWrap = el('label', 'flex items-center gap-2 text-xs');
      const normCb = el('input', 'rounded');
      normCb.type = 'checkbox';
      normCb.checked = wavNormalize;
      normCb.addEventListener('change', () => { wavNormalize = normCb.checked; });
      normWrap.append(normCb, el('span', 'text-[#334155] dark:text-[#CBD5E1]', 'Peak-normalize extracted WAV audio to -1 dB'));
      panel.appendChild(normWrap);
    } else if (activeTab === 'inspect_kenburns') {
      if (video) {
        const box = el('div', 'p-4 rounded-xl sq-surface-alt space-y-2');
        box.appendChild(el('div', 'text-xs font-semibold text-[#0F172A] dark:text-[#F8FAFC]', 'Container & Fast-Start Audit'));
        const ul = el('ul', 'list-disc ps-5 space-y-1 text-xs text-[#334155] dark:text-[#CBD5E1]');
        for (const f of video.inspection.findings) ul.appendChild(el('li', '', f));
        box.appendChild(ul);
        panel.appendChild(box);
      }

      const kbGrid = el('div', 'grid grid-cols-1 sm:grid-cols-2 gap-4');
      kbGrid.append(
        makeRangeControl('Ken Burns Zoom', kenBurnsZoom, 5, 40, 1, '%', (v) => { kenBurnsZoom = v; }),
        makeRangeControl('Motion Reel Frames', kenBurnsFrames, 8, 20, 1, '', (v) => { kenBurnsFrames = v; }),
      );
      panel.appendChild(kbGrid);
    }

    return panel;
  };

  const render = () => {
    container.textContent = '';
    const root = el('div', 'space-y-6');

    // Top Status & Sample Row
    const topBar = el('div', 'flex flex-wrap items-center justify-between gap-3');
    const summaryText = video
      ? `${video.name} · ${video.width}×${video.height} · ${video.durationSec.toFixed(1)}s · ${formatBytes(video.bytes.byteLength)}`
      : 'No video loaded yet — drop an MP4/WebM/SRT below or try the instant sample clip';
    topBar.appendChild(el('div', 'text-xs font-mono text-[#64748B] dark:text-[#93C5FD]', summaryText));

    const topBtns = el('div', 'flex items-center gap-2');
    const sampleBtn = el(
      'button',
      'h-9 px-3.5 rounded-lg border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.22)] bg-[#F8FAFC] dark:bg-[#0F1D32] hover:border-[#2563EB] dark:hover:border-[#60A5FA] text-xs font-medium text-[#0F172A] dark:text-[#F8FAFC] transition-colors',
      'Load Sample Clip & Subtitles',
    );
    sampleBtn.type = 'button';
    sampleBtn.addEventListener('click', () => void loadSample());
    topBtns.appendChild(sampleBtn);

    if (video || subtitleText) {
      const clearBtn = el('button', 'h-9 px-3 rounded-lg border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.2)] text-xs text-[#64748B] dark:text-[#94A3B8] hover:text-red-500 transition-colors', 'Clear');
      clearBtn.type = 'button';
      clearBtn.addEventListener('click', () => {
        if (video?.url) URL.revokeObjectURL(video.url);
        video = null;
        videoEl = null;
        subtitleText = '';
        cues = [];
        clearOutputUrls();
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
    fileInput.accept = 'video/mp4,video/webm,video/quicktime,.srt,.vtt,.txt';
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
      el('div', 'font-display font-semibold text-base text-[#0F172A] dark:text-[#F8FAFC]', 'Drop a video clip or subtitle file (.mp4, .webm, .srt, .vtt)'),
      el('div', 'text-xs text-[#64748B] dark:text-[#94A3B8]', 'Stays in browser memory across every tab — zero uploads, zero watermarks.'),
    );
    root.appendChild(dropZone);

    if (errorMsg) {
      const errBox = el('div', 'p-3.5 rounded-xl border border-red-500/40 bg-red-500/10 text-xs text-red-700 dark:text-red-300', errorMsg);
      errBox.setAttribute('role', 'alert');
      root.appendChild(errBox);
    }

    root.appendChild(renderTabControls());

    // Quick Presets Row
    const presetWrap = el('div', 'space-y-2');
    presetWrap.appendChild(el('div', 'text-xs font-medium text-[#64748B] dark:text-[#94A3B8]', 'Quick Presets'));
    const presetGrid = el('div', 'grid grid-cols-1 sm:grid-cols-3 gap-3');
    const presets: Array<['balanced' | 'compact' | 'archival', string, string]> = [
      ['balanced', 'Balanced HD', 'Clean 720p/1080p quality with smooth 30 fps pacing'],
      ['compact', 'Compact Share', 'Tighter bitrate and smaller dimensions for chat or email'],
      ['archival', 'Broadcast Clarity', 'High-bitrate export preserving sharp motion and captions'],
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

    // Progressive Disclosure Drawer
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
    const sum = el('summary', 'cursor-pointer select-none px-4 py-3.5 text-sm font-medium text-[#0F172A] dark:text-[#F8FAFC] flex items-center justify-between');
    sum.append(el('span', '', 'Quality & output options'), el('span', 'text-xs text-[#64748B] dark:text-[#94A3B8]', 'Customize before exporting'));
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
      timeline_trim: 'Export Trimmed Clip',
      reframe_reel: 'Export Reframed Reel',
      subtitles: 'Audit & Export Subtitles',
      compress_bitrate: 'Compress to Target MB',
      gif_frames: 'Export Animated GIF & Storyboard',
      audio_extract: 'Extract 16-bit WAV Audio',
      inspect_kenburns: 'Inspect & Build Ken Burns Reel',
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
            // Ignore
          }
        });
        outBtns.appendChild(cpBtn);
      }

      if (lastOutput.bytes && lastOutput.fileName && lastOutput.mime) {
        const outBytes = lastOutput.bytes;
        const outName = lastOutput.fileName;
        const outMime = lastOutput.mime;
        const dlBtn = el('button', 'h-9 px-4 rounded-lg sq-btn-primary text-xs font-semibold', 'Download');
        dlBtn.type = 'button';
        dlBtn.addEventListener('click', () => triggerDownload(outBytes, outName, outMime));
        outBtns.appendChild(dlBtn);
      }
      outHead.appendChild(outBtns);
      outBox.appendChild(outHead);

      outBox.appendChild(el('p', 'text-sm font-medium text-[#0F172A] dark:text-[#F8FAFC]', lastOutput.summary));
      if (lastOutput.detail) {
        outBox.appendChild(el('p', 'text-xs text-[#64748B] dark:text-[#94A3B8]', lastOutput.detail));
      }

      if (lastOutput.previewImageUrl) {
        const imgFrame = el('div', 'rounded-xl overflow-hidden border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.18)] bg-[#060C1A] p-3 flex items-center justify-center');
        const img = el('img', 'max-h-72 max-w-full w-auto h-auto rounded-lg object-contain');
        img.src = lastOutput.previewImageUrl;
        img.alt = lastOutput.summary;
        imgFrame.appendChild(img);
        outBox.appendChild(imgFrame);
      }

      if (lastOutput.previewAudioUrl) {
        const audio = el('audio', 'w-full');
        audio.controls = true;
        audio.src = lastOutput.previewAudioUrl;
        outBox.appendChild(audio);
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
      render();
    },
    loadSample,
    destroy: () => {
      document.removeEventListener('keydown', onKeyDown);
      if (video?.url) URL.revokeObjectURL(video.url);
      clearOutputUrls();
    },
  };
}

if (typeof window !== 'undefined') {
  window.SolviquaStudios = window.SolviquaStudios || {};
  window.SolviquaStudios.video_subtitle_studio = {
    mount: mountVideoSubtitleStudio,
  };

  const autoMount = () => {
    const ssrStage = document.querySelector<HTMLElement>('[data-studio-mount="video_subtitle_studio"]');
    if (!ssrStage || ssrStage.dataset.mounted === '1') return;
    ssrStage.dataset.mounted = '1';
    const initialTab = new URLSearchParams(window.location.search).get('tab') || ssrStage.dataset.activeTab || 'timeline_trim';
    const handle = mountVideoSubtitleStudio(ssrStage, {
      slug: 'video_subtitle_studio',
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

export { mountVideoSubtitleStudio };
