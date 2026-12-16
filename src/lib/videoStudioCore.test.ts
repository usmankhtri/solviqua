import assert from 'node:assert/strict';
import test from 'node:test';
import {
  SAMPLE_SRT_TEXT,
  auditSubtitleCues,
  calculateTargetBitratePlan,
  computeReframeBox,
  encodeGif89a,
  encodePcmWav,
  findActiveCue,
  formatTimecode,
  inspectVideoBinary,
  parseSubtitles,
  parseTimecodeMs,
  scaleSubtitleCues,
  serializeSrt,
  serializeTranscript,
  serializeVtt,
  shiftSubtitleCues,
} from './videoStudioCore.ts';

function makeMp4Box(type: string, payload: Uint8Array): Uint8Array {
  const out = new Uint8Array(8 + payload.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, out.length, false);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(payload, 8);
  return out;
}

function concatBytes(...chunks: Uint8Array[]): Uint8Array {
  const total = chunks.reduce((sum, c) => sum + c.length, 0);
  const out = new Uint8Array(total);
  let off = 0;
  for (const c of chunks) {
    out.set(c, off);
    off += c.length;
  }
  return out;
}

test('subtitle parsing, serialization, shifting, scaling, and active cue lookup', () => {
  assert.equal(parseTimecodeMs('00:01:02,345'), 62345);
  assert.equal(parseTimecodeMs('01:02.5'), 62500);
  assert.equal(formatTimecode(62345, ','), '00:01:02,345');
  assert.equal(formatTimecode(62345, '.'), '00:01:02.345');

  const cues = parseSubtitles(SAMPLE_SRT_TEXT);
  assert.equal(cues.length, 3);
  assert.equal(cues[0].startMs, 200);
  assert.equal(cues[0].endMs, 1500);

  const vttDoc = serializeVtt(cues);
  assert.ok(vttDoc.startsWith('WEBVTT\n\n'));
  const reparsedFromVtt = parseSubtitles(vttDoc);
  assert.equal(reparsedFromVtt.length, 3);
  assert.equal(reparsedFromVtt[1].text, cues[1].text);

  const srtDoc = serializeSrt(cues);
  assert.ok(srtDoc.includes('00:00:00,200 --> 00:00:01,500'));

  const transcript = serializeTranscript(cues);
  assert.ok(transcript.includes('[00:00:00] Welcome to Solviqua Video Studio.'));

  const shifted = shiftSubtitleCues(cues, 500);
  assert.equal(shifted[0].startMs, 700);
  assert.equal(shifted[0].endMs, 2000);

  const scaled = scaleSubtitleCues(cues, 2.0);
  assert.equal(scaled[0].startMs, 100);
  assert.equal(scaled[0].endMs, 750);

  const active = findActiveCue(cues, 1800);
  assert.equal(active?.id, 2);
  assert.equal(findActiveCue(cues, 9999), null);

  const strippedVtt = parseSubtitles('WEBVTT\n\n00:00:01.000 --> 00:00:03.000 align:middle\n<b>Bold</b> caption');
  assert.equal(strippedVtt.length, 1);
  assert.equal(strippedVtt[0].text, 'Bold caption');
});

test('subtitle readability audit flags overlaps and high CPS', () => {
  const cleanCues = parseSubtitles(
    '1\n00:00:00,000 --> 00:00:03,000\nClean subtitle pace.\n\n2\n00:00:03,200 --> 00:00:06,000\nSecond clean line.',
  );
  const cleanReport = auditSubtitleCues(cleanCues);
  assert.equal(cleanReport.overlapCount, 0);
  assert.equal(cleanReport.issues.length, 0);

  const noisyCues = [
    { id: 1, startMs: 0, endMs: 1000, text: 'This is way too many characters packed inside a single one second cue line!' },
    { id: 2, startMs: 800, endMs: 1800, text: 'Overlapping cue' },
  ];
  const report = auditSubtitleCues(noisyCues);
  assert.equal(report.overlapCount, 1);
  assert.ok(report.maxCharsPerSec > 21);
  assert.ok(report.issues.some((i) => i.severity === 'error' && i.message.includes('overlaps')));
  assert.ok(report.issues.some((i) => i.severity === 'warn' && i.message.includes('reads fast')));
});

