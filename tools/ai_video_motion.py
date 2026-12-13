"""
Category 02: AI Video & Motion Lab (`tools/ai_video_motion.py`).
20 high-value motion graphics, animated reels, storyboards, teleprompter, safe-zones, and FFmpeg pipeline tools.
"""
from __future__ import annotations

import html
import re
from typing import Any

from core.jobs import JobContext
from core.registry import register_tool


def _esc(v: Any, limit: int = 160) -> str:
    return html.escape(str(v or "").strip()[:limit])


def _hex(v: Any, default: str = "#2563EB") -> str:
    s = str(v or default).strip()
    return s.upper() if re.fullmatch(r"#[0-9a-fA-F]{6}", s) else default


def _motion_stage_result(
    ctx: JobContext,
    filename: str,
    stage_html: str,
    summary: str,
    metrics: list[dict[str, str]],
    code_override: str | None = None,
    code_lang: str = "html",
) -> dict[str, Any]:
    art = ctx.save_artifact(filename, stage_html, mime_type="text/html", preview_kind="html", label="Interactive Motion Stage")
    return {
        "summary": summary,
        "preview_kind": "html",
        "preview_html": stage_html,
        "code": code_override if code_override is not None else stage_html,
        "code_language": code_lang,
        "metrics": metrics,
        "artifact_filename": art.filename,
    }


def _wrap_motion_html(title: str, body: str, extra_css: str = "") -> str:
    return f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>{_esc(title, 60)}</title>
