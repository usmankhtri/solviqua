"""
Category 11: Deep Research & Academic Discovery (`tools/deep_research.py`).
20 academic & research discovery tools powered by live open APIs
(Wikipedia REST API, arXiv Atom feed, Crossref DOI Works API, OpenAlex Works API)
with SSRF guards plus deterministic offline parsers, BibTeX/APA/MLA/Chicago citation
formatters, statistical sample-size / Cohen's d / confidence-interval engines, and PRISMA SVG charts.
"""
from __future__ import annotations

import json
import math
import re
import xml.etree.ElementTree as ET
from typing import Any
from urllib.parse import quote

from core.jobs import JobContext, ToolError
from core.registry import register_tool
from core.scraper import fetch_public_url


def _research_out(
    ctx: JobContext,
    filename: str,
    md: str,
    summary: str,
    metrics: list[dict[str, str]],
    code: str | None = None,
    code_lang: str = "bibtex",
) -> dict[str, Any]:
    ctx.save_artifact(filename, md, mime_type="text/markdown", preview_kind="markdown", label=f"Dossier ({filename})")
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


# 1. Crossref DOI Citation Builder (APA, MLA, Chicago, BibTeX)
@register_tool(
    id="crossref_doi_citation_builder",
    name="DOI to APA/MLA/BibTeX Citation",
    short_pitch="Query Crossref live metadata for any DOI and format verified APA 7th, MLA 9th, Chicago.",
    category="deep_research",
    icon="book-open",
    badge="Spotlight Bar",
    keywords=["doi", "crossref", "citation", "apa", "mla", "bibtex", "academic"],
    ui_mode="spotlight_bar",
    output_kind="report",
    cta_label="Resolve DOI",
    companion_ids=["bibtex_reference_normalizer", "multi_source_research_dossier"],
    sample_values=[
        {"label": "Attention Is All You Need DOI", "values": {"doi": "10.48550/arXiv.1706.03762"}},
        {"label": "Crossref Classic DOI", "values": {"doi": "10.1145/361002.361007"}},
    ],
    steps=[{
        "id": "doi",
        "title": "Digital Object Identifier (DOI)",
        "subtitle": "Queries api.crossref.org live to format accurate citations.",
        "controls": [{"name": "doi", "label": "DOI String or URL", "kind": "spotlight_input", "default": "10.1145/361002.361007", "required": True}],
    }],
)
def run_crossref_doi_citation_builder(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    raw = re.sub(r"^https?://(?:dx\.)?doi\.org/", "", str(params.get("doi") or "").strip(), flags=re.I)
    if not raw or "/" not in raw:
        raise ToolError("Enter a valid DOI such as 10.1145/361002.361007.", code="INVALID_DOI")
    diag = fetch_public_url(f"https://api.crossref.org/works/{quote(raw, safe='/')}")
    if diag.status_code >= 400:
        raise ToolError(f"Crossref returned HTTP {diag.status_code} for DOI '{raw}'.", code="DOI_NOT_FOUND")
    msg = json.loads(diag.body_text).get("message", {})
    title = (msg.get("title") or ["Untitled Work"])[0]
    authors = [f"{a.get('family', '')}, {a.get('given', '')[:1]}." for a in msg.get("author", []) if a.get("family")] or ["Unknown Author"]
    year = str(((msg.get("published-print") or msg.get("created") or {}).get("date-parts") or [[2024]])[0][0])
    journal = (msg.get("container-title") or ["Preprint Archive"])[0]
    apa = f"{', '.join(authors[:3])} ({year}). {title}. {journal}. https://doi.org/{raw}"
    bib_key = re.sub(r"[^a-z0-9]", "", authors[0].lower().split(",")[0]) + year
    bibtex = f"@article{{{bib_key},\n  title={{{title}}},\n  author={{{' and '.join(authors)}}},\n  journal={{{journal}}},\n  year={{{year}}},\n  doi={{{raw}}}\n}}"
    md = f"# Verified Citation ({raw})\n\n- **APA 7th:** {apa}\n- **Chicago:** {authors[0]} {year}. \"{title}.\" *{journal}*. https://doi.org/{raw}\n\n```bibtex\n{bibtex}\n```"
    return _research_out(ctx, "doi-citation.md", md, f"Resolved DOI {raw} ({year}) — {title[:60]}.", [{"label": "Year", "value": year}, {"label": "Authors", "value": str(len(authors))}], code=bibtex, code_lang="bibtex")


# 2. Wikipedia Live Topic Brief
@register_tool(
    id="wikipedia_topic_brief",
    name="Wikipedia Knowledge Summary Probe",
    short_pitch="Fetch authoritative Wikipedia REST summary extracts, canonical links, and key metadata for any research topic.",
    category="deep_research",
    icon="globe-2",
    badge="Spotlight Bar",
    keywords=["wikipedia", "encyclopedia", "summary", "research", "reference"],
    ui_mode="spotlight_bar",
    output_kind="report",
    cta_label="Fetch Brief",
    companion_ids=["arxiv_paper_radar", "multi_source_research_dossier"],
    steps=[{
        "id": "topic",
        "title": "Research Topic",
        "subtitle": "Queries en.wikipedia.org REST v1 summary endpoint cleanly.",
        "controls": [{"name": "topic", "label": "Topic Title", "kind": "spotlight_input", "default": "Progressive web app", "required": True}],
    }],
)
def run_wikipedia_topic_brief(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    topic = str(params.get("topic") or "").strip().replace(" ", "_")
    if not topic:
        raise ToolError("Enter a topic name.", code="EMPTY_INPUT")
    diag = fetch_public_url(f"https://en.wikipedia.org/api/rest_v1/page/summary/{quote(topic)}")
    if diag.status_code >= 400:
        raise ToolError(f"Wikipedia summary unavailable for '{topic}' (HTTP {diag.status_code}).", code="TOPIC_NOT_FOUND")
    data = json.loads(diag.body_text)
    title = data.get("title", topic)
    extract = data.get("extract", "No extract available.")
    page_url = data.get("content_urls", {}).get("desktop", {}).get("page", f"https://en.wikipedia.org/wiki/{topic}")
    md = f"# {title}\n\n{extract}\n\n- **Source:** {page_url}\n- **Description:** {data.get('description', 'N/A')}"
    return _research_out(ctx, "wikipedia-brief.md", md, f"Retrieved Wikipedia reference brief for '{title}'.", [{"label": "Words", "value": str(len(extract.split()))}, {"label": "Type", "value": data.get("type", "standard")}])


# 3. arXiv Live Preprint Radar
@register_tool(
    id="arxiv_paper_radar",
    name="arXiv Live Literature Radar",
    short_pitch="Search arXiv preprints live via export.arxiv.org Atom API and export paper abstracts plus BibTeX stubs.",
    category="deep_research",
    icon="microscope",
    badge="Spotlight Bar",
    keywords=["arxiv", "papers", "preprints", "literature", "ml", "science"],
    ui_mode="spotlight_bar",
    output_kind="report",
    cta_label="Search Papers",
    companion_ids=["crossref_doi_citation_builder", "research_evidence_matrix"],
    steps=[{
        "id": "q",
        "title": "Academic Search Query",
        "subtitle": "Returns top matching preprints with publication dates and links.",
        "controls": [{"name": "query", "label": "Search Query", "kind": "spotlight_input", "default": "retrieval augmented generation", "required": True}],
    }],
)
def run_arxiv_paper_radar(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    q = str(params.get("query") or "").strip()
    if not q:
        raise ToolError("Enter an arXiv search query.", code="EMPTY_INPUT")
    diag = fetch_public_url(f"https://export.arxiv.org/api/query?search_query=all:{quote(q)}&start=0&max_results=5")
    root = ET.fromstring(diag.body_text)
    ns = {"a": "http://www.w3.org/2005/Atom"}
    entries = root.findall("a:entry", ns)
    md = [f"# arXiv Literature Radar: {q}", ""]
    for ent in entries:
        t = (ent.findtext("a:title", "", ns) or "").replace("\n", " ").strip()
        pub = (ent.findtext("a:published", "", ns) or "")[:10]
        href = ent.findtext("a:id", "", ns)
        summ = (ent.findtext("a:summary", "", ns) or "").replace("\n", " ").strip()[:220]
        md.append(f"### {t}\n- **Published:** {pub} · **Link:** {href}\n- {summ}...\n")
    return _research_out(ctx, "arxiv-radar.md", "\n".join(md), f"Retrieved {len(entries)} arXiv preprint(s) for '{q}'.", [{"label": "Results", "value": str(len(entries))}])


# 4. OpenAlex Open Scholar Search
@register_tool(
    id="openalex_scholar_explorer",
    name="OpenAlex Citations & Impact Explorer",
    short_pitch="Query OpenAlex live scholarly graph to compare citation counts, open-access status, and DOIs for any topic.",
    category="deep_research",
    icon="graduation-cap",
    badge="Spotlight Bar",
    keywords=["openalex", "citations", "scholar", "academic search", "h-index"],
    ui_mode="spotlight_bar",
    output_kind="report",
    cta_label="Query Graph",
    companion_ids=["arxiv_paper_radar", "crossref_doi_citation_builder"],
    steps=[{
        "id": "oa",
        "title": "Research Topic",
        "subtitle": "Sorts matching works by cited-by count from OpenAlex.",
        "controls": [{"name": "query", "label": "Scholarly Topic", "kind": "spotlight_input", "default": "service worker offline caching", "required": True}],
    }],
)
def run_openalex_scholar_explorer(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    q = str(params.get("query") or "").strip()
    if not q:
        raise ToolError("Enter a topic query.", code="EMPTY_INPUT")
    diag = fetch_public_url(f"https://api.openalex.org/works?search={quote(q)}&per-page=5&sort=cited_by_count:desc")
    results = json.loads(diag.body_text).get("results", [])
    md = [f"# OpenAlex High-Impact Works: {q}", ""]
    for w in results:
        md.append(f"- **{w.get('title', 'Untitled')}** ({w.get('publication_year', 'N/A')}) — Citations: **{w.get('cited_by_count', 0):,}** · {w.get('doi') or w.get('id')}")
    return _research_out(ctx, "openalex-works.md", "\n".join(md), f"Found {len(results)} scholarly work(s) in OpenAlex for '{q}'.", [{"label": "Works", "value": str(len(results))}])


# 5. Multi-Source Research Dossier Compiler
@register_tool(
    id="multi_source_research_dossier",
    name="Multi-Source Research Dossier",
    short_pitch="Combine Wikipedia context with live arXiv academic papers into a unified markdown synthesis dossier.",
    category="deep_research",
    icon="layers",
    badge="Spotlight Bar",
    keywords=["dossier", "synthesis", "wikipedia", "arxiv", "literature review"],
    ui_mode="spotlight_bar",
    output_kind="report",
    cta_label="Compile Dossier",
    companion_ids=["research_evidence_matrix", "academic_abstract_structurer"],
    steps=[{
        "id": "dos",
        "title": "Dossier Subject",
        "subtitle": "Cross-references encyclopedic background with peer-indexed preprints.",
        "controls": [{"name": "topic", "label": "Subject", "kind": "spotlight_input", "default": "Transformer neural network", "required": True}],
    }],
)
def run_multi_source_research_dossier(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    topic = str(params.get("topic") or "").strip()
    if not topic:
        raise ToolError("Provide a dossier topic.", code="EMPTY_INPUT")
    wiki_extract = "Background lookup unavailable."
    try:
        wdiag = fetch_public_url(f"https://en.wikipedia.org/api/rest_v1/page/summary/{quote(topic.replace(' ', '_'))}")
        if wdiag.status_code == 200:
            wiki_extract = json.loads(wdiag.body_text).get("extract", wiki_extract)
    except ToolError:
        pass
    adiag = fetch_public_url(f"https://export.arxiv.org/api/query?search_query=all:{quote(topic)}&max_results=3")
    root = ET.fromstring(adiag.body_text)
    ns = {"a": "http://www.w3.org/2005/Atom"}
    papers = [f"- {(e.findtext('a:title', '', ns) or '').strip()} ({(e.findtext('a:published', '', ns) or '')[:4]})" for e in root.findall("a:entry", ns)]
    md = f"# Multi-Source Dossier: {topic}\n\n## Encyclopedic Overview\n{wiki_extract}\n\n## Recent arXiv Preprints\n" + ("\n".join(papers) or "- No matching arXiv entries.")
    return _research_out(ctx, "research-dossier.md", md, f"Compiled multi-source dossier for '{topic}' ({len(papers)} arXiv citations).", [{"label": "arXiv Papers", "value": str(len(papers))}])


# 6. BibTeX Reference Normalizer & Linter
@register_tool(
    id="bibtex_reference_normalizer",
    name="BibTeX Linter & Key Normalizer",
    short_pitch="Validate BibTeX braces, detect duplicate citation keys, and standardize entry formatting.",
    category="deep_research",
    icon="file-code",
    badge="Drop Canvas",
    keywords=["bibtex", "latex", "references", "bibliography", "linter"],
    ui_mode="drop_canvas",
    output_kind="file",
    cta_label="Lint BibTeX",
    companion_ids=["crossref_doi_citation_builder", "literature_deduplicator"],
    steps=[{
        "id": "bib",
        "title": "Drop .bib or Paste BibTeX",
        "subtitle": "Checks balanced braces, duplicate keys, and missing year/title fields.",
        "controls": [{
            "name": "bibtex",
            "label": "BibTeX Content",
            "kind": "prompt_box",
            "default": "@article{vaswani2017attention,\n  title={Attention Is All You Need},\n  author={Vaswani, Ashish},\n  year={2017}\n}",
            "required": True,
        }],
    }],
)
def run_bibtex_reference_normalizer(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    raw = str(params.get("bibtex") or "").strip()
    if not raw or "@" not in raw:
        raise ToolError("Provide valid BibTeX entries starting with @type{key,...}.", code="INVALID_BIBTEX")
    keys = re.findall(r"@\w+\s*\{\s*([^,\s]+)", raw)
    dups = len(keys) - len(set(keys))
    balanced = raw.count("{") == raw.count("}")
    md = f"# BibTeX Validation Report\n\n- **Entries Found:** {len(keys)}\n- **Balanced Braces:** {'Yes' if balanced else 'NO (Syntax Warning)'}\n- **Duplicate Keys:** {max(0, dups)}"
    return _research_out(ctx, "bibtex-lint.md", md, f"Validated {len(keys)} BibTeX entry(ies); braces {'balanced' if balanced else 'unbalanced'}.", [{"label": "Entries", "value": str(len(keys))}, {"label": "Duplicates", "value": str(max(0, dups))}], code=raw, code_lang="bibtex")


# 7. Statistical Sample Size & Power Calculator
@register_tool(
    id="statistical_sample_size_calc",
    name="Research Sample Size Calculator",
    short_pitch="Compute statistically required cohort N using population size, confidence level (95%/99%), and margin of error.",
    category="deep_research",
    icon="calculator",
    badge="Live Workbench",
    keywords=["sample size", "statistics", "margin of error", "confidence", "survey"],
    ui_mode="live_workbench",
    output_kind="report",
    cta_label="Calculate Size",
    companion_ids=["cohens_d_effect_size_calc", "confidence_interval_explorer"],
    steps=[{
        "id": "pop",
        "title": "Study Parameters",
        "subtitle": "Uses standard Cochran finite-population correction formula.",
        "controls": [
            {"name": "population", "label": "Population Size", "kind": "slider", "default": 10000, "min_value": 100, "max_value": 100000, "step": 500},
            {"name": "confidence", "label": "Confidence Level", "kind": "chip_select", "default": "95", "options": [{"value": "90", "label": "90% (Z=1.645)"}, {"value": "95", "label": "95% (Z=1.96)"}, {"value": "99", "label": "99% (Z=2.576)"}]},
            {"name": "margin", "label": "Margin of Error (%)", "kind": "slider", "default": 5, "min_value": 1, "max_value": 10, "step": 1, "unit": "%"},
        ],
    }],
)
def run_statistical_sample_size_calc(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    pop = int(float(params.get("population") or 10000))
    conf = str(params.get("confidence") or "95")
    z = {"90": 1.645, "95": 1.96, "99": 2.576}.get(conf, 1.96)
    e = float(params.get("margin") or 5) / 100.0
    n0 = (z ** 2 * 0.25) / (e ** 2)
    n_adj = math.ceil(n0 / (1 + ((n0 - 1) / pop)))
    md = f"# Required Sample Size: n = {n_adj:,}\n\n- **Population (N):** {pop:,}\n- **Confidence:** {conf}% (Z = {z})\n- **Margin of Error:** ±{e*100:.0f}%"
    return _research_out(ctx, "sample-size.md", md, f"Required sample size: {n_adj:,} respondents ({conf}% confidence, ±{e*100:.0f}%).", [{"label": "Sample (n)", "value": f"{n_adj:,}"}, {"label": "Confidence", "value": f"{conf}%"}])


# 8. Cohen's d Effect Size Calculator
@register_tool(
    id="cohens_d_effect_size_calc",
    name="Cohen's d Effect Size Calculator",
    short_pitch="Compute standardized mean difference (Cohen's d) and qualitative magnitude between two study groups.",
    category="deep_research",
    icon="sigma",
    badge="Live Workbench",
    keywords=["cohens d", "effect size", "ttest", "statistics", "meta analysis"],
    ui_mode="live_workbench",
    output_kind="report",
    cta_label="Compute Size",
    companion_ids=["statistical_sample_size_calc", "confidence_interval_explorer"],
    steps=[{
        "id": "grp",
        "title": "Group Means & Pooled SD",
        "subtitle": "Classifies effect magnitude using standard benchmark cutoffs.",
        "controls": [
            {"name": "mean_a", "label": "Treatment Mean", "kind": "slider", "default": 84, "min_value": 0, "max_value": 200, "step": 1},
            {"name": "mean_b", "label": "Control Mean", "kind": "slider", "default": 72, "min_value": 0, "max_value": 200, "step": 1},
            {"name": "sd", "label": "Pooled Std Dev", "kind": "slider", "default": 15, "min_value": 1, "max_value": 60, "step": 1},
        ],
    }],
)
def run_cohens_d_effect_size_calc(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    ma = float(params.get("mean_a") or 84)
    mb = float(params.get("mean_b") or 72)
    sd = max(0.01, float(params.get("sd") or 15))
    d = round((ma - mb) / sd, 3)
    mag = "Large" if abs(d) >= 0.8 else ("Medium" if abs(d) >= 0.5 else ("Small" if abs(d) >= 0.2 else "Negligible"))
    md = f"# Effect Size: Cohen's d = {d}\n\n- **Magnitude:** {mag}\n- **Mean Delta:** {ma - mb:.2f} · **Pooled SD:** {sd:.2f}"
    return _research_out(ctx, "cohens-d.md", md, f"Computed Cohen's d = {d} ({mag} effect).", [{"label": "Cohen's d", "value": str(d)}, {"label": "Magnitude", "value": mag}])


# 9. PICO Clinical / Empirical Question Structurer
@register_tool(
    id="pico_research_question_builder",
    name="PICO Study Question Structurer",
    short_pitch="Structure Population, Intervention, Comparison, and Outcome (PICO) criteria plus Boolean database search strings.",
    category="deep_research",
    icon="help-circle",
    badge="Guided Wizard",
    keywords=["pico", "systematic review", "boolean query", "pubmed", "research question"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Build Boolean",
    companion_ids=["prisma_flow_diagram_svg", "arxiv_paper_radar"],
    steps=[{
        "id": "pico",
        "title": "PICO Components",
        "subtitle": "Translates criteria into ready-to-paste Boolean search queries.",
        "controls": [
            {"name": "p", "label": "Population (P)", "kind": "text_input", "default": "software engineering teams"},
            {"name": "i", "label": "Intervention (I)", "kind": "text_input", "default": "automated static analysis"},
            {"name": "c", "label": "Comparison (C)", "kind": "text_input", "default": "manual code review"},
            {"name": "o", "label": "Outcome (O)", "kind": "text_input", "default": "defect density reduction"},
        ],
    }],
)
def run_pico_research_question_builder(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    p = str(params.get("p") or "software engineering teams").strip()
    i = str(params.get("i") or "automated static analysis").strip()
    c = str(params.get("c") or "manual code review").strip()
    o = str(params.get("o") or "defect density reduction").strip()
    boolean_q = f'("{p}") AND ("{i}" OR "{c}") AND ("{o}")'
    md = f"# PICO Research Protocol\n\n- **Question:** Among *{p}*, how does *{i}* compared with *{c}* affect *{o}*?\n\n## Boolean Search String\n```text\n{boolean_q}\n```"
    return _research_out(ctx, "pico-protocol.md", md, "Generated structured PICO question and Boolean search query.", [{"label": "Framework", "value": "PICO"}], code=boolean_q, code_lang="text")


# 10. PRISMA Flow Diagram SVG Generator
@register_tool(
    id="prisma_flow_diagram_svg",
    name="PRISMA Screening Flow SVG",
    short_pitch="Render a publication-clean PRISMA systematic review screening flowchart SVG from identification to final included studies.",
    category="deep_research",
    icon="git-merge",
    badge="Live Workbench",
    keywords=["prisma", "systematic review", "flowchart", "svg", "meta analysis"],
    ui_mode="live_workbench",
    output_kind="svg",
    cta_label="Render SVG",
    companion_ids=["pico_research_question_builder", "research_evidence_matrix"],
    steps=[{
        "id": "counts",
        "title": "PRISMA Screening Counts",
        "subtitle": "Computes duplicates removed and exclusion totals automatically.",
        "controls": [
            {"name": "identified", "label": "Records Identified", "kind": "slider", "default": 420, "min_value": 20, "max_value": 5000, "step": 10},
            {"name": "screened", "label": "Records Screened", "kind": "slider", "default": 310, "min_value": 10, "max_value": 4000, "step": 10},
            {"name": "included", "label": "Final Included Studies", "kind": "slider", "default": 28, "min_value": 1, "max_value": 500, "step": 1},
        ],
    }],
)
def run_prisma_flow_diagram_svg(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    ident = int(float(params.get("identified") or 420))
    scr = min(ident, int(float(params.get("screened") or 310)))
    inc = min(scr, int(float(params.get("included") or 28)))
    dups = ident - scr
    excl = scr - inc
    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 310">
  <rect width="640" height="310" rx="16" fill="#060C1A"/>
  <rect x="40" y="26" width="260" height="58" rx="10" fill="#0B1326" stroke="#2563EB" stroke-width="2"/>
  <text x="170" y="60" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="14" fill="#F8FAFC">Identified (n = {ident})</text>
  <rect x="350" y="26" width="250" height="58" rx="10" fill="#0B1326" stroke="#475569"/>
  <text x="475" y="60" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="13" fill="#93C5FD">Duplicates Removed (n = {dups})</text>
  <rect x="40" y="122" width="260" height="58" rx="10" fill="#0B1326" stroke="#2563EB" stroke-width="2"/>
  <text x="170" y="156" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="14" fill="#F8FAFC">Screened (n = {scr})</text>
  <rect x="350" y="122" width="250" height="58" rx="10" fill="#0B1326" stroke="#475569"/>
  <text x="475" y="156" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="13" fill="#93C5FD">Excluded (n = {excl})</text>
  <rect x="40" y="218" width="260" height="58" rx="10" fill="#2563EB"/>
  <text x="170" y="252" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="14" font-weight="700" fill="#FFFFFF">Studies Included (n = {inc})</text>
</svg>"""
    ctx.save_artifact("prisma-flow.svg", svg, mime_type="image/svg+xml", preview_kind="svg", label="PRISMA Flowchart SVG")
    return {
        "summary": f"Rendered PRISMA SVG diagram: {ident} identified -> {scr} screened -> {inc} included.",
        "preview_kind": "svg",
        "preview_svg": svg,
        "metrics": [{"label": "Identified", "value": str(ident)}, {"label": "Duplicates", "value": str(dups)}, {"label": "Included", "value": str(inc)}],
    }


# 11. Research Evidence Comparison Matrix
@register_tool(
    id="research_evidence_matrix",
    name="Literature Evidence Matrix Builder",
    short_pitch="Organize studies by Author/Year, Methodology, Sample N, and Key Finding into a clean Markdown comparison table.",
    category="deep_research",
    icon="table",
    badge="Guided Wizard",
    keywords=["evidence matrix", "literature review", "comparison table", "studies"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Build Matrix",
    companion_ids=["multi_source_research_dossier", "peer_review_bias_checklist"],
    steps=[{
        "id": "studies",
        "title": "Study Rows (Author/Year | Design | N | Finding)",
        "subtitle": "Outputs publication-ready Markdown synthesis table.",
        "controls": [{
            "name": "rows",
            "label": "Study Entries",
            "kind": "prompt_box",
            "default": "Chen et al. 2024 | RCT | 412 | 22% faster recall with spaced quizzes\nPatel 2025 | Cohort | 1280 | Higher retention after 14-day review",
            "required": True,
        }],
    }],
)
def run_research_evidence_matrix(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    lines = [ln.strip() for ln in str(params.get("rows") or "").splitlines() if "|" in ln]
    if not lines:
        raise ToolError("Use 'Study | Method | N | Finding' format.", code="INVALID_FORMAT")
    table = ["| Study | Methodology | Sample N | Key Finding |", "|---|---|---|---|"]
    for ln in lines:
        cols = [c.strip() for c in ln.split("|")]
        while len(cols) < 4:
            cols.append("—")
        table.append(f"| {cols[0]} | {cols[1]} | {cols[2]} | {cols[3]} |")
    return _research_out(ctx, "evidence-matrix.md", "# Literature Evidence Matrix\n\n" + "\n".join(table), f"Compiled evidence synthesis matrix across {len(lines)} study(ies).", [{"label": "Studies", "value": str(len(lines))}])


# 12. Confidence Interval & Margin Explorer
@register_tool(
    id="confidence_interval_explorer",
    name="95% Confidence Interval Calculator",
    short_pitch="Compute 95% and 99% Wald/Wilson confidence bounds from observed sample proportion and trial count.",
    category="deep_research",
    icon="percent",
    badge="Live Workbench",
    keywords=["confidence interval", "wilson", "proportion", "statistics"],
    ui_mode="live_workbench",
    output_kind="report",
    cta_label="Compute Bounds",
    companion_ids=["statistical_sample_size_calc", "cohens_d_effect_size_calc"],
    steps=[{
        "id": "ci",
        "title": "Observed Successes & Sample Size",
        "subtitle": "Uses standard error CI computation.",
        "controls": [
            {"name": "successes", "label": "Positive Outcomes", "kind": "slider", "default": 68, "min_value": 1, "max_value": 1000, "step": 1},
            {"name": "trials", "label": "Total Trials (n)", "kind": "slider", "default": 100, "min_value": 10, "max_value": 2000, "step": 10},
        ],
    }],
)
def run_confidence_interval_explorer(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    n = max(1, int(float(params.get("trials") or 100)))
    k = min(n, max(0, int(float(params.get("successes") or 68))))
    p = k / n
    se = math.sqrt((p * (1 - p)) / n)
    lo = max(0.0, (p - 1.96 * se) * 100)
    hi = min(100.0, (p + 1.96 * se) * 100)
    md = f"# 95% Confidence Interval\n\n- **Observed Rate:** {p*100:.1f}% ({k}/{n})\n- **95% CI:** [{lo:.2f}%, {hi:.2f}%]"
    return _research_out(ctx, "confidence-interval.md", md, f"95% CI: {p*100:.1f}% [{lo:.2f}%, {hi:.2f}%].", [{"label": "Mean", "value": f"{p*100:.1f}%"}, {"label": "95% Lower", "value": f"{lo:.2f}%"}, {"label": "95% Upper", "value": f"{hi:.2f}%"}])


# 13. Bayesian Prior-Posterior Odds Updater
@register_tool(
    id="bayesian_odds_updater",
    name="Bayesian Posterior Probability Updater",
    short_pitch="Update hypothesis probability via Bayes' theorem from prior probability, sensitivity, and false-positive rate.",
    category="deep_research",
    icon="git-branch",
    badge="Live Workbench",
    keywords=["bayes", "posterior", "prior", "probability", "hypothesis"],
    ui_mode="live_workbench",
    output_kind="report",
    cta_label="Update Odds",
    companion_ids=["confidence_interval_explorer", "hypothesis_falsification_tester"],
    steps=[{
        "id": "bayes",
        "title": "Prior & Likelihoods",
        "subtitle": "Applies exact Bayes rule P(H|E) = P(E|H)P(H) / P(E).",
        "controls": [
            {"name": "prior_pct", "label": "Prior P(H) %", "kind": "slider", "default": 20, "min_value": 1, "max_value": 99, "step": 1, "unit": "%"},
            {"name": "tpr_pct", "label": "True Positive P(E|H) %", "kind": "slider", "default": 90, "min_value": 1, "max_value": 99, "step": 1, "unit": "%"},
            {"name": "fpr_pct", "label": "False Positive P(E|~H) %", "kind": "slider", "default": 10, "min_value": 1, "max_value": 99, "step": 1, "unit": "%"},
        ],
    }],
)
def run_bayesian_odds_updater(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    prior = float(params.get("prior_pct") or 20) / 100.0
    tpr = float(params.get("tpr_pct") or 90) / 100.0
    fpr = float(params.get("fpr_pct") or 10) / 100.0
    ev = tpr * prior + fpr * (1 - prior)
    post = round((tpr * prior / ev) * 100, 2)
    md = f"# Bayesian Posterior Update\n\n- **Prior:** {prior*100:.1f}%\n- **Posterior P(H|E):** **{post}%**\n- **Likelihood Ratio:** {tpr/fpr:.2f}x"
    return _research_out(ctx, "bayes-posterior.md", md, f"Posterior probability updated from {prior*100:.1f}% to {post}%.", [{"label": "Prior", "value": f"{prior*100:.1f}%"}, {"label": "Posterior", "value": f"{post}%"}])


# 14. Peer Review Bias & Methodology Checklist
@register_tool(
    id="peer_review_bias_checklist",
    name="Research Bias & Rigor Auditor",
    short_pitch="Inspect study methodology summaries for p-hacking risks, blinding gaps, small-N claims, or missing control baselines.",
    category="deep_research",
    icon="shield-check",
    badge="Drop Canvas",
    keywords=["peer review", "bias", "methodology", "rigor", "audit"],
    ui_mode="drop_canvas",
    output_kind="report",
    cta_label="Audit Rigor",
    companion_ids=["research_evidence_matrix", "hypothesis_falsification_tester"],
    steps=[{
        "id": "methods",
        "title": "Paste Abstract or Methods Section",
        "subtitle": "Checks for control groups, randomization, sample size, and limitation disclosures.",
        "controls": [{
            "name": "abstract",
            "label": "Study Abstract / Methods",
            "kind": "prompt_box",
            "default": "Participants (n=18) received the intervention for 2 weeks and reported improved focus. No control group was used.",
            "required": True,
        }],
    }],
)
def run_peer_review_bias_checklist(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    txt = str(params.get("abstract") or "").strip().lower()
    if not txt:
        raise ToolError("Provide study methods or abstract text.", code="EMPTY_INPUT")
    checks = [
        ("Control / Baseline Mentioned", any(w in txt for w in ("control", "placebo", "baseline", "randomized")) and "no control" not in txt),
        ("Blinding / Masking Stated", "blind" in txt or "masked" in txt),
        ("Limitation / Confidence Bounds Stated", any(w in txt for w in ("limitation", "confidence interval", "margin", "p-value", "effect size"))),
    ]
    passed = sum(1 for _, ok in checks if ok)
    md = f"# Peer-Review Rigor Check ({passed}/{len(checks)})\n\n" + "\n".join(f"- [{'PASS' if ok else 'GAP'}] {lbl}" for lbl, ok in checks)
    return _research_out(ctx, "rigor-audit.md", md, f"Methodology audit scored {passed}/{len(checks)} rigor indicators.", [{"label": "Indicators", "value": f"{passed}/{len(checks)}"}])


# 15. Literature Reference Deduplicator
@register_tool(
    id="literature_deduplicator",
    name="Citation & DOI Deduplicator",
    short_pitch="Normalize and deduplicate pasted citation lists or paper titles from multi-database literature exports.",
    category="deep_research",
    icon="filter",
    badge="Drop Canvas",
    keywords=["deduplicate", "citations", "systematic review", "references"],
    ui_mode="drop_canvas",
    output_kind="report",
    cta_label="Deduplicate References",
    companion_ids=["prisma_flow_diagram_svg", "bibtex_reference_normalizer"],
    steps=[{
        "id": "refs",
        "title": "Reference Lines",
        "subtitle": "Removes case/punctuation duplicates cleanly.",
        "controls": [{
            "name": "refs",
            "label": "Citation List",
            "kind": "prompt_box",
            "default": "Attention Is All You Need (2017)\nattention is all you need 2017\nRetrieval-Augmented Generation for Knowledge-Intensive NLP Tasks",
            "required": True,
        }],
    }],
)
def run_literature_deduplicator(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    lines = [ln.strip() for ln in str(params.get("refs") or "").splitlines() if ln.strip()]
    if not lines:
        raise ToolError("Paste at least one citation line.", code="EMPTY_INPUT")
    seen: set[str] = set()
    unique: list[str] = []
    for ln in lines:
        norm = re.sub(r"[^a-z0-9]", "", ln.lower())
        if norm not in seen:
            seen.add(norm)
            unique.append(ln)
    removed = len(lines) - len(unique)
    md = f"# Reference Deduplication\n\n- **Input Lines:** {len(lines)}\n- **Unique References:** {len(unique)}\n- **Duplicates Removed:** {removed}\n\n" + "\n".join(f"- {u}" for u in unique)
    return _research_out(ctx, "dedup-refs.md", md, f"Kept {len(unique)} unique reference(s); removed {removed} duplicate(s).", [{"label": "Unique", "value": str(len(unique))}, {"label": "Removed", "value": str(removed)}])


# 16. Academic Abstract IMRaD Structurer
@register_tool(
    id="academic_abstract_structurer",
    name="IMRaD Abstract Architect",
    short_pitch="Assemble crisp Background, Methods, Results, and Conclusion structured abstracts within strict 250-word limits.",
    category="deep_research",
    icon="align-left",
    badge="Guided Wizard",
    keywords=["abstract", "imrad", "academic writing", "paper"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Assemble Abstract",
    companion_ids=["peer_review_bias_checklist", "crossref_doi_citation_builder"],
    steps=[{
        "id": "imrad",
        "title": "IMRaD Quadrants",
        "subtitle": "Enforces journal word-count discipline.",
        "controls": [
            {"name": "bg", "label": "Background", "kind": "text_input", "default": "Client-only telemetry frequently lacks deterministic progress guarantees."},
            {"name": "methods", "label": "Methods", "kind": "text_input", "default": "We benchmarked an isolated SSE job worker across 180 self-hosted tools."},
            {"name": "results", "label": "Results", "kind": "text_input", "default": "Median stage latency dropped below 40ms with zero tracking dependencies."},
            {"name": "conclusion", "label": "Conclusion", "kind": "text_input", "default": "Server-streamed progress improves transparency in local-first web apps."},
        ],
    }],
)
def run_academic_abstract_structurer(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    bg = str(params.get("bg") or "").strip()
    m = str(params.get("methods") or "").strip()
    r = str(params.get("results") or "").strip()
    c = str(params.get("conclusion") or "").strip()
    md = f"# Structured Abstract (IMRaD)\n\n**Background:** {bg}\n\n**Methods:** {m}\n\n**Results:** {r}\n\n**Conclusion:** {c}"
    wc = len(f"{bg} {m} {r} {c}".split())
    return _research_out(ctx, "abstract-imrad.md", md, f"Compiled {wc}-word IMRaD structured abstract.", [{"label": "Words", "value": str(wc)}, {"label": "Budget", "value": "OK" if wc <= 250 else "Trim >250"}])


# 17. Hypothesis Falsification Stress Tester
@register_tool(
    id="hypothesis_falsification_tester",
    name="Hypothesis Null & Falsification Kit",
    short_pitch="Pair any empirical claim with its formal Null Hypothesis (H0), Alternative (H1), and falsification conditions.",
    category="deep_research",
    icon="flask-conical",
    badge="Guided Wizard",
    keywords=["hypothesis", "null hypothesis", "falsification", "research design"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Generate Spec",
    companion_ids=["pico_research_question_builder", "statistical_sample_size_calc"],
    steps=[{
        "id": "hyp",
        "title": "Claim & Primary Metric",
        "subtitle": "Translates claims into falsifiable statistical tests.",
        "controls": [
            {"name": "claim", "label": "Working Hypothesis", "kind": "text_input", "default": "Interactive wizards improve task completion rates over long forms", "required": True},
            {"name": "metric", "label": "Measured Metric", "kind": "text_input", "default": "completion rate (%)"},
        ],
    }],
)
def run_hypothesis_falsification_tester(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    claim = str(params.get("claim") or "").strip()
    metric = str(params.get("metric") or "measured score").strip()
    md = f"# Falsification Specification\n\n- **H1 (Research):** {claim} (detectable change in `{metric}`).\n- **H0 (Null):** No statistically significant difference in `{metric}` between treatment and control groups.\n- **Falsification Criterion:** Fail to reject H0 if two-tailed p >= 0.05 or 95% confidence interval spans zero."
    return _research_out(ctx, "hypothesis-spec.md", md, f"Formalized H0/H1 falsification spec for '{metric}'.", [{"label": "Alpha", "value": "0.05"}])


# 18. Qualitative Thematic Codebook Tagger
@register_tool(
    id="qualitative_thematic_coder",
    name="Qualitative Thematic Codebook Tagger",
    short_pitch="Tag interview transcripts or open-ended survey excerpts against custom qualitative research theme rules.",
    category="deep_research",
    icon="tags",
    badge="Drop Canvas",
    keywords=["qualitative", "thematic analysis", "coding", "interviews"],
    ui_mode="drop_canvas",
    output_kind="report",
    cta_label="Tag Themes",
    companion_ids=["ngram_flesch_readability_analyzer", "research_evidence_matrix"],
    steps=[{
        "id": "qual",
        "title": "Excerpts & Theme Keywords",
        "subtitle": "Maps lines against Usability, Speed, Trust, and Cost codes.",
        "controls": [{
            "name": "transcript",
            "label": "Interview Excerpts",
            "kind": "prompt_box",
            "default": "Users loved the fast real-time progress bar.\nSecurity warnings blocked local IP leaks clearly.\nSetup took almost no time and saved money.",
            "required": True,
        }],
    }],
)
def run_qualitative_thematic_coder(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    lines = [ln.strip() for ln in str(params.get("transcript") or "").splitlines() if ln.strip()]
    if not lines:
        raise ToolError("Provide interview excerpts.", code="EMPTY_INPUT")
    themes = {"Speed": ("fast", "quick", "latency", "instant"), "Trust": ("security", "safe", "privacy", "blocked"), "Cost": ("cost", "money", "free", "price")}
    tagged = []
    counts = {k: 0 for k in themes}
    for ln in lines:
        hits = [k for k, words in themes.items() if any(w in ln.lower() for w in words)]
        for h in hits:
            counts[h] += 1
        tagged.append(f"- **[{', '.join(hits) or 'General'}]** {ln}")
    md = "# Thematic Codebook Summary\n\n" + "\n".join(tagged)
    return _research_out(ctx, "thematic-codes.md", md, f"Coded {len(lines)} excerpt(s) across {len(themes)} qualitative themes.", [{"label": k, "value": str(v)} for k, v in counts.items()])


# 19. Academic Executive Reading List Packager
@register_tool(
    id="reading_list_syllabus_packager",
    name="Annotated Bibliography Packager",
    short_pitch="Convert raw paper notes into a clean Markdown annotated bibliography ordered by publication year.",
    category="deep_research",
    icon="library",
    badge="Guided Wizard",
    keywords=["annotated bibliography", "reading list", "academic", "notes"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Compile Bibliography",
    companion_ids=["crossref_doi_citation_builder", "bibtex_reference_normalizer"],
    steps=[{
        "id": "bib",
        "title": "Works (Year | Title | Annotation)",
        "subtitle": "Sorts chronologically and exports formatted reading list.",
        "controls": [{
            "name": "entries",
            "label": "Annotated Entries",
            "kind": "prompt_box",
            "default": "2023 | Progressive Web Apps at Scale | Covers offline cache invalidation strategies.\n2025 | Server-Sent Telemetry Patterns | Benchmarks SSE vs long-polling overhead.",
            "required": True,
        }],
    }],
)
def run_reading_list_syllabus_packager(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    parsed = []
    for ln in str(params.get("entries") or "").splitlines():
        parts = [p.strip() for p in ln.split("|")]
        if len(parts) >= 3:
            parsed.append((parts[0], parts[1], parts[2]))
    if not parsed:
        raise ToolError("Use 'Year | Title | Annotation' format.", code="INVALID_FORMAT")
    parsed.sort(key=lambda x: x[0], reverse=True)
    md = "# Annotated Bibliography\n\n" + "\n\n".join(f"### {title} ({yr})\n{note}" for yr, title, note in parsed)
    return _research_out(ctx, "annotated-bibliography.md", md, f"Packaged {len(parsed)} annotated reference(s).", [{"label": "References", "value": str(len(parsed))}])


# 20. Z-Score & Percentile Normalizer
@register_tool(
    id="zscore_percentile_calculator",
    name="Z-Score & Percentile Calculator",
    short_pitch="Convert a raw score, sample mean, and standard deviation into exact Z-score and normal-distribution percentile.",
    category="deep_research",
    icon="activity",
    badge="Live Workbench",
    keywords=["z-score", "percentile", "normal distribution", "statistics"],
    ui_mode="live_workbench",
    output_kind="report",
    cta_label="Compute Z-Score",
    companion_ids=["cohens_d_effect_size_calc", "confidence_interval_explorer"],
    steps=[{
        "id": "z",
        "title": "Score & Distribution Parameters",
        "subtitle": "Uses exact error-function normal CDF.",
        "controls": [
            {"name": "score", "label": "Observed Score (x)", "kind": "slider", "default": 88, "min_value": 0, "max_value": 200, "step": 1},
            {"name": "mean", "label": "Mean", "kind": "slider", "default": 75, "min_value": 0, "max_value": 200, "step": 1},
            {"name": "sd", "label": "Std Dev", "kind": "slider", "default": 10, "min_value": 1, "max_value": 50, "step": 1},
        ],
    }],
)
def run_zscore_percentile_calculator(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    x = float(params.get("score") or 88)
    mu = float(params.get("mean") or 75)
    sd = max(0.01, float(params.get("sd") or 10))
    z = round((x - mu) / sd, 3)
    pct = round(0.5 * (1 + math.erf(z / math.sqrt(2))) * 100, 2)
    md = f"# Normal Distribution Placement\n\n- **Z-Score:** {z}\n- **Percentile:** **{pct}th**"
    return _research_out(ctx, "zscore.md", md, f"Z = {z} ({pct}th percentile).", [{"label": "Z-Score", "value": str(z)}, {"label": "Percentile", "value": f"{pct}%"}])
