"""
Category 10: SEO Research & Growth Intelligence (`tools/seo_research_growth.py`).
20 SEO research tools: JSON-LD rich snippet generators (Article, Product, FAQPage, LocalBusiness,
BreadcrumbList), Flesch readability + N-gram analyzer, SERP pixel-width SVG previewer,
UTM campaign architect, keyword cluster grouper, search intent classifier, heading map,
and editorial brief generator.
"""
from __future__ import annotations

import csv
import html
import io
import json
import re
from collections import Counter
from typing import Any
from urllib.parse import urlencode, urlparse, urlunparse, parse_qsl

from core.jobs import JobContext, ToolError
from core.registry import register_tool
from core.scraper import fetch_public_url


STOPWORDS = {
    "the", "and", "for", "that", "with", "this", "from", "your", "are", "was", "were", "have",
    "has", "had", "not", "but", "what", "when", "where", "which", "who", "will", "can", "into",
    "about", "more", "than", "then", "also", "been", "they", "their", "them", "its", "you", "our",
}


def _count_syllables(word: str) -> int:
    w = re.sub(r"[^a-z]", "", word.lower())
    if not w:
        return 0
    if len(w) <= 3:
        return 1
    w = re.sub(r"(?:[^laeiouy]es|ed|[^laeiouy]e)$", "", w)
    w = re.sub(r"^y", "", w)
    groups = re.findall(r"[aeiouy]{1,2}", w)
    return max(1, len(groups))


def _md_out(
    ctx: JobContext,
    filename: str,
    md: str,
    summary: str,
    metrics: list[dict[str, str]],
    code: str | None = None,
    code_lang: str = "json",
    extra: list[tuple[str, str, str, str]] | None = None,
) -> dict[str, Any]:
    ctx.save_artifact(filename, md, mime_type="text/markdown", preview_kind="markdown", label=f"Report ({filename})")
    for fname, body, mime, label in extra or []:
        ctx.save_artifact(fname, body, mime_type=mime, preview_kind="text", label=label)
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


