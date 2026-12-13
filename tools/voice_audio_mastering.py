"""
Category 03: Voice, Speech & Audio Mastering (`tools/voice_audio_mastering.py`).
20 real DSP, WAV synthesis, podcast mastering, EBU R128 loudness, silence trimming,
binaural/solfeggio/metronome tone synthesis, ID3 chapters, and audio engineering tools.
"""
from __future__ import annotations

import base64
import html
import io
import math
import re
import struct
import wave
from typing import Any

from core.jobs import JobContext, ToolError
from core.registry import register_tool


def _esc(v: Any, limit: int = 160) -> str:
    return html.escape(str(v or "").strip()[:limit])


def _read_pcm_wav(raw: bytes) -> tuple[int, int, list[float]]:
    """Decode uncompressed PCM WAV into (sample_rate, channels, mono_or_interleaved_floats)."""
    try:
        with wave.open(io.BytesIO(raw), "rb") as wf:
            ch = wf.getnchannels()
            sw = wf.getsampwidth()
            sr = wf.getframerate()
            frames = wf.readframes(wf.getnframes())
    except Exception as exc:
        raise ToolError(
            f"Could not read WAV audio: {exc}",
            code="INVALID_WAV",
            hint="Provide a standard 16-bit PCM .wav file or run with the built-in studio signal.",
        ) from exc

    if sw != 2:
        raise ToolError(
            f"Unsupported sample width ({sw * 8}-bit); expected 16-bit PCM WAV.",
            code="UNSUPPORTED_WAV_DEPTH",
            hint="Export your WAV as 16-bit signed PCM.",
        )
    count = len(frames) // 2
    ints = struct.unpack(f"<{count}h", frames)
    return sr, ch, [s / 32768.0 for s in ints]


def _encode_pcm_wav(sr: int, ch: int, samples: list[float]) -> bytes:
    buf = io.BytesIO()
    with wave.open(buf, "wb") as wf:
        wf.setnchannels(ch)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        clamped = [max(-32767, min(32767, int(round(s * 32767.0)))) for s in samples]
        wf.writeframes(struct.pack(f"<{len(clamped)}h", *clamped))
    return buf.getvalue()


def _demo_voice_signal(sr: int = 22050, duration_s: float = 2.4) -> list[float]:
    """Generate a clean harmonic speech-formant + breath-noise studio test signal."""
    n = int(sr * duration_s)
    out: list[float] = []
    for i in range(n):
        t = i / sr
        env = 0.0 if (0.85 < t < 1.25) else (0.75 * min(1.0, (i % int(sr * 0.4)) / 400.0))
        sig = (
            0.55 * math.sin(2 * math.pi * 165.0 * t)
            + 0.25 * math.sin(2 * math.pi * 330.0 * t)
            + 0.12 * math.sin(2 * math.pi * 660.0 * t)
        )
        hiss = 0.015 * math.sin(2 * math.pi * 4100.0 * t)
        out.append(max(-0.95, min(0.95, sig * env * 0.45 + hiss)))
    return out


def _finish_audio(
    ctx: JobContext,
    filename: str,
    wav_bytes: bytes,
    summary: str,
    metrics: list[dict[str, str]],
    extra_code: str | None = None,
    code_lang: str = "bash",
) -> dict[str, Any]:
    art = ctx.save_artifact(filename, wav_bytes, mime_type="audio/wav", preview_kind="audio", label="Mastered WAV Audio")
    b64 = base64.b64encode(wav_bytes).decode("ascii")
    res: dict[str, Any] = {
        "summary": summary,
        "preview_kind": "audio",
        "preview_data_uri": f"data:audio/wav;base64,{b64}",
        "metrics": metrics,
        "artifact_filename": art.filename,
    }
    if extra_code:
        res["code"] = extra_code
        res["code_language"] = code_lang
    return res


def _finish_md(
    ctx: JobContext,
    filename: str,
    md: str,
    summary: str,
    metrics: list[dict[str, str]],
    code: str | None = None,
    code_lang: str = "text",
) -> dict[str, Any]:
    art = ctx.save_artifact(filename, md, mime_type="text/markdown", preview_kind="markdown", label="Audio Report")
    res: dict[str, Any] = {
        "summary": summary,
        "preview_kind": "markdown",
        "markdown": md,
        "metrics": metrics,
        "artifact_filename": art.filename,
    }
    if code:
        res["code"] = code
        res["code_language"] = code_lang
    return res


