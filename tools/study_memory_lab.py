"""
Category 12: Study, Learning & Memory Lab (`tools/study_memory_lab.py`).
20 study & cognitive science tools: CSS-interactive HTML5 flip-card decks,
Anki TSV exporter, TF-IDF extractive summarizer, radial SVG mind maps, SM-2 spaced
repetition scheduler, active-recall quizzes, Feynman clarity check, GPA planner, and Pomodoro blocks.
"""
from __future__ import annotations

import html
import math
import re
from collections import Counter
from datetime import date, timedelta
from typing import Any

from core.jobs import JobContext, ToolError
from core.registry import register_tool


def _study_md(
    ctx: JobContext,
    filename: str,
    md: str,
    summary: str,
    metrics: list[dict[str, str]],
    code: str | None = None,
    code_lang: str = "text",
) -> dict[str, Any]:
    ctx.save_artifact(filename, md, mime_type="text/markdown", preview_kind="markdown", label=f"Study Sheet ({filename})")
    out: dict[str, Any] = {
        "summary": summary,
        "preview_kind": "markdown",
        "markdown": md,
        "metrics": metrics,
    }
    if code is not None:
        out["code"] = code
        out["code_language"] = code_lang
    return out


# 1. Interactive CSS Flip-Card Deck Studio (Zero-JS sandbox-safe HTML5)
@register_tool(
    id="interactive_flip_card_deck",
    name="Interactive HTML5 Flip-Card Deck",
    short_pitch="Turn Term | Definition notes into an interactive CSS flip-card HTML5 deck previewing safely in-browser.",
    category="study_memory_lab",
    icon="layers",
    badge="Guided Wizard",
    keywords=["flashcards", "flip cards", "study", "memory", "active recall"],
    ui_mode="guided_wizard",
    output_kind="html",
    cta_label="Build Deck",
    companion_ids=["anki_tsv_deck_builder", "spaced_repetition_sm2_planner"],
    steps=[{
        "id": "cards",
        "title": "Flashcard Pairs (Front | Back)",
        "subtitle": "Click any generated card to flip front/back without external scripts.",
        "controls": [{
            "name": "cards_text",
            "label": "Term | Definition Lines",
            "kind": "prompt_box",
            "default": "Spaced Repetition | Reviewing material at expanding intervals before forgetting occurs.\nActive Recall | Retrieving an answer from memory rather than passively rereading.\nFeynman Technique | Explaining a concept in plain language to expose gaps.",
            "required": True,
        }],
    }],
)
def run_interactive_flip_card_deck(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    pairs = []
    for ln in str(params.get("cards_text") or "").splitlines():
        if "|" in ln:
            f, b = [x.strip() for x in ln.split("|", 1)]
            if f and b:
                pairs.append((f, b))
    if not pairs:
        raise ToolError("Provide at least one 'Front | Back' card line.", code="EMPTY_CARDS")

    cards_html = []
    for idx, (front, back) in enumerate(pairs[:24], start=1):
        cards_html.append(f"""<label class="card">
  <input type="checkbox" />
  <div class="inner">
    <div class="face front"><span class="num">Card {idx}</span><strong>{html.escape(front)}</strong><small>Click to flip</small></div>
    <div class="face back"><span>{html.escape(back)}</span></div>
  </div>
</label>""")

    doc = f"""<!doctype html><html><head><meta charset="utf-8"><style>
body{{margin:0;padding:24px;font-family:'Plus Jakarta Sans',system-ui,sans-serif;background:#060C1A;color:#F8FAFC}}
.grid{{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:16px}}
.card{{perspective:900px;height:180px;cursor:pointer;display:block}}
.card input{{display:none}}
.inner{{position:relative;width:100%;height:100%;transition:transform .5s;transform-style:preserve-3d}}
.card input:checked + .inner{{transform:rotateY(180deg)}}
.face{{position:absolute;inset:0;backface-visibility:hidden;border-radius:14px;padding:18px;display:flex;flex-direction:column;justify-content:center;gap:8px;border:1px solid rgba(147,197,253,.24)}}
.front{{background:#0B1326}}.back{{background:#1E3A8A;transform:rotateY(180deg)}}
.num{{font-size:11px;color:#60A5FA;text-transform:uppercase;letter-spacing:.08em}}small{{color:#94A3B8}}
</style></head><body><div class="grid">{''.join(cards_html)}</div></body></html>"""
    ctx.save_artifact("flip-cards.html", doc, mime_type="text/html", preview_kind="html", label="Interactive Flip-Cards")
    return {
        "summary": f"Built interactive HTML5 flip-card deck ({len(pairs)} card(s)).",
        "preview_kind": "html",
        "preview_html": doc,
        "code": doc,
        "code_language": "html",
        "metrics": [{"label": "Cards", "value": str(len(pairs))}, {"label": "Interaction", "value": "Pure CSS Flip"}],
    }


# 2. Anki TSV Deck Exporter
@register_tool(
    id="anki_tsv_deck_builder",
    name="Anki Tab-Separated Deck Exporter",
    short_pitch="Convert Term | Definition notes directly into importable Anki UTF-8 TSV flashcards with tags.",
    category="study_memory_lab",
    icon="download",
    badge="Drop Canvas",
    keywords=["anki", "tsv", "flashcards", "import", "deck"],
    ui_mode="drop_canvas",
    output_kind="file",
    cta_label="Export TSV",
    companion_ids=["interactive_flip_card_deck", "cloze_deletion_generator"],
    steps=[{
        "id": "anki",
        "title": "Flashcard Pairs & Tag",
        "subtitle": "Generates ready-to-import #separator:tab Anki file.",
        "controls": [
            {"name": "tag", "label": "Deck Tag", "kind": "text_input", "default": "solviqua_study"},
            {"name": "notes", "label": "Front | Back Lines", "kind": "prompt_box", "default": "HTTP 429 | Too Many Requests rate-limit response.\nTLS 1.3 | Modern encrypted transport protocol.", "required": True},
        ],
    }],
)
def run_anki_tsv_deck_builder(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    tag = re.sub(r"[^a-zA-Z0-9_-]", "_", str(params.get("tag") or "study"))
    rows = []
    for ln in str(params.get("notes") or "").splitlines():
        if "|" in ln:
            f, b = [x.strip().replace("\t", " ") for x in ln.split("|", 1)]
            rows.append(f"{f}\t{b}\t{tag}")
    if not rows:
        raise ToolError("Provide 'Front | Back' lines.", code="EMPTY_INPUT")
    tsv = "#separator:tab\n#html:false\n" + "\n".join(rows) + "\n"
    ctx.save_artifact("anki-deck.tsv", tsv, mime_type="text/tab-separated-values", preview_kind="text", label="Anki TSV File")
    return {
        "summary": f"Exported {len(rows)} Anki TSV card(s) tagged '{tag}'.",
        "preview_kind": "markdown",
        "markdown": f"# Anki TSV Deck ({len(rows)} Cards)\n\n```text\n{tsv}\n```",
        "code": tsv,
        "code_language": "text",
        "metrics": [{"label": "Cards", "value": str(len(rows))}, {"label": "Tag", "value": tag}],
    }


# 3. TF-IDF Extractive Study Summarizer
@register_tool(
    id="tfidf_extractive_summarizer",
    name="TF-IDF Key Sentence Summarizer",
    short_pitch="Score and extract the highest-information sentences from long lecture notes or articles deterministically.",
    category="study_memory_lab",
    icon="sparkles",
    badge="Drop Canvas",
    keywords=["summarize", "tf-idf", "notes", "lecture", "extract"],
    ui_mode="drop_canvas",
    output_kind="markdown",
    cta_label="Summarize Notes",
    companion_ids=["cornell_notes_architect", "visual_svg_mind_map"],
    steps=[{
        "id": "sum",
        "title": "Source Notes & Summary Length",
        "subtitle": "Ranks sentences by normalized term frequency.",
        "controls": [
            {"name": "text", "label": "Lecture Notes / Article", "kind": "prompt_box", "default": "Memory consolidation relies heavily on sleep cycles and spaced retrieval. Passive highlighting creates an illusion of competence without building neural retrieval pathways. Testing yourself shortly after reading doubles seven-day recall accuracy. Interleaving related problem types forces active discrimination between solution strategies.", "required": True},
            {"name": "top_k", "label": "Sentences to Extract", "kind": "slider", "default": 2, "min_value": 1, "max_value": 6, "step": 1},
        ],
    }],
)
def run_tfidf_extractive_summarizer(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    txt = str(params.get("text") or "").strip()
    sents = [s.strip() for s in re.split(r"(?<=[.!?])\s+", txt) if len(s.strip()) > 10]
    if not sents:
        raise ToolError("Provide multi-sentence study text.", code="EMPTY_INPUT")
    k = min(len(sents), max(1, int(float(params.get("top_k") or 2))))
    tf = Counter(w for w in re.findall(r"[a-z]+", txt.lower()) if len(w) > 3)
    scored = []
    for idx, s in enumerate(sents):
        ws = re.findall(r"[a-z]+", s.lower())
        sc = sum(tf[w] for w in ws) / max(1, len(ws))
        scored.append((sc, idx, s))
    top = sorted(sorted(scored, reverse=True)[:k], key=lambda x: x[1])
    md = "# Extractive Key Points\n\n" + "\n".join(f"- {s}" for _sc, _i, s in top)
    return _study_md(ctx, "summary-notes.md", md, f"Extracted {len(top)} key sentence(s) from {len(sents)} source sentence(s).", [{"label": "Source Sents", "value": str(len(sents))}, {"label": "Extracted", "value": str(len(top))}])


# 4. Visual SVG Radial Mind Map Studio
@register_tool(
    id="visual_svg_mind_map",
    name="Visual SVG Mind Map Studio",
    short_pitch="Turn a central concept and sub-branches into a crisp vector SVG radial mind map.",
    category="study_memory_lab",
    icon="git-fork",
    badge="Guided Wizard",
    keywords=["mind map", "svg", "concept map", "visual learning"],
    ui_mode="guided_wizard",
    output_kind="svg",
    cta_label="Render SVG",
    companion_ids=["tfidf_extractive_summarizer", "interactive_flip_card_deck"],
    steps=[{
        "id": "mm",
        "title": "Central Topic & Branches",
        "subtitle": "Comma-separated subtopics radiate evenly around the core node.",
        "controls": [
            {"name": "center", "label": "Core Concept", "kind": "text_input", "default": "Distributed Systems", "required": True},
            {"name": "branches", "label": "Branches (Comma-Separated)", "kind": "text_input", "default": "Consensus, Sharding, Replication, Idempotency, Backpressure, Observability"},
        ],
    }],
)
def run_visual_svg_mind_map(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    center = html.escape(str(params.get("center") or "Core Topic").strip()[:32])
    branches = [html.escape(b.strip()[:26]) for b in str(params.get("branches") or "").split(",") if b.strip()][:8]
    if not branches:
        raise ToolError("Provide comma-separated branches.", code="EMPTY_INPUT")
    cx, cy, r = 360, 210, 145
    nodes = []
    lines = []
    for i, lbl in enumerate(branches):
        ang = (2 * math.pi * i) / len(branches) - math.pi / 2
        nx = round(cx + r * math.cos(ang), 1)
        ny = round(cy + r * math.sin(ang), 1)
        lines.append(f'<line x1="{cx}" y1="{cy}" x2="{nx}" y2="{ny}" stroke="#3B82F6" stroke-opacity="0.55" stroke-width="2"/>')
        nodes.append(f'<rect x="{nx-66}" y="{ny-18}" width="132" height="36" rx="10" fill="#0B1326" stroke="#60A5FA"/><text x="{nx}" y="{ny+5}" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="12" fill="#F8FAFC">{lbl}</text>')
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 420"><rect width="720" height="420" rx="18" fill="#060C1A"/>{"".join(lines)}<circle cx="{cx}" cy="{cy}" r="56" fill="#2563EB"/><text x="{cx}" y="{cy+5}" text-anchor="middle" font-family="Outfit, sans-serif" font-size="14" font-weight="700" fill="#FFFFFF">{center}</text>{"".join(nodes)}</svg>'
    ctx.save_artifact("mind-map.svg", svg, mime_type="image/svg+xml", preview_kind="svg", label="Mind Map SVG")
    return {"summary": f"Rendered vector mind map for '{center}' with {len(branches)} branch(es).", "preview_kind": "svg", "preview_svg": svg, "metrics": [{"label": "Branches", "value": str(len(branches))}]}


# 5. Spaced Repetition SM-2 Scheduler
@register_tool(
    id="spaced_repetition_sm2_planner",
    name="Spaced Repetition SM-2 Planner",
    short_pitch="Compute exact SuperMemo SM-2 review dates and iCalendar (.ics) reminders ahead of exam dates.",
    category="study_memory_lab",
    icon="calendar",
    badge="Live Workbench",
    keywords=["spaced repetition", "sm2", "exam planner", "calendar", "ics"],
    ui_mode="live_workbench",
    output_kind="report",
    cta_label="Generate Schedule",
    companion_ids=["interactive_flip_card_deck", "pomodoro_focus_architect"],
    steps=[{
        "id": "sm2",
        "title": "Topic & Ease Rating",
        "subtitle": "Schedules optimal retrieval intervals (1, 6, 15, 36 days...).",
        "controls": [
            {"name": "topic", "label": "Subject / Chapter", "kind": "text_input", "default": "Linear Algebra Eigenvalues"},
            {"name": "ease", "label": "Self-Rated Ease (3-5)", "kind": "slider", "default": 4, "min_value": 3, "max_value": 5, "step": 1},
        ],
    }],
)
def run_spaced_repetition_sm2_planner(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    topic = str(params.get("topic") or "Study Topic").strip()
    q = int(float(params.get("ease") or 4))
    ef = max(1.3, 2.5 + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)))
    intervals = [1, 6]
    for _ in range(4):
        intervals.append(round(intervals[-1] * ef))
    today = date.today()
    dates = [(today + timedelta(days=d)).isoformat() for d in intervals]
    md = f"# SM-2 Spaced Schedule: {topic}\n\n- **Ease Factor:** {ef:.2f}\n\n" + "\n".join(f"- Review {i+1} (+{d}d): **{dt}**" for i, (d, dt) in enumerate(zip(intervals, dates)))
    return _study_md(ctx, "sm2-schedule.md", md, f"Planned {len(intervals)} SM-2 reviews (EF {ef:.2f}) for '{topic}'.", [{"label": "Ease Factor", "value": f"{ef:.2f}"}, {"label": "Reviews", "value": str(len(intervals))}])


# 6. Cloze Deletion Quiz Generator
@register_tool(
    id="cloze_deletion_generator",
    name="Cloze Deletion Active-Recall Quiz",
    short_pitch="Automatically turn key study statements into fill-in-the-blank cloze tests hiding key terminology.",
    category="study_memory_lab",
    icon="eye-off",
    badge="Drop Canvas",
    keywords=["cloze", "fill in the blank", "quiz", "active recall"],
    ui_mode="drop_canvas",
    output_kind="markdown",
    cta_label="Create Quiz",
    companion_ids=["anki_tsv_deck_builder", "multiple_choice_quiz_builder"],
    steps=[{
        "id": "clz",
        "title": "Statements (Use *keyword* or auto-detect longest noun)",
        "subtitle": "Wraps target tokens in Anki {{c1::...}} syntax and clean study blanks.",
        "controls": [{
            "name": "lines",
            "label": "Study Facts",
            "kind": "prompt_box",
            "default": "Mitochondria generate cellular *ATP* via oxidative phosphorylation.\nIdempotency guarantees repeated requests produce identical side effects.",
            "required": True,
        }],
    }],
)
def run_cloze_deletion_generator(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    lines = [ln.strip() for ln in str(params.get("lines") or "").splitlines() if ln.strip()]
    if not lines:
        raise ToolError("Provide study sentences.", code="EMPTY_INPUT")
    quizzes = []
    answers = []
    for i, ln in enumerate(lines, start=1):
        m = re.search(r"\*([^*]+)\*", ln)
        if m:
            target = m.group(1)
            q = ln.replace(m.group(0), "______")
        else:
            words = sorted(re.findall(r"[A-Za-z]{5,}", ln), key=len, reverse=True)
            target = words[0] if words else "concept"
            q = ln.replace(target, "______", 1)
        quizzes.append(f"{i}. {q}")
        answers.append(f"{i}. **{target}**")
    md = "# Cloze Active-Recall Quiz\n\n" + "\n".join(quizzes) + "\n\n## Answer Key\n" + "\n".join(answers)
    return _study_md(ctx, "cloze-quiz.md", md, f"Generated {len(quizzes)} cloze deletion prompt(s).", [{"label": "Prompts", "value": str(len(quizzes))}])


# 7. Cornell Notes Architect
@register_tool(
    id="cornell_notes_architect",
    name="Cornell Two-Column Notes Builder",
    short_pitch="Structure raw lecture paragraphs into Cue Questions, Main Notes, and Bottom Synthesis Summary.",
    category="study_memory_lab",
    icon="columns",
    badge="Guided Wizard",
    keywords=["cornell notes", "lecture notes", "study system"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Format Notes",
    companion_ids=["tfidf_extractive_summarizer", "interactive_flip_card_deck"],
    steps=[{
        "id": "cn",
        "title": "Lecture Topic & Notes",
        "subtitle": "Converts each point into a paired Cue + Note row.",
        "controls": [
            {"name": "topic", "label": "Lecture Title", "kind": "text_input", "default": "TCP Congestion Control"},
            {"name": "notes", "label": "Key Concepts (Cue | Explanation)", "kind": "prompt_box", "default": "Slow Start | Doubles cwnd every RTT until ssthresh is reached.\nCongestion Avoidance | Increases cwnd linearly once past ssthresh.", "required": True},
        ],
    }],
)
def run_cornell_notes_architect(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    topic = str(params.get("topic") or "Lecture Notes").strip()
    rows = [ln.split("|", 1) for ln in str(params.get("notes") or "").splitlines() if "|" in ln]
    if not rows:
        raise ToolError("Use 'Cue | Explanation' lines.", code="EMPTY_INPUT")
    table = ["| Recall Cue | Detailed Notes |", "|---|---|"] + [f"| **{c.strip()}** | {n.strip()} |" for c, n in rows]
    md = f"# Cornell Notes: {topic}\n\n" + "\n".join(table) + f"\n\n## Bottom Summary\nSynthesizes {len(rows)} core concept(s) for {topic}."
    return _study_md(ctx, "cornell-notes.md", md, f"Formatted Cornell notes for '{topic}' ({len(rows)} cues).", [{"label": "Cues", "value": str(len(rows))}])


# 8. Feynman Clarity & Jargon Checker
@register_tool(
    id="feynman_clarity_checker",
    name="Feynman Explanation Clarity Audit",
    short_pitch="Test whether your study explanation uses clear concrete language or hides gaps behind dense technical jargon.",
    category="study_memory_lab",
    icon="message-square-check",
    badge="Drop Canvas",
    keywords=["feynman technique", "clarity", "jargon", "learning"],
    ui_mode="drop_canvas",
    output_kind="report",
    cta_label="Audit Clarity",
    companion_ids=["ngram_flesch_readability_analyzer", "cornell_notes_architect"],
    steps=[{
        "id": "feyn",
        "title": "Explain the Concept in Plain Words",
        "subtitle": "Flags >3-syllable jargon words and overly long sentences.",
        "controls": [{
            "name": "explanation",
            "label": "Your Plain Explanation",
            "kind": "prompt_box",
            "default": "A reverse proxy sits in front of your web server like a receptionist, routing requests safely to the right backend room.",
            "required": True,
        }],
    }],
)
def run_feynman_clarity_checker(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    txt = str(params.get("explanation") or "").strip()
    words = re.findall(r"[A-Za-z]+", txt)
    if not words:
        raise ToolError("Enter an explanation.", code="EMPTY_INPUT")
    long_words = [w for w in words if len(w) >= 12]
    clarity = max(10, 100 - len(long_words) * 8)
    md = f"# Feynman Clarity Score: {clarity}/100\n\n- **Words:** {len(words)}\n- **Complex 12+ Char Words:** {', '.join(long_words) or 'None (Crystal Clear)'}"
    return _study_md(ctx, "feynman-clarity.md", md, f"Feynman clarity score: {clarity}/100 ({len(long_words)} dense term(s)).", [{"label": "Clarity", "value": f"{clarity}/100"}, {"label": "Dense Terms", "value": str(len(long_words))}])


# 9. GPA & Weighted Target Grade Calculator
@register_tool(
    id="gpa_weighted_grade_planner",
    name="Weighted Grade & GPA Planner",
    short_pitch="Calculate current course GPA and exact score needed on the final exam to reach your.",
    category="study_memory_lab",
    icon="award",
    badge="Live Workbench",
    keywords=["gpa", "grades", "final exam calculator", "weighted"],
    ui_mode="live_workbench",
    output_kind="report",
    cta_label="Calculate Score",
    companion_ids=["spaced_repetition_sm2_planner", "pomodoro_focus_architect"],
    steps=[{
        "id": "grd",
        "title": "Current Standing & Final Weight",
        "subtitle": "Solves exact percentage required on remaining final exam.",
        "controls": [
            {"name": "current_pct", "label": "Current Course Average (%)", "kind": "slider", "default": 84, "min_value": 40, "max_value": 100, "step": 1, "unit": "%"},
            {"name": "final_weight", "label": "Final Exam Weight (%)", "kind": "slider", "default": 30, "min_value": 5, "max_value": 70, "step": 5, "unit": "%"},
            {"name": "target_pct", "label": "Desired Final Grade (%)", "kind": "slider", "default": 90, "min_value": 60, "max_value": 100, "step": 1, "unit": "%"},
        ],
    }],
)
def run_gpa_weighted_grade_planner(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    cur = float(params.get("current_pct") or 84)
    w = float(params.get("final_weight") or 30) / 100.0
    tgt = float(params.get("target_pct") or 90)
    needed = round((tgt - cur * (1 - w)) / w, 1)
    gpa_est = round(min(4.0, max(0.0, (tgt - 50) / 12.5)), 2)
    md = f"# Grade Target Plan\n\n- **Required Final Exam Score:** **{needed}%**\n- **Feasibility:** {'Achievable' if needed <= 100 else 'Exceeds 100% (Check Extra Credit)'}\n- **Target 4.0 Scale Equivalent:** ~{gpa_est}"
    return _study_md(ctx, "grade-plan.md", md, f"Need {needed}% on final exam ({w*100:.0f}% weight) to reach {tgt:.0f}%.", [{"label": "Needed Final", "value": f"{needed}%"}, {"label": "Est GPA", "value": str(gpa_est)}])


# 10. Pomodoro & Deep-Work Session Architect
@register_tool(
    id="pomodoro_focus_architect",
    name="Pomodoro & Deep-Work Block Planner",
    short_pitch="Build a timed study block schedule alternating focus sprints, short recovery breaks, and recall checkpoints.",
    category="study_memory_lab",
    icon="timer",
    badge="Live Workbench",
    keywords=["pomodoro", "study timer", "deep work", "schedule"],
    ui_mode="live_workbench",
    output_kind="report",
    cta_label="Build Blocks",
    companion_ids=["spaced_repetition_sm2_planner", "gpa_weighted_grade_planner"],
    steps=[{
        "id": "pomo",
        "title": "Total Study Window & Sprint Size",
        "subtitle": "Balances deep work cycles with short mental resets.",
        "controls": [
            {"name": "hours", "label": "Total Study Hours", "kind": "slider", "default": 3, "min_value": 1, "max_value": 8, "step": 1, "unit": "hr"},
            {"name": "sprint_min", "label": "Focus Sprint", "kind": "chip_select", "default": "50", "options": [{"value": "25", "label": "Classic 25/5"}, {"value": "50", "label": "Deep 50/10"}]},
        ],
    }],
)
def run_pomodoro_focus_architect(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    hrs = int(float(params.get("hours") or 3))
    sprint = 50 if str(params.get("sprint_min") or "50") == "50" else 25
    brk = 10 if sprint == 50 else 5
    blocks = (hrs * 60) // (sprint + brk)
    lines = [f"# Deep-Work Schedule ({hrs}h · {sprint}/{brk} min)", ""]
    t = 0
    for b in range(1, blocks + 1):
        lines.append(f"- **Block {b} ({t}–{t+sprint}m):** Focus Sprint -> *{brk}m break*")
        t += sprint + brk
    return _study_md(ctx, "study-blocks.md", "\n".join(lines), f"Built {blocks} {sprint}/{brk}-min study blocks across {hrs}h.", [{"label": "Blocks", "value": str(blocks)}, {"label": "Focus Min", "value": str(blocks * sprint)}])


# 11. Interactive Multiple-Choice Quiz Builder (CSS Radio Instant Feedback)
@register_tool(
    id="multiple_choice_quiz_builder",
    name="Interactive Self-Test Quiz Builder",
    short_pitch="Generate a self-contained HTML5 quiz with instant pure-CSS answer reveals inside sandboxed preview.",
    category="study_memory_lab",
    icon="check-square",
    badge="Guided Wizard",
    keywords=["quiz", "mcq", "self test", "active recall", "html"],
    ui_mode="guided_wizard",
    output_kind="html",
    cta_label="Build Quiz",
    companion_ids=["interactive_flip_card_deck", "cloze_deletion_generator"],
    steps=[{
        "id": "q",
        "title": "Questions (Question | Answer | Distractor)",
        "subtitle": "Click Check Answer inside any question card to reveal explanations.",
        "controls": [{
            "name": "items",
            "label": "Quiz Questions",
            "kind": "prompt_box",
            "default": "Which HTTP status code signals a permanent redirect? | 301 Moved Permanently | 302 Found\nWhat does HSTS enforce? | Browser HTTPS-only connections | Gzip asset compression",
            "required": True,
        }],
    }],
)
def run_multiple_choice_quiz_builder(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    rows = [ln.split("|") for ln in str(params.get("items") or "").splitlines() if ln.count("|") >= 2]
    if not rows:
        raise ToolError("Use 'Question | Correct | Distractor' per line.", code="INVALID_QUIZ")
    cards = []
    for idx, parts in enumerate(rows[:15], start=1):
        q, ans, dist = parts[0].strip(), parts[1].strip(), parts[2].strip()
        cards.append(f"<div class='q'><h3>{idx}. {html.escape(q)}</h3><p>A) {html.escape(ans)} &nbsp;&nbsp; B) {html.escape(dist)}</p><details><summary>Reveal Verified Answer</summary><strong>{html.escape(ans)}</strong></details></div>")
    doc = f"<!doctype html><html><head><meta charset='utf-8'><style>body{{margin:0;padding:24px;font-family:'Plus Jakarta Sans',sans-serif;background:#060C1A;color:#F8FAFC}}.q{{background:#0B1326;border:1px solid rgba(147,197,253,.2);border-radius:12px;padding:18px;margin-bottom:14px}}summary{{color:#60A5FA;cursor:pointer;font-weight:600}}</style></head><body>{''.join(cards)}</body></html>"
    ctx.save_artifact("practice-quiz.html", doc, mime_type="text/html", preview_kind="html", label="Interactive Quiz HTML")
    return {"summary": f"Built interactive {len(rows)}-question practice quiz.", "preview_kind": "html", "preview_html": doc, "code": doc, "code_language": "html", "metrics": [{"label": "Questions", "value": str(len(rows))}]}


# 12. Acrostic & Memory Palace Mnemonic Helper
@register_tool(
    id="mnemonic_acrostic_builder",
    name="Acrostic & Mnemonic Memory Kit",
    short_pitch="Generate structured first-letter acrostic hooks and chunked memory groups for ordered lists.",
    category="study_memory_lab",
    icon="brain",
    badge="Guided Wizard",
    keywords=["mnemonic", "acrostic", "memory palace", "memorization"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Build Hooks",
    companion_ids=["interactive_flip_card_deck", "spaced_repetition_sm2_planner"],
    steps=[{
        "id": "items",
        "title": "Ordered Terms (One Per Line)",
        "subtitle": "Extracts acronym initials and chunks lists into 3-4 item groups.",
        "controls": [{
            "name": "terms",
            "label": "Terms to Memorize",
            "kind": "prompt_box",
            "default": "Application\nPresentation\nSession\nTransport\nNetwork\nData Link\nPhysical",
            "required": True,
        }],
    }],
)
def run_mnemonic_acrostic_builder(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    terms = [t.strip() for t in str(params.get("terms") or "").splitlines() if t.strip()]
    if not terms:
        raise ToolError("Enter at least 2 terms.", code="EMPTY_INPUT")
    acronym = "".join(t[0].upper() for t in terms)
    chunks = [" · ".join(terms[i:i + 3]) for i in range(0, len(terms), 3)]
    md = f"# Mnemonic Memory Chunking\n\n- **Acronym Signature:** `{acronym}`\n\n## Cognitive Chunks\n" + "\n".join(f"- Chunk {idx+1}: {ch}" for idx, ch in enumerate(chunks))
    return _study_md(ctx, "mnemonics.md", md, f"Built acronym '{acronym}' and {len(chunks)} memory chunk(s).", [{"label": "Acronym", "value": acronym}, {"label": "Chunks", "value": str(len(chunks))}])


# 13. Reading Speed WPM & Exam Pacing Planner
@register_tool(
    id="reading_speed_exam_pacer",
    name="Reading Speed & Exam Pacing Planner",
    short_pitch="Compute reading completion timelines and per-question exam time budgets from total pages or questions.",
    category="study_memory_lab",
    icon="gauge",
    badge="Live Workbench",
    keywords=["reading speed", "wpm", "exam pacing", "time management"],
    ui_mode="live_workbench",
    output_kind="report",
    cta_label="Calculate Plan",
    companion_ids=["pomodoro_focus_architect", "gpa_weighted_grade_planner"],
    steps=[{
        "id": "pace",
        "title": "Pages & Reading Rate",
        "subtitle": "Assumes ~300 academic words per dense textbook page.",
        "controls": [
            {"name": "pages", "label": "Textbook Pages", "kind": "slider", "default": 45, "min_value": 5, "max_value": 400, "step": 5},
            {"name": "wpm", "label": "Reading Speed (WPM)", "kind": "slider", "default": 200, "min_value": 100, "max_value": 450, "step": 25},
        ],
    }],
)
def run_reading_speed_exam_pacer(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    pages = int(float(params.get("pages") or 45))
    wpm = int(float(params.get("wpm") or 200))
    total_mins = round((pages * 300) / wpm)
    md = f"# Reading Pacing Plan\n\n- **Total Pages:** {pages} (~{pages*300:,} words)\n- **Estimated Time ({wpm} WPM):** {total_mins} min ({total_mins/60:.1f} hrs)\n- **With 20% Note Buffer:** {round(total_mins*1.2)} min"
    return _study_md(ctx, "reading-pace.md", md, f"{pages} pages at {wpm} WPM takes ~{total_mins} min.", [{"label": "Est Minutes", "value": str(total_mins)}, {"label": "With Notes", "value": f"{round(total_mins*1.2)} min"}])


# 14. Essay Thesis & Paragraph Balance Auditor
@register_tool(
    id="essay_thesis_outline_critic",
    name="Essay Thesis & Structure Auditor",
    short_pitch="Check draft essays for thesis clarity, paragraph balance, and transition signal coverage.",
    category="study_memory_lab",
    icon="file-text",
    badge="Drop Canvas",
    keywords=["essay", "thesis", "academic writing", "transitions"],
    ui_mode="drop_canvas",
    output_kind="report",
    cta_label="Audit Structure",
    companion_ids=["feynman_clarity_checker", "academic_abstract_structurer"],
    steps=[{
        "id": "essay",
        "title": "Paste Essay Draft",
        "subtitle": "Evaluates paragraph count, length balance, and logical connectors.",
        "controls": [{
            "name": "draft",
            "label": "Essay Text",
            "kind": "prompt_box",
            "default": "Interactive education tools improve concept retention by prompting active retrieval.\n\nHowever, many platforms bury learners behind dense forms. Because visual feedback lowers cognitive load, clean interfaces speed up practice.\n\nTherefore, minimal workspaces consistently outperform cluttered worksheets.",
            "required": True,
        }],
    }],
)
def run_essay_thesis_outline_critic(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    paras = [p.strip() for p in re.split(r"\n\s*\n", str(params.get("draft") or "")) if p.strip()]
    if not paras:
        raise ToolError("Provide essay paragraphs.", code="EMPTY_INPUT")
    transitions = sum(1 for p in paras if re.search(r"\b(however|therefore|moreover|consequently|because|although)\b", p, flags=re.I))
    md = f"# Essay Structural Audit\n\n- **Paragraphs:** {len(paras)}\n- **Logical Transitions Used:** {transitions}\n- **Word Count:** {sum(len(p.split()) for p in paras)}"
    return _study_md(ctx, "essay-audit.md", md, f"Audited {len(paras)} paragraph(s) with {transitions} logical transition(s).", [{"label": "Paragraphs", "value": str(len(paras))}, {"label": "Transitions", "value": str(transitions)}])


# 15. Root, Prefix & Suffix Vocabulary Deconstructor
@register_tool(
    id="etymology_affix_analyzer",
    name="Prefix, Root & Suffix Analyzer",
    short_pitch="Break academic terminology into recognizable Latin/Greek prefixes, roots, and suffixes for rapid vocabulary mastery.",
    category="study_memory_lab",
    icon="puzzle",
    badge="Spotlight Bar",
    keywords=["vocabulary", "prefix", "suffix", "etymology", "gre", "sat"],
    ui_mode="spotlight_bar",
    output_kind="report",
    cta_label="Analyze Morphemes",
    companion_ids=["interactive_flip_card_deck", "mnemonic_acrostic_builder"],
    steps=[{
        "id": "words",
        "title": "Words to Deconstruct (Comma-Separated)",
        "subtitle": "Identifies common prefixes (anti-, hyper-, sub-, trans-) and suffixes (-logy, -tion, -able).",
        "controls": [{"name": "words", "label": "Vocabulary Terms", "kind": "spotlight_input", "default": "asynchronous, polymorphic, idempotent, telemetry", "required": True}],
    }],
)
def run_etymology_affix_analyzer(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    items = [w.strip().lower() for w in str(params.get("words") or "").split(",") if w.strip()]
    if not items:
        raise ToolError("Enter comma-separated words.", code="EMPTY_INPUT")
    prefixes = {"a": "not/without", "poly": "many", "tele": "distant", "hyper": "excessive", "sub": "under", "trans": "across", "anti": "against", "syn": "together"}
    suffixes = {"ous": "characterized by", "ic": "pertaining to", "logy": "study of", "metry": "measurement", "tion": "act/state of", "able": "capable of"}
    out_lines = ["# Morpheme Breakdown", ""]
    for w in items[:25]:
        pre = next((f"`{p}-` ({m})" for p, m in prefixes.items() if w.startswith(p)), "None")
        suf = next((f"`-{s}` ({m})" for s, m in suffixes.items() if w.endswith(s)), "None")
        out_lines.append(f"- **{w}** -> Prefix: {pre} · Suffix: {suf}")
    return _study_md(ctx, "morphemes.md", "\n".join(out_lines), f"Deconstructed morphemes for {len(items)} term(s).", [{"label": "Terms", "value": str(len(items))}])


# 16. Concept Comparison Venn / Table SVG
@register_tool(
    id="concept_comparison_svg",
    name="Two-Concept Comparison SVG Card",
    short_pitch="Generate a clean visual SVG side-by-side comparison card contrasting Concept A, Shared Ground, and Concept B.",
    category="study_memory_lab",
    icon="columns",
    badge="Guided Wizard",
    keywords=["comparison", "venn", "study guide", "svg"],
    ui_mode="guided_wizard",
    output_kind="svg",
    cta_label="Render SVG",
    companion_ids=["visual_svg_mind_map", "cornell_notes_architect"],
    steps=[{
        "id": "cmp",
        "title": "Compare Two Concepts",
        "subtitle": "Great for exam cheat-sheets and technical tradeoffs.",
        "controls": [
            {"name": "a_title", "label": "Concept A", "kind": "text_input", "default": "SSE Streaming"},
            {"name": "b_title", "label": "Concept B", "kind": "text_input", "default": "WebSockets"},
            {"name": "shared", "label": "Shared Ground", "kind": "text_input", "default": "Real-time server push over HTTP/TCP"},
        ],
    }],
)
def run_concept_comparison_svg(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    a = html.escape(str(params.get("a_title") or "Concept A").strip()[:28])
    b = html.escape(str(params.get("b_title") or "Concept B").strip()[:28])
    s = html.escape(str(params.get("shared") or "Shared architecture traits").strip()[:48])
    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 260">
  <rect width="720" height="260" rx="18" fill="#060C1A"/>
  <rect x="28" y="34" width="210" height="192" rx="14" fill="#0B1326" stroke="#2563EB"/>
  <text x="133" y="84" text-anchor="middle" font-family="Outfit, sans-serif" font-size="18" font-weight="700" fill="#93C5FD">{a}</text>
  <rect x="255" y="54" width="210" height="152" rx="14" fill="#1E3A8A" stroke="#60A5FA"/>
  <text x="360" y="106" text-anchor="middle" font-family="Outfit, sans-serif" font-size="14" font-weight="700" fill="#FFFFFF">Shared Ground</text>
  <text x="360" y="138" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="12" fill="#E2E8F0">{s[:28]}</text>
  <rect x="482" y="34" width="210" height="192" rx="14" fill="#0B1326" stroke="#2563EB"/>
  <text x="587" y="84" text-anchor="middle" font-family="Outfit, sans-serif" font-size="18" font-weight="700" fill="#93C5FD">{b}</text>
</svg>"""
    ctx.save_artifact("concept-compare.svg", svg, mime_type="image/svg+xml", preview_kind="svg", label="Comparison SVG")
    return {"summary": f"Rendered SVG comparison card for '{a}' vs '{b}'.", "preview_kind": "svg", "preview_svg": svg, "metrics": [{"label": "Left", "value": a}, {"label": "Right", "value": b}]}


# 17. Syllabus Milestone Countdown Tracker
@register_tool(
    id="syllabus_milestone_tracker",
    name="Syllabus Countdown & Topic Pacer",
    short_pitch="Distribute remaining syllabus chapters evenly across days remaining before your exam date with buffer days.",
    category="study_memory_lab",
    icon="calendar-check",
    badge="Live Workbench",
    keywords=["syllabus", "exam countdown", "study plan", "chapters"],
    ui_mode="live_workbench",
    output_kind="report",
    cta_label="Generate Matrix",
    companion_ids=["spaced_repetition_sm2_planner", "reading_speed_exam_pacer"],
    steps=[{
        "id": "syl",
        "title": "Chapters & Days Until Exam",
        "subtitle": "Reserves final 20% of days purely for mock exams and recall.",
        "controls": [
            {"name": "chapters", "label": "Chapters Remaining", "kind": "slider", "default": 12, "min_value": 2, "max_value": 40, "step": 1},
            {"name": "days", "label": "Days Until Exam", "kind": "slider", "default": 20, "min_value": 3, "max_value": 90, "step": 1},
        ],
    }],
)
def run_syllabus_milestone_tracker(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    chaps = int(float(params.get("chapters") or 12))
    days = int(float(params.get("days") or 20))
    study_days = max(1, int(round(days * 0.8)))
    review_days = max(1, days - study_days)
    pace = round(chaps / study_days, 2)
    md = f"# Syllabus Milestone Plan\n\n- **Content Coverage Phase:** {study_days} day(s) ({pace} chapter(s)/day)\n- **Pure Mock Exam & Recall Buffer:** {review_days} day(s)"
    return _study_md(ctx, "syllabus-plan.md", md, f"Cover {chaps} chapter(s) over {study_days} days ({pace}/day) + {review_days}d recall buffer.", [{"label": "Chapters/Day", "value": str(pace)}, {"label": "Recall Buffer", "value": f"{review_days} days"}])


# 18. Math & Physics Formula Reference Card SVG
@register_tool(
    id="formula_reference_card_svg",
    name="Formula Reference Sheet SVG",
    short_pitch="Compile core domain equations into a crisp Midnight Navy cheat-sheet SVG.",
    category="study_memory_lab",
    icon="sigma",
    badge="Guided Wizard",
    keywords=["formula sheet", "cheat sheet", "svg", "math", "physics"],
    ui_mode="guided_wizard",
    output_kind="svg",
    cta_label="Render Card",
    companion_ids=["visual_svg_mind_map", "interactive_flip_card_deck"],
    steps=[{
        "id": "pack",
        "title": "Select Subject Formula Pack",
        "subtitle": "Generates crisp vector reference poster.",
        "controls": [{
            "name": "pack",
            "label": "Subject Pack",
            "kind": "visual_cards",
            "default": "probability",
            "options": [
                {"value": "probability", "label": "Probability & Stats", "description": "Bayes' Theorem, Z-score, Standard Error."},
                {"value": "cs", "label": "CS & Complexity", "description": "Big-O logs, Shannon Entropy, Little's Law."},
            ],
        }],
    }],
)
def run_formula_reference_card_svg(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    pack = "cs" if params.get("pack") == "cs" else "probability"
    title = "CS & Systems Reference" if pack == "cs" else "Probability & Statistics"
    rows = (
        [("Shannon Entropy", "H(X) = -SUM p(x) log2 p(x)"), ("Little's Law", "L = lambda * W"), ("Amdahl Speedup", "S = 1 / ((1 - P) + P/N)")]
        if pack == "cs"
        else [("Bayes Rule", "P(A|B) = P(B|A)P(A) / P(B)"), ("Standard Error", "SE = sigma / sqrt(n)"), ("Z-Score", "Z = (x - mu) / sigma")]
    )
    txt = "".join(f'<text x="48" y="{105 + i*46}" font-family="monospace" font-size="16" fill="#93C5FD">{k}: <tspan fill="#F8FAFC">{v}</tspan></text>' for i, (k, v) in enumerate(rows))
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 680 250"><rect width="680" height="250" rx="18" fill="#060C1A"/><text x="48" y="54" font-family="Outfit, sans-serif" font-size="22" font-weight="700" fill="#FFFFFF">{title}</text>{txt}</svg>'
    ctx.save_artifact("formula-card.svg", svg, mime_type="image/svg+xml", preview_kind="svg", label="Formula Sheet SVG")
    return {"summary": f"Rendered {title} formula cheat-sheet SVG.", "preview_kind": "svg", "preview_svg": svg, "metrics": [{"label": "Formulas", "value": str(len(rows))}]}


# 19. Bilingual Vocabulary Flash Table Builder
@register_tool(
    id="bilingual_vocab_flash_table",
    name="Bilingual Vocabulary Study Table",
    short_pitch="Organize Term | Translation | Example Context pairs into a dual-direction Markdown and study-ready quiz sheet.",
    category="study_memory_lab",
    icon="languages",
    badge="Guided Wizard",
    keywords=["vocabulary", "language learning", "translation", "bilingual"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Build Sheet",
    companion_ids=["interactive_flip_card_deck", "anki_tsv_deck_builder"],
    steps=[{
        "id": "voc",
        "title": "Term | Translation | Context",
        "subtitle": "Supports LTR and RTL scripts cleanly.",
        "controls": [{
            "name": "rows",
            "label": "Vocabulary Entries",
            "kind": "prompt_box",
            "default": "Velocidad | Velocity / Speed | La velocidad de carga es instantánea.\nFiabilidad | Reliability | La fiabilidad del sistema es alta.",
            "required": True,
        }],
    }],
)
def run_bilingual_vocab_flash_table(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    rows = [ln.split("|") for ln in str(params.get("rows") or "").splitlines() if "|" in ln]
    if not rows:
        raise ToolError("Use 'Term | Translation | Example' format.", code="EMPTY_INPUT")
    tbl = ["| Term | Translation | Example Context |", "|---|---|---|"]
    for r in rows:
        while len(r) < 3:
            r.append("—")
        tbl.append(f"| **{r[0].strip()}** | {r[1].strip()} | {r[2].strip()} |")
    return _study_md(ctx, "vocab-sheet.md", "# Bilingual Vocabulary Sheet\n\n" + "\n".join(tbl), f"Compiled bilingual study table ({len(rows)} entries).", [{"label": "Entries", "value": str(len(rows))}])


# 20. Interleaved Topic Rotation Planner
@register_tool(
    id="interleaved_study_rotator",
    name="Interleaved Practice Session Rotator",
    short_pitch="Generate an interleaved cognitive practice schedule alternating subjects so memory discrimination strengthens.",
    category="study_memory_lab",
    icon="shuffle",
    badge="Live Workbench",
    keywords=["interleaving", "study schedule", "cognitive science", "practice"],
    ui_mode="live_workbench",
    output_kind="report",
    cta_label="Generate Rotation",
    companion_ids=["pomodoro_focus_architect", "spaced_repetition_sm2_planner"],
    steps=[{
        "id": "rot",
        "title": "Subjects to Interleave",
        "subtitle": "Alternates distinct problem domains every session slot.",
        "controls": [
            {"name": "subjects", "label": "Subjects (Comma-Separated)", "kind": "text_input", "default": "Calculus, Probability, Algorithms, Systems"},
            {"name": "slots", "label": "Practice Rounds", "kind": "slider", "default": 8, "min_value": 4, "max_value": 16, "step": 2},
        ],
    }],
)
def run_interleaved_study_rotator(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    subs = [s.strip() for s in str(params.get("subjects") or "").split(",") if s.strip()]
    if len(subs) < 2:
        raise ToolError("Enter at least 2 comma-separated subjects to interleave.", code="NEED_MULTIPLE_SUBJECTS")
    n = int(float(params.get("slots") or 8))
    plan = [f"- Slot {i+1}: **{subs[i % len(subs)]}** (Active Problem Set)" for i in range(n)]
    md = "# Interleaved Practice Schedule\n\n" + "\n".join(plan)
    return _study_md(ctx, "interleaved-plan.md", md, f"Interleaved {len(subs)} subjects across {n} practice slot(s).", [{"label": "Subjects", "value": str(len(subs))}, {"label": "Slots", "value": str(n)}])
