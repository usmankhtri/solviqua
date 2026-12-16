/**
 * Solviqua Giant Studio #4 — Audio & Podcast Mastering DAW (Browser Bundle).
 *
 * Bundled automatically to `static/studios/audio_podcast_daw.js` and mounted
 * lazily by FastAPI SSR (`templates/tool.html`) and preview `StudioShell`.
 * Runs 100% locally in browser memory with zero uploads or watermarks.
 */

import {
  applyPitchSpeedAndReverb,
  applyVoiceDenoiseAndEq,
  computeFftSpectrum,
  convertAudioFormat,
  encodeWavWithMetadata,
  formatBytes,
  inspectAudioBinary,
  masterLoudnessAndLimit,
  measureAudioLoudness,
  splitStereoStems,
  synthesizeSamplePodcastMix,
  trimAndFadeAudio,
  type AudioBufferData,
  type AudioContainerInspection,
  type LoudnessReport,
  type SpectrumAnalysis,
} from '../lib/audioStudioCore';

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

interface LoadedAudioTrack {
  name: string;
  mime: string;
  rawBytes: Uint8Array;
  audio: AudioBufferData;
  sourceUrl: string;
  inspection: AudioContainerInspection;
  loudness: LoudnessReport;
  spectrum: SpectrumAnalysis;
}

interface OutputResult {
  summary: string;
  detail?: string;
  bytes?: Uint8Array;
  fileName?: string;
  mime?: string;
  previewAudioUrl?: string;
  previewImageUrl?: string;
  processedAudio?: AudioBufferData;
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
        reject(new Error('Unable to encode PNG cover art.'));
        return;
      }
      resolve(new Uint8Array(await blob.arrayBuffer()));
    }, 'image/png');
  });
}

/**
 * Fallback 16-bit PCM WAV decoder when Web Audio API decodeAudioData is unavailable.
 */
function decodePcmWavFallback(bytes: Uint8Array): AudioBufferData | null {
  if (bytes.length < 44) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const ascii = (s: number, l: number) => String.fromCharCode(...bytes.subarray(s, s + l));
  if (ascii(0, 4) !== 'RIFF' || ascii(8, 4) !== 'WAVE') return null;

  let pos = 12;
  let numChannels = 1;
  let sampleRate = 44100;
  let bits = 16;
  let dataStart = -1;
  let dataSize = 0;

  while (pos + 8 <= bytes.length) {
    const id = ascii(pos, 4);
    const sz = view.getUint32(pos + 4, true);
    if (id === 'fmt ' && sz >= 16) {
      numChannels = view.getUint16(pos + 10, true);
      sampleRate = view.getUint32(pos + 12, true);
      bits = view.getUint16(pos + 22, true);
    } else if (id === 'data') {
      dataStart = pos + 8;
      dataSize = Math.min(sz, bytes.length - dataStart);
      break;
    }
    pos += 8 + sz + (sz % 2);
  }

  if (dataStart < 0 || bits !== 16 || numChannels < 1 || numChannels > 2) return null;
  const frameCount = Math.floor(dataSize / (numChannels * 2));
  const channels = Array.from({ length: numChannels }, () => new Float32Array(frameCount));
  let ptr = dataStart;
  for (let i = 0; i < frameCount; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      channels[ch][i] = view.getInt16(ptr, true) / 32768;
      ptr += 2;
    }
  }
  return { channels, sampleRate };
}

async function decodeBrowserAudio(bytes: Uint8Array): Promise<AudioBufferData> {
  const Ctor =
    (typeof window !== 'undefined' &&
      (window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext)) ||
    null;
  if (Ctor) {
    let ctx: AudioContext | null = null;
    try {
      ctx = new Ctor();
      const copy = new Uint8Array(bytes.byteLength);
      copy.set(bytes);
      const decoded = await ctx.decodeAudioData(copy.buffer);
      const chCount = Math.min(2, decoded.numberOfChannels);
      const channels: Float32Array[] = [];
      for (let c = 0; c < chCount; c++) {
        channels.push(new Float32Array(decoded.getChannelData(c)));
      }
      return { channels, sampleRate: decoded.sampleRate };
    } catch {
      // Fall back to direct PCM WAV parser
    } finally {
      if (ctx) {
        try {
          await ctx.close();
        } catch {
          // Ignore close error
        }
      }
    }
  }
  const wav = decodePcmWavFallback(bytes);
  if (wav) return wav;
  throw new Error('Could not decode audio file in browser. Please try a standard WAV, MP3, OGG, or FLAC track.');
}

function drawStereoWaveformCanvas(
  audio: AudioBufferData,
  trimStartSec: number,
  trimEndSec: number,
): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 720;
  c.height = 148;
  c.className = 'w-full h-36 rounded-xl border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.18)] bg-[#060C1A]';
  c.setAttribute('data-testid', 'audio-waveform-canvas');
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const w = c.width;
  const h = c.height;
  ctx.fillStyle = '#060C1A';
  ctx.fillRect(0, 0, w, h);

  const dur = Math.max(0.1, (audio.channels[0]?.length || 1) / audio.sampleRate);
  const selX1 = Math.max(0, Math.min(w, (trimStartSec / dur) * w));
  const selX2 = Math.max(selX1 + 2, Math.min(w, (trimEndSec / dur) * w));

  // Highlight active In/Out trim region
  ctx.fillStyle = 'rgba(37, 99, 235, 0.16)';
  ctx.fillRect(selX1, 0, selX2 - selX1, h);

  // Center guide line
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
  ctx.beginPath();
  ctx.moveTo(0, h / 2);
  ctx.lineTo(w, h / 2);
  ctx.stroke();

  const ch0 = audio.channels[0];
  const ch1 = audio.channels[1] || ch0;
  const bars = 144;
  const step = Math.max(1, Math.floor(ch0.length / bars));
  const barW = w / bars;

  for (let i = 0; i < bars; i++) {
    let peakL = 0;
    let peakR = 0;
    const base = i * step;
    for (let j = 0; j < step && base + j < ch0.length; j++) {
      peakL = Math.max(peakL, Math.abs(ch0[base + j]));
      peakR = Math.max(peakR, Math.abs(ch1[base + j]));
    }
    const x = i * barW;
    const inRange = x >= selX1 && x <= selX2;
    ctx.fillStyle = inRange ? '#60A5FA' : 'rgba(100, 116, 139, 0.45)';
    const hL = Math.max(2, peakL * (h * 0.44));
    const hR = Math.max(2, peakR * (h * 0.44));
    ctx.fillRect(x + 1, h / 2 - hL, Math.max(2, barW - 2), hL);
    ctx.fillStyle = inRange ? '#93C5FD' : 'rgba(100, 116, 139, 0.35)';
    ctx.fillRect(x + 1, h / 2 + 1, Math.max(2, barW - 2), hR);
  }

  // Trim markers
  ctx.fillStyle = '#3B82F6';
  ctx.fillRect(selX1, 0, 2, h);
  ctx.fillRect(Math.max(0, selX2 - 2), 0, 2, h);

  return c;
}