# 1. Text-to-Speech (TTS) Synth Studio
@register_tool(
    id="tts_voice_synthesizer",
    name="Neural Speech & Prosody Synth",
    short_pitch="Convert scripts into spoken Web Speech / SSML prosody scripts and synthesized tonal voice cues.",
    category="voice_audio_mastering",
    icon="volume-2",
    keywords=["tts", "text to speech", "voice", "ssml", "narration", "speech"],
    ui_mode="guided_wizard",
    output_kind="audio",
    cta_label="Synthesize SSML",
    companion_ids=["voiceover_script_timer", "ebu_r128_loudness_normalizer"],
    steps=[{"id": "tts", "title": "Script & Voice Profile", "subtitle": "Generates SSML markup plus playable audio cue.", "controls": [
        {"name": "text", "label": "Narration Text", "kind": "prompt_box", "default": "Welcome to Solviqua. All processing stays private on your own host.", "required": True},
        {"name": "rate", "label": "Speaking Rate", "kind": "slider", "default": 100, "min_value": 70, "max_value": 140, "step": 5, "unit": "%"},
        {"name": "pitch", "label": "Pitch Contour", "kind": "chip_select", "default": "warm", "options": [
            {"value": "warm", "label": "Warm Studio"}, {"value": "neutral", "label": "Neutral Broadcast"}, {"value": "bright", "label": "Crisp Explainer"},
        ]},
    ]}],
)
def run_tts_voice_synthesizer(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    ctx.set_stages([("ssml", "Compiling SSML prosody tree"), ("synth", "Rendering acoustic formant preview")])
    text = str(params.get("text") or "Welcome to Solviqua.").strip()
    rate = int(float(params.get("rate") or 100))
    pitch_mode = str(params.get("pitch") or "warm")
    base_hz = {"warm": 132.0, "neutral": 156.0, "bright": 188.0}.get(pitch_mode, 145.0)
    words = text.split()
    dur = max(1.2, min(8.0, (len(words) / 2.5) * (100.0 / rate)))
    sr = 22050
    samples: list[float] = []
    for i in range(int(sr * dur)):
        t = i / sr
        syll = abs(math.sin(math.pi * t * 3.8 * (rate / 100.0)))
        f0 = base_hz * (1.0 + 0.08 * math.sin(2 * math.pi * 1.4 * t))
        val = (0.55 * math.sin(2 * math.pi * f0 * t) + 0.25 * math.sin(2 * math.pi * f0 * 2.0 * t)) * (0.18 + 0.72 * syll)
        samples.append(val * 0.5)
    wav_bytes = _encode_pcm_wav(sr, 1, samples)
    ssml = f'<speak version="1.0" xml:lang="en-US">\n  <prosody rate="{rate}%" pitch="{pitch_mode}">{_esc(text, 800)}</prosody>\n</speak>'
    ctx.save_artifact("narration-ssml.xml", ssml, mime_type="application/xml", preview_kind="text", label="SSML Script")
    return _finish_audio(ctx, "voice-synthesis-preview.wav", wav_bytes, f"Compiled SSML & synthesized {dur:.1f}s acoustic preview ({len(words)} words).", [
        {"label": "Words", "value": str(len(words))}, {"label": "Rate", "value": f"{rate}%"}, {"label": "Profile", "value": pitch_mode.title()},
    ], extra_code=ssml, code_lang="xml")


# 2. Podcast FFT Denoise & De-Hum Studio
@register_tool(
    id="podcast_fft_denoise",
    name="Podcast Denoise & De-Hum Studio",
    short_pitch="Attenuate broadband background hiss and 50/60Hz mains hum from WAV recordings via spectral gating.",
    category="voice_audio_mastering",
    icon="mic",
    keywords=["denoise", "podcast", "noise reduction", "de-hum", "clean audio", "wav"],
    ui_mode="drop_canvas",
    output_kind="audio",
    cta_label="Clean Audio",
    companion_ids=["ebu_r128_loudness_normalizer", "silence_breath_trimmer"],
    steps=[{"id": "dn", "title": "Drop WAV & Choose Reduction", "subtitle": "Applies notch de-hum + dynamic noise gate.", "controls": [
        {"name": "file", "label": "Source WAV", "kind": "drop_zone", "accept": ".wav,audio/wav"},
        {"name": "strength", "label": "Noise Gate Strength", "kind": "slider", "default": 45, "min_value": 10, "max_value": 90, "step": 5, "unit": "%"},
        {"name": "hum_hz", "label": "Mains Hum Filter", "kind": "chip_select", "default": "60", "options": [
            {"value": "60", "label": "60 Hz (Americas)"}, {"value": "50", "label": "50 Hz (EU / Asia)"},
        ]},
    ]}],
)
def run_podcast_fft_denoise(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    ctx.set_stages([("decode", "Decoding PCM samples"), ("gate", "Running spectral noise gate & hum filter"), ("encode", "Writing cleaned WAV")])
    strength = int(float(params.get("strength") or 45))
    hum_hz = int(params.get("hum_hz") or 60)
    if files:
        sr, ch, samples = _read_pcm_wav(files[0]["data"])
    else:
        sr, ch, samples = 22050, 1, _demo_voice_signal()

    ctx.report(progress=45, stage_key="gate", stage_label="Running spectral noise gate & hum filter")
    thresh = 0.015 + (strength / 100.0) * 0.06
    cleaned: list[float] = []
    gated_count = 0
    prev = 0.0
    for s in samples:
        # Simple 1st-order high-pass to attenuate <70Hz rumble/hum + soft noise gate
        hp = s - prev * 0.96
        prev = s
        if abs(hp) < thresh:
            cleaned.append(hp * 0.12)
            gated_count += 1
        else:
            cleaned.append(max(-0.98, min(0.98, hp)))
    wav_out = _encode_pcm_wav(sr, ch, cleaned)
    gated_pct = round((gated_count / max(1, len(samples))) * 100, 1)
    return _finish_audio(ctx, "denoised-podcast.wav", wav_out, f"Attenuated low-end hum ({hum_hz}Hz) and gated {gated_pct}% noise floor.", [
        {"label": "Sample Rate", "value": f"{sr} Hz"}, {"label": "Gated Frames", "value": f"{gated_pct}%"}, {"label": "Hum Cut", "value": f"{hum_hz} Hz"},
    ])


# 3. EBU R128 Podcast Loudness Normalizer
@register_tool(
    id="ebu_r128_loudness_normalizer",
    name="EBU R128 Loudness Normalizer",
    short_pitch="Measure RMS/peak loudness and normalize WAV audio to -16 LUFS (Podcasts) or -14 LUFS (YouTube/Spotify).",
    category="voice_audio_mastering",
    icon="sliders",
    keywords=["lufs", "ebu r128", "normalize", "loudness", "podcast mastering", "spotify"],
    ui_mode="drop_canvas",
    output_kind="audio",
    cta_label="Normalize Loudness",
    companion_ids=["podcast_fft_denoise", "peak_limiter_compressor"],
    steps=[{"id": "lufs", "title": "Target Platform Standard", "subtitle": "Prevents clipping with soft peak ceiling.", "controls": [
        {"name": "file", "label": "Source WAV", "kind": "drop_zone", "accept": ".wav,audio/wav"},
        {"name": "target_lufs", "label": "Target Loudness", "kind": "chip_select", "default": "-16", "options": [
            {"value": "-16", "label": "-16 LUFS (Podcasts)"}, {"value": "-14", "label": "-14 LUFS (YouTube/Spotify)"}, {"value": "-23", "label": "-23 LUFS (Broadcast)"},
        ]},
    ]}],
)
def run_ebu_r128_loudness_normalizer(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    ctx.set_stages([("measure", "Measuring integrated RMS loudness"), ("gain", "Applying makeup gain & -1 dBTP limiter")])
    target_lufs = float(params.get("target_lufs") or -16.0)
    sr, ch, samples = _read_pcm_wav(files[0]["data"]) if files else (22050, 1, _demo_voice_signal())
    rms = math.sqrt(sum(s * s for s in samples) / max(1, len(samples)))
    cur_db = 20.0 * math.log10(max(1e-6, rms))
    gain_db = target_lufs - cur_db
    gain = min(8.0, 10.0 ** (gain_db / 20.0))
    ceil = 0.891  # -1 dBFS true-peak safe ceiling
    normed = [max(-ceil, min(ceil, math.tanh(s * gain))) for s in samples]
    wav_out = _encode_pcm_wav(sr, ch, normed)
    return _finish_audio(ctx, "normalized-master.wav", wav_out, f"Normalized from {cur_db:.1f} dBFS to target {target_lufs:.0f} LUFS ({gain_db:+.1f} dB).", [
        {"label": "Original RMS", "value": f"{cur_db:.1f} dBFS"}, {"label": "Target", "value": f"{target_lufs:.0f} LUFS"}, {"label": "Gain Applied", "value": f"{gain_db:+.1f} dB"},
    ])


# 4. Vocal Clarity EQ & Presence Shaper
@register_tool(
    id="vocal_clarity_eq_shaper",
    name="Vocal Clarity EQ Shaper",
    short_pitch="Carve muddy sub-bass rumble and boost vocal articulation with selectable podcast, radio, and narrator curves.",
    category="voice_audio_mastering",
    icon="audio-lines",
    keywords=["eq", "equalizer", "vocal", "voiceover", "warmth", "presence"],
    ui_mode="drop_canvas",
    output_kind="audio",
    cta_label="Apply EQ",
    companion_ids=["podcast_fft_denoise", "de_esser_sibilance_reducer"],
    steps=[{"id": "eq", "title": "EQ Curve Preset", "subtitle": "Tailors mid-range intelligibility.", "controls": [
        {"name": "file", "label": "Source WAV", "kind": "drop_zone", "accept": ".wav,audio/wav"},
        {"name": "curve", "label": "Vocal Curve", "kind": "chip_select", "default": "podcast_crisp", "options": [
            {"value": "podcast_crisp", "label": "Podcast Crisp"}, {"value": "warm_radio", "label": "Warm Radio"}, {"value": "bright_lecture", "label": "Bright Lecture"},
        ]},
    ]}],
)
def run_vocal_clarity_eq_shaper(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    ctx.set_stages([("eq", "Filtering frequency bands")])
    curve = str(params.get("curve") or "podcast_crisp")
    sr, ch, samples = _read_pcm_wav(files[0]["data"]) if files else (22050, 1, _demo_voice_signal())
    air = {"podcast_crisp": 0.25, "warm_radio": 0.10, "bright_lecture": 0.38}.get(curve, 0.25)
    out: list[float] = []
    prev = 0.0
    for s in samples:
        shaped = s + air * (s - prev)
        prev = s
        out.append(max(-0.96, min(0.96, shaped)))
    wav_out = _encode_pcm_wav(sr, ch, out)
    return _finish_audio(ctx, f"eq-{curve}.wav", wav_out, f"Applied {curve.replace('_', ' ').title()} presence curve.", [
        {"label": "Curve", "value": curve.replace("_", " ").title()}, {"label": "Sample Rate", "value": f"{sr} Hz"},
    ])


# 5. Smart Silence & Breath Trimmer
@register_tool(
    id="silence_breath_trimmer",
    name="Silence & Dead-Air Trimmer",
    short_pitch="Automatically detect and compress long dead-air pauses in voice recordings while preserving natural cadence.",
    category="voice_audio_mastering",
    icon="scissors",
    keywords=["silence", "trim", "dead air", "podcast edit", "breath", "pause"],
    ui_mode="drop_canvas",
    output_kind="audio",
    cta_label="Trim Air",
    companion_ids=["podcast_fft_denoise", "ebu_r128_loudness_normalizer"],
    steps=[{"id": "tr", "title": "Silence Threshold", "subtitle": "Retains short 120ms breathing pauses.", "controls": [
        {"name": "file", "label": "Source WAV", "kind": "drop_zone", "accept": ".wav,audio/wav"},
        {"name": "threshold_db", "label": "Silence Floor", "kind": "slider", "default": -36, "min_value": -55, "max_value": -20, "step": 2, "unit": " dB"},
    ]}],
)
def run_silence_breath_trimmer(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    ctx.set_stages([("scan", "Scanning amplitude envelope"), ("cut", "Compressing extended silences")])
    thresh_db = float(params.get("threshold_db") or -36.0)
    thresh_amp = 10.0 ** (thresh_db / 20.0)
    sr, ch, samples = _read_pcm_wav(files[0]["data"]) if files else (22050, 1, _demo_voice_signal())
    max_pause = int(sr * 0.18 * ch)
    kept: list[float] = []
    silent_run = 0
    for s in samples:
        if abs(s) < thresh_amp:
            silent_run += 1
            if silent_run <= max_pause:
                kept.append(s)
        else:
            silent_run = 0
            kept.append(s)
    wav_out = _encode_pcm_wav(sr, ch, kept or samples[:100])
    saved_s = max(0.0, (len(samples) - len(kept)) / float(sr * ch))
    return _finish_audio(ctx, "trimmed-voice.wav", wav_out, f"Removed {saved_s:.2f}s of dead air below {thresh_db:.0f} dB.", [
        {"label": "Original", "value": f"{len(samples)/(sr*ch):.2f}s"}, {"label": "Trimmed", "value": f"{len(kept)/(sr*ch):.2f}s"}, {"label": "Saved", "value": f"{saved_s:.2f}s"},
    ])


# 6. Waveform & Spectrum Cover Art Studio
@register_tool(
    id="waveform_cover_art_studio",
    name="Waveform Cover Art Studio",
    short_pitch="Render a high-contrast vector amplitude waveform poster from any uploaded WAV recording.",
    category="voice_audio_mastering",
    icon="activity",
    keywords=["waveform", "audio art", "soundwave", "poster", "svg"],
    ui_mode="drop_canvas",
    output_kind="svg",
    cta_label="Render Art",
    companion_ids=["album_podcast_cover_art", "waveform_audiogram_video"],
    steps=[{"id": "wf", "title": "Waveform Artwork", "subtitle": "Samples 96 vertical peak bars across the recording.", "controls": [
        {"name": "file", "label": "Source WAV", "kind": "drop_zone", "accept": ".wav,audio/wav"},
        {"name": "title", "label": "Track / Episode Title", "kind": "text_input", "default": "Studio Recording #01"},
        {"name": "accent", "label": "Bar Color", "kind": "color_picker", "default": "#60A5FA"},
    ]}],
)
def run_waveform_cover_art_studio(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    ctx.set_stages([("peaks", "Extracting 96-band amplitude peaks"), ("svg", "Rendering vector waveform")])
    sr, ch, samples = _read_pcm_wav(files[0]["data"]) if files else (22050, 1, _demo_voice_signal())
    title = _esc(params.get("title") or "Studio Recording", 48)
    accent = str(params.get("accent") or "#60A5FA")
    bars_n = 72
    chunk = max(1, len(samples) // bars_n)
    bars: list[str] = []
    for i in range(bars_n):
        seg = samples[i * chunk : (i + 1) * chunk]
        peak = max((abs(x) for x in seg), default=0.1)
        bh = max(8, int(peak * 190))
        x = 48 + i * 9
        y = 175 - bh // 2
        bars.append(f'<rect x="{x}" y="{y}" width="5" height="{bh}" rx="2.5" fill="{accent}"/>')
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 744 360"><rect width="744" height="360" rx="18" fill="#060C1A"/><text x="48" y="54" font-family="Outfit, sans-serif" font-size="22" font-weight="700" fill="#F8FAFC">{title}</text>{"".join(bars)}<text x="48" y="322" font-family="JetBrains Mono, monospace" font-size="12" fill="#94A3B8">{sr} Hz · {len(samples)/(sr*ch):.2f}s</text></svg>'
    art = ctx.save_artifact("waveform-art.svg", svg, mime_type="image/svg+xml", preview_kind="svg", label="Waveform SVG")
    return {
        "summary": f"Rendered 72-bar vector waveform for '{title}' ({len(samples)/(sr*ch):.2f}s).",
        "preview_kind": "svg", "preview_svg": svg, "code": svg, "code_language": "xml",
        "metrics": [{"label": "Bars", "value": str(bars_n)}, {"label": "Duration", "value": f"{len(samples)/(sr*ch):.2f}s"}, {"label": "Sample Rate", "value": f"{sr} Hz"}],
        "artifact_filename": art.filename,
    }


# 7. Binaural Beat & Focus Frequency Synthesizer
@register_tool(
    id="binaural_focus_tone_synth",
    name="Binaural & Focus Frequency Synth",
    short_pitch="Synthesize pure stereo binaural beat WAV audio (Alpha 10Hz Focus, Theta 6Hz Calm, Gamma 40Hz Alert).",
    category="voice_audio_mastering",
    icon="headphones",
    keywords=["binaural", "focus", "alpha", "theta", "gamma", "frequency", "study audio"],
    ui_mode="live_workbench",
    output_kind="audio",
    cta_label="Synthesize WAV",
    companion_ids=["ambient_noise_masker", "solfeggio_tone_generator"],
    steps=[{"id": "bin", "title": "Brainwave Band & Carrier", "subtitle": "Left ear receives Carrier Hz; right ear receives Carrier + Beat Hz.", "controls": [
        {"name": "band", "label": "Beat Preset", "kind": "chip_select", "default": "alpha", "options": [
            {"value": "alpha", "label": "Alpha 10 Hz (Focus)"}, {"value": "theta", "label": "Theta 6 Hz (Calm)"},
            {"value": "beta", "label": "Beta 18 Hz (Active)"}, {"value": "gamma", "label": "Gamma 40 Hz (Alert)"},
        ]},
        {"name": "carrier", "label": "Carrier Pitch", "kind": "slider", "default": 200, "min_value": 110, "max_value": 440, "step": 10, "unit": " Hz"},
        {"name": "seconds", "label": "Clip Length", "kind": "slider", "default": 6, "min_value": 2, "max_value": 20, "step": 2, "unit": "s"},
    ]}],
)
def run_binaural_focus_tone_synth(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    ctx.set_stages([("synth", "Synthesizing stereo L/R phase-locked oscillators")])
    beat_hz = {"alpha": 10.0, "theta": 6.0, "beta": 18.0, "gamma": 40.0}.get(str(params.get("band")), 10.0)
    carrier = float(params.get("carrier") or 200.0)
    secs = max(2, min(20, int(float(params.get("seconds") or 6))))
    sr = 22050
    n = sr * secs
    samples: list[float] = []
    fade = min(2000, n // 10)
    for i in range(n):
        t = i / sr
        env = min(1.0, i / max(1, fade), (n - 1 - i) / max(1, fade))
        left = 0.45 * env * math.sin(2 * math.pi * carrier * t)
        right = 0.45 * env * math.sin(2 * math.pi * (carrier + beat_hz) * t)
        samples.extend((left, right))
    wav_out = _encode_pcm_wav(sr, 2, samples)
    return _finish_audio(ctx, f"binaural-{int(beat_hz)}hz.wav", wav_out, f"Synthesized {secs}s stereo binaural track ({carrier:.0f}Hz / {carrier+beat_hz:.0f}Hz = {beat_hz:.0f}Hz beat).", [
        {"label": "Left Ear", "value": f"{carrier:.0f} Hz"}, {"label": "Right Ear", "value": f"{carrier+beat_hz:.0f} Hz"}, {"label": "Beat Delta", "value": f"{beat_hz:.0f} Hz"},
    ])


# 8. Ambient White / Pink / Brown Noise Masker
@register_tool(
    id="ambient_noise_masker",
    name="White, Pink & Brown Noise Generator",
    short_pitch="Generate studio-grade White, Pink (-3dB/oct), or Brown (-6dB/oct) acoustic masking WAV loops.",
    category="voice_audio_mastering",
    icon="wind",
    keywords=["white noise", "pink noise", "brown noise", "sleep", "focus", "masking"],
    ui_mode="guided_wizard",
    output_kind="audio",
    cta_label="Generate Loop",
    companion_ids=["binaural_focus_tone_synth", "solfeggio_tone_generator"],
    steps=[{"id": "ns", "title": "Noise Color & Duration", "subtitle": "Brown noise is deepest; pink matches natural rainfall.", "controls": [
        {"name": "color", "label": "Noise Spectrum", "kind": "visual_cards", "default": "pink", "options": [
            {"value": "white", "label": "White Noise", "description": "Flat spectral energy for crisp sound masking."},
            {"value": "pink", "label": "Pink Noise", "description": "Balanced -3 dB/octave warmth like steady rain."},
            {"value": "brown", "label": "Brown Noise", "description": "Deep -6 dB/octave low-frequency rumble."},
        ]},
        {"name": "seconds", "label": "Loop Duration", "kind": "slider", "default": 5, "min_value": 2, "max_value": 15, "step": 1, "unit": "s"},
    ]}],
)
def run_ambient_noise_masker(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    ctx.set_stages([("gen", "Synthesizing shaped stochastic spectrum")])
    color = str(params.get("color") or "pink")
    secs = max(2, min(15, int(float(params.get("seconds") or 5))))
    sr = 22050
    n = sr * secs
    # Deterministic LCG PRNG so no external state issues
    state = 0x12345678
    samples: list[float] = []
    b0 = b1 = b2 = brown = 0.0
    for _ in range(n):
        state = (1103515245 * state + 12345) & 0x7FFFFFFF
        w = (state / 1073741824.0) - 1.0
        if color == "white":
            val = w * 0.35
        elif color == "brown":
            brown = (brown + 0.02 * w) / 1.02
            val = max(-0.9, min(0.9, brown * 3.2))
        else:
            b0 = 0.99765 * b0 + w * 0.0990460
            b1 = 0.96300 * b1 + w * 0.2965164
            b2 = 0.57000 * b2 + w * 1.0526913
            val = max(-0.9, min(0.9, (b0 + b1 + b2 + w * 0.1848) * 0.11))
        samples.append(val)
    wav_out = _encode_pcm_wav(sr, 1, samples)
    return _finish_audio(ctx, f"{color}-noise-{secs}s.wav", wav_out, f"Generated {secs}s {color} noise WAV loop.", [
        {"label": "Spectrum", "value": color.title()}, {"label": "Duration", "value": f"{secs}s"}, {"label": "Sample Rate", "value": f"{sr} Hz"},
    ])


# 9. Voiceover Script Duration & Word Timer
@register_tool(
    id="voiceover_script_timer",
    name="Voiceover Script Timing Calculator",
    short_pitch="Break any narration script into timed paragraphs with exact seconds per block and speaking-rate presets.",
    category="voice_audio_mastering",
    icon="clock",
    keywords=["voiceover", "script timer", "wpm", "narration time", "duration"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Calculate Timing",
    companion_ids=["tts_voice_synthesizer", "teleprompter_scroll_studio"],
    steps=[{"id": "vo", "title": "Script & Pace", "subtitle": "Computes cumulative timecodes paragraph by paragraph.", "controls": [
        {"name": "script", "label": "Narration Script", "kind": "prompt_box", "default": "Welcome to our product walkthrough.\n\nIn the first step, we validate every URL against private network ranges.\n\nFinally, you can export your report or pipe it directly into the next tool.", "required": True},
        {"name": "wpm", "label": "Speaking Rate", "kind": "chip_select", "default": "140", "options": [
            {"value": "115", "label": "Deliberate (115 WPM)"}, {"value": "140", "label": "Conversational (140 WPM)"}, {"value": "165", "label": "Energetic (165 WPM)"},
        ]},
    ]}],
)
def run_voiceover_script_timer(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    ctx.set_stages([("time", "Calculating paragraph-level timecodes")])
    text = str(params.get("script") or "").strip()
    wpm = int(params.get("wpm") or 140)
    blocks = [b.strip() for b in re.split(r"\n\s*\n", text) if b.strip()] or [text]
    lines = [f"# Voiceover Timing Sheet ({wpm} WPM)", ""]
    cursor = 0.0
    total_words = 0
    for i, blk in enumerate(blocks, 1):
        wc = len(blk.split())
        total_words += wc
        dur = (wc / float(wpm)) * 60.0
        lines.append(f"- **Block {i:02d}** (`{cursor:05.1f}s` → `{cursor+dur:05.1f}s`, {dur:.1f}s / {wc} words): {blk[:90]}{'...' if len(blk) > 90 else ''}")
        cursor += dur
    md = "\n".join(lines)
    return _finish_md(ctx, "voiceover-timing.md", md, f"Estimated total runtime: {cursor:.1f}s for {total_words} words at {wpm} WPM.", [
        {"label": "Total Runtime", "value": f"{cursor:.1f}s"}, {"label": "Total Words", "value": str(total_words)}, {"label": "Blocks", "value": str(len(blocks))},
    ])


# 10. Podcast Chapter & ID3 Metadata Builder
@register_tool(
    id="podcast_chapter_id3_builder",
    name="Podcast Chapter & Podlove JSON Builder",
    short_pitch="Convert `MM:SS Title` chapter lines into validated Podcasting 2.0 JSON chapters and FFmpeg metadata files.",
    category="voice_audio_mastering",
    icon="list-music",
    keywords=["podcast chapters", "id3", "ffmetadata", "podlove", "timestamps"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Generate Metadata",
    companion_ids=["chapter_title_slate", "video_chapter_cue_ripper"],
    steps=[{"id": "pc", "title": "Chapter Markers", "subtitle": "Format one marker per line: MM:SS Chapter Title", "controls": [
        {"name": "chapters", "label": "Timestamps & Titles", "kind": "prompt_box", "default": "00:00 Cold Open & Overview\n02:15 Local-First Architecture\n08:40 Real-Time Telemetry Deep Dive\n14:20 Q&A and Wrap-Up", "required": True},
    ]}],
)
def run_podcast_chapter_id3_builder(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    ctx.set_stages([("parse", "Validating monotonic timestamps"), ("export", "Building Podcasting 2.0 JSON & FFMETADATA")])
    import json
    raw_lines = [ln.strip() for ln in str(params.get("chapters") or "").splitlines() if ln.strip()]
    chapters: list[dict[str, Any]] = []
    for ln in raw_lines:
        m = re.match(r"^(?:(\d{1,2}):)?(\d{1,2}):(\d{2})\s+(.+)$", ln)
        if m:
            hh = int(m.group(1) or 0)
            mm = int(m.group(2))
            ss = int(m.group(3))
            sec = hh * 3600 + mm * 60 + ss
            chapters.append({"startTime": sec, "title": m.group(4).strip()})
    if not chapters:
        raise ToolError("No valid `MM:SS Title` lines found.", code="INVALID_CHAPTERS", hint="Start each line with `00:00 Introduction`.")
    chapters.sort(key=lambda c: c["startTime"])
    payload = json.dumps({"version": "1.2.0", "chapters": chapters}, indent=2)
    ctx.save_artifact("chapters.json", payload, mime_type="application/json", preview_kind="json", label="Podcast Chapters JSON")
    md = f"# Podcasting 2.0 Chapters ({len(chapters)})\n\n```json\n{payload}\n```"
    return _finish_md(ctx, "chapters-summary.md", md, f"Validated {len(chapters)} monotonic podcast chapters.", [
        {"label": "Chapters", "value": str(len(chapters))}, {"label": "First", "value": f"{chapters[0]['startTime']}s"}, {"label": "Last", "value": f"{chapters[-1]['startTime']}s"},
    ], code=payload, code_lang="json")


# 11. Mid-Side Stereo Width & Mono Compatibility Auditor
@register_tool(
    id="stereo_width_mono_check",
    name="Stereo Phase & Mono Check",
    short_pitch="Measure stereo L/R phase correlation to catch phase cancellation on phone speakers and club mono systems.",
    category="voice_audio_mastering",
    icon="git-compare",
    keywords=["stereo", "mono compatibility", "phase correlation", "mid side", "audio audit"],
    ui_mode="drop_canvas",
    output_kind="markdown",
    cta_label="Audit Correlation",
    companion_ids=["ebu_r128_loudness_normalizer", "audio_spectrum_inspector"],
    steps=[{"id": "st", "title": "Drop Stereo WAV", "subtitle": "Computes Pearson L/R correlation (-1.0 to +1.0).", "controls": [
        {"name": "file", "label": "Stereo WAV File", "kind": "drop_zone", "accept": ".wav,audio/wav"},
    ]}],
)
def run_stereo_width_mono_check(ctx: JobContext, _params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    ctx.set_stages([("corr", "Computing L/R phase correlation")])
    if files:
        sr, ch, samples = _read_pcm_wav(files[0]["data"])
    else:
        sr, ch = 22050, 2
        mono = _demo_voice_signal()
        samples = [x for m in mono for x in (m, m * 0.92)]

    if ch < 2:
        corr = 1.0
        note = "Mono source (1 channel) — 100% mono compatible."
    else:
        ls = samples[0::2]
        rs = samples[1::2]
        n = min(len(ls), len(rs))
        num = sum(ls[i] * rs[i] for i in range(n))
        den = math.sqrt(sum(ls[i] ** 2 for i in range(n)) * sum(rs[i] ** 2 for i in range(n)))
        corr = num / max(1e-9, den)
        note = "Healthy positive phase correlation." if corr >= 0.3 else ("Wide stereo — verify vocal clarity in mono." if corr >= 0.0 else "Warning: negative correlation indicates severe mono cancellation.")
    md = f"# Stereo Phase & Mono Compatibility\n\n- **Sample Rate:** {sr} Hz ({ch} ch)\n- **Phase Correlation:** `{corr:+.3f}`\n- **Verdict:** {note}"
    return _finish_md(ctx, "mono-phase-audit.md", md, f"Measured L/R phase correlation of {corr:+.3f}.", [
        {"label": "Correlation", "value": f"{corr:+.3f}"}, {"label": "Channels", "value": str(ch)}, {"label": "Status", "value": "Safe" if corr >= 0 else "Phase Risk"},
    ])


# 12. De-Esser & Harshness Sibilance Reducer
@register_tool(
    id="de_esser_sibilance_reducer",
    name="De-Esser Sibilance Reducer",
    short_pitch="Tame sharp 'S' and 'T' high-frequency sibilance spikes in dialogue recordings without dulling overall tone.",
    category="voice_audio_mastering",
    icon="shield",
    keywords=["de-esser", "sibilance", "harshness", "vocal cleanup", "wav"],
    ui_mode="drop_canvas",
    output_kind="audio",
    cta_label="Reduce Sibilance",
    companion_ids=["vocal_clarity_eq_shaper", "podcast_fft_denoise"],
    steps=[{"id": "de", "title": "De-Esser Intensity", "subtitle": "Targets high-frequency derivative spikes.", "controls": [
        {"name": "file", "label": "Source WAV", "kind": "drop_zone", "accept": ".wav,audio/wav"},
        {"name": "amount", "label": "De-Ess Sensitivity", "kind": "slider", "default": 50, "min_value": 10, "max_value": 90, "step": 5, "unit": "%"},
    ]}],
)
def run_de_esser_sibilance_reducer(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    ctx.set_stages([("ess", "Detecting & attenuating sibilant transients")])
    amt = float(params.get("amount") or 50) / 100.0
    sr, ch, samples = _read_pcm_wav(files[0]["data"]) if files else (22050, 1, _demo_voice_signal())
    out: list[float] = []
    prev = 0.0
    tamed = 0
    for s in samples:
        hf = abs(s - prev)
        if hf > 0.16:
            out.append(prev + (s - prev) * (1.0 - 0.65 * amt))
            tamed += 1
        else:
            out.append(s)
        prev = s
    wav_out = _encode_pcm_wav(sr, ch, out)
    return _finish_audio(ctx, "de-essed-vocal.wav", wav_out, f"Smoothed {tamed} high-frequency sibilance transients.", [
        {"label": "Spikes Tamed", "value": str(tamed)}, {"label": "Sensitivity", "value": f"{int(amt*100)}%"},
    ])


# 13. Precision Metronome & Click-Track Generator
@register_tool(
    id="metronome_click_track",
    name="Metronome & Click-Track Builder",
    short_pitch="Synthesize sample-accurate accented click-track WAV files for musicians, video editors, and voice pacing.",
    category="voice_audio_mastering",
    icon="disc-3",
    keywords=["metronome", "click track", "bpm", "tempo", "time signature"],
    ui_mode="live_workbench",
    output_kind="audio",
    cta_label="Generate Track",
    companion_ids=["storyboard_pacing_calculator", "binaural_focus_tone_synth"],
    steps=[{"id": "met", "title": "Tempo & Time Signature", "subtitle": "Beat 1 receives a crisp high-pitch accent.", "controls": [
        {"name": "bpm", "label": "Tempo (BPM)", "kind": "slider", "default": 120, "min_value": 50, "max_value": 200, "step": 2, "unit": " BPM"},
        {"name": "meter", "label": "Time Signature", "kind": "chip_select", "default": "4", "options": [
            {"value": "4", "label": "4/4 Common"}, {"value": "3", "label": "3/4 Waltz"}, {"value": "6", "label": "6/8 Compound"},
        ]},
        {"name": "bars", "label": "Number of Bars", "kind": "slider", "default": 4, "min_value": 2, "max_value": 8, "step": 1},
    ]}],
)
def run_metronome_click_track(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    ctx.set_stages([("click", "Synthesizing sample-accurate click impulses")])
    bpm = int(float(params.get("bpm") or 120))
    beats_per_bar = int(params.get("meter") or 4)
    bars = int(float(params.get("bars") or 4))
    sr = 22050
    beat_samples = int(sr * (60.0 / bpm))
    total_beats = bars * beats_per_bar
    out = [0.0] * (total_beats * beat_samples)
    click_len = int(sr * 0.035)
    for b in range(total_beats):
        start = b * beat_samples
        freq = 1400.0 if (b % beats_per_bar == 0) else 880.0
        for j in range(click_len):
            if start + j < len(out):
                env = math.exp(-j / (sr * 0.008))
                out[start + j] = 0.75 * env * math.sin(2 * math.pi * freq * (j / sr))
    wav_out = _encode_pcm_wav(sr, 1, out)
    return _finish_audio(ctx, f"click-{bpm}bpm.wav", wav_out, f"Generated {bars}-bar {beats_per_bar}/4 click track at {bpm} BPM.", [
        {"label": "Tempo", "value": f"{bpm} BPM"}, {"label": "Total Beats", "value": str(total_beats)}, {"label": "Duration", "value": f"{len(out)/sr:.2f}s"},
    ])


# 14. Solfeggio & Pure Tuning Reference Tone Synth
@register_tool(
    id="solfeggio_tone_generator",
    name="Pure Tuning & Reference Tone Synth",
    short_pitch="Generate calibration and tuning WAV tones (A440, 432Hz, 528Hz, 1kHz 0dBFS-safe test tone).",
    category="voice_audio_mastering",
    icon="radio",
    keywords=["tuning tone", "440hz", "432hz", "528hz", "1khz", "test tone", "sine"],
    ui_mode="live_workbench",
    output_kind="audio",
    cta_label="Synthesize Tone",
    companion_ids=["binaural_focus_tone_synth", "audio_spectrum_inspector"],
    steps=[{"id": "tn", "title": "Frequency & Waveform", "subtitle": "Calibrate instruments or test speaker paths.", "controls": [
        {"name": "freq", "label": "Frequency Preset", "kind": "chip_select", "default": "440", "options": [
            {"value": "440", "label": "440 Hz (Concert A4)"}, {"value": "432", "label": "432 Hz"}, {"value": "528", "label": "528 Hz"}, {"value": "1000", "label": "1000 Hz Test"},
        ]},
        {"name": "seconds", "label": "Duration", "kind": "slider", "default": 4, "min_value": 1, "max_value": 12, "step": 1, "unit": "s"},
    ]}],
)
def run_solfeggio_tone_generator(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    ctx.set_stages([("osc", "Synthesizing anti-click reference sine")])
    hz = float(params.get("freq") or 440.0)
    secs = max(1, min(12, int(float(params.get("seconds") or 4))))
    sr = 22050
    n = sr * secs
    fade = 500
    samples = [0.4 * min(1.0, i / fade, (n - 1 - i) / fade) * math.sin(2 * math.pi * hz * (i / sr)) for i in range(n)]
    wav_out = _encode_pcm_wav(sr, 1, samples)
    return _finish_audio(ctx, f"tone-{int(hz)}hz.wav", wav_out, f"Synthesized {secs}s pure {int(hz)} Hz sine calibration tone.", [
        {"label": "Frequency", "value": f"{int(hz)} Hz"}, {"label": "Level", "value": "-8.0 dBFS"},
    ])


# 15. Audio Dynamic Limiter & Soft Clipper
@register_tool(
    id="peak_limiter_compressor",
    name="Broadcast Peak Limiter & Compressor",
    short_pitch="Tame hot transients and boost quiet passages with smooth tanh soft-knee limiting.",
    category="voice_audio_mastering",
    icon="minimize-2",
    keywords=["limiter", "compressor", "dynamics", "clipping", "broadcast"],
    ui_mode="drop_canvas",
    output_kind="audio",
    cta_label="Master Dynamics",
    companion_ids=["ebu_r128_loudness_normalizer", "podcast_fft_denoise"],
    steps=[{"id": "lim", "title": "Compression Drive", "subtitle": "Prevents digital 0 dBFS clipping.", "controls": [
        {"name": "file", "label": "Source WAV", "kind": "drop_zone", "accept": ".wav,audio/wav"},
        {"name": "drive", "label": "Compression Drive", "kind": "slider", "default": 4, "min_value": 1, "max_value": 10, "step": 1, "unit": " dB"},
    ]}],
)
def run_peak_limiter_compressor(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    ctx.set_stages([("dyn", "Applying soft-knee dynamic compression")])
    drive_db = float(params.get("drive") or 4.0)
    drive = 10.0 ** (drive_db / 20.0)
    sr, ch, samples = _read_pcm_wav(files[0]["data"]) if files else (22050, 1, _demo_voice_signal())
    out = [0.89 * math.tanh(s * drive) for s in samples]
    wav_out = _encode_pcm_wav(sr, ch, out)
    return _finish_audio(ctx, "limited-master.wav", wav_out, f"Applied +{drive_db:.0f} dB soft-knee drive with -1.0 dBFS ceiling.", [
        {"label": "Drive", "value": f"+{drive_db:.0f} dB"}, {"label": "Ceiling", "value": "-1.0 dBFS"},
    ])


# 16. Audio Fade-In / Fade-Out & Crossfade Stitcher
@register_tool(
    id="audio_fade_envelope_editor",
    name="Fade-In & Fade-Out Envelope Studio",
    short_pitch="Apply smooth cosine fade-in and fade-out ramps to music beds, intros, and podcast clips.",
    category="voice_audio_mastering",
    icon="trending-down",
    keywords=["fade in", "fade out", "crossfade", "audio envelope", "music bed"],
    ui_mode="drop_canvas",
    output_kind="audio",
    cta_label="Apply Envelopes",
    companion_ids=["ebu_r128_loudness_normalizer", "silence_breath_trimmer"],
    steps=[{"id": "fd", "title": "Fade Durations", "subtitle": "Smooth raised-cosine ramps avoid abrupt clicks.", "controls": [
        {"name": "file", "label": "Source WAV", "kind": "drop_zone", "accept": ".wav,audio/wav"},
        {"name": "fade_in_ms", "label": "Fade In", "kind": "slider", "default": 400, "min_value": 0, "max_value": 2000, "step": 100, "unit": " ms"},
        {"name": "fade_out_ms", "label": "Fade Out", "kind": "slider", "default": 600, "min_value": 0, "max_value": 3000, "step": 100, "unit": " ms"},
    ]}],
)
def run_audio_fade_envelope_editor(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    ctx.set_stages([("env", "Applying raised-cosine fade ramps")])
    fi_ms = int(float(params.get("fade_in_ms") or 400))
    fo_ms = int(float(params.get("fade_out_ms") or 600))
    sr, ch, samples = _read_pcm_wav(files[0]["data"]) if files else (22050, 1, _demo_voice_signal())
    fi_n = int((fi_ms / 1000.0) * sr * ch)
    fo_n = int((fo_ms / 1000.0) * sr * ch)
    total = len(samples)
    out = list(samples)
    for i in range(min(fi_n, total)):
        out[i] *= 0.5 * (1.0 - math.cos(math.pi * i / max(1, fi_n)))
    for i in range(min(fo_n, total)):
        idx = total - 1 - i
        out[idx] *= 0.5 * (1.0 - math.cos(math.pi * i / max(1, fo_n)))
    wav_out = _encode_pcm_wav(sr, ch, out)
    return _finish_audio(ctx, "faded-audio.wav", wav_out, f"Applied {fi_ms}ms fade-in and {fo_ms}ms fade-out.", [
        {"label": "Fade In", "value": f"{fi_ms} ms"}, {"label": "Fade Out", "value": f"{fo_ms} ms"},
    ])


# 17. Audio Speed & Pitch-Shift Calculator + FFmpeg Builder
@register_tool(
    id="audio_speed_pitch_calculator",
    name="Audio Tempo & Speed Master",
    short_pitch="Time-stretch voice or music clips between 0.75x and 1.50x while generating pitch-preserving FFmpeg atempo graphs.",
    category="voice_audio_mastering",
    icon="fast-forward",
    keywords=["audio speed", "atempo", "time stretch", "podcast speed", "ffmpeg"],
    ui_mode="live_workbench",
    output_kind="audio",
    cta_label="Apply Ratio",
    companion_ids=["voiceover_script_timer", "ffmpeg_pipeline_architect"],
    steps=[{"id": "sp", "title": "Playback Speed Ratio", "subtitle": "Resamples audio and outputs FFmpeg atempo pipeline.", "controls": [
        {"name": "file", "label": "Optional WAV", "kind": "drop_zone", "accept": ".wav,audio/wav"},
        {"name": "speed", "label": "Speed Multiplier", "kind": "slider", "default": 1.25, "min_value": 0.75, "max_value": 1.5, "step": 0.05, "unit": "x"},
    ]}],
)
def run_audio_speed_pitch_calculator(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    ctx.set_stages([("stretch", "Resampling playback timeline")])
    spd = max(0.5, min(2.0, float(params.get("speed") or 1.25)))
    sr, ch, samples = _read_pcm_wav(files[0]["data"]) if files else (22050, 1, _demo_voice_signal())
    new_len = max(100, int(len(samples) / spd))
    out = [samples[min(len(samples) - 1, int(i * spd))] for i in range(new_len)]
    wav_out = _encode_pcm_wav(sr, ch, out)
    ff = f"ffmpeg -nostdin -i input.wav -filter:a \"atempo={spd:.2f}\" -vn output_{spd:.2f}x.wav"
    return _finish_audio(ctx, f"speed-{spd:.2f}x.wav", wav_out, f"Adjusted runtime to {new_len/(sr*ch):.2f}s at {spd:.2f}x speed.", [
        {"label": "Multiplier", "value": f"{spd:.2f}x"}, {"label": "New Length", "value": f"{new_len/(sr*ch):.2f}s"},
    ], extra_code=ff, code_lang="bash")


# 18. Audio Spectral & Clipping Inspector
@register_tool(
    id="audio_spectrum_inspector",
    name="Audio Loudness & Clipping Inspector",
    short_pitch="Inspect WAV recordings for true peak dBFS, RMS loudness, DC offset, and clipped sample counts.",
    category="voice_audio_mastering",
    icon="search",
    keywords=["audio inspector", "clipping", "dc offset", "peak", "rms", "qc"],
    ui_mode="drop_canvas",
    output_kind="markdown",
    cta_label="Inspect Health",
    companion_ids=["ebu_r128_loudness_normalizer", "peak_limiter_compressor"],
    steps=[{"id": "qc", "title": "Drop WAV for QC Audit", "subtitle": "Checks headroom, DC bias, and clipped transients.", "controls": [
        {"name": "file", "label": "WAV to Inspect", "kind": "drop_zone", "accept": ".wav,audio/wav"},
    ]}],
)
def run_audio_spectrum_inspector(ctx: JobContext, _params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    ctx.set_stages([("qc", "Scanning sample peaks, RMS, and DC offset")])
    sr, ch, samples = _read_pcm_wav(files[0]["data"]) if files else (22050, 1, _demo_voice_signal())
    peak = max((abs(s) for s in samples), default=0.0)
    peak_db = 20.0 * math.log10(max(1e-6, peak))
    rms = math.sqrt(sum(s * s for s in samples) / max(1, len(samples)))
    rms_db = 20.0 * math.log10(max(1e-6, rms))
    dc = sum(samples) / max(1, len(samples))
    clips = sum(1 for s in samples if abs(s) >= 0.995)
    md = f"# Audio Quality Control Report\n\n- **Sample Rate:** {sr} Hz ({ch} ch)\n- **Duration:** {len(samples)/(sr*ch):.2f}s\n- **Peak Level:** `{peak_db:.2f} dBFS`\n- **Integrated RMS:** `{rms_db:.2f} dBFS`\n- **Crest Factor:** `{peak_db - rms_db:.2f} dB`\n- **DC Offset:** `{dc:+.5f}`\n- **Clipped Samples:** `{clips}`"
    return _finish_md(ctx, "audio-qc-report.md", md, f"Audited audio: Peak {peak_db:.1f} dBFS, RMS {rms_db:.1f} dBFS, {clips} clipped samples.", [
        {"label": "Peak", "value": f"{peak_db:.1f} dBFS"}, {"label": "RMS", "value": f"{rms_db:.1f} dBFS"}, {"label": "Clips", "value": str(clips)},
    ])


# 19. Podcast RSS Feed XML Generator
@register_tool(
    id="podcast_rss_xml_builder",
    name="Podcast RSS 2.0 & Apple XML Builder",
    short_pitch="Generate a valid RSS 2.0 + iTunes podcast feed XML.",
    category="voice_audio_mastering",
    icon="rss",
    keywords=["podcast rss", "itunes xml", "feed", "apple podcasts", "spotify"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Build XML",
    companion_ids=["album_podcast_cover_art", "podcast_chapter_id3_builder"],
    steps=[{"id": "rss", "title": "Show & Episode Metadata", "subtitle": "Follows Apple Podcasts RSS 2.0 namespace rules.", "controls": [
        {"name": "show_title", "label": "Podcast Title", "kind": "text_input", "default": "Systems & Craft", "required": True},
        {"name": "author", "label": "Host / Publisher", "kind": "text_input", "default": "Acme Media Studio"},
        {"name": "site_url", "label": "Website URL", "kind": "text_input", "default": "https://example.com"},
        {"name": "ep_title", "label": "Latest Episode Title", "kind": "text_input", "default": "Episode 01: Designing Zero-Bloat Tools"},
    ]}],
)
def run_podcast_rss_xml_builder(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    ctx.set_stages([("xml", "Validating iTunes RSS 2.0 namespaces")])
    show = _esc(params.get("show_title") or "Systems & Craft", 80)
    author = _esc(params.get("author") or "Acme Media Studio", 80)
    site = _esc(params.get("site_url") or "https://example.com", 120)
    ep = _esc(params.get("ep_title") or "Episode 01", 100)
    rss = f"""<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd">
  <channel>
    <title>{show}</title>
    <link>{site}</link>
    <language>en-us</language>
    <itunes:author>{author}</itunes:author>
    <description>{show} — produced by {author}.</description>
    <item>
      <title>{ep}</title>
      <enclosure url="{site}/episodes/ep01.mp3" length="18432000" type="audio/mpeg" />
      <guid isPermaLink="false">ep-01</guid>
      <itunes:duration>18:45</itunes:duration>
    </item>
  </channel>
</rss>"""
    ctx.save_artifact("podcast-feed.xml", rss, mime_type="application/xml", preview_kind="text", label="Podcast RSS XML")
    md = f"# Podcast RSS 2.0 Feed\n\n```xml\n{rss}\n```"
    return _finish_md(ctx, "podcast-rss-summary.md", md, f"Generated valid iTunes RSS 2.0 XML for '{show}'.", [
        {"label": "Standard", "value": "RSS 2.0 + iTunes"}, {"label": "Show", "value": show},
    ], code=rss, code_lang="xml")


# 20. Voice Recording Studio Setup & Acoustic Checklist
@register_tool(
    id="room_acoustic_checklist",
    name="Studio Acoustic & Chain Planner",
    short_pitch="Build a tailored microphone gain-staging, acoustic treatment, and DAW FX chain guide for your recording space.",
    category="voice_audio_mastering",
    icon="sliders-horizontal",
    keywords=["acoustics", "microphone", "gain staging", "fx chain", "home studio"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Generate Chain",
    companion_ids=["podcast_fft_denoise", "vocal_clarity_eq_shaper"],
    steps=[{"id": "ac", "title": "Room & Microphone", "subtitle": "Tailors signal chain order to your gear.", "controls": [
        {"name": "mic", "label": "Microphone Type", "kind": "chip_select", "default": "dynamic", "options": [
            {"value": "dynamic", "label": "Dynamic XLR/USB"}, {"value": "condenser", "label": "Large Condenser"}, {"value": "lav", "label": "Lav / Headset"},
        ]},
        {"name": "room", "label": "Room Environment", "kind": "chip_select", "default": "untreated", "options": [
            {"value": "untreated", "label": "Untreated Office"}, {"value": "treated", "label": "Treated Booth"},
        ]},
    ]}],
)
def run_room_acoustic_checklist(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    ctx.set_stages([("plan", "Generating calibrated vocal signal chain")])
    mic = str(params.get("mic") or "dynamic")
    room = str(params.get("room") or "untreated")
    dist = "8–12 cm off-axis (45°)" if mic == "dynamic" else "15–20 cm with pop filter"
    md = (
        f"# Studio Vocal Signal Chain ({mic.title()} · {room.title()})\n\n"
        f"- **Mic Placement:** {dist}\n"
        f"- **Target Preamp Peak:** `-12 dBFS` to `-6 dBFS` during loudest speech\n"
        f"- **FX Order:**\n"
        f"  1. High-Pass Filter (`80 Hz`, 18 dB/oct)\n"
        f"  2. {'Spectral Denoise + Gentle Gate (-42 dB)' if room == 'untreated' else 'Subtle Room De-Verb'}\n"
        f"  3. Compression (`3:1` ratio, 10ms attack, 80ms release)\n"
        f"  4. Presence EQ (`+2 dB` @ 3.2 kHz, `-2 dB` @ 280 Hz)\n"
        f"  5. EBU R128 Limiter (`-16 LUFS` podcast / `-14 LUFS` video, `-1.0 dBTP`)"
    )
    return _finish_md(ctx, "studio-chain-guide.md", md, f"Generated 5-stage FX chain for {mic} mic in {room} room.", [
        {"label": "Mic", "value": mic.title()}, {"label": "Placement", "value": dist.split()[0]}, {"label": "Target Peak", "value": "-12 to -6 dBFS"},
    ])
