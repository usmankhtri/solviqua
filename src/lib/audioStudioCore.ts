/**
 * Pure, decoupled DSP, loudness metering, 3-band biquad EQ, noise gate,
 * pitch/speed resampling, algorithmic room reverb, mid-side stem separation,
 * Radix-2 FFT spectrum analysis, and RIFF/WAV + INFO tag codec core for
 * Solviqua's Audio & Podcast Mastering DAW.
 *
 * Zero DOM dependencies — runs identically in headless Node (`node:test`)
 * and modern browsers.
 */

export interface AudioBufferData {
  channels: Float32Array[]; // 1 (mono) or 2 (stereo)
  sampleRate: number;
}

export interface LoudnessReport {
  durationSec: number;
  integratedLufs: number;
  rmsDb: number;
  peakDb: number;
  crestFactorDb: number;
  dcOffset: number;
  clippingSamples: number;
  acxCompliant: boolean;
  acxNotes: string[];
}

export interface AudioContainerInspection {
  fileName: string;
  format: 'wav' | 'mp3' | 'flac' | 'ogg' | 'unknown';
  sizeBytes: number;
  channels: number;
  sampleRate: number;
  bitsPerSample: number;
  durationSec: number;
  tags: Record<string, string>;
  findings: string[];
}

export interface WavMetadataTags {
  title?: string;
  artist?: string;
  album?: string;
  comment?: string;
  year?: string;
}