function drawSpectrumCanvas(spectrum: SpectrumAnalysis): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 640;
  c.height = 136;
  c.className = 'w-full h-32 rounded-xl border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.18)] bg-[#060C1A]';
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  ctx.fillStyle = '#060C1A';
  ctx.fillRect(0, 0, c.width, c.height);

  const bins = spectrum.bins.slice(0, 64);
  if (!bins.length) return c;

  const padX = 16;
  const usableW = c.width - padX * 2;
  const barW = usableW / bins.length;
  for (let i = 0; i < bins.length; i++) {
    const db = Math.max(-72, Math.min(0, bins[i].magnitudeDb));
    const norm = (db + 72) / 72;
    const bh = Math.max(3, norm * (c.height - 32));
    const grad = ctx.createLinearGradient(0, c.height - bh, 0, c.height);
    grad.addColorStop(0, '#93C5FD');
    grad.addColorStop(1, '#2563EB');
    ctx.fillStyle = grad;
    ctx.fillRect(padX + i * barW + 1, c.height - 20 - bh, Math.max(2, barW - 2), bh);
  }

  ctx.fillStyle = '#94A3B8';
  ctx.font = '11px monospace';
  ctx.fillText('60 Hz', padX, c.height - 5);
  ctx.fillText('1 kHz', c.width * 0.42, c.height - 5);
  ctx.fillText('8 kHz+', c.width - 56, c.height - 5);
  return c;
}

function renderPodcastCoverCanvas(
  audio: AudioBufferData,
  episodeTitle: string,
  showName: string,
  theme: 'midnight' | 'emerald' | 'sunset',
): HTMLCanvasElement {
  const size = 1200;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const palettes = {
    midnight: { bg1: '#060C1A', bg2: '#0F2557', accent: '#60A5FA', bar: '#93C5FD' },
    emerald: { bg1: '#041411', bg2: '#0B3B2E', accent: '#34D399', bar: '#6EE7B7' },
    sunset: { bg1: '#18091B', bg2: '#4C1D4B', accent: '#FB7185', bar: '#FDA4AF' },
  };
  const pal = palettes[theme];

  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, pal.bg1);
  grad.addColorStop(1, pal.bg2);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Ambient glow orb
  const orb = ctx.createRadialGradient(size * 0.72, size * 0.28, 30, size * 0.72, size * 0.28, size * 0.55);
  orb.addColorStop(0, `${pal.accent}44`);
  orb.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = orb;
  ctx.fillRect(0, 0, size, size);

  // Subtle architectural frame
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.16)';
  ctx.lineWidth = 3;
  ctx.strokeRect(64, 64, size - 128, size - 128);

  // Show name overline
  ctx.fillStyle = pal.accent;
  ctx.font = '700 34px Inter, system-ui, sans-serif';
  ctx.fillText((showName || 'SOLVIQUA AUDIO SESSION').toUpperCase().slice(0, 36), 112, 178);

  // Episode Title (wrapped neatly up to 2 lines)
  ctx.fillStyle = '#F8FAFC';
  ctx.font = '700 84px Inter, system-ui, sans-serif';
  const words = (episodeTitle || 'Episode 01 — Broadcast Master').trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > size - 240 && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  lines.slice(0, 3).forEach((ln, idx) => {
    ctx.fillText(ln, 112, 310 + idx * 102);
  });

  // Real audio waveform centerpiece
  const ch = audio.channels[0];
  const barCount = 72;
  const step = Math.max(1, Math.floor(ch.length / barCount));
  const waveX = 112;
  const waveW = size - 224;
  const waveMidY = 820;
  const slot = waveW / barCount;

  for (let i = 0; i < barCount; i++) {
    let peak = 0;
    const base = i * step;
    for (let j = 0; j < step && base + j < ch.length; j++) {
      peak = Math.max(peak, Math.abs(ch[base + j]));
    }
    const bh = Math.max(16, peak * 340);
    ctx.fillStyle = i % 2 === 0 ? pal.bar : pal.accent;
    ctx.fillRect(waveX + i * slot + 3, waveMidY - bh / 2, Math.max(5, slot - 6), bh);
  }

  // Footer metadata line
  const dur = ((ch.length || 1) / audio.sampleRate).toFixed(1);
  ctx.fillStyle = 'rgba(203, 213, 225, 0.8)';
  ctx.font = '500 28px monospace';
  ctx.fillText(`${(audio.sampleRate / 1000).toFixed(1)} kHz · ${audio.channels.length === 2 ? 'STEREO' : 'MONO'} · ${dur}s`, 112, size - 116);

  return c;
}

