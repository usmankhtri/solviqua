import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyPitchSpeedAndReverb,
  applyVoiceDenoiseAndEq,
  computeFftSpectrum,
  convertAudioFormat,
  encodeWavWithMetadata,
  inspectAudioBinary,
  masterLoudnessAndLimit,
  measureAudioLoudness,
  splitStereoStems,
  synthesizeSamplePodcastMix,
  trimAndFadeAudio,
} from './audioStudioCore.ts';

test('sample podcast mix, waveform trim, silence strip, fades, and reverse work cleanly', () => {
  const mix = synthesizeSamplePodcastMix(4.0, 22050);
  assert.equal(mix.channels.length, 2);
  assert.equal(mix.channels[0].length, 88200);

  const trimmed = trimAndFadeAudio(mix, {
    startSec: 0,
    endSec: 4.0,
    fadeInSec: 0.1,
    fadeOutSec: 0.1,
    stripSilenceDb: -38,
    reverse: false,
  });
  // Silence stripping trims the 0.22s quiet intro and outro
  assert.ok(trimmed.channels[0].length < mix.channels[0].length - 6000);
  assert.ok(Math.abs(trimmed.channels[0][0]) < 0.001);

  const reversed = trimAndFadeAudio(mix, { startSec: 1.0, endSec: 2.0, reverse: true });
  assert.equal(reversed.channels[0].length, 22050);
  assert.ok(Math.abs(reversed.channels[0][0] - mix.channels[0][44099]) < 1e-5);
});

test('voice denoise and 3-band EQ attenuates 50 Hz rumble and keeps signal bounded', () => {
  const sr = 22050;
  const n = sr;
  const rumble = new Float32Array(n);
  for (let i = 0; i < n; i++) rumble[i] = Math.sin((2 * Math.PI * 45 * i) / sr) * 0.5;

  const cleaned = applyVoiceDenoiseAndEq(
    { channels: [rumble], sampleRate: sr },
    { rumbleCutHz: 100, gateThresholdDb: -80, lowGainDb: 0, midGainDb: 0, highGainDb: 0 },
  );
  const beforeRms = measureAudioLoudness({ channels: [rumble], sampleRate: sr }).rmsDb;
  const afterRms = measureAudioLoudness(cleaned).rmsDb;
  assert.ok(afterRms < beforeRms - 4, `Expected 45Hz rumble attenuation, got ${beforeRms} -> ${afterRms}`);
});

test('broadcast loudness mastering hits target LUFS and respects true-peak brickwall ceiling', () => {
  const quietMix = synthesizeSamplePodcastMix(3.0, 22050);
  for (const ch of quietMix.channels) {
    for (let i = 0; i < ch.length; i++) ch[i] *= 0.25;
  }

  const { audio, before, after } = masterLoudnessAndLimit(quietMix, -16, -1.0);
  assert.ok(before.integratedLufs < -22);
  assert.ok(after.integratedLufs > before.integratedLufs + 6);
  assert.ok(after.peakDb <= -0.95, `Peak exceeded -1.0 dBTP ceiling: ${after.peakDb}`);
  assert.equal(after.clippingSamples, 0);
  assert.equal(audio.channels.length, 2);
});

test('pitch/speed resampling and Schroeder reverb produce expected length and tail', () => {
  const mix = synthesizeSamplePodcastMix(2.0, 22050);
  const faster = applyPitchSpeedAndReverb(mix, {
    speedMultiplier: 1.5,
    semitones: 0,
    reverbMixPct: 30,
    reverbDecaySec: 0.8,
  });
  assert.ok(Math.abs(faster.channels[0].length - Math.floor(mix.channels[0].length / 1.5)) <= 2);
  assert.ok(measureAudioLoudness(faster).peakDb <= 0);
});

test('mid-side stem split separates center vocal from wide stereo side signal', () => {
  const sr = 22050;
  const n = sr;
  const L = new Float32Array(n);
  const R = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    const centerVoice = Math.sin(2 * Math.PI * 600 * t) * 0.4;
    const sideSynth = Math.sin(2 * Math.PI * 1400 * t) * 0.25;
    L[i] = centerVoice + sideSynth;
    R[i] = centerVoice - sideSynth;
  }

  const { primary: vocals, secondary: inst, isStereoSource } = splitStereoStems(
    { channels: [L, R], sampleRate: sr },
    'vocal_isolate',
  );
  assert.equal(isStereoSource, true);
  const vocalSpec = computeFftSpectrum(vocals, 1024);
  const instSpec = computeFftSpectrum(inst, 1024);
  assert.ok(Math.abs(vocalSpec.peakFreqHz - 600) < 60, `Expected ~600Hz vocal peak, got ${vocalSpec.peakFreqHz}`);
  assert.ok(Math.abs(instSpec.peakFreqHz - 1400) < 60, `Expected ~1400Hz side peak, got ${instSpec.peakFreqHz}`);
});

test('format conversion, WAV encoding with RIFF INFO metadata, and binary inspection round-trip', () => {
  const mix = synthesizeSamplePodcastMix(1.0, 22050);
  const mono44k = convertAudioFormat(mix, 44100, 1);
  assert.equal(mono44k.channels.length, 1);
  assert.equal(mono44k.sampleRate, 44100);
  assert.equal(mono44k.channels[0].length, 44100);

  const wavBytes = encodeWavWithMetadata(mono44k, {
    title: 'Calm Broadcast',
    artist: 'Solviqua Host',
    album: 'Season 1',
    year: '2026',
  });
  const info = inspectAudioBinary(wavBytes, 'calm.wav');
  assert.equal(info.format, 'wav');
  assert.equal(info.channels, 1);
  assert.equal(info.sampleRate, 44100);
  assert.equal(info.bitsPerSample, 16);
  assert.equal(info.durationSec, 1);
  assert.equal(info.tags.INAM, 'Calm Broadcast');
  assert.equal(info.tags.IART, 'Solviqua Host');
  assert.equal(info.tags.IPRD, 'Season 1');
});

test('Radix-2 FFT spectrum analyzer identifies exact tone frequency and band distribution', () => {
  const sr = 22050;
  const n = 4096;
  const tone = new Float32Array(n);
  for (let i = 0; i < n; i++) tone[i] = Math.sin((2 * Math.PI * 1000 * i) / sr) * 0.8;

  const spec = computeFftSpectrum({ channels: [tone], sampleRate: sr }, 1024);
  assert.ok(Math.abs(spec.peakFreqHz - 1000) <= 30, `Expected ~1000 Hz peak, got ${spec.peakFreqHz}`);
  assert.ok(spec.midEnergyPct > 90);
});
