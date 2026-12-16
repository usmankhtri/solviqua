/**
 * Pure, decoupled video timeline, subtitle, bitrate, animated GIF89a (LZW),
 * PCM WAV, and binary MP4/WebM container inspection core for Solviqua's
 * Browser Video & Subtitle Studio.
 *
 * Zero DOM dependencies — runs identically in headless Node (`node:test`)
 * and modern browsers.
 */

export interface SubtitleCue {
  id: number;
  startMs: number;
  endMs: number;
  text: string;
}

export interface SubtitleAuditIssue {
  cueId: number;
  severity: 'warn' | 'error';
  message: string;
}

export interface SubtitleAuditReport {
  cueCount: number;
  totalDurationMs: number;
  avgCharsPerSec: number;
  maxCharsPerSec: number;
  overlapCount: number;
  issues: SubtitleAuditIssue[];
}

export interface BitratePlan {
  targetMb: number;
  durationSec: number;
  totalBitrateKbps: number;
  audioBitrateKbps: number;
  videoBitrateKbps: number;
  recommendedHeight: number;
  estimatedMb: number;
  feasible: boolean;
  note: string;
}

export interface ReframeBox {
  srcX: number;
  srcY: number;
  srcW: number;
  srcH: number;
  outW: number;
  outH: number;
  drawX: number;
  drawY: number;
  drawW: number;
  drawH: number;
}

export interface VideoContainerInspection {
  fileName: string;
  container: 'mp4' | 'mov' | 'webm' | 'mkv' | 'unknown';
  brand: string;
  sizeBytes: number;
  hasMoov: boolean;
  hasMdat: boolean;
  fastStartReady: boolean;
  boxes: string[];
  findings: string[];
}