function mountAudioPodcastDaw(container: HTMLElement, ctx: StudioMountContext): StudioMountHandle {
  let activeTab = ctx.activeTab || 'waveform_trim';
  let track: LoadedAudioTrack | null = null;
  let preset: 'podcast_voice' | 'streaming_music' | 'audiobook_acx' = 'podcast_voice';
  let detailedOpen = false;
  try {
    detailedOpen = localStorage.getItem('solviqua_detailed_open') === 'open';
  } catch {
    // Ignore storage errors
  }

  // Tab 1: Waveform Trim & Fade
  let trimStartSec = 0;
  let trimEndSec = 4.0;
  let fadeInSec = 0.15;
  let fadeOutSec = 0.25;
  let stripSilence = true;
  let silenceDb = -42;
  let reverseAudio = false;

  // Tab 2: Voice Denoise & 3-Band EQ
  let rumbleCutHz = 80;
  let gateThresholdDb = -44;
  let lowGainDb = -1.5;
  let midGainDb = 3.0;
  let highGainDb = 2.0;

  // Tab 3: Broadcast Loudness & Limiter
  let targetLufs = -16;
  let ceilingDb = -1.0;

  // Tab 4: Pitch, Speed & Room Reverb
  let speedMultiplier = 1.0;
  let semitones = 0;
  let reverbMixPct = 22;
  let reverbDecaySec = 0.9;

  // Tab 5: Stem Split
  let stemMode: 'vocal_isolate' | 'instrumental_karaoke' = 'vocal_isolate';

  // Tab 6: Format, Resample & Metadata
  let targetSampleRate = 44100;
  let targetChannels: 1 | 2 = 2;
  let tagTitle = 'Episode 01 — Broadcast Master';
  let tagArtist = 'Solviqua Studio Host';
  let tagAlbum = 'Calm Creative Sessions';
  let tagYear = '2026';
  let tagComment = 'Mastered locally in Solviqua Audio DAW';

  // Tab 7: Waveform Cover Art
  let coverTitle = 'Episode 01 — Broadcast Master';
  let coverShow = 'CALM CREATIVE SESSIONS';
  let coverTheme: 'midnight' | 'emerald' | 'sunset' = 'midnight';

  // Shared options & output
  let outputPrefix = 'solviqua-audio';
  let busy = false;
  let errorMsg = '';
  let lastOutput: OutputResult | null = null;

  const safePrefix = () =>
    (outputPrefix || 'solviqua-audio')
      .trim()
      .replace(/[^a-zA-Z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'solviqua-audio';

  const deferRevoke = (urls: Array<string | undefined>) => {
    const valid = urls.filter((u): u is string => Boolean(u));
    if (valid.length) {
      setTimeout(() => {
        for (const u of valid) URL.revokeObjectURL(u);
      }, 1500);
    }
  };

  const clearOutputUrls = () => {
    deferRevoke([lastOutput?.previewAudioUrl, lastOutput?.previewImageUrl]);
  };

  const setOutput = (next: OutputResult) => {
    clearOutputUrls();
    lastOutput = next;
  };

  const setTrackFromAudio = (name: string, audio: AudioBufferData, rawBytes?: Uint8Array, mime = 'audio/wav') => {
    const bytes = rawBytes || encodeWavWithMetadata(audio, { title: tagTitle, artist: tagArtist, album: tagAlbum, year: tagYear });
    const prevUrl = track?.sourceUrl;
    const inspection = inspectAudioBinary(bytes, name);
    const loudness = measureAudioLoudness(audio);
    const spectrum = computeFftSpectrum(audio, 1024);
    const dur = Math.round(((audio.channels[0]?.length || 1) / audio.sampleRate) * 10) / 10;

    track = {
      name,
      mime,
      rawBytes: bytes,
      audio,
      sourceUrl: makeObjectUrl(encodeWavWithMetadata(audio), 'audio/wav'),
      inspection,
      loudness,
      spectrum,
    };
    trimStartSec = 0;
    trimEndSec = Math.max(0.2, dur);
    if (prevUrl) deferRevoke([prevUrl]);
  };

  const applyPreset = (id: 'podcast_voice' | 'streaming_music' | 'audiobook_acx') => {
    preset = id;
    if (id === 'podcast_voice') {
      rumbleCutHz = 80;
      gateThresholdDb = -44;
      lowGainDb = -1.5;
      midGainDb = 3.0;
      highGainDb = 2.0;
      targetLufs = -16;
      ceilingDb = -1.0;
      targetSampleRate = 44100;
      targetChannels = 2;
    } else if (id === 'streaming_music') {
      rumbleCutHz = 0;
      gateThresholdDb = -80;
      lowGainDb = 1.5;
      midGainDb = 0.5;
      highGainDb = 1.5;
      targetLufs = -14;
      ceilingDb = -1.0;
      targetSampleRate = 44100;
      targetChannels = 2;
    } else {
      rumbleCutHz = 80;
      gateThresholdDb = -46;
      lowGainDb = -1.0;
      midGainDb = 2.0;
      highGainDb = 0.5;
      targetLufs = -20;
      ceilingDb = -3.0;
      targetSampleRate = 44100;
      targetChannels = 1;
    }
    render();
  };

  const loadSample = async () => {
    busy = true;
    errorMsg = '';
    render();
    try {
      const sampleAudio = synthesizeSamplePodcastMix(4.0, 22050);
      const taggedWav = encodeWavWithMetadata(sampleAudio, {
        title: tagTitle,
        artist: tagArtist,
        album: tagAlbum,
        year: tagYear,
        comment: tagComment,
      });
      setTrackFromAudio('solviqua-sample-podcast.wav', sampleAudio, taggedWav, 'audio/wav');
      clearOutputUrls();
      lastOutput = null;
    } catch (err) {
      errorMsg = err instanceof Error ? err.message : 'Unable to generate sample podcast mix.';
    } finally {
      busy = false;
      render();
    }
  };

  const ingestFiles = async (fileList: FileList | File[]) => {
    const file = Array.from(fileList)[0];
    if (!file) return;
    busy = true;
    errorMsg = '';
    render();
    try {
      if (file.size > 150 * 1024 * 1024) {
        throw new Error(`"${file.name}" exceeds the 150 MB browser-local audio workspace limit.`);
      }
      const bytes = new Uint8Array(await file.arrayBuffer());
      const decoded = await decodeBrowserAudio(bytes);
      setTrackFromAudio(file.name, decoded, bytes, file.type || 'audio/wav');
      if (track?.inspection.tags.INAM) tagTitle = track.inspection.tags.INAM;
      if (track?.inspection.tags.IART) tagArtist = track.inspection.tags.IART;
      if (track?.inspection.tags.IPRD) tagAlbum = track.inspection.tags.IPRD;
      clearOutputUrls();
      lastOutput = null;
    } catch (err) {
      errorMsg = err instanceof Error ? err.message : 'Unable to decode selected audio file.';
    } finally {
      busy = false;
      render();
    }
  };

  const runAction = async () => {
    if (!track) {
      errorMsg = 'Drop an audio track above or click Load Sample Podcast & Music Mix to begin.';
      render();
      return;
    }

    busy = true;
    errorMsg = '';
    render();

    try {
      if (activeTab === 'waveform_trim') {
        const processed = trimAndFadeAudio(track.audio, {
          startSec: trimStartSec,
          endSec: trimEndSec,
          fadeInSec,
          fadeOutSec,
          stripSilenceDb: stripSilence ? silenceDb : null,
          reverse: reverseAudio,
        });
        const wav = encodeWavWithMetadata(processed);
        const dur = ((processed.channels[0]?.length || 0) / processed.sampleRate).toFixed(2);
        setOutput({
          summary: `Exported trimmed waveform (${dur}s${stripSilence ? ' · silence stripped' : ''}${reverseAudio ? ' · reversed' : ''}).`,
          detail: `Fade-in ${fadeInSec.toFixed(2)}s · Fade-out ${fadeOutSec.toFixed(2)}s · Clean 16-bit PCM WAV.`,
          bytes: wav,
          fileName: `${safePrefix()}-trimmed.wav`,
          mime: 'audio/wav',
          previewAudioUrl: makeObjectUrl(wav, 'audio/wav'),
          processedAudio: processed,
          metrics: [
            ['Output Duration', `${dur} s`],
            ['Channels / Rate', `${processed.channels.length === 2 ? 'Stereo' : 'Mono'} · ${(processed.sampleRate / 1000).toFixed(1)} kHz`],
            ['WAV File Size', formatBytes(wav.byteLength)],
          ],
        });
      } else if (activeTab === 'voice_denoise_eq') {
        const processed = applyVoiceDenoiseAndEq(track.audio, {
          rumbleCutHz,
          gateThresholdDb,
          lowGainDb,
          midGainDb,
          highGainDb,
        });
        const wav = encodeWavWithMetadata(processed);
        const afterLoud = measureAudioLoudness(processed);
        setOutput({
          summary: `Cleaned voice track (${rumbleCutHz > 0 ? `${rumbleCutHz} Hz rumble cut` : 'full-band'} · EQ ${lowGainDb >= 0 ? '+' : ''}${lowGainDb}/${midGainDb >= 0 ? '+' : ''}${midGainDb}/${highGainDb >= 0 ? '+' : ''}${highGainDb} dB).`,
          detail: `Adaptive noise gate: ${gateThresholdDb <= -75 ? 'Off' : `${gateThresholdDb} dB threshold`} · Peak after EQ: ${afterLoud.peakDb} dB.`,
          bytes: wav,
          fileName: `${safePrefix()}-cleaned-eq.wav`,
          mime: 'audio/wav',
          previewAudioUrl: makeObjectUrl(wav, 'audio/wav'),
          processedAudio: processed,
          metrics: [
            ['Rumble Filter', rumbleCutHz > 0 ? `${rumbleCutHz} Hz HPF` : 'Bypassed'],
            ['Loudness After EQ', `${afterLoud.integratedLufs} LUFS`],
            ['True Peak', `${afterLoud.peakDb} dB`],
          ],
        });
      } else if (activeTab === 'loudness_master') {
        const { audio: mastered, appliedGainDb, before, after } = masterLoudnessAndLimit(
          track.audio,
          targetLufs,
          ceilingDb,
        );
        const wav = encodeWavWithMetadata(mastered);
        const reportJson = JSON.stringify({ targetLufs, ceilingDb, appliedGainDb, before, after }, null, 2);
        setOutput({
          summary: `Mastered audio to ${after.integratedLufs} LUFS (target ${targetLufs} LUFS · applied ${appliedGainDb >= 0 ? '+' : ''}${appliedGainDb} dB gain).`,
          detail: `True-peak limiter ceiling: ${ceilingDb.toFixed(1)} dBTP · Peak after limiting: ${after.peakDb} dB · ${after.acxNotes[0]}`,
          bytes: wav,
          fileName: `${safePrefix()}-master-${Math.abs(targetLufs)}lufs.wav`,
          mime: 'audio/wav',
          previewAudioUrl: makeObjectUrl(wav, 'audio/wav'),
          processedAudio: mastered,
          copyText: { label: 'Copy Loudness Report JSON', content: reportJson },
          metrics: [
            ['Before → After', `${before.integratedLufs} → ${after.integratedLufs} LUFS`],
            ['Peak Ceiling', `${after.peakDb} dB (max ${ceilingDb} dB)`],
            ['ACX Compliance', after.acxCompliant ? 'Pass' : 'Review RMS/Peak'],
          ],
        });
      } else if (activeTab === 'pitch_speed_reverb') {
        const processed = applyPitchSpeedAndReverb(track.audio, {
          speedMultiplier,
          semitones,
          reverbMixPct,
          reverbDecaySec,
        });
        const wav = encodeWavWithMetadata(processed);
        const dur = ((processed.channels[0]?.length || 0) / processed.sampleRate).toFixed(2);
        setOutput({
          summary: `Rendered ${speedMultiplier}× speed · ${semitones >= 0 ? '+' : ''}${semitones} semitones · ${reverbMixPct}% room reverb.`,
          detail: `Schroeder multi-tap room decay: ${reverbDecaySec.toFixed(1)}s · New duration: ${dur}s.`,
          bytes: wav,
          fileName: `${safePrefix()}-fx.wav`,
          mime: 'audio/wav',
          previewAudioUrl: makeObjectUrl(wav, 'audio/wav'),
          processedAudio: processed,
          metrics: [
            ['Speed / Pitch', `${speedMultiplier}× · ${semitones >= 0 ? '+' : ''}${semitones} st`],
            ['Room Reverb', `${reverbMixPct}% wet (${reverbDecaySec}s)`],
            ['Output Duration', `${dur} s`],
          ],
        });
      } else if (activeTab === 'stem_split') {
        const { primary, secondary, isStereoSource } = splitStereoStems(track.audio, stemMode);
        const primaryWav = encodeWavWithMetadata(primary);
        const secondaryWav = encodeWavWithMetadata(secondary);
        const primaryLabel = stemMode === 'vocal_isolate' ? 'Center Vocals' : 'Stereo Instrumental';
        const secondaryLabel = stemMode === 'vocal_isolate' ? 'Instrumental Stem' : 'Center Vocals Stem';
        const primarySlug = stemMode === 'vocal_isolate' ? 'vocals' : 'instrumental';
        const secondarySlug = stemMode === 'vocal_isolate' ? 'instrumental' : 'vocals';

        setOutput({
          summary: `Separated ${primaryLabel} and ${secondaryLabel} using phase-aware mid-side extraction.`,
          detail: isStereoSource
            ? 'Stereo source detected — center voice isolated from wide stereo accompaniment.'
            : 'Mono source detected — vocal band emphasis applied; stereo tracks give stronger karaoke cancellation.',
          bytes: primaryWav,
          fileName: `${safePrefix()}-${primarySlug}.wav`,
          mime: 'audio/wav',
          previewAudioUrl: makeObjectUrl(primaryWav, 'audio/wav'),
          processedAudio: primary,
          extraDownloads: [
            {
              label: `Download ${secondaryLabel} (.wav)`,
              bytes: secondaryWav,
              fileName: `${safePrefix()}-${secondarySlug}.wav`,
              mime: 'audio/wav',
            },
          ],
          metrics: [
            ['Primary Stem', primaryLabel],
            ['Source Channels', isStereoSource ? 'Stereo (Mid-Side Ready)' : 'Mono'],
            ['Primary Stem Size', formatBytes(primaryWav.byteLength)],
          ],
        });
      } else if (activeTab === 'convert_tags') {
        const converted = convertAudioFormat(track.audio, targetSampleRate, targetChannels);
        const taggedWav = encodeWavWithMetadata(converted, {
          title: tagTitle,
          artist: tagArtist,
          album: tagAlbum,
          year: tagYear,
          comment: tagComment,
        });
        const verified = inspectAudioBinary(taggedWav, `${safePrefix()}-tagged.wav`);
        const metaJson = JSON.stringify(verified, null, 2);

        setOutput({
          summary: `Converted to ${targetChannels === 2 ? 'Stereo' : 'Mono'} ${(targetSampleRate / 1000).toFixed(1)} kHz 16-bit WAV with ${Object.keys(verified.tags).length} embedded RIFF INFO tags.`,
          detail: verified.findings.join(' · '),
          bytes: taggedWav,
          fileName: `${safePrefix()}-${targetSampleRate}hz.wav`,
          mime: 'audio/wav',
          previewAudioUrl: makeObjectUrl(taggedWav, 'audio/wav'),
          processedAudio: converted,
          copyText: { label: 'Copy Audio Metadata JSON', content: metaJson },
          metrics: [
            ['Output Format', `${(targetSampleRate / 1000).toFixed(1)} kHz · ${targetChannels === 2 ? 'Stereo' : 'Mono'}`],
            ['Embedded Tags', `${Object.keys(verified.tags).length} RIFF INFO fields`],
            ['Output Size', formatBytes(taggedWav.byteLength)],
          ],
        });
      } else if (activeTab === 'waveform_cover') {
        const coverCanvas = renderPodcastCoverCanvas(track.audio, coverTitle, coverShow, coverTheme);
        const pngBytes = await canvasToPngBytes(coverCanvas);
        const specJson = JSON.stringify(
          {
            peakFreqHz: track.spectrum.peakFreqHz,
            lowEnergyPct: track.spectrum.lowEnergyPct,
            midEnergyPct: track.spectrum.midEnergyPct,
            highEnergyPct: track.spectrum.highEnergyPct,
          },
          null,
          2,
        );

        setOutput({
          summary: `Rendered 1200 × 1200 podcast waveform cover art PNG (${formatBytes(pngBytes.byteLength)}).`,
          detail: `Peak FFT frequency: ${track.spectrum.peakFreqHz} Hz · Tonal balance: ${track.spectrum.lowEnergyPct}% Low / ${track.spectrum.midEnergyPct}% Mid / ${track.spectrum.highEnergyPct}% High.`,
          bytes: pngBytes,
          fileName: `${safePrefix()}-cover-1200.png`,
          mime: 'image/png',
          previewImageUrl: makeObjectUrl(pngBytes, 'image/png'),
          copyText: { label: 'Copy Spectrum JSON', content: specJson },
          metrics: [
            ['Cover Dimensions', '1200 × 1200 px (PNG)'],
            ['Peak Frequency', `${track.spectrum.peakFreqHz} Hz`],
            ['Tonal Balance', `${track.spectrum.lowEnergyPct}% / ${track.spectrum.midEnergyPct}% / ${track.spectrum.highEnergyPct}%`],
          ],
        });
      }
    } catch (err) {
      errorMsg = err instanceof Error ? err.message : 'Something went wrong while processing your audio.';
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
    rerenderOnInput = false,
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
      if (rerenderOnInput) render();
    });
    wrap.append(row, inp);
    return wrap;
  };

  const renderLiveTrackStage = (t: LoadedAudioTrack): HTMLElement => {
    const stage = el('div', 'space-y-3');

    const waveCard = el('div', 'p-3.5 rounded-xl border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.18)] bg-[#060C1A] space-y-3');
    waveCard.appendChild(drawStereoWaveformCanvas(t.audio, trimStartSec, trimEndSec));

    const playerRow = el('div', 'flex flex-col sm:flex-row sm:items-center gap-3');
    const srcLabel = el('span', 'text-[11px] font-mono text-[#93C5FD] whitespace-nowrap', 'Source Track Preview');
    const audioEl = el('audio', 'w-full h-9');
    audioEl.controls = true;
    audioEl.src = t.sourceUrl;
    playerRow.append(srcLabel, audioEl);
    waveCard.appendChild(playerRow);
    stage.appendChild(waveCard);

    const metricsGrid = el('div', 'grid grid-cols-2 sm:grid-cols-4 gap-2.5');
    const tiles: Array<[string, string]> = [
      ['Integrated Loudness', `${t.loudness.integratedLufs} LUFS`],
      ['True Peak', `${t.loudness.peakDb} dB`],
      ['RMS Level', `${t.loudness.rmsDb} dB`],
      ['Format', `${t.audio.channels.length === 2 ? 'Stereo' : 'Mono'} · ${(t.audio.sampleRate / 1000).toFixed(1)}k`],
    ];
    for (const [k, val] of tiles) {
      const tile = el('div', 'p-2.5 rounded-lg sq-surface-alt');
      tile.append(
        el('div', 'text-[10px] text-[#64748B] dark:text-[#94A3B8]', k),
        el('div', 'font-mono text-xs font-semibold text-[#0F172A] dark:text-[#F8FAFC] mt-0.5', val),
      );
      metricsGrid.appendChild(tile);
    }
    stage.appendChild(metricsGrid);

    return stage;
  };

  const renderTabControls = (): HTMLElement => {
    const panel = el('div', 'space-y-5');
    if (track) {
      panel.appendChild(renderLiveTrackStage(track));
    }

    if (activeTab === 'waveform_trim') {
      const dur = track?.loudness.durationSec || 4.0;
      const g1 = el('div', 'grid grid-cols-1 sm:grid-cols-2 gap-4');
      g1.append(
        makeRangeControl('Trim In (Start)', trimStartSec, 0, Math.max(0.2, dur - 0.2), 0.05, 's', (v) => {
          trimStartSec = Math.min(v, trimEndSec - 0.15);
        }),
        makeRangeControl('Trim Out (End)', trimEndSec, 0.2, dur, 0.05, 's', (v) => {
          trimEndSec = Math.max(v, trimStartSec + 0.15);
        }),
        makeRangeControl('Fade In', fadeInSec, 0, 1.5, 0.05, 's', (v) => { fadeInSec = v; }),
        makeRangeControl('Fade Out', fadeOutSec, 0, 1.5, 0.05, 's', (v) => { fadeOutSec = v; }),
      );
      panel.appendChild(g1);

      const optsRow = el('div', 'flex flex-wrap items-center gap-6 text-xs');
      const sWrap = el('label', 'flex items-center gap-2');
      const sCb = el('input', 'rounded');
      sCb.type = 'checkbox';
      sCb.checked = stripSilence;
      sCb.addEventListener('change', () => { stripSilence = sCb.checked; render(); });
      sWrap.append(sCb, el('span', 'text-[#334155] dark:text-[#CBD5E1]', `Auto-strip leading & trailing silence (< ${silenceDb} dB)`));

      const rWrap = el('label', 'flex items-center gap-2');
      const rCb = el('input', 'rounded');
      rCb.type = 'checkbox';
      rCb.checked = reverseAudio;
      rCb.addEventListener('change', () => { reverseAudio = rCb.checked; });
      rWrap.append(rCb, el('span', 'text-[#334155] dark:text-[#CBD5E1]', 'Reverse audio playback'));
      optsRow.append(sWrap, rWrap);
      panel.appendChild(optsRow);
    } else if (activeTab === 'voice_denoise_eq') {
      const rumbleRow = el('div', 'flex flex-wrap items-center gap-2');
      rumbleRow.appendChild(el('span', 'text-xs text-[#64748B] dark:text-[#94A3B8] me-1', 'Rumble High-Pass Cut:'));
      for (const hz of [0, 80, 120]) {
        const b = el(
          'button',
          `px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
            rumbleCutHz === hz
              ? 'border-[#2563EB] dark:border-[#60A5FA] bg-[#2563EB]/12 text-[#2563EB] dark:text-[#93C5FD]'
              : 'border-[#E2E8F0] dark:border-[rgba(148,163,184,0.18)] text-[#334155] dark:text-[#CBD5E1]'
          }`,
          hz === 0 ? 'Off' : `${hz} Hz Cut`,
        );
        b.type = 'button';
        b.addEventListener('click', () => { rumbleCutHz = hz; render(); });
        rumbleRow.appendChild(b);
      }
      panel.appendChild(rumbleRow);

      const eqGrid = el('div', 'grid grid-cols-1 sm:grid-cols-2 gap-4');
      eqGrid.append(
        makeRangeControl('Adaptive Noise Gate', gateThresholdDb, -80, -24, 1, ' dB', (v) => { gateThresholdDb = v; }),
        makeRangeControl('Low Warmth (120 Hz)', lowGainDb, -12, 12, 0.5, ' dB', (v) => { lowGainDb = v; }),
        makeRangeControl('Vocal Presence (2.4 kHz)', midGainDb, -12, 12, 0.5, ' dB', (v) => { midGainDb = v; }),
        makeRangeControl('High Air (7.5 kHz)', highGainDb, -12, 12, 0.5, ' dB', (v) => { highGainDb = v; }),
      );
      panel.appendChild(eqGrid);
    } else if (activeTab === 'loudness_master') {
      const targetRow = el('div', 'flex flex-wrap items-center gap-2');
      const targets: Array<[number, string]> = [
        [-16, '-16 LUFS Podcast'],
        [-14, '-14 LUFS Streaming'],
        [-20, '-20 LUFS Audiobook ACX'],
        [-23, '-23 LUFS Broadcast EBU'],
      ];
      for (const [val, label] of targets) {
        const b = el(
          'button',
          `px-3.5 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
            targetLufs === val
              ? 'border-[#2563EB] dark:border-[#60A5FA] bg-[#2563EB]/12 text-[#2563EB] dark:text-[#93C5FD]'
              : 'border-[#E2E8F0] dark:border-[rgba(148,163,184,0.18)] text-[#334155] dark:text-[#CBD5E1]'
          }`,
          label,
        );
        b.type = 'button';
        b.addEventListener('click', () => {
          targetLufs = val;
          if (val === -20) ceilingDb = -3.0;
          else ceilingDb = -1.0;
          render();
        });
        targetRow.appendChild(b);
      }
      panel.appendChild(targetRow);

      panel.appendChild(
        makeRangeControl('True-Peak Brickwall Limiter Ceiling', ceilingDb, -3.5, -0.3, 0.1, ' dBTP', (v) => { ceilingDb = v; }),
      );

      if (track) {
        const acxCard = el('div', 'p-3.5 rounded-xl sq-surface-alt space-y-1 text-xs');
        acxCard.appendChild(
          el('div', 'font-semibold text-[#0F172A] dark:text-[#F8FAFC]', `Current Source Audit · Crest Factor ${track.loudness.crestFactorDb} dB · Clipped Samples: ${track.loudness.clippingSamples}`),
        );
        for (const note of track.loudness.acxNotes) {
          acxCard.appendChild(el('div', 'text-[#64748B] dark:text-[#94A3B8]', note));
        }
        panel.appendChild(acxCard);
      }
    } else if (activeTab === 'pitch_speed_reverb') {
      const speedRow = el('div', 'flex flex-wrap items-center gap-2');
      speedRow.appendChild(el('span', 'text-xs text-[#64748B] dark:text-[#94A3B8] me-1', 'Playback Speed:'));
      for (const sp of [0.75, 0.85, 1.0, 1.15, 1.25, 1.5]) {
        const b = el(
          'button',
          `px-3 py-1.5 rounded-lg border text-xs font-mono transition-colors ${
            speedMultiplier === sp
              ? 'border-[#2563EB] dark:border-[#60A5FA] bg-[#2563EB]/12 text-[#2563EB] dark:text-[#93C5FD]'
              : 'border-[#E2E8F0] dark:border-[rgba(148,163,184,0.18)] text-[#334155] dark:text-[#CBD5E1]'
          }`,
          `${sp}×`,
        );
        b.type = 'button';
        b.addEventListener('click', () => { speedMultiplier = sp; render(); });
        speedRow.appendChild(b);
      }
      panel.appendChild(speedRow);

      const fxGrid = el('div', 'grid grid-cols-1 sm:grid-cols-3 gap-4');
      fxGrid.append(
        makeRangeControl('Pitch Shift', semitones, -12, 12, 1, ' st', (v) => { semitones = v; }),
        makeRangeControl('Room Reverb Wet Mix', reverbMixPct, 0, 75, 1, '%', (v) => { reverbMixPct = v; }),
        makeRangeControl('Reverb Decay Tail', reverbDecaySec, 0.3, 2.2, 0.1, 's', (v) => { reverbDecaySec = v; }),
      );
      panel.appendChild(fxGrid);
    } else if (activeTab === 'stem_split') {
      const modeRow = el('div', 'flex flex-wrap items-center gap-2.5');
      for (const [m, label] of [
        ['vocal_isolate', 'Isolate Center Vocals (Primary) + Instrumental'],
        ['instrumental_karaoke', 'Remove Vocals / Karaoke Instrumental (Primary) + Vocals'],
      ] as const) {
        const b = el(
          'button',
          `px-3.5 py-2 rounded-lg border text-xs font-medium transition-colors ${
            stemMode === m
              ? 'border-[#2563EB] dark:border-[#60A5FA] bg-[#2563EB]/12 text-[#2563EB] dark:text-[#93C5FD]'
              : 'border-[#E2E8F0] dark:border-[rgba(148,163,184,0.18)] text-[#334155] dark:text-[#CBD5E1]'
          }`,
          label,
        );
        b.type = 'button';
        b.addEventListener('click', () => { stemMode = m; render(); });
        modeRow.appendChild(b);
      }
      panel.appendChild(modeRow);
      panel.appendChild(
        el(
          'p',
          'text-xs text-[#64748B] dark:text-[#94A3B8]',
          'Uses phase-aware Mid/Side stereo cancellation to export both vocal and instrumental WAV stems in a single pass.',
        ),
      );
    } else if (activeTab === 'convert_tags') {
      const fmtGrid = el('div', 'grid grid-cols-1 sm:grid-cols-2 gap-4');
      const rateWrap = el('label', 'block space-y-1.5');
      rateWrap.appendChild(el('span', 'text-xs text-[#64748B] dark:text-[#94A3B8]', 'Output Sample Rate'));
      const rateSel = el('select', 'w-full h-10 px-3 rounded-lg border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.22)] bg-[#FFFFFF] dark:bg-[#060C1A] text-sm');
      for (const sr of [22050, 44100, 48000]) {
        const opt = el('option', '', `${(sr / 1000).toFixed(2).replace(/\.00$/, '')} kHz (16-bit PCM WAV)`);
        opt.value = String(sr);
        opt.selected = targetSampleRate === sr;
        rateSel.appendChild(opt);
      }
      rateSel.addEventListener('change', () => { targetSampleRate = Number(rateSel.value); });
      rateWrap.appendChild(rateSel);

      const chWrap = el('label', 'block space-y-1.5');
      chWrap.appendChild(el('span', 'text-xs text-[#64748B] dark:text-[#94A3B8]', 'Channel Layout'));
      const chSel = el('select', 'w-full h-10 px-3 rounded-lg border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.22)] bg-[#FFFFFF] dark:bg-[#060C1A] text-sm');
      for (const [val, lbl] of [
        [2, 'Stereo (2 channels)'],
        [1, 'Mono (1 channel — ideal for voice & ACX)'],
      ] as const) {
        const opt = el('option', '', lbl);
        opt.value = String(val);
        opt.selected = targetChannels === val;
        chSel.appendChild(opt);
      }
      chSel.addEventListener('change', () => { targetChannels = Number(chSel.value) as 1 | 2; });
      chWrap.appendChild(chSel);
      fmtGrid.append(rateWrap, chWrap);
      panel.appendChild(fmtGrid);

      const tagGrid = el('div', 'grid grid-cols-1 sm:grid-cols-2 gap-3');
      const makeTagInput = (label: string, val: string, onChange: (v: string) => void) => {
        const w = el('label', 'block space-y-1');
        w.appendChild(el('span', 'text-xs text-[#64748B] dark:text-[#94A3B8]', label));
        const inp = el('input', 'w-full h-9 px-3 rounded-lg border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.22)] bg-[#FFFFFF] dark:bg-[#060C1A] text-xs');
        inp.value = val;
        inp.addEventListener('input', () => onChange(inp.value));
        w.appendChild(inp);
        return w;
      };
      tagGrid.append(
        makeTagInput('Track / Episode Title (INAM)', tagTitle, (v) => { tagTitle = v; }),
        makeTagInput('Artist / Podcast Host (IART)', tagArtist, (v) => { tagArtist = v; }),
        makeTagInput('Album / Show Name (IPRD)', tagAlbum, (v) => { tagAlbum = v; }),
        makeTagInput('Year (ICRD)', tagYear, (v) => { tagYear = v; }),
      );
      panel.appendChild(tagGrid);
    } else if (activeTab === 'waveform_cover') {
      if (track) {
        const specCard = el('div', 'p-3.5 rounded-xl sq-surface-alt space-y-2.5');
        specCard.appendChild(
          el(
            'div',
            'text-xs font-semibold text-[#0F172A] dark:text-[#F8FAFC]',
            `Live FFT Frequency Spectrum · Peak ${track.spectrum.peakFreqHz} Hz (Low ${track.spectrum.lowEnergyPct}% · Mid ${track.spectrum.midEnergyPct}% · High ${track.spectrum.highEnergyPct}%)`,
          ),
        );
        specCard.appendChild(drawSpectrumCanvas(track.spectrum));
        panel.appendChild(specCard);
      }

      const coverInputs = el('div', 'grid grid-cols-1 sm:grid-cols-2 gap-3');
      const tWrap = el('label', 'block space-y-1');
      tWrap.appendChild(el('span', 'text-xs text-[#64748B] dark:text-[#94A3B8]', 'Episode Title'));
      const tInp = el('input', 'w-full h-9 px-3 rounded-lg border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.22)] bg-[#FFFFFF] dark:bg-[#060C1A] text-xs');
      tInp.value = coverTitle;
      tInp.addEventListener('input', () => { coverTitle = tInp.value; });
      tWrap.appendChild(tInp);

      const sWrap = el('label', 'block space-y-1');
      sWrap.appendChild(el('span', 'text-xs text-[#64748B] dark:text-[#94A3B8]', 'Show Overline'));
      const sInp = el('input', 'w-full h-9 px-3 rounded-lg border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.22)] bg-[#FFFFFF] dark:bg-[#060C1A] text-xs');
      sInp.value = coverShow;
      sInp.addEventListener('input', () => { coverShow = sInp.value; });
      sWrap.appendChild(sInp);
      coverInputs.append(tWrap, sWrap);
      panel.appendChild(coverInputs);

      const themeRow = el('div', 'flex flex-wrap items-center gap-2');
      themeRow.appendChild(el('span', 'text-xs text-[#64748B] dark:text-[#94A3B8] me-1', 'Cover Theme:'));
      for (const [k, label] of [
        ['midnight', 'Midnight Royal'],
        ['emerald', 'Emerald Studio'],
        ['sunset', 'Sunset Coral'],
      ] as const) {
        const b = el(
          'button',
          `px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
            coverTheme === k
              ? 'border-[#2563EB] dark:border-[#60A5FA] bg-[#2563EB]/12 text-[#2563EB] dark:text-[#93C5FD]'
              : 'border-[#E2E8F0] dark:border-[rgba(148,163,184,0.18)] text-[#334155] dark:text-[#CBD5E1]'
          }`,
          label,
        );
        b.type = 'button';
        b.addEventListener('click', () => { coverTheme = k; render(); });
        themeRow.appendChild(b);
      }
      panel.appendChild(themeRow);
    }

    return panel;
  };

  const render = () => {
    container.textContent = '';
    const root = el('div', 'space-y-6');

    // Top Status & Sample Row
    const topBar = el('div', 'flex flex-wrap items-center justify-between gap-3');
    const summaryText = track
      ? `${track.name} · ${track.audio.channels.length === 2 ? 'Stereo' : 'Mono'} · ${(track.audio.sampleRate / 1000).toFixed(1)} kHz · ${track.loudness.durationSec.toFixed(1)}s · ${formatBytes(track.rawBytes.byteLength)}`
      : 'No audio loaded yet — drop a WAV, MP3, FLAC, or OGG file or load the sample podcast mix';
    topBar.appendChild(el('div', 'text-xs font-mono text-[#64748B] dark:text-[#93C5FD]', summaryText));

    const topBtns = el('div', 'flex items-center gap-2');
    const sampleBtn = el(
      'button',
      'h-9 px-3.5 rounded-lg border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.22)] bg-[#F8FAFC] dark:bg-[#0F1D32] hover:border-[#2563EB] dark:hover:border-[#60A5FA] text-xs font-medium text-[#0F172A] dark:text-[#F8FAFC] transition-colors',
      'Load Sample Podcast & Music Mix',
    );
    sampleBtn.type = 'button';
    sampleBtn.addEventListener('click', () => void loadSample());
    topBtns.appendChild(sampleBtn);

    if (track) {
      const clearBtn = el('button', 'h-9 px-3 rounded-lg border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.2)] text-xs text-[#64748B] dark:text-[#94A3B8] hover:text-red-500 transition-colors', 'Clear');
      clearBtn.type = 'button';
      clearBtn.addEventListener('click', () => {
        deferRevoke([track?.sourceUrl]);
        track = null;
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
    fileInput.accept = 'audio/wav,audio/mpeg,audio/ogg,audio/flac,audio/*,.wav,.mp3,.ogg,.flac,.m4a';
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
      el('div', 'font-display font-semibold text-base text-[#0F172A] dark:text-[#F8FAFC]', 'Drop an audio file (.wav, .mp3, .flac, .ogg)'),
      el('div', 'text-xs text-[#64748B] dark:text-[#94A3B8]', 'Stays loaded in browser memory across every mastering tab — zero uploads, zero watermarks.'),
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
    const presets: Array<['podcast_voice' | 'streaming_music' | 'audiobook_acx', string, string]> = [
      ['podcast_voice', 'Podcast Broadcast (-16 LUFS)', '80 Hz rumble cut, gentle noise gate, vocal clarity EQ, and -16 LUFS master'],
      ['streaming_music', 'Streaming Master (-14 LUFS)', 'Warm stereo balance, -1 dBTP ceiling, and 44.1 kHz studio export'],
      ['audiobook_acx', 'Audiobook ACX (-20 LUFS)', 'Mono 44.1 kHz clean speech profile tuned for ACX loudness & -3 dB peak'],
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
      waveform_trim: 'Export Trimmed WAV',
      voice_denoise_eq: 'Clean Voice & Apply EQ',
      loudness_master: 'Master to Target LUFS',
      pitch_speed_reverb: 'Render Pitch & Reverb WAV',
      stem_split: 'Split Vocal & Instrumental Stems',
      convert_tags: 'Convert WAV & Embed Tags',
      waveform_cover: 'Render 1200×1200 Cover Art',
    };
    const runBtn = el(
      'button',
      'h-11 px-6 rounded-lg sq-btn-primary text-sm font-semibold disabled:opacity-60',
      busy ? 'Processing…' : ctaLabels[activeTab] || 'Run Action',
    );
    runBtn.type = 'button';
    runBtn.disabled = busy;
    runBtn.addEventListener('click', () => void runAction());
    ctaRow.append(shortcutNote, runBtn);
    root.appendChild(ctaRow);

    // Output Preview Stage
    if (lastOutput) {
      const outBox = el('div', 'p-5 rounded-xl border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.2)] bg-[#F8FAFC] dark:bg-[#060C1A]/80 space-y-4');
      const outHead = el('div', 'flex flex-wrap items-center justify-between gap-3');
      outHead.appendChild(el('h3', 'font-display font-semibold text-base text-[#0F172A] dark:text-[#F8FAFC]', 'Output Preview'));

      const outBtns = el('div', 'flex flex-wrap items-center gap-2');
      if (lastOutput.processedAudio) {
        const nextAudio = lastOutput.processedAudio;
        const chainBtn = el('button', 'h-9 px-3.5 rounded-lg border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.22)] text-xs font-medium text-[#0F172A] dark:text-[#F8FAFC] hover:border-[#2563EB]', 'Apply to Workspace');
        chainBtn.type = 'button';
        chainBtn.addEventListener('click', () => {
          setTrackFromAudio(lastOutput?.fileName || 'mastered.wav', nextAudio);
          render();
        });
        outBtns.appendChild(chainBtn);
      }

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

      if (lastOutput.previewAudioUrl) {
        const audioOut = el('audio', 'w-full');
        audioOut.controls = true;
        audioOut.src = lastOutput.previewAudioUrl;
        audioOut.setAttribute('data-testid', 'output-audio-player');
        outBox.appendChild(audioOut);
      }

      if (lastOutput.previewImageUrl) {
        const imgFrame = el('div', 'rounded-xl overflow-hidden border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.18)] bg-[#060C1A] p-3 flex items-center justify-center');
        const img = el('img', 'max-h-72 max-w-full w-auto h-auto rounded-lg object-contain');
        img.src = lastOutput.previewImageUrl;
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
      render();
    },
    loadSample,
    destroy: () => {
      document.removeEventListener('keydown', onKeyDown);
      deferRevoke([track?.sourceUrl]);
      clearOutputUrls();
    },
  };
}

if (typeof window !== 'undefined') {
  window.SolviquaStudios = window.SolviquaStudios || {};
  window.SolviquaStudios.audio_podcast_daw = {
    mount: mountAudioPodcastDaw,
  };

  const autoMount = () => {
    const ssrStage = document.querySelector<HTMLElement>('[data-studio-mount="audio_podcast_daw"]');
    if (!ssrStage || ssrStage.dataset.mounted === '1') return;
    ssrStage.dataset.mounted = '1';
    const initialTab = new URLSearchParams(window.location.search).get('tab') || ssrStage.dataset.activeTab || 'waveform_trim';
    const handle = mountAudioPodcastDaw(ssrStage, {
      slug: 'audio_podcast_daw',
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

export { mountAudioPodcastDaw };