test('target-MB bitrate planner computes realistic budgets', () => {
  const plan25 = calculateTargetBitratePlan(25, 60, 128);
  assert.equal(plan25.feasible, true);
  assert.ok(plan25.videoBitrateKbps > 2500);
  assert.equal(plan25.audioBitrateKbps, 128);
  assert.ok(plan25.estimatedMb <= 25.5);

  const tightPlan = calculateTargetBitratePlan(0.5, 120, 128);
  assert.equal(tightPlan.feasible, false);
  assert.equal(tightPlan.recommendedHeight, 360);
});

test('reframe geometry computes 9:16 crop pan and ambient blur fit', () => {
  const leftCrop = computeReframeBox(1920, 1080, '9:16', 'crop', 0);
  const centerCrop = computeReframeBox(1920, 1080, '9:16', 'crop', 50);
  const rightCrop = computeReframeBox(1920, 1080, '9:16', 'crop', 100);

  assert.equal(centerCrop.outW, 540);
  assert.equal(centerCrop.outH, 960);
  assert.equal(leftCrop.srcX, 0);
  assert.ok(centerCrop.srcX > leftCrop.srcX);
  assert.ok(rightCrop.srcX > centerCrop.srcX);
  assert.equal(rightCrop.srcX + rightCrop.srcW, 1920);

  const fitBox = computeReframeBox(1920, 1080, '9:16', 'blur_fit', 50);
  assert.equal(fitBox.drawW, 540);
  assert.ok(fitBox.drawH < 960);
  assert.ok(fitBox.drawY > 0);
});

test('pure-TS GIF89a LZW encoder produces valid multi-frame looping GIF', () => {
  const width = 16;
  const height = 12;
  const makeFrame = (r: number, g: number, b: number) => {
    const data = new Uint8ClampedArray(width * height * 4);
    for (let i = 0; i < width * height; i++) {
      data[i * 4] = r;
      data[i * 4 + 1] = g;
      data[i * 4 + 2] = b;
      data[i * 4 + 3] = 255;
    }
    return { width, height, data, delayCs: 10 };
  };

  const gif = encodeGif89a([makeFrame(20, 80, 220), makeFrame(240, 160, 40)]);
  const ascii = new TextDecoder('latin1').decode(gif);
  assert.ok(ascii.startsWith('GIF89a'));
  assert.ok(ascii.includes('NETSCAPE2.0'));
  assert.equal(gif[gif.length - 1], 0x3b);
  assert.ok(gif.length > 800);
});

test('pure-TS 16-bit PCM WAV encoder builds valid RIFF/WAVE header and payload', () => {
  const sampleRate = 22050;
  const samples = new Float32Array(100);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.sin((2 * Math.PI * 440 * i) / sampleRate) * 0.5;
  const wav = encodePcmWav([samples], sampleRate);

  assert.equal(wav.length, 44 + 100 * 2);
  const header = new TextDecoder('latin1').decode(wav.subarray(0, 12));
  assert.equal(header.slice(0, 4), 'RIFF');
  assert.equal(header.slice(8, 12), 'WAVE');
  const view = new DataView(wav.buffer, wav.byteOffset, wav.byteLength);
  assert.equal(view.getUint16(20, true), 1);
  assert.equal(view.getUint16(22, true), 1);
  assert.equal(view.getUint32(24, true), sampleRate);
  assert.equal(view.getUint32(40, true), 200);
});

test('binary container inspector distinguishes fast-start MP4, slow-start MP4, and WebM', () => {
  const ftyp = makeMp4Box('ftyp', new TextEncoder().encode('isom\x00\x00\x02\x00isommp41'));
  const moov = makeMp4Box('moov', new Uint8Array(12));
  const mdat = makeMp4Box('mdat', new Uint8Array(24));

  const fastInfo = inspectVideoBinary(concatBytes(ftyp, moov, mdat), 'fast.mp4');
  assert.equal(fastInfo.container, 'mp4');
  assert.equal(fastInfo.brand, 'isom');
  assert.equal(fastInfo.hasMoov, true);
  assert.equal(fastInfo.hasMdat, true);
  assert.equal(fastInfo.fastStartReady, true);

  const slowInfo = inspectVideoBinary(concatBytes(ftyp, mdat, moov), 'slow.mp4');
  assert.equal(slowInfo.fastStartReady, false);

  const webmBytes = new Uint8Array([
    0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x86, 0x81, 0x01, 0x42, 0x82, 0x84,
    0x77, 0x65, 0x62, 0x6d, 0x42, 0x87, 0x81, 0x04,
  ]);
  const webmInfo = inspectVideoBinary(webmBytes, 'sample.webm');
  assert.equal(webmInfo.container, 'webm');
  assert.equal(webmInfo.fastStartReady, true);
});