export interface SpectrumAnalysis {
  bins: Array<{ freqHz: number; magnitudeDb: number }>;
  peakFreqHz: number;
  lowEnergyPct: number;
  midEnergyPct: number;
  highEnergyPct: number;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function linearToDb(lin: number): number {
  const safe = Math.max(1e-7, Math.abs(lin));
  return Math.round(20 * Math.log10(safe) * 10) / 10;
}

export function dbToLinear(db: number): number {
  return Math.pow(10, db / 20);
}

/**
 * Generate a realistic 4.0-second stereo sample track combining:
 * - Center-panned warm spoken-style vocal formants (for stem isolation & EQ testing)
 * - Wide stereo ambient chords (left/right phase-offset pads for vocal removal testing)
 * - Subtle 50 Hz room hum + quiet tail silence (for rumble cut & silence trim testing)
 */
export function synthesizeSamplePodcastMix(durationSec = 4.0, sampleRate = 22050): AudioBufferData {
  const total = Math.floor(durationSec * sampleRate);
  const left = new Float32Array(total);
  const right = new Float32Array(total);

  const chordFreqs = [220.0, 277.18, 329.63, 440.0]; // A major warm pad
  for (let i = 0; i < total; i++) {
    const t = i / sampleRate;
    // Leave 0.25s quiet intro & outro for silence trimmer demonstration
    if (t < 0.22 || t > durationSec - 0.22) {
      const floor = Math.sin(2 * Math.PI * 60 * t) * 0.002;
      left[i] = floor;
      right[i] = floor;
      continue;
    }

    // Center-panned speech-cadence formant pulse (180 Hz fundamental + 720 Hz & 2100 Hz formants)
    const syllableEnv = Math.max(0, Math.sin(Math.PI * ((t * 2.4) % 1))) ** 1.4;
    const f0 = 155 + 28 * Math.sin(2 * Math.PI * 0.7 * t);
    const vocal =
      (Math.sin(2 * Math.PI * f0 * t) * 0.52 +
        Math.sin(2 * Math.PI * f0 * 3.1 * t) * 0.28 +
        Math.sin(2 * Math.PI * 1950 * t) * 0.14) *
      syllableEnv *
      0.34;

    // Wide stereo accompaniment (L/R slight detune + opposite pan emphasis)
    const chordIdx = Math.min(chordFreqs.length - 1, Math.floor((t / durationSec) * chordFreqs.length));
    const padFreq = chordFreqs[chordIdx];
    const padL = (Math.sin(2 * Math.PI * padFreq * t) * 0.14 + Math.sin(2 * Math.PI * (padFreq * 1.5) * t) * 0.08);
    const padR = (Math.sin(2 * Math.PI * (padFreq * 1.004) * t + 1.2) * 0.14 - Math.sin(2 * Math.PI * (padFreq * 1.5) * t) * 0.08);

    // Subtle 50 Hz room rumble to demonstrate high-pass cleanup
    const rumble = Math.sin(2 * Math.PI * 50 * t) * 0.035;

    left[i] = Math.max(-0.98, Math.min(0.98, vocal + padL + rumble));
    right[i] = Math.max(-0.98, Math.min(0.98, vocal + padR + rumble));
  }

  return { channels: [left, right], sampleRate };
}

/**
 * Trim, optionally strip leading/trailing silence, reverse, and apply smooth fades.
 */
export function trimAndFadeAudio(
  input: AudioBufferData,
  options: {
    startSec: number;
    endSec: number;
    fadeInSec?: number;
    fadeOutSec?: number;
    stripSilenceDb?: number | null;
    reverse?: boolean;
  },
): AudioBufferData {
  const sr = input.sampleRate;
  const totalFrames = input.channels[0]?.length || 0;
  if (totalFrames === 0) return { channels: input.channels.map(() => new Float32Array(0)), sampleRate: sr };

  let startIdx = Math.max(0, Math.min(totalFrames - 1, Math.floor(options.startSec * sr)));
  let endIdx = Math.max(startIdx + 1, Math.min(totalFrames, Math.ceil(options.endSec * sr)));

  if (options.stripSilenceDb !== undefined && options.stripSilenceDb !== null) {
    const thresh = dbToLinear(options.stripSilenceDb);
    let firstActive = startIdx;
    let lastActive = endIdx - 1;

    while (firstActive < endIdx) {
      let peak = 0;
      for (const ch of input.channels) peak = Math.max(peak, Math.abs(ch[firstActive]));
      if (peak >= thresh) break;
      firstActive++;
    }
    while (lastActive > firstActive) {
      let peak = 0;
      for (const ch of input.channels) peak = Math.max(peak, Math.abs(ch[lastActive]));
      if (peak >= thresh) break;
      lastActive--;
    }
    if (lastActive > firstActive + Math.floor(sr * 0.05)) {
      startIdx = firstActive;
      endIdx = lastActive + 1;
    }
  }

  const outLen = Math.max(1, endIdx - startIdx);
  const fadeInSamples = Math.min(Math.floor((options.fadeInSec || 0) * sr), Math.floor(outLen / 2));
  const fadeOutSamples = Math.min(Math.floor((options.fadeOutSec || 0) * sr), Math.floor(outLen / 2));

  const outChannels = input.channels.map((ch) => {
    const out = new Float32Array(outLen);
    for (let i = 0; i < outLen; i++) {
      const srcIdx = options.reverse ? endIdx - 1 - i : startIdx + i;
      let s = ch[srcIdx] ?? 0;
      if (fadeInSamples > 0 && i < fadeInSamples) {
        s *= i / fadeInSamples;
      }
      if (fadeOutSamples > 0 && i >= outLen - fadeOutSamples) {
        s *= Math.max(0, (outLen - 1 - i) / fadeOutSamples);
      }
      out[i] = s;
    }
    return out;
  });

  return { channels: outChannels, sampleRate: sr };
}

interface BiquadCoeffs {
  b0: number;
  b1: number;
  b2: number;
  a1: number;
  a2: number;
}

function makeHighPassCoeffs(freqHz: number, sampleRate: number, q = 0.707): BiquadCoeffs {
  const w0 = (2 * Math.PI * Math.min(freqHz, sampleRate * 0.45)) / sampleRate;
  const cosW0 = Math.cos(w0);
  const alpha = Math.sin(w0) / (2 * q);
  const a0 = 1 + alpha;
  return {
    b0: ((1 + cosW0) / 2) / a0,
    b1: -(1 + cosW0) / a0,
    b2: ((1 + cosW0) / 2) / a0,
    a1: (-2 * cosW0) / a0,
    a2: (1 - alpha) / a0,
  };
}

function makeShelfOrPeakCoeffs(
  type: 'lowshelf' | 'peaking' | 'highshelf',
  freqHz: number,
  gainDb: number,
  sampleRate: number,
  q = 1.0,
): BiquadCoeffs {
  if (Math.abs(gainDb) < 0.05) return { b0: 1, b1: 0, b2: 0, a1: 0, a2: 0 };
  const A = Math.pow(10, gainDb / 40);
  const w0 = (2 * Math.PI * Math.min(freqHz, sampleRate * 0.45)) / sampleRate;
  const cosW0 = Math.cos(w0);
  const sinW0 = Math.sin(w0);
  const alpha = sinW0 / (2 * q);

  if (type === 'peaking') {
    const a0 = 1 + alpha / A;
    return {
      b0: (1 + alpha * A) / a0,
      b1: (-2 * cosW0) / a0,
      b2: (1 - alpha * A) / a0,
      a1: (-2 * cosW0) / a0,
      a2: (1 - alpha / A) / a0,
    };
  }
  const beta = Math.sqrt(A) / q;
  if (type === 'lowshelf') {
    const a0 = (A + 1) + (A - 1) * cosW0 + beta * sinW0;
    return {
      b0: (A * ((A + 1) - (A - 1) * cosW0 + beta * sinW0)) / a0,
      b1: (2 * A * ((A - 1) - (A + 1) * cosW0)) / a0,
      b2: (A * ((A + 1) - (A - 1) * cosW0 - beta * sinW0)) / a0,
      a1: (-2 * ((A - 1) + (A + 1) * cosW0)) / a0,
      a2: ((A + 1) + (A - 1) * cosW0 - beta * sinW0) / a0,
    };
  }
  const a0 = (A + 1) - (A - 1) * cosW0 + beta * sinW0;
  return {
    b0: (A * ((A + 1) + (A - 1) * cosW0 + beta * sinW0)) / a0,
    b1: (-2 * A * ((A - 1) + (A + 1) * cosW0)) / a0,
    b2: (A * ((A + 1) + (A - 1) * cosW0 - beta * sinW0)) / a0,
    a1: (2 * ((A - 1) - (A + 1) * cosW0)) / a0,
    a2: ((A + 1) - (A - 1) * cosW0 - beta * sinW0) / a0,
  };
}

function applyBiquad(samples: Float32Array, c: BiquadCoeffs): Float32Array {
  const out = new Float32Array(samples.length);
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  for (let i = 0; i < samples.length; i++) {
    const x0 = samples[i];
    const y0 = c.b0 * x0 + c.b1 * x1 + c.b2 * x2 - c.a1 * y1 - c.a2 * y2;
    x2 = x1;
    x1 = x0;
    y2 = y1;
    y1 = y0;
    out[i] = y0;
  }
  return out;
}

/**
 * Voice Denoise & 3-Band EQ:
 * - Optional 80 Hz rumble high-pass filter
 * - Soft-knee adaptive noise gate (attenuates background hum/hiss below threshold)
 * - 3-band biquad EQ (Low 120 Hz, Mid Presence 2400 Hz, High Air 7500 Hz)
 */
export function applyVoiceDenoiseAndEq(
  input: AudioBufferData,
  options: {
    rumbleCutHz: number; // 0 = off, typically 80
    gateThresholdDb: number; // e.g. -42 dB (-80 = off)
    lowGainDb: number;
    midGainDb: number;
    highGainDb: number;
  },
): AudioBufferData {
  const sr = input.sampleRate;
  const hp = options.rumbleCutHz > 0 ? makeHighPassCoeffs(options.rumbleCutHz, sr) : null;
  const lowC = makeShelfOrPeakCoeffs('lowshelf', 120, options.lowGainDb, sr, 0.8);
  const midC = makeShelfOrPeakCoeffs('peaking', 2400, options.midGainDb, sr, 1.1);
  const highC = makeShelfOrPeakCoeffs('highshelf', 7500, options.highGainDb, sr, 0.8);
  const gateLin = options.gateThresholdDb > -75 ? dbToLinear(options.gateThresholdDb) : 0;

  const outChannels = input.channels.map((ch) => {
    let cur: Float32Array = new Float32Array(ch);
    if (hp) cur = applyBiquad(cur, hp);
    cur = applyBiquad(cur, lowC);
    cur = applyBiquad(cur, midC);
    cur = applyBiquad(cur, highC);

    if (gateLin > 0) {
      let env = 0;
      const attack = 0.04;
      const release = 0.002;
      for (let i = 0; i < cur.length; i++) {
        const mag = Math.abs(cur[i]);
        env = mag > env ? env + attack * (mag - env) : env + release * (mag - env);
        if (env < gateLin) {
          const ratio = Math.max(0.08, env / gateLin);
          cur[i] *= ratio * ratio;
        }
      }
    }

    for (let i = 0; i < cur.length; i++) {
      cur[i] = Math.max(-0.995, Math.min(0.995, cur[i]));
    }
    return cur;
  });

  return { channels: outChannels, sampleRate: sr };
}

/**
 * Measure Integrated Loudness (K-weighted LUFS estimate), RMS, True Peak,
 * Crest Factor, DC offset, clipping count, and ACX audiobook compliance.
 */
export function measureAudioLoudness(input: AudioBufferData): LoudnessReport {
  const sr = input.sampleRate;
  const len = input.channels[0]?.length || 0;
  if (len === 0) {
    return {
      durationSec: 0,
      integratedLufs: -70,
      rmsDb: -70,
      peakDb: -70,
      crestFactorDb: 0,
      dcOffset: 0,
      clippingSamples: 0,
      acxCompliant: false,
      acxNotes: ['No audio samples loaded.'],
    };
  }

  // Approximate ITU-R BS.1770 K-weighting: 60 Hz high-pass + 1.5 kHz +4 dB high-shelf
  const kHp = makeHighPassCoeffs(60, sr, 0.707);
  const kShelf = makeShelfOrPeakCoeffs('highshelf', 1500, 4.0, sr, 0.707);

  let sumSq = 0;
  let kSumSq = 0;
  let dcSum = 0;
  let peak = 0;
  let clips = 0;
  const totalSamples = len * input.channels.length;

  for (const ch of input.channels) {
    const kFiltered = applyBiquad(applyBiquad(ch, kHp), kShelf);
    for (let i = 0; i < len; i++) {
      const s = ch[i];
      const ks = kFiltered[i];
      const absS = Math.abs(s);
      if (absS > peak) peak = absS;
      if (absS >= 0.999) clips++;
      sumSq += s * s;
      kSumSq += ks * ks;
      dcSum += s;
    }
  }

  const rms = Math.sqrt(sumSq / Math.max(1, totalSamples));
  const kMeanSq = kSumSq / Math.max(1, len); // channel sum per BS.1770
  const integratedLufs = Math.round((-0.691 + 10 * Math.log10(Math.max(1e-10, kMeanSq))) * 10) / 10;
  const rmsDb = linearToDb(rms);
  const peakDb = linearToDb(peak);
  const crestFactorDb = Math.round((peakDb - rmsDb) * 10) / 10;
  const dcOffset = Math.round((dcSum / Math.max(1, totalSamples)) * 10000) / 10000;

  const acxNotes: string[] = [];
  const rmsPass = rmsDb >= -23.5 && rmsDb <= -17.5;
  const peakPass = peakDb <= -2.9;
  if (!rmsPass) acxNotes.push(`RMS is ${rmsDb} dB (ACX target: -23 dB to -18 dB).`);
  if (!peakPass) acxNotes.push(`Peak is ${peakDb} dB (ACX requires <= -3.0 dB).`);
  if (acxNotes.length === 0) acxNotes.push('Passes ACX loudness (-23 to -18 dB RMS) and peak (<= -3 dB) thresholds.');

  return {
    durationSec: Math.round((len / sr) * 100) / 100,
    integratedLufs,
    rmsDb,
    peakDb,
    crestFactorDb,
    dcOffset,
    clippingSamples: clips,
    acxCompliant: rmsPass && peakPass,
    acxNotes,
  };
}

/**
 * Normalize audio to target LUFS with soft-clip true-peak brickwall limiter.
 */
export function masterLoudnessAndLimit(
  input: AudioBufferData,
  targetLufs = -16,
  truePeakCeilingDb = -1.0,
): { audio: AudioBufferData; appliedGainDb: number; before: LoudnessReport; after: LoudnessReport } {
  const before = measureAudioLoudness(input);
  const rawGainDb = Math.max(-24, Math.min(24, targetLufs - before.integratedLufs));
  const gainLin = dbToLinear(rawGainDb);
  const ceilingLin = dbToLinear(Math.min(-0.1, truePeakCeilingDb));

  const outChannels = input.channels.map((ch) => {
    const out = new Float32Array(ch.length);
    for (let i = 0; i < ch.length; i++) {
      let s = ch[i] * gainLin;
      // Smooth tanh soft-limiter above 90% of ceiling
      const knee = ceilingLin * 0.9;
      if (Math.abs(s) > knee) {
        const sign = s >= 0 ? 1 : -1;
        const excess = Math.abs(s) - knee;
        const headroom = ceilingLin - knee;
        s = sign * (knee + headroom * Math.tanh(excess / Math.max(1e-4, headroom)));
      }
      out[i] = Math.max(-ceilingLin, Math.min(ceilingLin, s));
    }
    return out;
  });

  const audio: AudioBufferData = { channels: outChannels, sampleRate: input.sampleRate };
  const after = measureAudioLoudness(audio);
  return { audio, appliedGainDb: Math.round(rawGainDb * 10) / 10, before, after };
}

/**
 * Pitch/Speed linear resampling + algorithmic Schroeder multi-tap room reverb.
 */
export function applyPitchSpeedAndReverb(
  input: AudioBufferData,
  options: {
    speedMultiplier: number; // 0.5..2.0
    semitones: number; // -12..+12
    reverbMixPct: number; // 0..80
    reverbDecaySec: number; // 0.2..2.5
  },
): AudioBufferData {
  const sr = input.sampleRate;
  const pitchFactor = Math.pow(2, Math.max(-12, Math.min(12, options.semitones)) / 12);
  const totalRate = Math.max(0.4, Math.min(2.5, options.speedMultiplier * pitchFactor));
  const srcLen = input.channels[0]?.length || 0;
  const outLen = Math.max(1, Math.floor(srcLen / totalRate));

  const wet = Math.max(0, Math.min(0.85, options.reverbMixPct / 100));
  const dry = 1 - wet * 0.45;
  const feedback = Math.max(0.15, Math.min(0.72, 0.28 + options.reverbDecaySec * 0.18));
  const combDelays = [
    Math.max(16, Math.round(sr * 0.0297)),
    Math.max(24, Math.round(sr * 0.0371)),
    Math.max(32, Math.round(sr * 0.0411)),
  ];

  const outChannels = input.channels.map((ch, chIdx) => {
    const resampled = new Float32Array(outLen);
    for (let i = 0; i < outLen; i++) {
      const srcPos = i * totalRate;
      const idx = Math.floor(srcPos);
      const frac = srcPos - idx;
      const s0 = ch[Math.min(srcLen - 1, idx)] ?? 0;
      const s1 = ch[Math.min(srcLen - 1, idx + 1)] ?? s0;
      resampled[i] = s0 + (s1 - s0) * frac;
    }

    if (wet <= 0.01) return resampled;

    const out = new Float32Array(outLen);
    const buffers = combDelays.map((d) => new Float32Array(d + chIdx * 23));
    const ptrs = combDelays.map(() => 0);

    for (let i = 0; i < outLen; i++) {
      const x = resampled[i];
      let combSum = 0;
      for (let b = 0; b < buffers.length; b++) {
        const buf = buffers[b];
        const p = ptrs[b];
        const delayed = buf[p];
        buf[p] = x + delayed * feedback;
        ptrs[b] = (p + 1) % buf.length;
        combSum += delayed;
      }
      const wetSample = combSum / buffers.length;
      out[i] = Math.max(-0.98, Math.min(0.98, x * dry + wetSample * wet));
    }
    return out;
  });

  return { channels: outChannels, sampleRate: sr };
}

/**
 * Mid-Side Stem Separation:
 * - Vocal Stem (Mid): extracts center-panned voice with 180 Hz HPF clarity
 * - Instrumental Stem (Side / Phase-Cancelled): subtracts center voice (L - R)
 */
export function splitStereoStems(
  input: AudioBufferData,
  mode: 'vocal_isolate' | 'instrumental_karaoke' = 'vocal_isolate',
): { primary: AudioBufferData; secondary: AudioBufferData; isStereoSource: boolean } {
  const sr = input.sampleRate;
  const len = input.channels[0]?.length || 0;
  const isStereoSource = input.channels.length >= 2;
  const L = input.channels[0];
  const R = isStereoSource ? input.channels[1] : input.channels[0];

  const vocalMid = new Float32Array(len);
  const sideL = new Float32Array(len);
  const sideR = new Float32Array(len);

  for (let i = 0; i < len; i++) {
    const mid = (L[i] + R[i]) * 0.5;
    const side = (L[i] - R[i]) * 0.5;
    // Emphasize center vocal correlation vs side energy
    const corr = Math.abs(mid) / (Math.abs(mid) + Math.abs(side) + 1e-4);
    vocalMid[i] = Math.max(-0.98, Math.min(0.98, mid * (0.45 + 0.55 * corr)));
    sideL[i] = Math.max(-0.98, Math.min(0.98, side * 1.35));
    sideR[i] = Math.max(-0.98, Math.min(0.98, -side * 1.35));
  }

  // Band-focus vocal stem slightly above 140 Hz to remove bass bleed
  const vocalClean = applyBiquad(vocalMid, makeHighPassCoeffs(140, sr));

  const vocalAudio: AudioBufferData = { channels: [vocalClean, new Float32Array(vocalClean)], sampleRate: sr };
  const instAudio: AudioBufferData = { channels: [sideL, sideR], sampleRate: sr };

  return mode === 'vocal_isolate'
    ? { primary: vocalAudio, secondary: instAudio, isStereoSource }
    : { primary: instAudio, secondary: vocalAudio, isStereoSource };
}

/**
 * Convert channels (mono/stereo) and sample rate (linear resampling).
 */
export function convertAudioFormat(
  input: AudioBufferData,
  targetSampleRate: number,
  targetChannels: 1 | 2,
): AudioBufferData {
  const srcRate = input.sampleRate;
  const srcLen = input.channels[0]?.length || 0;

  let baseChannels: Float32Array[];
  if (targetChannels === 1) {
    const mono = new Float32Array(srcLen);
    if (input.channels.length >= 2) {
      for (let i = 0; i < srcLen; i++) mono[i] = (input.channels[0][i] + input.channels[1][i]) * 0.5;
    } else {
      mono.set(input.channels[0]);
    }
    baseChannels = [mono];
  } else if (input.channels.length >= 2) {
    baseChannels = [new Float32Array(input.channels[0]), new Float32Array(input.channels[1])];
  } else {
    baseChannels = [new Float32Array(input.channels[0]), new Float32Array(input.channels[0])];
  }

  if (targetSampleRate === srcRate) {
    return { channels: baseChannels, sampleRate: targetSampleRate };
  }

  const ratio = srcRate / targetSampleRate;
  const outLen = Math.max(1, Math.floor(srcLen / ratio));
  const resampled = baseChannels.map((ch) => {
    const out = new Float32Array(outLen);
    for (let i = 0; i < outLen; i++) {
      const pos = i * ratio;
      const idx = Math.floor(pos);
      const frac = pos - idx;
      const s0 = ch[Math.min(srcLen - 1, idx)] ?? 0;
      const s1 = ch[Math.min(srcLen - 1, idx + 1)] ?? s0;
      out[i] = s0 + (s1 - s0) * frac;
    }
    return out;
  });

  return { channels: resampled, sampleRate: targetSampleRate };
}

/**
 * Encode 16-bit PCM RIFF/WAV with optional embedded LIST/INFO metadata tags.
 */
export function encodeWavWithMetadata(
  input: AudioBufferData,
  tags?: WavMetadataTags,
): Uint8Array {
  const numChannels = Math.max(1, Math.min(2, input.channels.length));
  const numFrames = input.channels[0]?.length || 0;
  const sampleRate = input.sampleRate;
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const dataSize = numFrames * blockAlign;

  // Build optional LIST/INFO chunk
  const infoSubChunks: Uint8Array[] = [];
  const enc = new TextEncoder();
  const tagMap: Array<[string, string | undefined]> = [
    ['INAM', tags?.title],
    ['IART', tags?.artist],
    ['IPRD', tags?.album],
    ['ICMT', tags?.comment],
    ['ICRD', tags?.year],
  ];
  for (const [fourcc, val] of tagMap) {
    const trimmed = (val || '').trim();
    if (!trimmed) continue;
    const rawVal = enc.encode(`${trimmed}\0`);
    const paddedLen = rawVal.length + (rawVal.length % 2);
    const sub = new Uint8Array(8 + paddedLen);
    for (let i = 0; i < 4; i++) sub[i] = fourcc.charCodeAt(i);
    new DataView(sub.buffer).setUint32(4, rawVal.length, true);
    sub.set(rawVal, 8);
    infoSubChunks.push(sub);
  }

  let listChunk = new Uint8Array(0);
  if (infoSubChunks.length > 0) {
    const bodyLen = 4 + infoSubChunks.reduce((s, c) => s + c.length, 0);
    listChunk = new Uint8Array(8 + bodyLen);
    listChunk.set(enc.encode('LIST'), 0);
    new DataView(listChunk.buffer).setUint32(4, bodyLen, true);
    listChunk.set(enc.encode('INFO'), 8);
    let off = 12;
    for (const c of infoSubChunks) {
      listChunk.set(c, off);
      off += c.length;
    }
  }

  const totalSize = 44 + dataSize + listChunk.length;
  const out = new Uint8Array(totalSize);
  const view = new DataView(out.buffer);
  const writeAscii = (off: number, str: string) => {
    for (let i = 0; i < str.length; i++) view.setUint8(off + i, str.charCodeAt(i));
  };

  writeAscii(0, 'RIFF');
  view.setUint32(4, totalSize - 8, true);
  writeAscii(8, 'WAVE');
  writeAscii(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeAscii(36, 'data');
  view.setUint32(40, dataSize, true);

  let pos = 44;
  for (let i = 0; i < numFrames; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      const s = Math.max(-1, Math.min(1, input.channels[ch][i] ?? 0));
      view.setInt16(pos, s < 0 ? Math.round(s * 0x8000) : Math.round(s * 0x7fff), true);
      pos += 2;
    }
  }

  if (listChunk.length > 0) {
    out.set(listChunk, pos);
  }
  return out;
}

/**
 * Pure binary WAV / MP3 / FLAC / OGG header & RIFF LIST-INFO inspector.
 */
export function inspectAudioBinary(bytes: Uint8Array, fileName = 'track.wav'): AudioContainerInspection {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const dec = new TextDecoder('utf-8');
  let format: AudioContainerInspection['format'] = 'unknown';
  let channels = 0;
  let sampleRate = 0;
  let bitsPerSample = 0;
  let durationSec = 0;
  const tags: Record<string, string> = {};
  const findings: string[] = [];

  const ascii = (start: number, len: number) =>
    String.fromCharCode(...bytes.subarray(start, Math.min(bytes.length, start + len)));

  if (bytes.length >= 12 && ascii(0, 4) === 'RIFF' && ascii(8, 4) === 'WAVE') {
    format = 'wav';
    let pos = 12;
    let dataSize = 0;
    while (pos + 8 <= bytes.length) {
      const id = ascii(pos, 4);
      const size = view.getUint32(pos + 4, true);
      const pStart = pos + 8;
      const pEnd = Math.min(bytes.length, pStart + size);
      if (id === 'fmt ' && size >= 16 && pEnd >= pStart + 16) {
        channels = view.getUint16(pStart + 2, true);
        sampleRate = view.getUint32(pStart + 4, true);
        bitsPerSample = view.getUint16(pStart + 14, true);
      } else if (id === 'data') {
        dataSize = size;
      } else if (id === 'LIST' && ascii(pStart, 4) === 'INFO') {
        let sub = pStart + 4;
        while (sub + 8 <= pEnd) {
          const tid = ascii(sub, 4);
          const tlen = view.getUint32(sub + 4, true);
          const valBytes = bytes.subarray(sub + 8, Math.min(pEnd, sub + 8 + tlen));
          const val = dec.decode(valBytes).replace(/\0+$/g, '').trim();
          if (tid.trim()) tags[tid] = val;
          sub += 8 + tlen + (tlen % 2);
        }
      }
      pos = pStart + size + (size % 2);
      if (size === 0 && pos === pStart) break;
    }
    if (sampleRate > 0 && channels > 0 && bitsPerSample > 0) {
      durationSec = Math.round((dataSize / (sampleRate * channels * (bitsPerSample / 8))) * 100) / 100;
    }
    findings.push(`Uncompressed RIFF/WAV (${sampleRate} Hz · ${channels === 2 ? 'Stereo' : 'Mono'} · ${bitsPerSample}-bit PCM).`);
    findings.push(
      Object.keys(tags).length
        ? `Embedded RIFF INFO tags found: ${Object.keys(tags).join(', ')}.`
        : 'No RIFF INFO metadata tags embedded yet.',
    );
  } else if (bytes.length >= 3 && (ascii(0, 3) === 'ID3' || (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0))) {
    format = 'mp3';
    if (ascii(0, 3) === 'ID3' && bytes.length >= 10) {
      tags.ID3 = `v2.${bytes[3]}.${bytes[4]}`;
    }
    findings.push('MPEG Layer-3 (MP3) stream detected.');
  } else if (bytes.length >= 4 && ascii(0, 4) === 'fLaC') {
    format = 'flac';
    findings.push('Lossless FLAC audio container detected.');
  } else if (bytes.length >= 4 && ascii(0, 4) === 'OggS') {
    format = 'ogg';
    findings.push('Ogg Vorbis / Opus container detected.');
  } else {
    findings.push('Unrecognized audio header — load a WAV, MP3, FLAC, or OGG track.');
  }

  return {
    fileName,
    format,
    sizeBytes: bytes.byteLength,
    channels,
    sampleRate,
    bitsPerSample,
    durationSec,
    tags,
    findings,
  };
}

/**
 * Pure Radix-2 Cooley-Tukey FFT frequency spectrum analyzer (1024-point Hann window).
 */
export function computeFftSpectrum(input: AudioBufferData, fftSize = 1024): SpectrumAnalysis {
  const ch = input.channels[0];
  const n = fftSize;
  const re = new Float32Array(n);
  const im = new Float32Array(n);

  const offset = Math.max(0, Math.floor(((ch?.length || 0) - n) / 2));
  for (let i = 0; i < n; i++) {
    const sample = ch?.[offset + i] ?? 0;
    const hann = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (n - 1)));
    re[i] = sample * hann;
  }

  // Bit-reversal permutation
  let j = 0;
  for (let i = 0; i < n; i++) {
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
    let m = n >> 1;
    while (m >= 1 && j >= m) {
      j -= m;
      m >>= 1;
    }
    j += m;
  }

  // Butterfly passes
  for (let size = 2; size <= n; size <<= 1) {
    const half = size >> 1;
    const angleStep = (-2 * Math.PI) / size;
    for (let i = 0; i < n; i += size) {
      for (let k = 0; k < half; k++) {
        const angle = k * angleStep;
        const wr = Math.cos(angle);
        const wi = Math.sin(angle);
        const tr = wr * re[i + k + half] - wi * im[i + k + half];
        const ti = wr * im[i + k + half] + wi * re[i + k + half];
        re[i + k + half] = re[i + k] - tr;
        im[i + k + half] = im[i + k] - ti;
        re[i + k] += tr;
        im[i + k] += ti;
      }
    }
  }

  const halfN = n >> 1;
  const binHz = input.sampleRate / n;
  const bins: Array<{ freqHz: number; magnitudeDb: number }> = [];
  let peakMag = 0;
  let peakFreqHz = 0;
  let lowEnergy = 0;
  let midEnergy = 0;
  let highEnergy = 0;

  for (let k = 1; k < halfN; k++) {
    const mag = Math.hypot(re[k], im[k]) / (n / 2);
    const freqHz = Math.round(k * binHz);
    if (mag > peakMag) {
      peakMag = mag;
      peakFreqHz = freqHz;
    }
    const power = mag * mag;
    if (freqHz < 250) lowEnergy += power;
    else if (freqHz < 4000) midEnergy += power;
    else highEnergy += power;

    if (k % 8 === 0 || k < 32) {
      bins.push({ freqHz, magnitudeDb: linearToDb(mag) });
    }
  }

  const totalEnergy = Math.max(1e-12, lowEnergy + midEnergy + highEnergy);
  return {
    bins,
    peakFreqHz,
    lowEnergyPct: Math.round((lowEnergy / totalEnergy) * 100),
    midEnergyPct: Math.round((midEnergy / totalEnergy) * 100),
    highEnergyPct: Math.round((highEnergy / totalEnergy) * 100),
  };
}