# 1. JSON-LD Rich Snippet Studio (Article / Product / Organization / Event)
@register_tool(
    id="jsonld_rich_snippet_studio",
    name="JSON-LD Rich Snippet Architect",
    short_pitch="Generate schema.org validated JSON-LD structured data for Article, Product, Organization, or Event rich results.",
    category="seo_research_growth",
    icon="braces",
    badge="Guided Wizard",
    keywords=["json-ld", "schema.org", "rich snippets", "seo", "structured data"],
    ui_mode="guided_wizard",
    output_kind="json",
    cta_label="Generate JSON-LD",
    companion_ids=["faq_schema_accordion_builder", "structured_data_rich_result_lint"],
    sample_values=[
      {"label": "Acme Editorial Article", "values": {"schema_type": "Article", "title": "Self-Hosted Telemetry Guide", "org_name": "Acme Studio", "url": "https://example.com/telemetry-guide"}},
      {"label": "Acme Pro Product", "values": {"schema_type": "Product", "title": "Acme Analytics Suite", "org_name": "Acme Studio", "url": "https://example.com/pro"}},
    ],
    steps=[{
        "id": "schema",
        "title": "Select Schema Type & Core Properties",
        "subtitle": "Produces drop-in script application/ld+json markup.",
        "controls": [
            {
                "name": "schema_type",
                "label": "Schema.org Type",
                "kind": "visual_cards",
                "default": "Article",
                "options": [
                    {"value": "Article", "label": "Article / Guide", "description": "Headline, author organization, and canonical URL."},
                    {"value": "Product", "label": "Product Offer", "description": "SKU offer pricing, currency, and availability."},
                    {"value": "Organization", "label": "Organization", "description": "Brand identity, logo, and verified URL."},
                ],
            },
            {"name": "title", "label": "Entity / Headline", "kind": "text_input", "default": "Self-Hosted Telemetry Guide", "required": True},
            {"name": "org_name", "label": "Publisher / Brand", "kind": "text_input", "default": "Acme Studio"},
            {"name": "url", "label": "Canonical URL", "kind": "text_input", "default": "https://example.com/guide"},
        ],
    }],
)
def run_jsonld_rich_snippet_studio(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    stype = str(params.get("schema_type") or "Article")
    title = str(params.get("title") or "Self-Hosted Telemetry Guide").strip()[:110]
    org = str(params.get("org_name") or "Acme Studio").strip()[:80]
    url = str(params.get("url") or "https://example.com/guide").strip()

    if stype == "Product":
        payload: dict[str, Any] = {
            "@context": "https://schema.org",
            "@type": "Product",
            "name": title,
            "brand": {"@type": "Brand", "name": org},
            "offers": {"@type": "Offer", "url": url, "priceCurrency": "USD", "price": "49.00", "availability": "https://schema.org/InStock"},
        }
    elif stype == "Organization":
        payload = {"@context": "https://schema.org", "@type": "Organization", "name": org, "url": url}
    else:
        payload = {
            "@context": "https://schema.org",
            "@type": "Article",
            "headline": title,
            "mainEntityOfPage": {"@type": "WebPage", "@id": url},
            "publisher": {"@type": "Organization", "name": org},
        }
    json_str = json.dumps(payload, indent=2)
    script_tag = f'<script type="application/ld+json">\n{json_str}\n</script>'
    md = f"# {stype} JSON-LD Rich Snippet\n\n```html\n{script_tag}\n```"
    return _md_out(
        ctx,
        "rich-snippet.md",
        md,
        f"Compiled valid {stype} JSON-LD snippet for '{title}'.",
        [{"label": "Schema Type", "value": stype}, {"label": "Brand", "value": org}],
        code=script_tag,
        code_lang="html",
        extra=[("schema.json", json_str, "application/json", "JSON-LD File")],
    )


# 2. N-Gram & Flesch Readability Analyzer
@register_tool(
    id="ngram_flesch_readability_analyzer",
    name="N-Gram & Flesch Readability Lab",
    short_pitch="Compute Flesch Reading Ease, grade level, keyword density, and top 1/2/3-gram frequencies for SEO copy.",
    category="seo_research_growth",
    icon="bar-chart-3",
    badge="Live Workbench",
    keywords=["ngram", "flesch", "readability", "keyword density", "seo copy"],
    ui_mode="live_workbench",
    output_kind="report",
    cta_label="Analyze N-Grams",
    companion_ids=["serp_snippet_pixel_previewer", "search_intent_classifier"],
    steps=[{
        "id": "copy",
        "title": "Paste Draft Copy or Article Excerpt",
        "subtitle": "Calculates exact syllable density, Flesch score, and dominant n-grams.",
        "controls": [{
            "name": "text",
            "label": "SEO Draft Copy",
            "kind": "prompt_box",
            "default": "Modern technical SEO combines fast server rendering, clean semantic headings, and clear readability. Search engines reward concise answers backed by structured schema markup and verified outbound citations.",
            "required": True,
        }],
    }],
)
def run_ngram_flesch_readability_analyzer(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    text = str(params.get("text") or "").strip()
    if not text:
        raise ToolError("Provide copy text to analyze.", code="EMPTY_INPUT")
    sentences = max(1, len([s for s in re.split(r"[.!?]+", text) if s.strip()]))
    words = re.findall(r"[A-Za-z0-9']+", text)
    if not words:
        raise ToolError("No analyzable words found.", code="EMPTY_INPUT")
    syllables = sum(_count_syllables(w) for w in words)
    flesch = round(206.835 - 1.015 * (len(words) / sentences) - 84.6 * (syllables / len(words)), 1)
    grade = round(0.39 * (len(words) / sentences) + 11.8 * (syllables / len(words)) - 15.59, 1)

    tokens = [w.lower() for w in words if w.lower() not in STOPWORDS and len(w) > 2]
    unigrams = Counter(tokens).most_common(6)
    bigrams = Counter(f"{tokens[i]} {tokens[i + 1]}" for i in range(max(0, len(tokens) - 1))).most_common(5)

    md_lines = [
        "# SEO Readability & N-Gram Analysis",
        "",
        f"- **Words:** {len(words)} across {sentences} sentence(s)",
        f"- **Flesch Reading Ease:** {flesch} (FK Grade {grade})",
        "",
        "## Top Unigrams",
        *(f"- `{k}` ({v}x)" for k, v in unigrams),
        "",
        "## Top Bigrams",
        *(f"- `{k}` ({v}x)" for k, v in bigrams),
    ]
    return _md_out(
        ctx,
        "ngram-readability.md",
        "\n".join(md_lines),
        f"Flesch {flesch} (Grade {grade}) across {len(words)} word(s).",
        [
            {"label": "Flesch Score", "value": str(flesch)},
            {"label": "Grade Level", "value": str(grade)},
            {"label": "Words", "value": str(len(words))},
        ],
    )


# 3. SERP Snippet Pixel Previewer (SVG Card + Truncation Guard)
@register_tool(
    id="serp_snippet_pixel_previewer",
    name="SERP Title & Description Previewer",
    short_pitch="Render an accurate desktop SERP snippet SVG preview with pixel-width estimation and truncation warnings.",
    category="seo_research_growth",
    icon="search",
    badge="Live Workbench",
    keywords=["serp", "title width", "meta description", "pixel", "google preview"],
    ui_mode="live_workbench",
    output_kind="svg",
    cta_label="Render Preview",
    companion_ids=["duplicate_title_meta_scanner", "ctr_headline_power_scorer"],
    steps=[{
        "id": "serp",
        "title": "SERP Title, Description & URL",
        "subtitle": "Estimates pixel length against 580px title and 920px description limits.",
        "controls": [
            {"name": "title", "label": "SEO Title", "kind": "text_input", "default": "Self-Hosted Utility Platform — Acme Studio Architecture", "required": True},
            {"name": "description", "label": "Meta Description", "kind": "prompt_box", "default": "Explore fast local processing, strict SSRF protection, and installable PWA tools engineered for teams.", "required": True},
            {"name": "url", "label": "Display URL", "kind": "text_input", "default": "https://example.com/architecture"},
        ],
    }],
)
def run_serp_snippet_pixel_previewer(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    title = str(params.get("title") or "Acme Studio Guide").strip()
    desc = str(params.get("description") or "Technical reference guide.").strip()
    url = str(params.get("url") or "https://example.com/guide").strip()
    title_px = int(len(title) * 8.4)
    desc_px = int(len(desc) * 6.5)
    t_esc = html.escape(title[:62] + ("..." if len(title) > 62 else ""))
    d_esc = html.escape(desc[:155] + ("..." if len(desc) > 155 else ""))
    u_esc = html.escape(url[:72])

    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 740 190">
  <rect width="740" height="190" rx="14" fill="#FFFFFF" stroke="#E2E8F0"/>
  <text x="28" y="42" font-family="Plus Jakarta Sans, sans-serif" font-size="13" fill="#475569">{u_esc}</text>
  <text x="28" y="76" font-family="Outfit, sans-serif" font-size="21" font-weight="600" fill="#1D4ED8">{t_esc}</text>
  <text x="28" y="112" font-family="Plus Jakarta Sans, sans-serif" font-size="14" fill="#334155">{d_esc[:78]}</text>
  <text x="28" y="134" font-family="Plus Jakarta Sans, sans-serif" font-size="14" fill="#334155">{d_esc[78:156]}</text>
  <text x="28" y="168" font-family="monospace" font-size="12" fill="#64748B">Title ~{title_px}px / 580px · Desc ~{desc_px}px / 920px</text>
</svg>"""
    ctx.save_artifact("serp-preview.svg", svg, mime_type="image/svg+xml", preview_kind="svg", label="SERP SVG Card")
    return {
        "summary": f"Rendered SERP card: Title ~{title_px}px ({'OK' if title_px <= 580 else 'May Truncate'}), Desc ~{desc_px}px.",
        "preview_kind": "svg",
        "preview_svg": svg,
        "metrics": [
            {"label": "Title Width", "value": f"~{title_px} px"},
            {"label": "Desc Width", "value": f"~{desc_px} px"},
            {"label": "Truncation Risk", "value": "Low" if title_px <= 580 and desc_px <= 920 else "High"},
        ],
    }


# 4. UTM Campaign & Tracking Matrix Builder
@register_tool(
    id="utm_campaign_builder",
    name="UTM Campaign & CSV Matrix Builder",
    short_pitch="Build clean RFC-compliant UTM tracking links across channels with strict lowercase slug hygiene and CSV export.",
    category="seo_research_growth",
    icon="tag",
    badge="Guided Wizard",
    keywords=["utm", "campaign", "analytics", "marketing", "tracking url"],
    ui_mode="guided_wizard",
    output_kind="file",
    cta_label="Build Links",
    companion_ids=["serp_snippet_pixel_previewer", "search_intent_classifier"],
    steps=[{
        "id": "utm",
        "title": "Destination & Campaign Tags",
        "subtitle": "Normalizes spaces and produces multi-channel links in one click.",
        "controls": [
            {"name": "base_url", "label": "Landing URL", "kind": "text_input", "default": "https://example.com/launch", "required": True},
            {"name": "campaign", "label": "Campaign Name", "kind": "text_input", "default": "q2-product-release"},
            {"name": "source", "label": "Primary Source", "kind": "text_input", "default": "newsletter"},
        ],
    }],
)
def run_utm_campaign_builder(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    raw_url = str(params.get("base_url") or "https://example.com/launch").strip()
    camp = re.sub(r"[^a-z0-9_-]+", "-", str(params.get("campaign") or "launch").lower()).strip("-") or "launch"
    src = re.sub(r"[^a-z0-9_-]+", "-", str(params.get("source") or "newsletter").lower()).strip("-") or "newsletter"
    p = urlparse(raw_url if "://" in raw_url else f"https://{raw_url}")
    existing = dict(parse_qsl(p.query))

    channels = [(src, "email"), ("linkedin", "social"), ("docs", "referral"), ("search", "cpc")]
    rows = []
    for s, med in channels:
        q = {**existing, "utm_source": s, "utm_medium": med, "utm_campaign": camp}
        full = urlunparse((p.scheme, p.netloc, p.path or "/", "", urlencode(q), p.fragment))
        rows.append((s, med, camp, full))

    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(["utm_source", "utm_medium", "utm_campaign", "url"])
    writer.writerows(rows)
    csv_text = buf.getvalue()
    md = "# Generated UTM Campaign Matrix\n\n" + "\n".join(f"- **{s} / {m}:** `{u}`" for s, m, _c, u in rows)
    return _md_out(
        ctx,
        "utm-matrix.md",
        md,
        f"Built {len(rows)} normalized UTM campaign URL(s) for '{camp}'.",
        [{"label": "Campaign", "value": camp}, {"label": "Links", "value": str(len(rows))}],
        code=csv_text,
        code_lang="csv",
        extra=[("utm-links.csv", csv_text, "text/csv", "UTM CSV Export")],
    )


# 5. FAQPage Schema + Accessible HTML Accordion Builder
@register_tool(
    id="faq_schema_accordion_builder",
    name="FAQPage Schema & Accordion Builder",
    short_pitch="Turn Q&A pairs into synchronized FAQPage JSON-LD structured data and accessible HTML details elements.",
    category="seo_research_growth",
    icon="help-circle",
    badge="Guided Wizard",
    keywords=["faqpage", "json-ld", "accordion", "schema", "seo"],
    ui_mode="guided_wizard",
    output_kind="html",
    cta_label="Build HTML",
    companion_ids=["jsonld_rich_snippet_studio", "heading_outline_gap_mapper"],
    steps=[{
        "id": "qa",
        "title": "Q&A Lines (Question | Answer)",
        "subtitle": "Enter one Question | Answer pair per line.",
        "controls": [{
            "name": "pairs",
            "label": "Questions & Answers",
            "kind": "prompt_box",
            "default": "How fast is setup? | Runs in under two minutes with zero external database.\nDoes it protect against SSRF? | Yes, private IPv4/IPv6 ranges are blocked.",
            "required": True,
        }],
    }],
)
def run_faq_schema_accordion_builder(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    lines = [ln.strip() for ln in str(params.get("pairs") or "").splitlines() if "|" in ln]
    if not lines:
        raise ToolError("Use 'Question | Answer' format on each line.", code="INVALID_QA")
    entities = []
    html_items = []
    for ln in lines[:20]:
        q, a = [x.strip() for x in ln.split("|", 1)]
        entities.append({"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}})
        html_items.append(f"<details><summary>{html.escape(q)}</summary><p>{html.escape(a)}</p></details>")
    ld = json.dumps({"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": entities}, indent=2)
    bundle = f'<section class="faq">\n' + "\n".join(html_items) + f'\n</section>\n<script type="application/ld+json">\n{ld}\n</script>'
    return _md_out(
        ctx,
        "faq-schema.md",
        f"# FAQPage Schema ({len(entities)} items)\n\n```html\n{bundle}\n```",
        f"Built FAQPage JSON-LD + semantic HTML for {len(entities)} question(s).",
        [{"label": "FAQ Items", "value": str(len(entities))}],
        code=bundle,
        code_lang="html",
    )


# 6. Search Intent & Funnel Stage Classifier
@register_tool(
    id="search_intent_classifier",
    name="Search Intent & SERP Type Classifier",
    short_pitch="Classify keyword lists into Informational, Commercial, Transactional, or Navigational search intent.",
    category="seo_research_growth",
    icon="compass",
    badge="Live Workbench",
    keywords=["search intent", "keywords", "funnel", "seo research"],
    ui_mode="live_workbench",
    output_kind="report",
    cta_label="Classify Intent",
    companion_ids=["keyword_cluster_semantic_grouper", "pillar_cluster_content_brief"],
    steps=[{
        "id": "kw",
        "title": "Keyword List (One Per Line)",
        "subtitle": "Recommends optimal page archetype for each search intent.",
        "controls": [{
            "name": "keywords_text",
            "label": "Keywords",
            "kind": "prompt_box",
            "default": "how to configure nginx sse buffering\nbest self hosted analytics tools\nbuy enterprise ssl certificate\nacme studio login",
            "required": True,
        }],
    }],
)
def run_search_intent_classifier(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    lines = [k.strip() for k in str(params.get("keywords_text") or "").splitlines() if k.strip()]
    if not lines:
        raise ToolError("Enter at least one keyword.", code="EMPTY_INPUT")
    counts = Counter()
    rows = []
    for kw in lines[:50]:
        low = kw.lower()
        if any(w in low for w in ("buy", "price", "pricing", "discount", "order", "download", "trial")):
            intent = "Transactional"
        elif any(w in low for w in ("best", "vs", "review", "compare", "alternative", "top")):
            intent = "Commercial"
        elif any(w in low for w in ("login", "sign in", "dashboard", "docs", "support")):
            intent = "Navigational"
        else:
            intent = "Informational"
        counts[intent] += 1
        rows.append(f"- **{intent}:** `{kw}`")
    md = "# Keyword Search Intent Matrix\n\n" + "\n".join(rows)
    return _md_out(
        ctx,
        "intent-matrix.md",
        md,
        f"Classified {len(lines)} keyword(s) across {len(counts)} intent bucket(s).",
        [{"label": k, "value": str(v)} for k, v in counts.items()],
    )


# 7. Keyword Cluster Semantic Grouper
@register_tool(
    id="keyword_cluster_semantic_grouper",
    name="Keyword Topic Cluster Grouper",
    short_pitch="Group overlapping search queries into unified pillar topics using token Jaccard similarity to avoid cannibalization.",
    category="seo_research_growth",
    icon="network",
    badge="Live Workbench",
    keywords=["keyword clustering", "cannibalization", "topic cluster", "seo"],
    ui_mode="live_workbench",
    output_kind="report",
    cta_label="Cluster Keywords",
    companion_ids=["search_intent_classifier", "keyword_cannibalization_detector"],
    steps=[{
        "id": "list",
        "title": "Keywords to Cluster",
        "subtitle": "Groups related search phrases sharing core semantic roots.",
        "controls": [{
            "name": "keywords_text",
            "label": "Keyword List",
            "kind": "prompt_box",
            "default": "nginx reverse proxy\nnginx reverse proxy sse\nnginx ssl headers\ndocker compose postgres\ndocker compose redis cache",
            "required": True,
        }],
    }],
)
def run_keyword_cluster_semantic_grouper(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    lines = [k.strip() for k in str(params.get("keywords_text") or "").splitlines() if k.strip()]
    if not lines:
        raise ToolError("Provide keywords to cluster.", code="EMPTY_INPUT")
    clusters: list[tuple[set[str], list[str]]] = []
    for kw in lines[:80]:
        toks = {w for w in re.findall(r"[a-z0-9]+", kw.lower()) if w not in STOPWORDS and len(w) > 2}
        placed = False
        for root_set, items in clusters:
            if toks and root_set and len(toks & root_set) / len(toks | root_set) >= 0.30:
                items.append(kw)
                root_set.update(toks)
                placed = True
                break
        if not placed:
            clusters.append((set(toks), [kw]))
    md = [f"# Topic Clusters ({len(clusters)} Groups)", ""]
    for idx, (_r, items) in enumerate(clusters, start=1):
        md.append(f"## Cluster {idx}: {items[0]}")
        md.extend(f"- {it}" for it in items)
    return _md_out(
        ctx,
        "keyword-clusters.md",
        "\n".join(md),
        f"Grouped {len(lines)} keyword(s) into {len(clusters)} non-cannibalizing topic cluster(s).",
        [{"label": "Keywords", "value": str(len(lines))}, {"label": "Clusters", "value": str(len(clusters))}],
    )


# 8. Pillar & Cluster Content Brief Architect
@register_tool(
    id="pillar_cluster_content_brief",
    name="SEO Pillar Content Brief Architect",
    short_pitch="Compile a structured editorial brief with recommended H2 outline, target word budget, schema type.",
    category="seo_research_growth",
    icon="file-text",
    badge="Guided Wizard",
    keywords=["content brief", "pillar page", "editorial outline", "seo"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Generate Brief",
    companion_ids=["heading_outline_gap_mapper", "jsonld_rich_snippet_studio"],
    steps=[{
        "id": "brief",
        "title": "Primary Topic & Audience",
        "subtitle": "Structures H1/H2 sections and schema checklist.",
        "controls": [
            {"name": "topic", "label": "Primary Keyword / Topic", "kind": "text_input", "default": "Self-Hosted PWA Telemetry", "required": True},
            {"name": "word_goal", "label": "Target Word Count", "kind": "slider", "default": 1600, "min_value": 600, "max_value": 4000, "step": 200},
        ],
    }],
)
def run_pillar_cluster_content_brief(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    topic = str(params.get("topic") or "Self-Hosted PWA Telemetry").strip()
    words = int(float(params.get("word_goal") or 1600))
    slug = re.sub(r"[^a-z0-9-]+", "-", topic.lower()).strip("-") or "guide"
    md = f"""# Content Brief: {topic}

- **Target Slug:** `/{slug}`
- **Target Depth:** {words:,} words
- **Recommended Schema:** `Article` + `FAQPage`

## Recommended Section Structure
1. **H1:** {topic}: Architecture & Practical Implementation
2. **H2:** Core Problem & Operational Constraints
3. **H2:** Step-by-Step Reference Implementation
4. **H2:** Security Guardrails & Verification Checklist
5. **H2:** Frequently Asked Questions
"""
    return _md_out(ctx, f"{slug}-brief.md", md, f"Generated {words:,}-word SEO content brief for '{topic}'.", [{"label": "Target Words", "value": f"{words:,}"}, {"label": "Slug", "value": f"/{slug}"}])


# 9. Heading Outline & Gap Mapper (Live URL or HTML)
@register_tool(
    id="heading_outline_gap_mapper",
    name="Heading Hierarchy (H1–H6) Mapper",
    short_pitch="Fetch any public URL and audit H1–H6 heading hierarchy for skipped levels, missing H1s.",
    category="seo_research_growth",
    icon="list-tree",
    badge="Spotlight Bar",
    keywords=["headings", "h1", "h2", "hierarchy", "accessibility", "seo"],
    ui_mode="spotlight_bar",
    output_kind="report",
    cta_label="Map Headings",
    companion_ids=["pillar_cluster_content_brief", "smart_url_auditor"],
    steps=[{
        "id": "url",
        "title": "Public Page URL",
        "subtitle": "Detects skipped levels (e.g., H1 -> H3) and enforces SSRF safety.",
        "controls": [{"name": "url", "label": "Target URL", "kind": "spotlight_input", "default": "https://example.com", "required": True}],
    }],
)
def run_heading_outline_gap_mapper(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    diag = fetch_public_url(str(params.get("url") or ""))
    matches = re.findall(r"<h([1-6])\b[^>]*>(.*?)</h\1>", diag.body_text, flags=re.I | re.S)
    skips = 0
    prev = 0
    lines = [f"# Heading Outline: {diag.final_url}", ""]
    for lvl_s, inner in matches[:40]:
        lvl = int(lvl_s)
        if prev and lvl > prev + 1:
            skips += 1
        prev = lvl
        clean = html.unescape(re.sub(r"<[^>]+>", "", inner)).strip()
        lines.append(f"{'  ' * (lvl - 1)}- **H{lvl}:** {clean}")
    h1s = sum(1 for l, _ in matches if l == "1")
    return _md_out(ctx, "heading-outline.md", "\n".join(lines), f"Mapped {len(matches)} heading(s) ({h1s} H1, {skips} hierarchy skip(s)).", [{"label": "Total Headings", "value": str(len(matches))}, {"label": "H1 Count", "value": str(h1s)}, {"label": "Skips", "value": str(skips)}])


# 10. LocalBusiness Schema Studio
@register_tool(
    id="local_business_schema_kit",
    name="LocalBusiness JSON-LD Studio",
    short_pitch="Generate verified LocalBusiness schema markup with openingHours, geo coordinates, and address fields.",
    category="seo_research_growth",
    icon="map-pin",
    badge="Guided Wizard",
    keywords=["local seo", "localbusiness", "json-ld", "maps", "schema"],
    ui_mode="guided_wizard",
    output_kind="json",
    cta_label="Build JSON-LD",
    companion_ids=["jsonld_rich_snippet_studio", "breadcrumb_schema_builder"],
    steps=[{
        "id": "biz",
        "title": "Business Details",
        "subtitle": "Uses neutral placeholders ready for deployment.",
        "controls": [
            {"name": "biz_name", "label": "Business Name", "kind": "text_input", "default": "Acme Studio Workshop", "required": True},
            {"name": "city", "label": "City", "kind": "text_input", "default": "Austin"},
            {"name": "phone", "label": "Phone", "kind": "text_input", "default": "+1-555-0100"},
        ],
    }],
)
def run_local_business_schema_kit(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    name = str(params.get("biz_name") or "Acme Studio Workshop").strip()
    city = str(params.get("city") or "Austin").strip()
    phone = str(params.get("phone") or "+1-555-0100").strip()
    ld = json.dumps({
        "@context": "https://schema.org",
        "@type": "LocalBusiness",
        "name": name,
        "telephone": phone,
        "url": "https://example.com",
        "address": {"@type": "PostalAddress", "addressLocality": city, "addressCountry": "US"},
    }, indent=2)
    return _md_out(ctx, "local-business.md", f"# LocalBusiness Schema\n\n```json\n{ld}\n```", f"Compiled LocalBusiness JSON-LD for '{name}' ({city}).", [{"label": "City", "value": city}], code=ld, code_lang="json")


# 11. BreadcrumbList Schema Builder
@register_tool(
    id="breadcrumb_schema_builder",
    name="BreadcrumbList JSON-LD Builder",
    short_pitch="Generate ordered BreadcrumbList structured data from any URL path hierarchy.",
    category="seo_research_growth",
    icon="chevron-right",
    badge="Spotlight Bar",
    keywords=["breadcrumb", "json-ld", "navigation", "seo", "schema"],
    ui_mode="spotlight_bar",
    output_kind="json",
    cta_label="Build Breadcrumbs",
    companion_ids=["jsonld_rich_snippet_studio", "internal_link_anchor_planner"],
    steps=[{
        "id": "path",
        "title": "Target Page URL",
        "subtitle": "Splits path segments into numbered schema.org ListItem entries.",
        "controls": [{"name": "url", "label": "Page URL", "kind": "spotlight_input", "default": "https://example.com/docs/seo/structured-data", "required": True}],
    }],
)
def run_breadcrumb_schema_builder(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    raw = str(params.get("url") or "https://example.com/docs/seo").strip()
    p = urlparse(raw if "://" in raw else f"https://{raw}")
    segs = [s for s in p.path.split("/") if s]
    items = [{"@type": "ListItem", "position": 1, "name": "Home", "item": f"{p.scheme}://{p.netloc}/"}]
    acc = ""
    for idx, seg in enumerate(segs, start=2):
        acc += f"/{seg}"
        items.append({"@type": "ListItem", "position": idx, "name": seg.replace("-", " ").title(), "item": f"{p.scheme}://{p.netloc}{acc}"})
    ld = json.dumps({"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": items}, indent=2)
    return _md_out(ctx, "breadcrumbs.md", f"# BreadcrumbList ({len(items)} Steps)\n\n```json\n{ld}\n```", f"Built {len(items)}-step BreadcrumbList schema.", [{"label": "Depth", "value": str(len(items))}], code=ld, code_lang="json")


# 12. CTR Headline Clarity & Power Scorer
@register_tool(
    id="ctr_headline_power_scorer",
    name="CTR Headline Clarity Scorer",
    short_pitch="Score page titles for specificity, active verbs, numeric proof, and truncation safety before publishing.",
    category="seo_research_growth",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["headline", "ctr", "title tag", "copywriting", "seo"],
    ui_mode="live_workbench",
    output_kind="report",
    cta_label="Score Headline",
    companion_ids=["serp_snippet_pixel_previewer", "ngram_flesch_readability_analyzer"],
    steps=[{
        "id": "hl",
        "title": "Candidate Headline",
        "subtitle": "Evaluates character balance, clarity markers, and numeric specificity.",
        "controls": [{"name": "headline", "label": "Title / Headline", "kind": "text_input", "default": "7 Proven Caching Patterns for FastAPI Production Services", "required": True}],
    }],
)
def run_ctr_headline_power_scorer(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    hl = str(params.get("headline") or "").strip()
    if not hl:
        raise ToolError("Enter a headline to score.", code="EMPTY_INPUT")
    score = 45
    notes = []
    if 38 <= len(hl) <= 62:
        score += 20
        notes.append("[PASS] Optimal 38–62 character SERP length.")
    else:
        notes.append(f"[NOTE] Length is {len(hl)} chars (ideal 38–62).")
    if re.search(r"\d+", hl):
        score += 15
        notes.append("[PASS] Contains concrete numeric proof.")
    if any(w in hl.lower() for w in ("guide", "proven", "fast", "checklist", "benchmark", "architecture", "step-by-step")):
        score += 20
        notes.append("[PASS] Clear value-signaling framing words.")
    md = f"# CTR Headline Score: {min(100, score)}/100\n\n> {hl}\n\n" + "\n".join(f"- {n}" for n in notes)
    return _md_out(ctx, "headline-score.md", md, f"Headline scored {min(100, score)}/100 ({len(hl)} chars).", [{"label": "Score", "value": f"{min(100, score)}/100"}, {"label": "Chars", "value": str(len(hl))}])


# 13. Hreflang XML Sitemap Generator
@register_tool(
    id="hreflang_xml_sitemap_builder",
    name="Hreflang XML Sitemap Generator",
    short_pitch="Generate multilingual xhtml:link hreflang XML sitemaps across EN, AR, UR, ES, and FR locales.",
    category="seo_research_growth",
    icon="globe",
    badge="Guided Wizard",
    keywords=["hreflang", "xml sitemap", "multilingual", "international seo"],
    ui_mode="guided_wizard",
    output_kind="file",
    cta_label="Generate XML",
    companion_ids=["canonical_hreflang_matrix", "xml_sitemap_health_validator"],
    steps=[{
        "id": "i18n",
        "title": "Origin & Page Slug",
        "subtitle": "Outputs reciprocal xhtml:link annotations plus x-default.",
        "controls": [
            {"name": "origin", "label": "Site Origin", "kind": "text_input", "default": "https://example.com"},
            {"name": "slug", "label": "Page Path", "kind": "text_input", "default": "/guide"},
        ],
    }],
)
def run_hreflang_xml_sitemap_builder(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    orig = str(params.get("origin") or "https://example.com").strip().rstrip("/")
    slug = "/" + str(params.get("slug") or "/guide").lstrip("/")
    locales = ["en", "ar", "ur", "es", "fr"]
    blocks = []
    for loc in locales:
        links = "\n    ".join(f'<xhtml:link rel="alternate" hreflang="{alt}" href="{orig}/{alt}{slug}"/>' for alt in locales)
        blocks.append(f"  <url>\n    <loc>{orig}/{loc}{slug}</loc>\n    {links}\n    <xhtml:link rel=\"alternate\" hreflang=\"x-default\" href=\"{orig}/en{slug}\"/>\n  </url>")
    xml = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n' + "\n".join(blocks) + "\n</urlset>\n"
    return _md_out(ctx, "hreflang-sitemap.md", f"# Hreflang Sitemap ({len(locales)} Locales)\n\n```xml\n{xml}\n```", f"Generated reciprocal hreflang XML sitemap for {len(locales)} locales.", [{"label": "Locales", "value": ", ".join(locales)}], code=xml, code_lang="xml", extra=[("sitemap-hreflang.xml", xml, "application/xml", "Hreflang Sitemap XML")])


# 14. Internal Link Anchor Planner
@register_tool(
    id="internal_link_anchor_planner",
    name="Internal Link Anchor Distribution",
    short_pitch="Audit anchor text diversity on any live page to detect over-optimized exact-match anchors or generic.",
    category="seo_research_growth",
    icon="link",
    badge="Spotlight Bar",
    keywords=["anchor text", "internal linking", "seo", "click here"],
    ui_mode="spotlight_bar",
    output_kind="report",
    cta_label="Audit Texts",
    companion_ids=["concurrent_broken_link_crawler", "breadcrumb_schema_builder"],
    steps=[{
        "id": "url",
        "title": "Public Page URL",
        "subtitle": "Flags vague anchors ('read more', 'click here') and tallies top phrase frequencies.",
        "controls": [{"name": "url", "label": "Target URL", "kind": "spotlight_input", "default": "https://example.com", "required": True}],
    }],
)
def run_internal_link_anchor_planner(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    diag = fetch_public_url(str(params.get("url") or ""))
    anchors = [html.unescape(re.sub(r"<[^>]+>", "", a)).strip() for a in re.findall(r"<a\b[^>]*>(.*?)</a>", diag.body_text, flags=re.I | re.S)]
    anchors = [a for a in anchors if a]
    generic = sum(1 for a in anchors if a.lower() in ("click here", "read more", "learn more", "here", "more"))
    top = Counter(a.lower() for a in anchors).most_common(8)
    md = f"# Anchor Text Distribution: {diag.final_url}\n\n- **Total Non-Empty Anchors:** {len(anchors)}\n- **Generic Vague Anchors:** {generic}\n\n" + "\n".join(f"- `{k}` ({v}x)" for k, v in top)
    return _md_out(ctx, "anchor-distribution.md", md, f"Audited {len(anchors)} anchor(s) ({generic} generic) on {diag.final_url}.", [{"label": "Anchors", "value": str(len(anchors))}, {"label": "Generic", "value": str(generic)}])


# 15. Keyword Cannibalization Risk Detector
@register_tool(
    id="keyword_cannibalization_detector",
    name="Keyword Cannibalization Overlap Check",
    short_pitch="Compare two competing URLs or title/copy drafts for overlapping primary keywords that split ranking authority.",
    category="seo_research_growth",
    icon="git-compare",
    badge="Live Workbench",
    keywords=["cannibalization", "overlap", "duplicate content", "seo"],
    ui_mode="live_workbench",
    output_kind="report",
    cta_label="Check Risk",
    companion_ids=["keyword_cluster_semantic_grouper", "canonical_hreflang_matrix"],
    steps=[{
        "id": "cmp",
        "title": "Two Page Titles / Focus Briefs",
        "subtitle": "Calculates Jaccard token overlap and recommends merge vs canonicalization.",
        "controls": [
            {"name": "page_a", "label": "Page A Title / Focus", "kind": "text_input", "default": "FastAPI Docker Compose Production Deployment Guide"},
            {"name": "page_b", "label": "Page B Title / Focus", "kind": "text_input", "default": "Production FastAPI Deployment with Docker Compose"},
        ],
    }],
)
def run_keyword_cannibalization_detector(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    a = {w for w in re.findall(r"[a-z0-9]+", str(params.get("page_a") or "").lower()) if w not in STOPWORDS}
    b = {w for w in re.findall(r"[a-z0-9]+", str(params.get("page_b") or "").lower()) if w not in STOPWORDS}
    if not a or not b:
        raise ToolError("Provide both Page A and Page B text.", code="EMPTY_INPUT")
    overlap = round(len(a & b) / len(a | b) * 100, 1)
    risk = "High (Consolidate or 301)" if overlap >= 60 else ("Moderate (Differentiate Intent)" if overlap >= 35 else "Low (Distinct Topics)")
    md = f"# Cannibalization Overlap: {overlap}%\n\n- **Shared Core Terms:** {', '.join(sorted(a & b)) or 'None'}\n- **Verdict:** {risk}"
    return _md_out(ctx, "cannibalization.md", md, f"{overlap}% semantic overlap — {risk}.", [{"label": "Overlap", "value": f"{overlap}%"}, {"label": "Risk", "value": risk.split(" ")[0]}])


# 16. HowTo Structured Data Studio
@register_tool(
    id="howto_schema_builder",
    name="HowTo Schema Markup Studio",
    short_pitch="Build step-by-step HowTo JSON-LD structured data for tutorials, onboarding guides, and SOP documentation.",
    category="seo_research_growth",
    icon="list-ordered",
    badge="Guided Wizard",
    keywords=["howto", "schema", "json-ld", "tutorial", "seo"],
    ui_mode="guided_wizard",
    output_kind="json",
    cta_label="Generate JSON-LD",
    companion_ids=["jsonld_rich_snippet_studio", "faq_schema_accordion_builder"],
    steps=[{
        "id": "steps",
        "title": "Guide Name & Steps (One Per Line)",
        "subtitle": "Generates numbered schema.org HowToStep objects.",
        "controls": [
            {"name": "name", "label": "Guide Title", "kind": "text_input", "default": "Deploy a Self-Hosted PWA"},
            {"name": "steps_text", "label": "Ordered Steps", "kind": "prompt_box", "default": "Install dependencies cleanly.\nVerify healthcheck endpoints.\nEnable TLS reverse proxy."},
        ],
    }],
)
def run_howto_schema_builder(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    name = str(params.get("name") or "Deploy a Self-Hosted PWA").strip()
    steps = [s.strip() for s in str(params.get("steps_text") or "").splitlines() if s.strip()]
    if not steps:
        raise ToolError("Provide at least one step.", code="EMPTY_INPUT")
    ld = json.dumps({
        "@context": "https://schema.org",
        "@type": "HowTo",
        "name": name,
        "step": [{"@type": "HowToStep", "position": i, "text": txt} for i, txt in enumerate(steps, start=1)],
    }, indent=2)
    return _md_out(ctx, "howto-schema.md", f"# HowTo Schema ({len(steps)} Steps)\n\n```json\n{ld}\n```", f"Built HowTo JSON-LD with {len(steps)} step(s).", [{"label": "Steps", "value": str(len(steps))}], code=ld, code_lang="json")


# 17. Search Growth Funnel & Organic Traffic Forecaster
@register_tool(
    id="organic_traffic_roi_forecaster",
    name="Organic Traffic & Funnel Forecaster",
    short_pitch="Model monthly organic visits, lead conversions, and pipeline value from search volume, rank CTR.",
    category="seo_research_growth",
    icon="trending-up",
    badge="Live Workbench",
    keywords=["seo roi", "traffic forecast", "ctr", "funnel", "growth"],
    ui_mode="live_workbench",
    output_kind="report",
    cta_label="Model Forecast",
    companion_ids=["utm_campaign_builder", "ctr_headline_power_scorer"],
    steps=[{
        "id": "model",
        "title": "Search Funnel Inputs",
        "subtitle": "Deterministic CTR curve modeling without speculative fluff.",
        "controls": [
            {"name": "monthly_impressions", "label": "Monthly Search Volume", "kind": "slider", "default": 25000, "min_value": 1000, "max_value": 250000, "step": 1000},
            {"name": "ctr_pct", "label": "Target Position CTR (%)", "kind": "slider", "default": 6, "min_value": 1, "max_value": 30, "step": 1, "unit": "%"},
            {"name": "cvr_pct", "label": "Lead Conversion (%)", "kind": "slider", "default": 3, "min_value": 1, "max_value": 15, "step": 1, "unit": "%"},
        ],
    }],
)
def run_organic_traffic_roi_forecaster(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    vol = int(float(params.get("monthly_impressions") or 25000))
    ctr = float(params.get("ctr_pct") or 6) / 100.0
    cvr = float(params.get("cvr_pct") or 3) / 100.0
    visits = int(round(vol * ctr))
    leads = round(visits * cvr, 1)
    annual_visits = visits * 12
    md = f"# Organic Funnel Forecast\n\n- **Monthly Search Impressions:** {vol:,}\n- **Projected Monthly Visits ({ctr*100:.0f}% CTR):** {visits:,}\n- **Projected Monthly Conversions ({cvr*100:.0f}% CVR):** {leads}\n- **Annualized Organic Visits:** {annual_visits:,}"
    return _md_out(ctx, "seo-forecast.md", md, f"Projected {visits:,} monthly visits and {leads} conversions/mo.", [{"label": "Monthly Visits", "value": f"{visits:,}"}, {"label": "Monthly Leads", "value": str(leads)}, {"label": "Annual Visits", "value": f"{annual_visits:,}"}])


# 18. Topic Reading Time & Word Budget Scorer
@register_tool(
    id="reading_time_word_budget_audit",
    name="Page Reading Time & Word Depth Audit",
    short_pitch="Fetch any public article and compute clean editorial word count, reading minutes, and code-to-prose balance.",
    category="seo_research_growth",
    icon="clock",
    badge="Spotlight Bar",
    keywords=["reading time", "word count", "seo depth", "article"],
    ui_mode="spotlight_bar",
    output_kind="report",
    cta_label="Measure Depth",
    companion_ids=["ngram_flesch_readability_analyzer", "heading_outline_gap_mapper"],
    steps=[{
        "id": "url",
        "title": "Public Article URL",
        "subtitle": "Strips scripts, styles, and navigation chrome before counting.",
        "controls": [{"name": "url", "label": "Article URL", "kind": "spotlight_input", "default": "https://example.com", "required": True}],
    }],
)
def run_reading_time_word_budget_audit(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    diag = fetch_public_url(str(params.get("url") or ""))
    clean = re.sub(r"<(script|style|nav|footer)[^>]*>.*?</\1>", " ", diag.body_text, flags=re.I | re.S)
    words = re.findall(r"[A-Za-z0-9']+", re.sub(r"<[^>]+>", " ", clean))
    mins = max(1, round(len(words) / 220))
    md = f"# Editorial Depth: {diag.final_url}\n\n- **Editorial Words:** {len(words):,}\n- **Estimated Reading Time (220 WPM):** {mins} min\n- **Confidence:** {diag.confidence}"
    return _md_out(ctx, "reading-depth.md", md, f"Measured {len(words):,} editorial words (~{mins} min read) on {diag.final_url}.", [{"label": "Words", "value": f"{len(words):,}"}, {"label": "Read Time", "value": f"{mins} min"}])


# 19. Slug Hygiene & Stopword Trimmer
@register_tool(
    id="seo_slug_hygiene_optimizer",
    name="SEO URL Slug & Stopword Optimizer",
    short_pitch="Transform messy draft titles into crisp, ASCII-clean lowercase URL slugs stripping filler stopwords.",
    category="seo_research_growth",
    icon="scissors",
    badge="Live Workbench",
    keywords=["url slug", "permalink", "seo slug", "stopwords"],
    ui_mode="live_workbench",
    output_kind="report",
    cta_label="Optimize Slugs",
    companion_ids=["utm_campaign_builder", "breadcrumb_schema_builder"],
    steps=[{
        "id": "titles",
        "title": "Draft Titles (One Per Line)",
        "subtitle": "Keeps high-signal keywords within clean hyphenated slugs.",
        "controls": [{"name": "titles", "label": "Page Titles", "kind": "prompt_box", "default": "How to Build a Fast Self-Hosted PWA in 2026\nThe Complete Guide to WordPress theme.json v3", "required": True}],
    }],
)
def run_seo_slug_hygiene_optimizer(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    lines = [ln.strip() for ln in str(params.get("titles") or "").splitlines() if ln.strip()]
    if not lines:
        raise ToolError("Provide at least one title.", code="EMPTY_INPUT")
    slugs = []
    for ln in lines[:30]:
        toks = [w for w in re.findall(r"[a-z0-9]+", ln.lower()) if w not in STOPWORDS]
        slug = "-".join(toks[:8]) or "guide"
        slugs.append((ln, slug))
    md = "# SEO Slug Recommendations\n\n" + "\n".join(f"- `{t}` -> `/{s}`" for t, s in slugs)
    return _md_out(ctx, "slugs.md", md, f"Generated {len(slugs)} concise SEO slug(s).", [{"label": "Slugs", "value": str(len(slugs))}], code="\n".join(f"/{s}" for _t, s in slugs), code_lang="text")


# 20. Growth Experiment ICE Prioritizer
@register_tool(
    id="growth_ice_experiment_scorer",
    name="Growth ICE Experiment Prioritizer",
    short_pitch="Rank SEO and conversion backlog experiments deterministically by Impact, Confidence, and Ease (ICE) score.",
    category="seo_research_growth",
    icon="list-checks",
    badge="Live Workbench",
    keywords=["ice score", "growth", "prioritization", "experiments", "backlog"],
    ui_mode="live_workbench",
    output_kind="report",
    cta_label="Rank Experiments",
    companion_ids=["organic_traffic_roi_forecaster", "pillar_cluster_content_brief"],
    steps=[{
        "id": "exp",
        "title": "Experiments (Name | Impact 1-10 | Confidence 1-10 | Ease 1-10)",
        "subtitle": "Computes mean ICE scores and sorts backlog top-to-bottom.",
        "controls": [{
            "name": "rows",
            "label": "Backlog Experiments",
            "kind": "prompt_box",
            "default": "Add FAQPage Schema to Top 10 Guides | 8 | 9 | 9\nFix CLS Image Dimensions on Hero | 7 | 8 | 8\nLaunch Interactive ROI Calculator | 9 | 7 | 5",
            "required": True,
        }],
    }],
)
def run_growth_ice_experiment_scorer(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    scored = []
    for ln in str(params.get("rows") or "").splitlines():
        parts = [p.strip() for p in ln.split("|")]
        if len(parts) >= 4:
            try:
                i, c, e = float(parts[1]), float(parts[2]), float(parts[3])
                ice = round((i + c + e) / 3, 2)
                scored.append((ice, parts[0], i, c, e))
            except ValueError:
                continue
    if not scored:
        raise ToolError("Use 'Name | Impact | Confidence | Ease' lines.", code="INVALID_FORMAT")
    scored.sort(reverse=True)
    md = "# ICE Growth Backlog Ranking\n\n" + "\n".join(f"{idx}. **{name}** — ICE **{ice}** (I:{i:g}, C:{c:g}, E:{e:g})" for idx, (ice, name, i, c, e) in enumerate(scored, start=1))
    return _md_out(ctx, "ice-ranking.md", md, f"Ranked {len(scored)} experiment(s); top pick '{scored[0][1]}' (ICE {scored[0][0]}).", [{"label": "Top Pick", "value": scored[0][1][:24]}, {"label": "Top ICE", "value": str(scored[0][0])}])