<style>
  *{{box-sizing:border-box}} body{{margin:0;background:#060C1A;color:#F8FAFC;font-family:'Plus Jakarta Sans',system-ui,sans-serif;min-height:100vh;display:flex;align-items:center;justify-content:center;overflow:hidden}}
  {extra_css}
</style></head><body>{body}</body></html>"""


# 1. Ken Burns Motion Reel Composer
@register_tool(
    id="ken_burns_reel_studio",
    name="Ken Burns Motion Reel Studio",
    short_pitch="Animate still photography into smooth pan-and-zoom cinema reels with FFmpeg zoompan export command.",
    category="ai_video_motion",
    icon="film",
    keywords=["ken burns", "pan zoom", "reel", "motion", "ffmpeg", "video"],
    ui_mode="drop_canvas",
    output_kind="html",
    cta_label="Render Reel",
    companion_ids=["vertical_shorts_reframer", "ffmpeg_pipeline_architect"],
    steps=[{"id": "kb", "title": "Motion Settings", "subtitle": "Choose camera direction and reel duration.", "controls": [
        {"name": "file", "label": "Optional Still Image", "kind": "drop_zone", "accept": "image/*"},
        {"name": "motion", "label": "Camera Move", "kind": "chip_select", "default": "zoom_in", "options": [
            {"value": "zoom_in", "label": "Slow Push-In"}, {"value": "zoom_out", "label": "Reveal Pull-Out"}, {"value": "pan_right", "label": "Cinematic Pan"},
        ]},
        {"name": "duration", "label": "Duration", "kind": "slider", "default": 6, "min_value": 3, "max_value": 15, "step": 1, "unit": "s"},
    ]}],
)
def run_ken_burns_reel_studio(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    ctx.set_stages([("keyframes", "Computing zoompan trajectory"), ("stage", "Building interactive reel player")])
    move = str(params.get("motion") or "zoom_in")
    dur = max(3, min(15, int(float(params.get("duration") or 6))))
    kf = {
        "zoom_in": "0%{transform:scale(1) translate(0,0)}100%{transform:scale(1.18) translate(-2%,-2%)}",
        "zoom_out": "0%{transform:scale(1.2) translate(-2%,-2%)}100%{transform:scale(1) translate(0,0)}",
        "pan_right": "0%{transform:scale(1.14) translate(-4%,0)}100%{transform:scale(1.14) translate(4%,0)}",
    }.get(move, "")
    ffmpeg_cmd = f"ffmpeg -nostdin -loop 1 -i input.jpg -vf \"scale=1920:1080,zoompan=z='min(zoom+0.0012,1.2)':d={dur*30}:s=1920x1080:fps=30\" -t {dur} -c:v libx264 -pix_fmt yuv420p output.mp4"
    doc = _wrap_motion_html(
        "Ken Burns Motion Reel",
        f'<div class="frame"><div class="art"></div><div class="label">Ken Burns · {move.replace("_", " ").title()} · {dur}s @ 30fps</div></div>',
        f".frame{{width:92%;max-width:720px;aspect-ratio:16/9;border-radius:16px;overflow:hidden;position:relative;border:1px solid rgba(147,197,253,.25)}} .art{{position:absolute;inset:0;background:radial-gradient(circle at 30% 35%,#2563EB,#0B1326 65%),linear-gradient(135deg,#060C1A,#1E3A8A);animation:kb {dur}s ease-in-out infinite alternate}} .label{{position:absolute;bottom:16px;left:16px;font-size:12px;background:rgba(6,12,26,.78);padding:6px 12px;border-radius:8px;color:#93C5FD}} @keyframes kb{{{kf}}}",
    )
    return _motion_stage_result(ctx, "ken-burns-reel.html", doc, f"Composed {dur}s Ken Burns motion reel ({move.replace('_', ' ')}).", [
        {"label": "Motion", "value": move.replace("_", " ").title()}, {"label": "Duration", "value": f"{dur}s"}, {"label": "Frame Rate", "value": "30 fps"},
    ], code_override=ffmpeg_cmd, code_lang="bash")


# 2. Kinetic Typography Video Studio
@register_tool(
    id="kinetic_typography_reel",
    name="Kinetic Typography Studio",
    short_pitch="Turn punchy headlines into rhythmic word-by-word kinetic motion graphics for product launches and reels.",
    category="ai_video_motion",
    icon="type",
    keywords=["kinetic typography", "animated text", "motion text", "launch video"],
    ui_mode="guided_wizard",
    output_kind="html",
    cta_label="Animate Typography",
    companion_ids=["channel_intro_outro_card", "subtitle_burnin_styler"],
    steps=[{"id": "kt", "title": "Headline & Rhythm", "subtitle": "Split phrases by comma or space.", "controls": [
        {"name": "script", "label": "Headline Script", "kind": "prompt_box", "default": "Build Faster. Ship Cleaner. Own Your Stack.", "required": True},
        {"name": "accent", "label": "Highlight Color", "kind": "color_picker", "default": "#60A5FA"},
        {"name": "pace", "label": "Beat Speed", "kind": "chip_select", "default": "snappy", "options": [
            {"value": "calm", "label": "Editorial (0.7s)"}, {"value": "snappy", "label": "Snappy (0.45s)"}, {"value": "rapid", "label": "Rapid (0.28s)"},
        ]},
    ]}],
)
def run_kinetic_typography_reel(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    ctx.set_stages([("timing", "Sequencing word beat keyframes"), ("render", "Compiling kinetic motion stage")])
    words = [w for w in str(params.get("script") or "Build Faster. Ship Cleaner.").split() if w][:16]
    accent = _hex(params.get("accent"), "#60A5FA")
    step_s = {"calm": 0.7, "snappy": 0.45, "rapid": 0.28}.get(str(params.get("pace")), 0.45)
    spans = "".join(f'<span class="w" style="animation-delay:{i*step_s:.2f}s">{_esc(w, 24)}</span>' for i, w in enumerate(words))
    doc = _wrap_motion_html(
        "Kinetic Typography",
        f'<div class="stage">{spans}</div>',
        f".stage{{display:flex;flex-wrap:wrap;gap:14px;max-width:680px;padding:32px;justify-content:center}} .w{{font-size:clamp(1.8rem,4vw,3.2rem);font-weight:700;opacity:0;transform:translateY(22px);animation:pop .55s cubic-bezier(.16,1,.3,1) forwards}} .w:nth-child(3n){{color:{accent}}} @keyframes pop{{to{{opacity:1;transform:translateY(0)}}}}",
    )
    return _motion_stage_result(ctx, "kinetic-typography.html", doc, f"Sequenced {len(words)} kinetic words ({len(words)*step_s:.1f}s total).", [
        {"label": "Words", "value": str(len(words))}, {"label": "Beat Step", "value": f"{step_s}s"}, {"label": "Total Run", "value": f"{len(words)*step_s:.1f}s"},
    ])


# 3. Multi-Scene Storyboard & Shot Sheet
@register_tool(
    id="multi_scene_storyboard_builder",
    name="Multi-Scene Storyboard Builder",
    short_pitch="Structure a script into a numbered visual storyboard sheet with shot framing, durations, and camera directions.",
    category="ai_video_motion",
    icon="clapperboard",
    keywords=["storyboard", "shot list", "scenes", "video script", "director"],
    ui_mode="guided_wizard",
    output_kind="html",
    cta_label="Build Sheet",
    companion_ids=["storyboard_pacing_calculator", "chapter_title_slate"],
    steps=[{"id": "sb", "title": "Scenes (One Per Line)", "subtitle": "List 3–8 beats for your production.", "controls": [
        {"name": "scenes", "label": "Scene Beats", "kind": "prompt_box", "default": "Opening hook: wide architectural studio shot\nProblem reveal: cluttered desktop tabs\nProduct demo: clean interactive workspace\nCall to action: crisp logo resolve", "required": True},
        {"name": "aspect", "label": "Frame Aspect", "kind": "chip_select", "default": "16:9", "options": [{"value": "16:9", "label": "16:9 Wide"}, {"value": "9:16", "label": "9:16 Vertical"}]},
    ]}],
)
def run_multi_scene_storyboard_builder(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    ctx.set_stages([("parse", "Parsing scene beats"), ("sheet", "Formatting visual storyboard sheet")])
    lines = [ln.strip() for ln in str(params.get("scenes") or "").splitlines() if ln.strip()][:8] or ["Opening Hook", "Core Demo", "Closing Resolve"]
    aspect = str(params.get("aspect") or "16:9")
    shots = ["Wide Establishing", "Medium Push-In", "Over-Shoulder UI", "Macro Detail", "Static Title Card"]
    cards = []
    for i, ln in enumerate(lines):
        cards.append(f'<article class="shot"><div class="frame"><span>SHOT 0{i+1} · {shots[i % len(shots)]}</span></div><h3>Scene 0{i+1}</h3><p>{_esc(ln, 140)}</p><div class="meta">Est. {4 + (i%3)*2}s · {aspect}</div></article>')
    doc = f"""<!doctype html><html><head><meta charset="utf-8"/><style>body{{margin:0;padding:24px;background:#060C1A;color:#F8FAFC;font-family:system-ui,sans-serif}}.grid{{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:16px}}.shot{{background:#0B1326;border:1px solid rgba(148,163,184,.2);border-radius:12px;padding:14px}}.frame{{aspect-ratio:{aspect.replace(':','/')};background:linear-gradient(135deg,#0F172A,#1E3A8A);border-radius:8px;display:flex;align-items:center;justify-content:center;font-size:11px;color:#93C5FD;font-family:monospace;max-height:160px}}h3{{margin:12px 0 4px;font-size:14px}}p{{margin:0;font-size:12px;color:#CBD5E1;line-height:1.5}}.meta{{margin-top:10px;font-size:11px;color:#60A5FA;font-family:monospace}}</style></head><body><div class="grid">{"".join(cards)}</div></body></html>"""
    return _motion_stage_result(ctx, "storyboard-sheet.html", doc, f"Compiled {len(lines)}-scene {aspect} storyboard sheet.", [
        {"label": "Scenes", "value": str(len(lines))}, {"label": "Aspect", "value": aspect}, {"label": "Est. Runtime", "value": f"{sum(4+(i%3)*2 for i in range(len(lines)))}s"},
    ])


# 4. Vertical 9:16 Shorts & Reels Reframer
@register_tool(
    id="vertical_shorts_reframer",
    name="Vertical 9:16 Shorts Reframer",
    short_pitch="Compute smart 16:9-to-9:16 crop geometry, ambient blur pillarbox filters, and ready-to-run FFmpeg commands.",
    category="ai_video_motion",
    icon="smartphone",
    keywords=["shorts", "reels", "tiktok", "vertical", "9:16", "reframe", "ffmpeg"],
    ui_mode="drop_canvas",
    output_kind="html",
    cta_label="Generate Reframe",
    companion_ids=["video_aspect_safezone_guide", "ffmpeg_pipeline_architect"],
    steps=[{"id": "rf", "title": "Reframe Mode", "subtitle": "Choose center crop or ambient blurred backdrop.", "controls": [
        {"name": "file", "label": "Optional Frame Preview", "kind": "drop_zone", "accept": "image/*,video/*"},
        {"name": "mode", "label": "Reframe Strategy", "kind": "chip_select", "default": "blur_bg", "options": [
            {"value": "center_crop", "label": "Full-Bleed Center Crop"},
            {"value": "blur_bg", "label": "Ambient Blur Stack"},
            {"value": "split_top", "label": "Top Screen + Bottom Focus"},
        ]},
    ]}],
)
def run_vertical_shorts_reframer(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    ctx.set_stages([("calc", "Computing 1080×1920 reframe filtergraph")])
    mode = str(params.get("mode") or "blur_bg")
    cmds = {
        "center_crop": "ffmpeg -nostdin -i input.mp4 -vf \"crop=ih*9/16:ih,scale=1080:1920\" -c:v libx264 -crf 20 -c:a aac shorts_crop.mp4",
        "blur_bg": "ffmpeg -nostdin -i input.mp4 -filter_complex \"[0:v]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,boxblur=24:6[bg];[0:v]scale=1080:-2[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2\" -c:v libx264 -crf 20 shorts_blur.mp4",
        "split_top": "ffmpeg -nostdin -i input.mp4 -filter_complex \"[0:v]scale=1080:960:force_original_aspect_ratio=increase,crop=1080:960[top];[0:v]scale=1080:960:force_original_aspect_ratio=decrease,pad=1080:960:(ow-iw)/2:(oh-ih)/2:color=#060C1A[bot];[top][bot]vstack\" shorts_split.mp4",
    }
    doc = _wrap_motion_html(
        "9:16 Reframe Preview",
        f'<div class="phone"><div class="safe">9:16 Target · 1080×1920</div><div class="vid">{mode.replace("_", " ").upper()}</div></div>',
        ".phone{width:220px;height:390px;border-radius:24px;border:2px solid #60A5FA;background:linear-gradient(180deg,#0B1326,#1E3A8A,#060C1A);display:flex;flex-direction:column;align-items:center;justify-content:center;position:relative;gap:12px}.safe{font-size:11px;font-family:monospace;color:#93C5FD}.vid{width:88%;height:124px;border-radius:10px;background:#2563EB;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:13px}",
    )
    return _motion_stage_result(ctx, "reframe-preview.html", doc, f"Generated 1080×1920 {mode.replace('_', ' ')} FFmpeg filtergraph.", [
        {"label": "Output Spec", "value": "1080×1920 (9:16)"}, {"label": "Strategy", "value": mode.replace("_", " ").title()},
    ], code_override=cmds.get(mode, cmds["blur_bg"]), code_lang="bash")


# 5. Broadcast Lower-Third Overlay Generator
@register_tool(
    id="broadcast_lower_third",
    name="Broadcast Lower-Third Overlay",
    short_pitch="Create animated broadcast lower-third name/title overlays ready for OBS browser sources or video editors.",
    category="ai_video_motion",
    icon="subtitles",
    keywords=["lower third", "obs", "broadcast", "overlay", "name tag", "stream"],
    ui_mode="live_workbench",
    output_kind="html",
    cta_label="Export HTML",
    companion_ids=["channel_intro_outro_card", "countdown_timer_motion"],
    steps=[{"id": "lt", "title": "Speaker Details", "subtitle": "Appears cleanly in the lower-left broadcast safe area.", "controls": [
        {"name": "speaker", "label": "Speaker Name", "kind": "text_input", "default": "Alex Mercer", "required": True},
        {"name": "role", "label": "Role / Organization", "kind": "text_input", "default": "Principal Systems Architect · Acme Studio"},
        {"name": "accent", "label": "Accent Color", "kind": "color_picker", "default": "#2563EB"},
    ]}],
)
def run_broadcast_lower_third(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    ctx.set_stages([("anim", "Building OBS-ready lower-third overlay")])
    speaker = _esc(params.get("speaker") or "Alex Mercer", 48)
    role = _esc(params.get("role") or "Principal Architect", 72)
    accent = _hex(params.get("accent"), "#2563EB")
    doc = _wrap_motion_html(
        "Lower-Third Overlay",
        f'<div class="lt"><div class="bar"></div><div class="box"><div class="name">{speaker}</div><div class="role">{role}</div></div></div>',
        f"body{{align-items:flex-end;justify-content:flex-start;padding:42px;background:#060C1A}} .lt{{display:flex;align-items:stretch;animation:slideIn .7s cubic-bezier(.16,1,.3,1) both}} .bar{{width:6px;background:{accent};border-radius:4px 0 0 4px}} .box{{background:#0B1326;border:1px solid rgba(147,197,253,.25);border-left:0;padding:14px 24px;border-radius:0 12px 12px 0}} .name{{font-size:22px;font-weight:700}} .role{{font-size:13px;color:#93C5FD;margin-top:2px}} @keyframes slideIn{{from{{opacity:0;transform:translateX(-28px)}}to{{opacity:1;transform:translateX(0)}}}}",
    )
    return _motion_stage_result(ctx, "lower-third-obs.html", doc, f"Built animated OBS browser-source lower-third for {speaker}.", [
        {"label": "Speaker", "value": speaker}, {"label": "OBS Ready", "value": "Browser Source HTML"},
    ])


# 6. Channel Intro & Outro Bumper Builder
@register_tool(
    id="channel_intro_outro_card",
    name="Channel Intro & Outro Bumper",
    short_pitch="Generate animated YouTube/stream intro bumpers and end-screen safe-zone cards.",
    category="ai_video_motion",
    icon="play",
    keywords=["intro", "outro", "bumper", "end screen", "youtube"],
    ui_mode="guided_wizard",
    output_kind="html",
    cta_label="Render Bumper",
    companion_ids=["kinetic_typography_reel", "video_thumbnail_ab_studio"],
    steps=[{"id": "io", "title": "Bumper Configuration", "subtitle": "Select intro reveal or outro end-screen.", "controls": [
        {"name": "variant", "label": "Type", "kind": "chip_select", "default": "intro", "options": [{"value": "intro", "label": "Intro Reveal"}, {"value": "outro", "label": "End-Screen Outro"}]},
        {"name": "channel", "label": "Channel Name", "kind": "text_input", "default": "Acme Engineering", "required": True},
        {"name": "tagline", "label": "Tagline", "kind": "text_input", "default": "Deep Dives & Practical Systems"},
    ]}],
)
def run_channel_intro_outro_card(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    ctx.set_stages([("compose", "Composing animated channel bumper")])
    variant = str(params.get("variant") or "intro")
    ch = _esc(params.get("channel") or "Acme Engineering", 40)
    tag = _esc(params.get("tagline") or "Practical Engineering", 60)
    inner = (
        f'<div class="center"><div class="prism"></div><h1>{ch}</h1><p>{tag}</p></div>'
        if variant == "intro"
        else f'<div class="outro"><h2>Thanks for Watching · {ch}</h2><div class="slots"><div class="slot">Next Video Slot (16:9)</div><div class="slot">Playlist Slot</div></div></div>'
    )
    doc = _wrap_motion_html(
        f"{ch} {variant.title()}",
        inner,
        ".center{text-align:center;animation:rise .8s cubic-bezier(.16,1,.3,1) both}.prism{width:56px;height:56px;margin:0 auto 20px;background:linear-gradient(135deg,#93C5FD,#2563EB);transform:rotate(45deg);border-radius:10px}h1{margin:0;font-size:40px}p{color:#93C5FD;margin-top:8px}.outro{width:90%;max-width:680px;text-align:center}.slots{display:grid;grid-template-columns:1fr 1fr;gap:18px;margin-top:24px}.slot{aspect-ratio:16/9;border:2px dashed rgba(147,197,253,.4);border-radius:12px;display:flex;align-items:center;justify-content:center;color:#93C5FD;font-size:13px}@keyframes rise{from{opacity:0;transform:translateY(24px)}to{opacity:1;transform:translateY(0)}}",
    )
    return _motion_stage_result(ctx, f"channel-{variant}.html", doc, f"Generated animated {variant} bumper for {ch}.", [
        {"label": "Mode", "value": variant.title()}, {"label": "Channel", "value": ch},
    ])


# 7. Stream Starting-Soon Countdown Motion Stage
@register_tool(
    id="countdown_timer_motion",
    name="Stream Countdown Motion Stage",
    short_pitch="Launch an animated live countdown screen for webinars, livestreams, and recorded intros.",
    category="ai_video_motion",
    icon="timer",
    keywords=["countdown", "starting soon", "stream", "timer", "obs"],
    ui_mode="live_workbench",
    output_kind="html",
    cta_label="Build Stage",
    companion_ids=["broadcast_lower_third", "metronome_click_track"],
    steps=[{"id": "cd", "title": "Countdown Settings", "subtitle": "Choose countdown seconds and headline.", "controls": [
        {"name": "seconds", "label": "Duration (Seconds)", "kind": "slider", "default": 300, "min_value": 10, "max_value": 1800, "step": 10, "unit": "s"},
        {"name": "headline", "label": "Screen Headline", "kind": "text_input", "default": "Starting Soon"},
        {"name": "accent", "label": "Accent", "kind": "color_picker", "default": "#2563EB"},
    ]}],
)
def run_countdown_timer_motion(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    ctx.set_stages([("build", "Building countdown timer overlay")])
    secs = max(10, min(3600, int(float(params.get("seconds") or 300))))
    title = _esc(params.get("headline") or "Starting Soon", 48)
    accent = _hex(params.get("accent"), "#2563EB")
    mm, ss = divmod(secs, 60)
    doc = _wrap_motion_html(
        title,
        f'<div class="wrap"><div class="kicker">{title}</div><div class="clock">{mm:02d}:{ss:02d}</div><div class="bar"><div class="fill"></div></div></div>',
        f".wrap{{text-align:center;width:85%;max-width:520px}}.kicker{{color:#93C5FD;font-size:16px;letter-spacing:.08em;text-transform:uppercase}}.clock{{font-family:monospace;font-size:84px;font-weight:700;margin:12px 0;font-variant-numeric:tabular-nums}}.bar{{height:6px;background:#1E293B;border-radius:99px;overflow:hidden}}.fill{{height:100%;background:{accent};width:100%;animation:shrink {secs}s linear forwards}}@keyframes shrink{{to{{width:0%}}}}",
    )
    return _motion_stage_result(ctx, "stream-countdown.html", doc, f"Generated {mm:02d}:{ss:02d} animated countdown stage.", [
        {"label": "Duration", "value": f"{mm:02d}:{ss:02d}"}, {"label": "Headline", "value": title},
    ])


# 8. Chapter & Scene Title Slate Generator
@register_tool(
    id="chapter_title_slate",
    name="Chapter & Scene Title Slate",
    short_pitch="Produce clean editorial chapter title cards for YouTube courses, documentaries, and tutorials.",
    category="ai_video_motion",
    icon="bookmark",
    keywords=["chapter", "title card", "slate", "course", "section"],
    ui_mode="guided_wizard",
    output_kind="html",
    cta_label="Render Slate",
    companion_ids=["multi_scene_storyboard_builder", "podcast_chapter_id3_builder"],
    steps=[{"id": "ch", "title": "Chapter Details", "subtitle": "Number and title for the section break.", "controls": [
        {"name": "num", "label": "Chapter Number", "kind": "text_input", "default": "02"},
        {"name": "title", "label": "Chapter Title", "kind": "text_input", "default": "Real-Time Streaming Architecture", "required": True},
        {"name": "duration", "label": "Section Length", "kind": "text_input", "default": "04:15"},
    ]}],
)
def run_chapter_title_slate(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    ctx.set_stages([("slate", "Typesetting editorial chapter card")])
    num = _esc(params.get("num") or "01", 8)
    title = _esc(params.get("title") or "Architecture Overview", 64)
    dur = _esc(params.get("duration") or "04:15", 16)
    doc = _wrap_motion_html(
        f"Chapter {num}",
        f'<div class="card"><div class="idx">CHAPTER {num} · {dur}</div><h1>{title}</h1><div class="rule"></div></div>',
        ".card{max-width:640px;padding:40px;animation:fade .7s ease both}.idx{font-family:monospace;color:#60A5FA;font-size:14px;letter-spacing:.12em}h1{font-size:44px;line-height:1.12;margin:14px 0 22px}.rule{width:96px;height:4px;background:#2563EB;border-radius:4px}@keyframes fade{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:none}}",
    )
    return _motion_stage_result(ctx, f"chapter-{num}.html", doc, f"Rendered Chapter {num} title slate.", [
        {"label": "Chapter", "value": num}, {"label": "Duration", "value": dur},
    ])


# 9. Animated KPI & Metric Counter Card
@register_tool(
    id="animated_stat_counter_card",
    name="Animated KPI Counter Motion Card",
    short_pitch="Generate animated metric callout cards for investor decks, product demos, and recap reels.",
    category="ai_video_motion",
    icon="trending-up",
    keywords=["kpi", "stat", "counter", "metric", "motion graphic"],
    ui_mode="live_workbench",
    output_kind="html",
    cta_label="Render Card",
    companion_ids=["kinetic_typography_reel", "split_screen_comparison_stage"],
    steps=[{"id": "kpi", "title": "Metric Details", "subtitle": "Specify concrete unit and timeframe.", "controls": [
        {"name": "value", "label": "Headline Figure", "kind": "text_input", "default": "600+", "required": True},
        {"name": "label", "label": "Metric Description", "kind": "text_input", "default": "Interactive Tools Across 30 Disciplines"},
        {"name": "accent", "label": "Highlight", "kind": "color_picker", "default": "#2563EB"},
    ]}],
)
def run_animated_stat_counter_card(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    ctx.set_stages([("kpi", "Composing animated metric reveal")])
    val = _esc(params.get("value") or "600+", 24)
    lbl = _esc(params.get("label") or "Verified Metric", 72)
    accent = _hex(params.get("accent"), "#2563EB")
    doc = _wrap_motion_html(
        lbl,
        f'<div class="kpi"><div class="val">{val}</div><div class="lbl">{lbl}</div></div>',
        f".kpi{{background:#0B1326;border:1px solid rgba(147,197,253,.22);border-radius:20px;padding:44px 56px;text-align:center;animation:scaleIn .7s cubic-bezier(.16,1,.3,1) both}}.val{{font-size:72px;font-weight:700;color:{accent};font-variant-numeric:tabular-nums}}.lbl{{margin-top:10px;font-size:16px;color:#CBD5E1}}@keyframes scaleIn{{from{{opacity:0;transform:scale(.92)}}to{{opacity:1;transform:scale(1)}}}}",
    )
    return _motion_stage_result(ctx, "kpi-motion-card.html", doc, f"Generated animated KPI reveal for {val}.", [
        {"label": "Figure", "value": val}, {"label": "Accent", "value": accent},
    ])


# 10. Animated Code Typing & Highlight Reel
@register_tool(
    id="code_walkthrough_animator",
    name="Code Walkthrough Motion Stage",
    short_pitch="Present code snippets with sequential line reveals inside a crisp studio terminal frame for dev demos.",
    category="ai_video_motion",
    icon="terminal",
    keywords=["code video", "typing", "developer demo", "snippet animation"],
    ui_mode="guided_wizard",
    output_kind="html",
    cta_label="Animate Reel",
    companion_ids=["kinetic_typography_reel", "chapter_title_slate"],
    steps=[{"id": "code", "title": "Code Snippet", "subtitle": "Lines animate in sequentially.", "controls": [
        {"name": "filename", "label": "File Tab Label", "kind": "text_input", "default": "app.py"},
        {"name": "snippet", "label": "Source Lines", "kind": "prompt_box", "default": "@register_tool(id='site_audit', ui_mode='spotlight_bar')\ndef audit_site(ctx, params, files):\n    ctx.report(progress=50, stage_label='Checking headers')\n    return {'status': 'verified'}", "required": True},
    ]}],
)
def run_code_walkthrough_animator(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    ctx.set_stages([("code", "Sequencing code reveal frames")])
    fname = _esc(params.get("filename") or "snippet.ts", 32)
    lines = str(params.get("snippet") or "").splitlines()[:16] or ["print('Solviqua')"]
    rows = "".join(f'<div class="ln" style="animation-delay:{i*0.35:.2f}s"><span class="no">{i+1:02d}</span><code>{_esc(ln, 120)}</code></div>' for i, ln in enumerate(lines))
    doc = _wrap_motion_html(
        fname,
        f'<div class="win"><div class="top">{fname}</div><div class="body">{rows}</div></div>',
        ".win{width:90%;max-width:680px;background:#0B1326;border:1px solid rgba(147,197,253,.22);border-radius:14px;overflow:hidden}.top{padding:12px 18px;border-bottom:1px solid rgba(147,197,253,.14);font-family:monospace;font-size:12px;color:#93C5FD}.body{padding:20px;font-family:monospace;font-size:13px;line-height:1.7}.ln{opacity:0;transform:translateX(-10px);animation:rev .4s ease forwards;white-space:pre}.no{color:#475569;margin-right:16px;user-select:none}@keyframes rev{to{opacity:1;transform:none}}",
    )
    return _motion_stage_result(ctx, "code-walkthrough.html", doc, f"Sequenced {len(lines)}-line code reveal for {fname}.", [
        {"label": "Lines", "value": str(len(lines))}, {"label": "File", "value": fname},
    ])


# 11. Podcast Audiogram Motion Generator
@register_tool(
    id="waveform_audiogram_video",
    name="Podcast Audiogram Motion Stage",
    short_pitch="Create animated spectrum-bar podcast audiogram scenes with episode titles and FFmpeg showwaves export.",
    category="ai_video_motion",
    icon="audio-waveform",
    keywords=["audiogram", "podcast video", "waveform", "spectrum", "clips"],
    ui_mode="drop_canvas",
    output_kind="html",
    cta_label="Render Stage",
    companion_ids=["waveform_cover_art_studio", "ebu_r128_loudness_normalizer"],
    steps=[{"id": "ag", "title": "Episode Clip Info", "subtitle": "Drop optional audio clip and set episode title.", "controls": [
        {"name": "file", "label": "Optional Audio Clip", "kind": "drop_zone", "accept": "audio/*"},
        {"name": "episode", "label": "Episode Title", "kind": "text_input", "default": "Episode 14: Local-First Tooling", "required": True},
        {"name": "accent", "label": "Waveform Color", "kind": "color_picker", "default": "#60A5FA"},
    ]}],
)
def run_waveform_audiogram_video(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    ctx.set_stages([("wave", "Building animated audiogram bars")])
    ep = _esc(params.get("episode") or "Episode Highlight", 64)
    accent = _hex(params.get("accent"), "#60A5FA")
    bars = "".join(f'<span class="b" style="animation-delay:{(i%7)*0.11:.2f}s;height:{28+(i*19)%76}px"></span>' for i in range(28))
    ff = "ffmpeg -nostdin -i clip.wav -filter_complex \"[0:a]showwaves=s=1080x360:mode=cline:colors=#60A5FA[w];color=c=#060C1A:s=1080x1080[bg];[bg][w]overlay=0:360\" -shortest audiogram.mp4"
    doc = _wrap_motion_html(
        ep,
        f'<div class="card"><div class="ep">{ep}</div><div class="bars">{bars}</div></div>',
        f".card{{width:88%;max-width:560px;background:#0B1326;border:1px solid rgba(147,197,253,.22);border-radius:18px;padding:36px;text-align:center}}.ep{{font-size:20px;font-weight:700;margin-bottom:28px}}.bars{{display:flex;align-items:center;justify-content:center;gap:6px;height:110px}}.b{{width:7px;border-radius:4px;background:{accent};animation:eq .9s ease-in-out infinite alternate}}@keyframes eq{{from{{transform:scaleY(.28)}}to{{transform:scaleY(1)}}}}",
    )
    return _motion_stage_result(ctx, "audiogram-stage.html", doc, f"Generated animated 28-bar audiogram for '{ep}'.", [
        {"label": "Bands", "value": "28 Animated Bars"}, {"label": "Export", "value": "FFmpeg showwaves"},
    ], code_override=ff, code_lang="bash")


# 12. Before/After Split-Screen Motion Stage
@register_tool(
    id="split_screen_comparison_stage",
    name="Before/After Split-Screen Stage",
    short_pitch="Generate smooth automated wipe-reveal comparisons for redesigns, color grades, and optimizations.",
    category="ai_video_motion",
    icon="columns-2",
    keywords=["before after", "split screen", "wipe", "comparison", "showcase"],
    ui_mode="guided_wizard",
    output_kind="html",
    cta_label="Render Stage",
    companion_ids=["style_transfer_restyler", "device_mockup_framer"],
    steps=[{"id": "sp", "title": "Comparison Labels", "subtitle": "Label the before and after states.", "controls": [
        {"name": "left_label", "label": "Before State", "kind": "text_input", "default": "Original (4.8 MB)"},
        {"name": "right_label", "label": "After State", "kind": "text_input", "default": "Optimized (340 KB)"},
    ]}],
)
def run_split_screen_comparison_stage(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    ctx.set_stages([("wipe", "Composing automated wipe transition")])
    left = _esc(params.get("left_label") or "Before", 36)
    right = _esc(params.get("right_label") or "After", 36)
    doc = _wrap_motion_html(
        "Split Comparison",
        f'<div class="box"><div class="side a">{left}</div><div class="side b">{right}</div></div>',
        ".box{width:88%;max-width:680px;height:300px;position:relative;border-radius:16px;overflow:hidden;border:1px solid rgba(147,197,253,.25)}.side{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:24px;font-weight:700}.a{background:#1E293B;color:#94A3B8}.b{background:linear-gradient(135deg,#0B1326,#2563EB);color:#F8FAFC;clip-path:inset(0 50% 0 0);animation:wipe 3.6s ease-in-out infinite alternate}@keyframes wipe{0%{clip-path:inset(0 85% 0 0)}100%{clip-path:inset(0 15% 0 0)}}",
    )
    return _motion_stage_result(ctx, "split-comparison.html", doc, f"Composed animated wipe comparison ({left} vs {right}).", [
        {"label": "Before", "value": left}, {"label": "After", "value": right},
    ])


# 13. Kinetic Subtitle & Caption Style Studio
@register_tool(
    id="subtitle_burnin_styler",
    name="Kinetic Subtitle & ASS Styler",
    short_pitch="Generate styled SubStation Alpha (.ass) burn-in subtitle tracks with live preview and FFmpeg command.",
    category="ai_video_motion",
    icon="captions",
    keywords=["subtitles", "ass", "srt", "captions", "burn in", "karaoke"],
    ui_mode="live_workbench",
    output_kind="html",
    cta_label="Generate Track",
    companion_ids=["kinetic_typography_reel", "voiceover_script_timer"],
    steps=[{"id": "sub", "title": "Caption Lines", "subtitle": "One line per caption block (2.5s each).", "controls": [
        {"name": "lines", "label": "Caption Lines", "kind": "prompt_box", "default": "Welcome to Solviqua.\nEvery tool runs cleanly on your host.\nZero tracking, instant previews.", "required": True},
        {"name": "accent", "label": "Highlight Color", "kind": "color_picker", "default": "#60A5FA"},
    ]}],
)
def run_subtitle_burnin_styler(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    ctx.set_stages([("ass", "Compiling SubStation Alpha events")])
    lines = [ln.strip() for ln in str(params.get("lines") or "Welcome to Solviqua.").splitlines() if ln.strip()][:20]
    accent = _hex(params.get("accent"), "#60A5FA")
    ass_events = []
    for i, ln in enumerate(lines):
        s0, s1 = i * 2.5, (i + 1) * 2.5
        ass_events.append(f"Dialogue: 0,0:00:{s0:05.2f},0:00:{s1:05.2f},Default,,0,0,0,,{ln}")
    ass_doc = "[Script Info]\nScriptType: v4.00+\nPlayResX: 1920\nPlayResY: 1080\n\n[V4+ Styles]\nFormat: Name, Fontname, Fontsize, PrimaryColour, OutlineColour, Bold, Alignment, MarginV\nStyle: Default,Plus Jakarta Sans,58,&H00FFFFFF,&H00060C1A,-1,2,84\n\n[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n" + "\n".join(ass_events)
    ctx.save_artifact("styled-captions.ass", ass_doc, mime_type="text/plain", preview_kind="text", label="ASS Subtitle File")
    preview = _wrap_motion_html(
        "Caption Preview",
        f'<div class="cap">{_esc(lines[0], 100)}</div>',
        f".cap{{background:rgba(6,12,26,.85);border:1px solid {accent};padding:14px 26px;border-radius:12px;font-size:24px;font-weight:700;text-align:center}}",
    )
    return _motion_stage_result(ctx, "caption-preview.html", preview, f"Compiled {len(lines)} styled ASS subtitle events.", [
        {"label": "Events", "value": str(len(lines))}, {"label": "Format", "value": "ASS v4.00+"}, {"label": "Total", "value": f"{len(lines)*2.5:.1f}s"},
    ], code_override=ass_doc, code_lang="ini")


# 14. Seamless CSS/SVG Micro-Animation & Loop Pack
@register_tool(
    id="gif_loop_motion_composer",
    name="Micro-Animation & SVG Loop Pack",
    short_pitch="Generate lightweight GPU-composited looping vector badges and kinetic loaders with zero JS overhead.",
    category="ai_video_motion",
    icon="refresh-cw",
    keywords=["loop", "micro animation", "svg loader", "css keyframes", "badge"],
    ui_mode="guided_wizard",
    output_kind="html",
    cta_label="Build Loop",
    companion_ids=["abstract_wave_divider", "landing_blueprint_builder"],
    steps=[{"id": "lp", "title": "Motion Style", "subtitle": "Uses compositor-only transform and opacity keyframes.", "controls": [
        {"name": "motion", "label": "Loop Preset", "kind": "chip_select", "default": "orbit", "options": [
            {"value": "orbit", "label": "Prism Orbit"}, {"value": "pulse_ring", "label": "Radar Rings"}, {"value": "float", "label": "Levitation Cube"},
        ]},
        {"name": "accent", "label": "Accent", "kind": "color_picker", "default": "#2563EB"},
    ]}],
)
def run_gif_loop_motion_composer(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    ctx.set_stages([("loop", "Synthesizing compositor-only keyframes")])
    motion = str(params.get("motion") or "orbit")
    accent = _hex(params.get("accent"), "#2563EB")
    doc = _wrap_motion_html(
        f"Loop: {motion}",
        f'<div class="orb"></div>',
        f".orb{{width:92px;height:92px;border-radius:20px;border:3px solid {accent};background:rgba(37,99,235,.18);animation:spin 2.8s cubic-bezier(.16,1,.3,1) infinite}}@keyframes spin{{0%{{transform:rotate(0) scale(1)}}50%{{transform:rotate(180deg) scale(1.12)}}100%{{transform:rotate(360deg) scale(1)}}}}",
    )
    return _motion_stage_result(ctx, f"loop-{motion}.html", doc, f"Generated compositor-only {motion} loop animation.", [
        {"label": "Preset", "value": motion.title()}, {"label": "GPU Safe", "value": "transform + opacity"},
    ])


# 15. Social Video Safe-Zone Overlay Guide
@register_tool(
    id="video_aspect_safezone_guide",
    name="Vertical Video Safe-Zone Overlay",
    short_pitch="Generate transparent 9:16 TikTok/Reels/Shorts UI safe-zone guides so overlays never hide titles or captions.",
    category="ai_video_motion",
    icon="scan",
    keywords=["safe zone", "tiktok overlay", "reels guide", "shorts template", "9:16"],
    ui_mode="live_workbench",
    output_kind="svg",
    cta_label="Export SVG",
    companion_ids=["vertical_shorts_reframer", "subtitle_burnin_styler"],
    steps=[{"id": "sz", "title": "Platform Overlay", "subtitle": "Marks dead zones covered by platform UI chrome.", "controls": [
        {"name": "platform", "label": "Platform Chrome", "kind": "chip_select", "default": "shorts", "options": [
            {"value": "shorts", "label": "YouTube Shorts"}, {"value": "reels", "label": "Instagram Reels"}, {"value": "tiktok", "label": "TikTok"},
        ]}
    ]}],
)
def run_video_aspect_safezone_guide(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    ctx.set_stages([("guide", "Mapping 1080×1920 platform chrome margins")])
    plat = str(params.get("platform") or "shorts")
    bottom_dead = {"shorts": 420, "reels": 460, "tiktok": 480}.get(plat, 420)
    top_dead = 240
    right_dead = 170
    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1920">
  <rect width="1080" height="1920" fill="#060C1A"/>
  <rect x="0" y="0" width="1080" height="{top_dead}" fill="#EF4444" fill-opacity="0.22"/>
  <rect x="0" y="{1920-bottom_dead}" width="1080" height="{bottom_dead}" fill="#EF4444" fill-opacity="0.22"/>
  <rect x="{1080-right_dead}" y="{top_dead}" width="{right_dead}" height="{1920-top_dead-bottom_dead}" fill="#F59E0B" fill-opacity="0.2"/>
  <rect x="48" y="{top_dead}" width="{1080-right_dead-48}" height="{1920-top_dead-bottom_dead}" fill="none" stroke="#10B981" stroke-width="6" stroke-dasharray="18 12"/>
  <text x="540" y="960" text-anchor="middle" font-family="Outfit, sans-serif" font-size="44" font-weight="700" fill="#10B981">SAFE TEXT ZONE ({plat.upper()})</text>
</svg>"""
    art = ctx.save_artifact(f"safezone-{plat}.svg", svg, mime_type="image/svg+xml", preview_kind="svg", label="Safe-Zone Overlay SVG")
    return {
        "summary": f"Generated 1080×1920 safe-zone template for {plat.title()} (Safe box: {1080-right_dead-48}×{1920-top_dead-bottom_dead}px).",
        "preview_kind": "svg", "preview_svg": svg, "code": svg, "code_language": "xml",
        "metrics": [{"label": "Platform", "value": plat.title()}, {"label": "Top Margin", "value": f"{top_dead}px"}, {"label": "Bottom Dead Zone", "value": f"{bottom_dead}px"}],
        "artifact_filename": art.filename,
    }


# 16. Live Teleprompter & WPM Pace Studio
@register_tool(
    id="teleprompter_scroll_studio",
    name="Teleprompter & WPM Pace Studio",
    short_pitch="Compute exact read duration from your script and launch a smooth-scrolling studio teleprompter view.",
    category="ai_video_motion",
    icon="scroll-text",
    keywords=["teleprompter", "wpm", "script", "autocue", "read time"],
    ui_mode="live_workbench",
    output_kind="html",
    cta_label="Launch Teleprompter",
    companion_ids=["voiceover_script_timer", "storyboard_pacing_calculator"],
    steps=[{"id": "tp", "title": "Script & Reading Speed", "subtitle": "Choose speaking pace in words per minute.", "controls": [
        {"name": "script", "label": "Spoken Script", "kind": "prompt_box", "default": "Welcome everyone. Today we are walking through a self-hosted architecture that keeps every workflow fast, transparent, and private.", "required": True},
        {"name": "wpm", "label": "Speaking Pace", "kind": "slider", "default": 140, "min_value": 90, "max_value": 200, "step": 5, "unit": " WPM"},
    ]}],
)
def run_teleprompter_scroll_studio(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    ctx.set_stages([("pace", "Calculating WPM timing and scroll duration")])
    script = str(params.get("script") or "").strip()
    wpm = max(80, min(240, int(float(params.get("wpm") or 140))))
    words = len(script.split())
    secs = max(4, round((words / float(wpm)) * 60))
    doc = _wrap_motion_html(
        "Teleprompter",
        f'<div class="guide"></div><div class="text">{_esc(script, 2400)}</div>',
        f"body{{display:block;padding:48px 10%;background:#000}}.guide{{position:fixed;left:0;right:0;top:38%;height:2px;background:#2563EB;opacity:.6}}.text{{font-size:32px;line-height:1.65;max-width:720px;margin:0 auto;padding-top:34vh;animation:scroll {secs}s linear infinite}}@keyframes scroll{{from{{transform:translateY(0)}}to{{transform:translateY(-65%)}}}}",
    )
    return _motion_stage_result(ctx, "teleprompter.html", doc, f"Prepared {secs}s teleprompter scroll for {words} words at {wpm} WPM.", [
        {"label": "Word Count", "value": str(words)}, {"label": "Pace", "value": f"{wpm} WPM"}, {"label": "Read Time", "value": f"{secs}s"},
    ])


# 17. Visual FFmpeg Filtergraph & Command Architect
@register_tool(
    id="ffmpeg_pipeline_architect",
    name="FFmpeg Command & Filter Architect",
    short_pitch="Build safe, copy-ready `-nostdin` FFmpeg commands for web compression, trimming, proxy editing, and audio extract.",
    category="ai_video_motion",
    icon="wrench",
    keywords=["ffmpeg", "transcode", "compress video", "trim", "mp4", "h264", "proxy"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Build Pipeline",
    companion_ids=["ken_burns_reel_studio", "vertical_shorts_reframer"],
    steps=[{"id": "ff", "title": "Pipeline Objective", "subtitle": "Choose your media engineering workflow.", "controls": [
        {"name": "task", "label": "Operation", "kind": "visual_cards", "default": "web_mp4", "options": [
            {"value": "web_mp4", "label": "Web H.264 Compress", "description": "Fast-start MP4 with CRF 22 and AAC 128k."},
            {"value": "extract_wav", "label": "Studio WAV Extract", "description": "Uncompressed 48kHz 16-bit PCM extraction."},
            {"value": "gif_palette", "label": "High-Quality GIF", "description": "2-pass palettegen + paletteuse crisp loop."},
        ]},
        {"name": "input_name", "label": "Input Filename", "kind": "text_input", "default": "source.mp4"},
        {"name": "crf", "label": "Quality CRF (Lower = Sharper)", "kind": "slider", "default": 22, "min_value": 16, "max_value": 30, "step": 1},
    ]}],
)
def run_ffmpeg_pipeline_architect(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    ctx.set_stages([("plan", "Assembling safe shell-free FFmpeg arguments")])
    task = str(params.get("task") or "web_mp4")
    inp = re.sub(r"[^a-zA-Z0-9._-]", "_", str(params.get("input_name") or "source.mp4"))
    crf = int(float(params.get("crf") or 22))
    cmds = {
        "web_mp4": f"ffmpeg -nostdin -i {inp} -c:v libx264 -preset medium -crf {crf} -pix_fmt yuv420p -movflags +faststart -c:a aac -b:a 128k output_web.mp4",
        "extract_wav": f"ffmpeg -nostdin -i {inp} -vn -acodec pcm_s16le -ar 48000 -ac 2 extracted_audio.wav",
        "gif_palette": f"ffmpeg -nostdin -i {inp} -vf \"fps=15,scale=720:-1:flags=lanczos,split[s0][s1];[s0]palettegen[p];[s1][p]paletteuse\" output.gif",
    }
    cmd = cmds.get(task, cmds["web_mp4"])
    md = f"# FFmpeg Pipeline ({task})\n\n```bash\n{cmd}\n```\n\n- Always includes `-nostdin` for non-interactive batch safety.\n- Uses `yuv420p` and `+faststart` for instant browser playback."
    ctx.save_artifact("ffmpeg-command.sh", f"#!/usr/bin/env bash\nset -euo pipefail\n{cmd}\n", mime_type="text/x-shellscript", preview_kind="text", label="Shell Script")
    return {
        "summary": f"Generated safe `-nostdin` FFmpeg command for {task}.",
        "preview_kind": "markdown", "markdown": md, "code": cmd, "code_language": "bash",
        "metrics": [{"label": "Workflow", "value": task}, {"label": "CRF", "value": str(crf)}, {"label": "Safety", "value": "-nostdin / No Shell"}],
    }


# 18. Video Runtime, Cut-Rate & Beat Pacing Planner
@register_tool(
    id="storyboard_pacing_calculator",
    name="Video Pacing & Beat Sync Planner",
    short_pitch="Map video runtime, cut cadence, and music BPM into an exact bar-aligned shot timeline.",
    category="ai_video_motion",
    icon="gauge",
    keywords=["pacing", "bpm", "cut rate", "timeline", "editing", "beats"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Calculate Timeline",
    companion_ids=["multi_scene_storyboard_builder", "metronome_click_track"],
    steps=[{"id": "pc", "title": "Edit Tempo", "subtitle": "Sync cuts cleanly to soundtrack BPM.", "controls": [
        {"name": "duration_sec", "label": "Target Video Length", "kind": "slider", "default": 45, "min_value": 10, "max_value": 300, "step": 5, "unit": "s"},
        {"name": "bpm", "label": "Track BPM", "kind": "slider", "default": 120, "min_value": 60, "max_value": 180, "step": 2, "unit": " BPM"},
        {"name": "bars_per_cut", "label": "Bars Per Cut", "kind": "chip_select", "default": "2", "options": [
            {"value": "1", "label": "1 Bar (Fast)"}, {"value": "2", "label": "2 Bars (Balanced)"}, {"value": "4", "label": "4 Bars (Cinematic)"},
        ]},
    ]}],
)
def run_storyboard_pacing_calculator(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    ctx.set_stages([("sync", "Computing beat-locked cut timestamps")])
    dur = int(float(params.get("duration_sec") or 45))
    bpm = int(float(params.get("bpm") or 120))
    bars = int(params.get("bars_per_cut") or 2)
    sec_per_beat = 60.0 / bpm
    sec_per_cut = sec_per_beat * 4 * bars
    total_cuts = max(1, int(dur / sec_per_cut))
    markers = [f"- Cut {i+1:02d} → `00:{i*sec_per_cut:05.2f}` (Bar {i*bars + 1})" for i in range(min(24, total_cuts))]
    md = f"# Beat-Synced Edit Timeline ({bpm} BPM)\n\n- **Seconds per Beat:** {sec_per_beat:.3f}s\n- **Cut Interval ({bars} bar/s):** {sec_per_cut:.2f}s\n- **Total Shots Required:** {total_cuts}\n\n## Markers\n" + "\n".join(markers)
    ctx.save_artifact("edit-markers.md", md, mime_type="text/markdown", preview_kind="markdown", label="Timeline Markers")
    return {
        "summary": f"Computed {total_cuts} beat-aligned cuts every {sec_per_cut:.2f}s at {bpm} BPM.",
        "preview_kind": "markdown", "markdown": md,
        "metrics": [{"label": "Cuts Needed", "value": str(total_cuts)}, {"label": "Cut Interval", "value": f"{sec_per_cut:.2f}s"}, {"label": "BPM", "value": str(bpm)}],
    }


# 19. Cinematic End-Credits Crawl Generator
@register_tool(
    id="end_credits_crawl_builder",
    name="Cinematic End-Credits Crawl",
    short_pitch="Turn role/name pairs into a smooth vertical rolling cinema credits stage.",
    category="ai_video_motion",
    icon="list",
    keywords=["credits", "end credits", "crawl", "film", "closing"],
    ui_mode="guided_wizard",
    output_kind="html",
    cta_label="Render Crawl",
    companion_ids=["channel_intro_outro_card", "chapter_title_slate"],
    steps=[{"id": "cr", "title": "Cast & Crew Lines", "subtitle": "Format as Role: Name (one per line).", "controls": [
        {"name": "entries", "label": "Credit Lines", "kind": "prompt_box", "default": "Directed By: Acme Production Team\nSound Design: Studio Audio Lab\nMotion Graphics: Solviqua Engine\nProduced With: Open Local Tooling", "required": True},
        {"name": "speed", "label": "Scroll Duration", "kind": "slider", "default": 14, "min_value": 6, "max_value": 40, "step": 2, "unit": "s"},
    ]}],
)
def run_end_credits_crawl_builder(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    ctx.set_stages([("roll", "Sequencing vertical cinema roll")])
    lines = [ln.strip() for ln in str(params.get("entries") or "").splitlines() if ln.strip()][:24] or ["Produced By: Acme Studio"]
    secs = int(float(params.get("speed") or 14))
    rows = []
    for ln in lines:
        if ":" in ln:
            role, name = ln.split(":", 1)
            rows.append(f'<div class="row"><span class="r">{_esc(role, 40)}</span><span class="n">{_esc(name, 50)}</span></div>')
        else:
            rows.append(f'<div class="solo">{_esc(ln, 80)}</div>')
    doc = _wrap_motion_html(
        "End Credits",
        f'<div class="crawl">{"".join(rows)}</div>',
        f"body{{background:#030712}}.crawl{{width:86%;max-width:560px;animation:roll {secs}s linear infinite}}.row{{display:grid;grid-template-columns:1fr 1fr;gap:20px;margin:16px 0}}.r{{text-align:right;color:#93C5FD;font-size:13px;text-transform:uppercase;letter-spacing:.08em}}.n{{text-align:left;font-size:16px;font-weight:600}}.solo{{text-align:center;margin:22px 0;font-size:18px;font-weight:700}}@keyframes roll{{from{{transform:translateY(80%)}}to{{transform:translateY(-95%)}}}}",
    )
    return _motion_stage_result(ctx, "end-credits.html", doc, f"Generated {secs}s rolling credits for {len(lines)} entries.", [
        {"label": "Entries", "value": str(len(lines))}, {"label": "Roll Time", "value": f"{secs}s"},
    ])


# 20. YouTube Thumbnail A/B Composition Lab
@register_tool(
    id="video_thumbnail_ab_studio",
    name="Video Thumbnail A/B Composition Lab",
    short_pitch="Compare two high-contrast thumbnail layouts side-by-side at realistic desktop and mobile feed scales.",
    category="ai_video_motion",
    icon="layout-grid",
    keywords=["thumbnail", "youtube", "ab test", "ctr", "composition"],
    ui_mode="guided_wizard",
    output_kind="html",
    cta_label="Compare Thumbnails",
    companion_ids=["og_social_card_composer", "social_banner_cover_architect"],
    steps=[{"id": "ab", "title": "Variant Copy", "subtitle": "Test two distinct hooks at real feed sizes.", "controls": [
        {"name": "hook_a", "label": "Variant A Headline", "kind": "text_input", "default": "600 LOCAL TOOLS", "required": True},
        {"name": "hook_b", "label": "Variant B Headline", "kind": "text_input", "default": "ZERO CLOUD FEES", "required": True},
        {"name": "accent_a", "label": "Variant A Accent", "kind": "color_picker", "default": "#2563EB"},
        {"name": "accent_b", "label": "Variant B Accent", "kind": "color_picker", "default": "#F59E0B"},
    ]}],
)
def run_video_thumbnail_ab_studio(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    ctx.set_stages([("ab", "Rendering side-by-side feed-scale variants")])
    ha, hb = _esc(params.get("hook_a") or "VARIANT A", 28), _esc(params.get("hook_b") or "VARIANT B", 28)
    ca, cb = _hex(params.get("accent_a"), "#2563EB"), _hex(params.get("accent_b"), "#F59E0B")
    doc = f"""<!doctype html><html><head><meta charset="utf-8"/><style>body{{margin:0;padding:24px;background:#060C1A;color:#F8FAFC;font-family:Outfit,system-ui,sans-serif}}.grid{{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:20px}}.thumb{{aspect-ratio:16/9;border-radius:12px;padding:24px;display:flex;flex-direction:column;justify-content:flex-end;position:relative;overflow:hidden;border:1px solid rgba(255,255,255,.15)}}.tag{{position:absolute;top:12px;left:12px;font-family:monospace;font-size:11px;background:rgba(0,0,0,.6);padding:4px 8px;border-radius:6px}}.t{{font-size:32px;font-weight:800;line-height:1.05;letter-spacing:-.02em}}.meta{{margin-top:8px;font-size:12px;color:#94A3B8}}</style></head><body><div class="grid"><div><div class="thumb" style="background:radial-gradient(circle at 80% 20%,{ca},#0B1326 70%)"><span class="tag">VARIANT A</span><div class="t">{ha}</div></div><div class="meta">Desktop Feed Scale · {len(ha.split())} words</div></div><div><div class="thumb" style="background:radial-gradient(circle at 80% 20%,{cb},#0B1326 70%)"><span class="tag">VARIANT B</span><div class="t">{hb}</div></div><div class="meta">Desktop Feed Scale · {len(hb.split())} words</div></div></div></body></html>"""
    return _motion_stage_result(ctx, "thumbnail-ab.html", doc, f"Rendered side-by-side A/B thumbnail lab ('{ha}' vs '{hb}').", [
        {"label": "Variant A Words", "value": str(len(ha.split()))}, {"label": "Variant B Words", "value": str(len(hb.split()))},
    ])