export interface GifFrameInput {
  width: number;
  height: number;
  data: Uint8ClampedArray;
  delayCs?: number; // centiseconds (1/100 s), e.g. 10 = 10fps
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatTimecode(ms: number, sep: ',' | '.' = ','): string {
  const safe = Math.max(0, Math.round(ms));
  const hours = Math.floor(safe / 3_600_000);
  const mins = Math.floor((safe % 3_600_000) / 60_000);
  const secs = Math.floor((safe % 60_000) / 1000);
  const millis = safe % 1000;
  return (
    `${String(hours).padStart(2, '0')}:` +
    `${String(mins).padStart(2, '0')}:` +
    `${String(secs).padStart(2, '0')}${sep}` +
    `${String(millis).padStart(3, '0')}`
  );
}

export function parseTimecodeMs(raw: string): number {
  const cleaned = (raw || '').trim().replace(',', '.');
  const parts = cleaned.split(':');
  if (parts.length < 2 || parts.length > 3) {
    throw new Error(`Invalid timestamp "${raw}"`);
  }
  let hours = 0;
  let mins = 0;
  let secPart = '';
  if (parts.length === 3) {
    hours = Number.parseInt(parts[0], 10);
    mins = Number.parseInt(parts[1], 10);
    secPart = parts[2];
  } else {
    mins = Number.parseInt(parts[0], 10);
    secPart = parts[1];
  }
  const [secStr, msStr = '0'] = secPart.split('.');
  const secs = Number.parseInt(secStr, 10);
  const ms = Number.parseInt(msStr.padEnd(3, '0').slice(0, 3), 10);
  if ([hours, mins, secs, ms].some((n) => Number.isNaN(n) || n < 0)) {
    throw new Error(`Invalid numeric timestamp "${raw}"`);
  }
  return ((hours * 3600 + mins * 60 + secs) * 1000) + ms;
}

/**
 * Parse both SRT and WebVTT subtitle documents into normalized SubtitleCue[].
 */
export function parseSubtitles(input: string): SubtitleCue[] {
  const normalized = (input || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  if (!normalized) return [];

  const blocks = normalized.split(/\n{2,}/);
  const cues: SubtitleCue[] = [];
  let seq = 1;

  for (const block of blocks) {
    const lines = block
      .split('\n')
      .map((l) => l.trimEnd())
      .filter((l) => l.trim().length > 0);
    if (!lines.length) continue;
    if (lines[0].toUpperCase().startsWith('WEBVTT') || lines[0].toUpperCase().startsWith('NOTE')) {
      continue;
    }

    const timingIdx = lines.findIndex((l) => l.includes('-->'));
    if (timingIdx < 0) continue;

    const timingLine = lines[timingIdx];
    const [rawStart, rawRest] = timingLine.split('-->');
    if (!rawStart || !rawRest) continue;
    // Strip WebVTT cue settings after end timestamp (e.g. "align:middle")
    const rawEnd = rawRest.trim().split(/\s+/)[0];
    try {
      const startMs = parseTimecodeMs(rawStart.trim());
      const endMs = parseTimecodeMs(rawEnd);
      const text = lines
        .slice(timingIdx + 1)
        .join('\n')
        .replace(/<[^>]+>/g, '')
        .trim();
      if (!text) continue;
      cues.push({ id: seq++, startMs, endMs: Math.max(endMs, startMs + 200), text });
    } catch {
      // Skip malformed cue block gracefully
    }
  }

  return cues.sort((a, b) => a.startMs - b.startMs).map((c, idx) => ({ ...c, id: idx + 1 }));
}

export function serializeSrt(cues: SubtitleCue[]): string {
  return cues
    .map(
      (c, idx) =>
        `${idx + 1}\n${formatTimecode(c.startMs, ',')} --> ${formatTimecode(c.endMs, ',')}\n${c.text.trim()}`,
    )
    .join('\n\n');
}

export function serializeVtt(cues: SubtitleCue[]): string {
  const body = cues
    .map(
      (c, idx) =>
        `${idx + 1}\n${formatTimecode(c.startMs, '.')} --> ${formatTimecode(c.endMs, '.')}\n${c.text.trim()}`,
    )
    .join('\n\n');
  return `WEBVTT\n\n${body}`;
}

export function serializeTranscript(cues: SubtitleCue[]): string {
  return cues.map((c) => `[${formatTimecode(c.startMs, '.').slice(0, 8)}] ${c.text.replace(/\n+/g, ' ')}`).join('\n');
}

export function shiftSubtitleCues(cues: SubtitleCue[], offsetMs: number): SubtitleCue[] {
  return cues.map((c) => {
    const startMs = Math.max(0, Math.round(c.startMs + offsetMs));
    const dur = Math.max(200, c.endMs - c.startMs);
    return { ...c, startMs, endMs: startMs + dur };
  });
}

export function scaleSubtitleCues(cues: SubtitleCue[], speedFactor: number): SubtitleCue[] {
  const safe = Math.max(0.25, Math.min(4, speedFactor));
  return cues.map((c) => {
    const startMs = Math.max(0, Math.round(c.startMs / safe));
    const endMs = Math.max(startMs + 200, Math.round(c.endMs / safe));
    return { ...c, startMs, endMs };
  });
}

export function findActiveCue(cues: SubtitleCue[], timeMs: number): SubtitleCue | null {
  for (const cue of cues) {
    if (timeMs >= cue.startMs && timeMs <= cue.endMs) return cue;
  }
  return null;
}

/**
 * Audit subtitle readability (CPS > 21, line length > 42 chars, overlaps, short durations).
 */
export function auditSubtitleCues(cues: SubtitleCue[]): SubtitleAuditReport {
  const issues: SubtitleAuditIssue[] = [];
  let overlapCount = 0;
  let cpsSum = 0;
  let maxCps = 0;
  let lastEnd = 0;

  for (let i = 0; i < cues.length; i++) {
    const c = cues[i];
    const durSec = Math.max(0.05, (c.endMs - c.startMs) / 1000);
    const charLen = c.text.replace(/\s+/g, ' ').trim().length;
    const cps = Math.round((charLen / durSec) * 10) / 10;
    cpsSum += cps;
    if (cps > maxCps) maxCps = cps;
    if (c.endMs > lastEnd) lastEnd = c.endMs;

    if (c.endMs <= c.startMs) {
      issues.push({ cueId: c.id, severity: 'error', message: `Cue #${c.id} ends before it starts.` });
    }
    if (i > 0 && c.startMs < cues[i - 1].endMs) {
      overlapCount++;
      issues.push({
        cueId: c.id,
        severity: 'error',
        message: `Cue #${c.id} overlaps previous cue #${cues[i - 1].id}.`,
      });
    }
    if (cps > 21) {
      issues.push({
        cueId: c.id,
        severity: 'warn',
        message: `Cue #${c.id} reads fast (${cps} chars/sec; broadcast target <= 21 CPS).`,
      });
    }
    const maxLine = Math.max(...c.text.split('\n').map((l) => l.length), 0);
    if (maxLine > 46) {
      issues.push({
        cueId: c.id,
        severity: 'warn',
        message: `Cue #${c.id} has a ${maxLine}-character line (recommended <= 42 chars).`,
      });
    }
  }

  return {
    cueCount: cues.length,
    totalDurationMs: lastEnd,
    avgCharsPerSec: cues.length ? Math.round((cpsSum / cues.length) * 10) / 10 : 0,
    maxCharsPerSec: maxCps,
    overlapCount,
    issues,
  };
}

/**
 * Compute exact video + audio bitrate budget to hit a Target MB file size.
 */
export function calculateTargetBitratePlan(
  targetMb: number,
  durationSec: number,
  audioBitrateKbps = 96,
): BitratePlan {
  const safeDur = Math.max(0.5, durationSec);
  const safeTarget = Math.max(0.25, targetMb);
  // 4% container overhead safety margin
  const usableBits = safeTarget * 1024 * 1024 * 8 * 0.96;
  const totalBitrateKbps = Math.floor(usableBits / safeDur / 1000);
  const clampedAudio = Math.min(Math.max(32, audioBitrateKbps), Math.max(32, Math.floor(totalBitrateKbps * 0.35)));
  const videoBitrateKbps = Math.max(120, totalBitrateKbps - clampedAudio);
  const estimatedMb = Math.round((((videoBitrateKbps + clampedAudio) * 1000 * safeDur) / 8 / (1024 * 1024)) * 100) / 100;

  let recommendedHeight = 1080;
  if (videoBitrateKbps < 500) recommendedHeight = 360;
  else if (videoBitrateKbps < 1200) recommendedHeight = 480;
  else if (videoBitrateKbps < 3200) recommendedHeight = 720;

  const feasible = totalBitrateKbps >= 180;
  const note = feasible
    ? `Target ${safeTarget} MB fits cleanly at ${recommendedHeight}p (~${videoBitrateKbps} kbps video + ${clampedAudio} kbps audio).`
    : `Target ${safeTarget} MB is very tight for ${safeDur.toFixed(1)}s — consider trimming or raising the MB budget.`;

  return {
    targetMb: safeTarget,
    durationSec: safeDur,
    totalBitrateKbps,
    audioBitrateKbps: clampedAudio,
    videoBitrateKbps,
    recommendedHeight,
    estimatedMb,
    feasible,
    note,
  };
}

/**
 * Compute exact crop or pillarbox reframe geometry for social aspect ratios.
 */
export function computeReframeBox(
  srcW: number,
  srcH: number,
  targetAspect: '9:16' | '1:1' | '4:5' | '16:9',
  mode: 'crop' | 'blur_fit',
  focalPanPct = 50, // 0 = left, 50 = center, 100 = right
): ReframeBox {
  const targetDims: Record<typeof targetAspect, [number, number]> = {
    '9:16': [540, 960],
    '1:1': [720, 720],
    '4:5': [640, 800],
    '16:9': [960, 540],
  };
  const [outW, outH] = targetDims[targetAspect];
  const outRatio = outW / outH;
  const srcRatio = srcW / Math.max(1, srcH);

  if (mode === 'crop') {
    if (srcRatio > outRatio) {
      const cropW = Math.max(1, Math.round(srcH * outRatio));
      const maxOffset = Math.max(0, srcW - cropW);
      const pan = Math.max(0, Math.min(100, focalPanPct)) / 100;
      return {
        srcX: Math.round(maxOffset * pan),
        srcY: 0,
        srcW: cropW,
        srcH,
        outW,
        outH,
        drawX: 0,
        drawY: 0,
        drawW: outW,
        drawH: outH,
      };
    }
    const cropH = Math.max(1, Math.round(srcW / outRatio));
    const maxOffset = Math.max(0, srcH - cropH);
    return {
      srcX: 0,
      srcY: Math.round(maxOffset * 0.5),
      srcW,
      srcH: cropH,
      outW,
      outH,
      drawX: 0,
      drawY: 0,
      drawW: outW,
      drawH: outH,
    };
  }

  // Fit inside frame while leaving room for ambient blurred backdrop
  const scale = Math.min(outW / Math.max(1, srcW), outH / Math.max(1, srcH));
  const drawW = Math.round(srcW * scale);
  const drawH = Math.round(srcH * scale);
  return {
    srcX: 0,
    srcY: 0,
    srcW,
    srcH,
    outW,
    outH,
    drawX: Math.floor((outW - drawW) / 2),
    drawY: Math.floor((outH - drawH) / 2),
    drawW,
    drawH,
  };
}

/**
 * Pure-TypeScript GIF89a + LZW animated GIF encoder (6×6×6 web-safe RGB cube +
 * 40 grayscale levels = 256-color global palette) with Netscape infinite looping.
 */
export function encodeGif89a(frames: GifFrameInput[]): Uint8Array {
  if (!frames.length) throw new Error('At least one frame is required to encode an animated GIF.');
  const { width, height } = frames[0];
  if (width <= 0 || height <= 0) throw new Error('Invalid frame dimensions.');

  // Build deterministic 256-color Global Color Table (6x6x6 RGB cube + 40 grays)
  const palette = new Uint8Array(256 * 3);
  let p = 0;
  for (let r = 0; r < 6; r++) {
    for (let g = 0; g < 6; g++) {
      for (let b = 0; b < 6; b++) {
        palette[p++] = Math.round((r * 255) / 5);
        palette[p++] = Math.round((g * 255) / 5);
        palette[p++] = Math.round((b * 255) / 5);
      }
    }
  }
  for (let i = 0; i < 40; i++) {
    const v = Math.round((i * 255) / 39);
    palette[p++] = v;
    palette[p++] = v;
    palette[p++] = v;
  }

  const out: number[] = [];
  const pushStr = (s: string) => {
    for (let i = 0; i < s.length; i++) out.push(s.charCodeAt(i));
  };
  const pushU16 = (v: number) => {
    out.push(v & 0xff, (v >> 8) & 0xff);
  };

  // Header + Logical Screen Descriptor
  pushStr('GIF89a');
  pushU16(width);
  pushU16(height);
  out.push(0xf7, 0x00, 0x00); // GCT flag=1, color res=7, size=7 (256 colors)
  for (let i = 0; i < palette.length; i++) out.push(palette[i]);

  // NETSCAPE 2.0 Application Extension (infinite loop)
  out.push(0x21, 0xff, 0x0b);
  pushStr('NETSCAPE2.0');
  out.push(0x03, 0x01, 0x00, 0x00, 0x00);

  // LZW compressor for 8-bit color indices
  const lzwEncode = (indices: Uint8Array): number[] => {
    const minCodeSize = 8;
    const clearCode = 256;
    const eoiCode = 257;
    const bytes: number[] = [];
    let bitBuf = 0;
    let bitCount = 0;

    const emit = (code: number, size: number) => {
      bitBuf |= code << bitCount;
      bitCount += size;
      while (bitCount >= 8) {
        bytes.push(bitBuf & 0xff);
        bitBuf >>= 8;
        bitCount -= 8;
      }
    };

    let codeSize = minCodeSize + 1;
    let nextCode = 258;
    let dict = new Map<number, number>();

    emit(clearCode, codeSize);
    let prefix = indices[0];

    for (let i = 1; i < indices.length; i++) {
      const k = indices[i];
      const key = (prefix << 8) | k;
      const hit = dict.get(key);
      if (hit !== undefined) {
        prefix = hit;
      } else {
        emit(prefix, codeSize);
        if (nextCode < 4096) {
          dict.set(key, nextCode++);
          if (nextCode > (1 << codeSize) && codeSize < 12) {
            codeSize++;
          }
        } else {
          emit(clearCode, codeSize);
          dict = new Map<number, number>();
          codeSize = minCodeSize + 1;
          nextCode = 258;
        }
        prefix = k;
      }
    }

    emit(prefix, codeSize);
    emit(eoiCode, codeSize);
    if (bitCount > 0) bytes.push(bitBuf & 0xff);
    return bytes;
  };

  for (const frame of frames) {
    const delayCs = Math.max(2, Math.min(200, Math.round(frame.delayCs ?? 10)));
    // Graphic Control Extension
    out.push(0x21, 0xf9, 0x04, 0x04);
    pushU16(delayCs);
    out.push(0x00, 0x00);

    // Image Descriptor
    out.push(0x2c);
    pushU16(0);
    pushU16(0);
    pushU16(width);
    pushU16(height);
    out.push(0x00);

    // Quantize RGBA frame to 6x6x6 cube indices quickly
    const indices = new Uint8Array(width * height);
    const d = frame.data;
    for (let px = 0; px < width * height; px++) {
      const i = px * 4;
      const r = d[i];
      const g = d[i + 1];
      const b = d[i + 2];
      const ri = Math.round((r * 5) / 255);
      const gi = Math.round((g * 5) / 255);
      const bi = Math.round((b * 5) / 255);
      indices[px] = ri * 36 + gi * 6 + bi;
    }

    // LZW minimum code size + sub-blocks (max 255 bytes each)
    out.push(8);
    const compressed = lzwEncode(indices);
    let offset = 0;
    while (offset < compressed.length) {
      const chunkLen = Math.min(255, compressed.length - offset);
      out.push(chunkLen);
      for (let j = 0; j < chunkLen; j++) out.push(compressed[offset + j]);
      offset += chunkLen;
    }
    out.push(0x00); // Block terminator
  }

  out.push(0x3b); // GIF trailer
  return new Uint8Array(out);
}

/**
 * Pure-TypeScript 16-bit PCM WAV encoder from normalized mono/stereo Float32 samples.
 */
export function encodePcmWav(
  channels: Float32Array[],
  sampleRate = 44100,
): Uint8Array {
  const numChannels = Math.max(1, Math.min(2, channels.length));
  const numFrames = channels[0]?.length || 0;
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const dataSize = numFrames * blockAlign;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeAscii = (off: number, str: string) => {
    for (let i = 0; i < str.length; i++) view.setUint8(off + i, str.charCodeAt(i));
  };

  writeAscii(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeAscii(8, 'WAVE');
  writeAscii(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM fmt chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true); // bits per sample
  writeAscii(36, 'data');
  view.setUint32(40, dataSize, true);

  let pos = 44;
  for (let i = 0; i < numFrames; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      const s = Math.max(-1, Math.min(1, channels[ch][i] ?? 0));
      view.setInt16(pos, s < 0 ? Math.round(s * 0x8000) : Math.round(s * 0x7fff), true);
      pos += 2;
    }
  }
  return new Uint8Array(buffer);
}

/**
 * Pure binary MP4/MOV ISO-BMFF & WebM/MKV EBML container inspector.
 */
export function inspectVideoBinary(bytes: Uint8Array, fileName = 'clip.mp4'): VideoContainerInspection {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let container: VideoContainerInspection['container'] = 'unknown';
  let brand = '';
  let hasMoov = false;
  let hasMdat = false;
  let fastStartReady = false;
  const boxes: string[] = [];
  const findings: string[] = [];

  if (
    bytes.length >= 12 &&
    bytes[4] === 0x66 &&
    bytes[5] === 0x74 &&
    bytes[6] === 0x79 &&
    bytes[7] === 0x70
  ) {
    brand = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]).trim();
    container = brand.toLowerCase() === 'qt' ? 'mov' : 'mp4';

    let pos = 0;
    let moovPos = -1;
    let mdatPos = -1;
    while (pos + 8 <= bytes.length && boxes.length < 24) {
      let boxSize = view.getUint32(pos, false);
      const boxType = String.fromCharCode(bytes[pos + 4], bytes[pos + 5], bytes[pos + 6], bytes[pos + 7]);
      boxes.push(boxType);
      if (boxType === 'moov') {
        hasMoov = true;
        if (moovPos < 0) moovPos = pos;
      } else if (boxType === 'mdat') {
        hasMdat = true;
        if (mdatPos < 0) mdatPos = pos;
      }
      if (boxSize === 0) break;
      if (boxSize === 1 && pos + 16 <= bytes.length) {
        boxSize = Number(view.getBigUint64(pos + 8, false));
      }
      if (boxSize < 8) break;
      pos += boxSize;
    }
    fastStartReady = hasMoov && (mdatPos < 0 || moovPos < mdatPos);
    findings.push(`ISO-BMFF brand "${brand}" (${boxes.join(' -> ')})`);
    findings.push(
      fastStartReady
        ? 'Fast-Start ready: moov atom appears before mdat for instant web streaming.'
        : 'moov atom sits after mdat (re-muxing with faststart speeds up web playback).',
    );
  } else if (
    bytes.length >= 12 &&
    bytes[0] === 0x1a &&
    bytes[1] === 0x45 &&
    bytes[2] === 0xdf &&
    bytes[3] === 0xa3
  ) {
    const headerAscii = new TextDecoder('latin1').decode(bytes.subarray(0, Math.min(128, bytes.length))).toLowerCase();
    container = headerAscii.includes('webm') ? 'webm' : 'mkv';
    brand = container;
    fastStartReady = true;
    boxes.push('EBML', 'Segment');
    findings.push(`Valid ${container.toUpperCase()} EBML container detected.`);
    findings.push('Browser-native streaming format with progressive playback support.');
  } else {
    findings.push('Unrecognized container header — load an MP4, MOV, or WebM clip.');
  }

  return {
    fileName,
    container,
    brand,
    sizeBytes: bytes.byteLength,
    hasMoov,
    hasMdat,
    fastStartReady,
    boxes,
    findings,
  };
}

export const SAMPLE_SRT_TEXT = `1
00:00:00,200 --> 00:00:01,500
Welcome to Solviqua Video Studio.

2
00:00:01,600 --> 00:00:02,800
Trim clips, reframe to 9:16, and burn crisp captions.

3
00:00:02,900 --> 00:00:04,000
Export looping GIFs and clean WAV audio locally.`;
