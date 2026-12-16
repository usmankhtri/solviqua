"""Hybrid Deterministic-Semantic Auto-Categorizer (`core/categorizer.py`).

Classifies every discovered Giant Studio dynamically using weighted multi-signal
scoring against 22 organic domain anchors:
  - MIME / artifact signature overlap (35%)
  - TF-IDF / BM25 vocabulary overlap across sub-tools & intents (35%)
  - Action-verb & audience profile (20%)
  - Optional author tie-breaker hint (10%)

Guarantees:
  - 1 stable canonical primary category (`/category/{slug}`) + up to 2 secondary
    cross-link tags per studio.
  - Zero empty categories: only categories with >= 1 live studio appear in nav
    or sitemaps.
  - Emergent category auto-spawn: whenever >= 3 unmapped studios score < 0.35
    affinity against all existing anchors while sharing strong mutual term
    overlap, a new emergent category slug is deterministically created and any
    superseded paths are persisted to a 301 redirect log.
"""

from __future__ import annotations

import json
import math
import os
import re
from collections import Counter
from dataclasses import dataclass
from pathlib import Path
from typing import Any


@dataclass(frozen=True)
class DomainAnchor:
    slug: str
    name: str
    description: str
    icon: str
    file_types: frozenset[str]
    vocabulary: frozenset[str]
    action_verbs: frozenset[str]
    audiences: frozenset[str]


# 22 organic domain anchors derived from Section 2 of the architecture blueprint
DOMAIN_ANCHORS: tuple[DomainAnchor, ...] = (
    DomainAnchor(
        slug="documents-publishing",
        name="Documents & Publishing",
        description="Combine, inspect, sign, convert, and prepare PDF, Markdown, DOCX, and print-ready pages.",
        icon="file-text",
        file_types=frozenset({"pdf", "docx", "doc", "odt", "rtf", "md", "markdown", "epub", "txt", "tex", "application/pdf"}),
        vocabulary=frozenset({
            "pdf", "document", "page", "pages", "merge", "split", "compress", "ocr", "watermark",
            "sign", "signature", "redact", "bates", "ebook", "epub", "markdown", "docx", "resume",
            "contract", "booklet", "print", "typeset", "footnotes", "margins", "form", "fillable",
        }),
        action_verbs=frozenset({"merge", "split", "sign", "redact", "ocr", "convert", "compress", "annotate", "reorder", "flatten"}),
        audiences=frozenset({"office", "legal", "students", "publishers", "writers", "everyone"}),
    ),
    DomainAnchor(
        slug="imaging-visual-design",
        name="Imaging & Visual Design",
        description="Resize, convert, retouch, vectorize, and craft crisp photography, SVGs, and brand assets.",
        icon="image",
        file_types=frozenset({"png", "jpg", "jpeg", "webp", "avif", "svg", "gif", "ico", "tiff", "heic", "bmp", "image/png", "image/jpeg", "image/webp", "image/svg+xml"}),
        vocabulary=frozenset({
            "image", "photo", "picture", "svg", "vector", "png", "jpg", "webp", "avif", "palette",
            "color", "contrast", "crop", "resize", "background", "remove", "favicon", "mockup",
            "exif", "sprite", "blur", "sharpen", "upscale", "thumbnail", "icon", "brand", "gradient",
        }),
        action_verbs=frozenset({"resize", "crop", "compress", "vectorize", "recolor", "remove", "convert", "optimize", "enhance"}),
        audiences=frozenset({"designers", "creators", "marketers", "photographers", "frontend"}),
    ),
    DomainAnchor(
        slug="video-motion-broadcast",
        name="Video, Motion & Broadcast",
        description="Trim, transcode, caption, stabilize, and prepare clips, reels, GIFs, and broadcast streams.",
        icon="film",
        file_types=frozenset({"mp4", "webm", "mov", "mkv", "avi", "srt", "vtt", "ass", "m3u8", "video/mp4", "video/webm"}),
        vocabulary=frozenset({
            "video", "clip", "reel", "subtitle", "subtitles", "caption", "captions", "srt", "vtt",
            "trim", "cut", "transcode", "ffmpeg", "framerate", "fps", "gif", "bitrate", "codec",
            "storyboard", "frame", "hls", "broadcast", "screen", "record", "aspect", "vertical",
        }),
        action_verbs=frozenset({"trim", "transcode", "caption", "mux", "demux", "extract", "compress", "stabilize", "clip"}),
        audiences=frozenset({"creators", "editors", "educators", "marketers", "broadcasters"}),
    ),
    DomainAnchor(
        slug="audio-music-voice",
        name="Audio, Music & Voice",
        description="Clean, master, split, analyze, and synthesize podcasts, voiceovers, stems, and music.",
        icon="music",
        file_types=frozenset({"mp3", "wav", "flac", "ogg", "m4a", "aac", "midi", "mid", "audio/mpeg", "audio/wav"}),
        vocabulary=frozenset({
            "audio", "sound", "voice", "podcast", "music", "waveform", "loudness", "lufs", "bpm",
            "tempo", "pitch", "midi", "metronome", "tuner", "denoise", "normalize", "stem", "vocal",
            "eq", "spectrum", "spectrogram", "trim", "fade", "ringtone", "chords",
        }),
        action_verbs=frozenset({"normalize", "denoise", "master", "trim", "transcode", "pitch", "analyze", "mix", "record"}),
        audiences=frozenset({"podcasters", "musicians", "creators", "audio", "educators"}),
    ),
    DomainAnchor(
        slug="data-spreadsheets-bi",
        name="Data, Spreadsheets & BI",
        description="Clean, pivot, query, validate, and chart CSV, Excel, Parquet, JSON, and SQL datasets.",
        icon="table",
        file_types=frozenset({"csv", "tsv", "xlsx", "xls", "parquet", "json", "ndjson", "sqlite", "db", "text/csv", "application/json"}),
        vocabulary=frozenset({
            "csv", "excel", "xlsx", "spreadsheet", "table", "pivot", "sql", "duckdb", "parquet",
            "dataset", "chart", "plot", "deduplicate", "clean", "column", "rows", "join", "schema",
            "ndjson", "analytics", "statistics", "summary", "profile", "query", "warehouse",
        }),
        action_verbs=frozenset({"query", "pivot", "clean", "deduplicate", "merge", "chart", "profile", "transform", "validate"}),
        audiences=frozenset({"analysts", "data", "finance", "operations", "researchers"}),
    ),
    DomainAnchor(
        slug="software-dev-api",
        name="Software Dev, Frontend & API",
        description="Format, diff, test, inspect, and debug JSON, regex, JWTs, APIs, CSS, and source code.",
        icon="code",
        file_types=frozenset({"json", "yaml", "yml", "toml", "xml", "html", "css", "js", "ts", "py", "sql", "graphql", "http"}),
        vocabulary=frozenset({
            "json", "yaml", "toml", "xml", "regex", "regexp", "diff", "jwt", "base64", "uuid",
            "cron", "http", "api", "rest", "graphql", "openapi", "swagger", "curl", "css", "html",
            "minify", "format", "beautify", "lint", "ast", "unicode", "encoding", "webhook", "mock",
        }),
        action_verbs=frozenset({"format", "diff", "validate", "parse", "encode", "decode", "minify", "debug", "inspect", "test"}),
        audiences=frozenset({"developers", "frontend", "backend", "qa", "architects"}),
    ),
    DomainAnchor(
        slug="devops-cloud-infra",
        name="DevOps, Cloud & Infra",
        description="Plan subnets, validate containers, compose manifests, inspect DNS, and size cloud workloads.",
        icon="server",
        file_types=frozenset({"dockerfile", "tf", "hcl", "yaml", "yml", "env", "conf", "ini", "nginx"}),
        vocabulary=frozenset({
            "docker", "kubernetes", "k8s", "helm", "terraform", "cidr", "subnet", "ipv4", "ipv6",
            "dns", "nginx", "caddy", "systemd", "crontab", "chmod", "ssh", "ci", "cd", "pipeline",
            "cloud", "latency", "sre", "uptime", "sla", "container", "compose", "env",
        }),
        action_verbs=frozenset({"calculate", "validate", "generate", "diagnose", "plan", "lint", "benchmark"}),
        audiences=frozenset({"devops", "sre", "sysadmins", "cloud", "developers"}),
    ),
    DomainAnchor(
        slug="cybersecurity-privacy-crypto",
        name="Cybersecurity, Privacy & Crypto",
        description="Hash, encrypt, verify certificates, scrub metadata, and audit security policies locally.",
        icon="shield",
        file_types=frozenset({"pem", "crt", "cer", "der", "csr", "pub", "pgp", "asc", "jwk"}),
        vocabulary=frozenset({
            "hash", "sha256", "hmac", "aes", "rsa", "ecdsa", "encrypt", "decrypt", "password",
            "passphrase", "totp", "otp", "x509", "tls", "ssl", "certificate", "csp", "cors",
            "sri", "pgp", "gpg", "pii", "scrub", "redact", "entropy", "vault", "zero-knowledge",
        }),
        action_verbs=frozenset({"encrypt", "decrypt", "hash", "verify", "audit", "scrub", "generate", "sign"}),
        audiences=frozenset({"security", "privacy", "developers", "compliance", "everyone"}),
    ),
    DomainAnchor(
        slug="ai-prompts-llm",
        name="AI Workflows, Prompts & LLMs",
        description="Count tokens, estimate context budgets, test structured prompts, and evaluate model outputs.",
        icon="sparkles",
        file_types=frozenset({"jsonl", "json", "md", "txt", "gguf", "safetensors"}),
        vocabulary=frozenset({
            "token", "tokens", "tokenizer", "prompt", "llm", "context", "embedding", "vector",
            "rag", "chunk", "chunking", "eval", "rubric", "jsonl", "finetune", "vram", "quantize",
            "cost", "model", "structured", "schema", "agent", "benchmark",
        }),
        action_verbs=frozenset({"count", "chunk", "evaluate", "estimate", "compare", "format", "validate"}),
        audiences=frozenset({"ai", "developers", "researchers", "product", "writers"}),
    ),
    DomainAnchor(
        slug="seo-web-marketing",
        name="SEO, Web & Marketing",
        description="Preview social cards, build sitemaps, validate structured data, and craft campaign links.",
        icon="globe",
        file_types=frozenset({"xml", "html", "txt", "jsonld", "csv"}),
        vocabulary=frozenset({
            "seo", "sitemap", "robots", "opengraph", "og", "twitter", "meta", "schema", "jsonld",
            "canonical", "utm", "campaign", "serp", "readability", "keyword", "redirect", "hreflang",
            "analytics", "conversion", "headline", "social", "marketing", "ctr",
        }),
        action_verbs=frozenset({"preview", "audit", "generate", "validate", "measure", "optimize", "track"}),
        audiences=frozenset({"marketers", "seo", "founders", "writers", "publishers"}),
    ),
    DomainAnchor(
        slug="finance-accounting-quant",
        name="Finance, Accounting & Quant",
        description="Model loans, invoices, compound growth, tax brackets, FX conversions, and cash flows.",
        icon="calculator",
        file_types=frozenset({"csv", "ofx", "qif", "xlsx", "pdf"}),
        vocabulary=frozenset({
            "loan", "mortgage", "amortization", "interest", "compound", "roi", "irr", "npv",
            "invoice", "receipt", "tax", "vat", "margin", "markup", "payroll", "salary", "budget",
            "currency", "fx", "bond", "dividend", "retirement", "runway", "saas", "mrr", "arr",
        }),
        action_verbs=frozenset({"calculate", "model", "forecast", "generate", "amortize", "reconcile", "compare"}),
        audiences=frozenset({"finance", "freelancers", "founders", "accountants", "everyone"}),
    ),
    DomainAnchor(
        slug="legal-governance-hr-ops",
        name="Legal, Governance, HR & Ops",
        description="Compare clauses, draft policies, track compliance checklists, and structure team workflows.",
        icon="briefcase",
        file_types=frozenset({"docx", "pdf", "md", "txt", "ics"}),
        vocabulary=frozenset({
            "legal", "contract", "clause", "redline", "nda", "gdpr", "ccpa", "hipaa", "soc2",
            "policy", "privacy", "terms", "compliance", "audit", "hr", "onboarding", "raci",
            "okr", "sop", "governance", "risk", "meeting", "minutes", "roster",
        }),
        action_verbs=frozenset({"compare", "redline", "draft", "audit", "check", "structure", "schedule"}),
        audiences=frozenset({"legal", "hr", "operations", "compliance", "managers"}),
    ),
    DomainAnchor(
        slug="academic-research-education",
        name="Academic, Research & Education",
        description="Format citations, manage BibTeX, study with spaced repetition, and prepare scholarly work.",
        icon="graduation-cap",
        file_types=frozenset({"bib", "ris", "csl", "tex", "pdf", "csv"}),
        vocabulary=frozenset({
            "citation", "bibtex", "doi", "apa", "mla", "chicago", "ieee", "latex", "formula",
            "flashcard", "anki", "quiz", "gpa", "grade", "syllabus", "literature", "abstract",
            "hypothesis", "study", "thesis", "paper", "scholar", "academic", "bibliography",
        }),
        action_verbs=frozenset({"cite", "format", "convert", "study", "grade", "summarize", "verify"}),
        audiences=frozenset({"students", "researchers", "educators", "academics"}),
    ),
    DomainAnchor(
        slug="gis-maps-geospatial",
        name="GIS, Maps & Geospatial",
        description="Inspect GeoJSON, convert coordinates, measure routes, and transform GPX or KML tracks.",
        icon="map",
        file_types=frozenset({"geojson", "gpx", "kml", "kmz", "shp", "wkt", "topojson"}),
        vocabulary=frozenset({
            "gis", "map", "geojson", "gpx", "kml", "coordinates", "latitude", "longitude", "utm",
            "mgrs", "wkt", "geohash", "h3", "distance", "haversine", "elevation", "polygon",
            "projection", "epsg", "route", "track", "spatial", "geospatial", "bbox",
        }),
        action_verbs=frozenset({"map", "project", "measure", "convert", "simplify", "validate", "inspect"}),
        audiences=frozenset({"gis", "planners", "travelers", "developers", "researchers"}),
    ),
    DomainAnchor(
        slug="cad-3d-hardware-maker",
        name="CAD, 3D & Hardware Maker",
        description="Inspect STL/OBJ meshes, calculate tolerances, convert DXF/G-code, and plan PCB/maker builds.",
        icon="box",
        file_types=frozenset({"stl", "obj", "gltf", "glb", "dxf", "gcode", "step", "gerber"}),
        vocabulary=frozenset({
            "stl", "obj", "gltf", "mesh", "3d", "cad", "dxf", "gcode", "cnc", "laser", "kerf",
            "filament", "printer", "tolerance", "thread", "gear", "pcb", "resistor", "ohm",
            "capacitor", "led", "awg", "voltage", "circuit", "maker", "electronics",
        }),
        action_verbs=frozenset({"inspect", "slice", "measure", "convert", "calculate", "verify", "preview"}),
        audiences=frozenset({"makers", "hardware", "designers", "fabricators"}),
    ),
    DomainAnchor(
        slug="science-math-computing",
        name="Science, Math & Computing",
        description="Solve equations, manipulate matrices, balance chemistry, and convert scientific units.",
        icon="atom",
        file_types=frozenset({"csv", "tex", "mol", "sdf", "json"}),
        vocabulary=frozenset({
            "math", "matrix", "algebra", "calculus", "integral", "derivative", "statistics",
            "regression", "probability", "distribution", "anova", "chemistry", "molar", "stoichiometry",
            "periodic", "physics", "unit", "units", "si", "graph", "equation", "scientific", "binary",
        }),
        action_verbs=frozenset({"solve", "compute", "plot", "convert", "balance", "simulate", "analyze"}),
        audiences=frozenset({"scientists", "students", "analysts", "researchers"}),
    ),
    DomainAnchor(
        slug="health-informatics-athletics",
        name="Health Informatics & Athletics",
        description="Parse HL7/FHIR records, plan race pacing, analyze training zones, and track nutrition math.",
        icon="heart-pulse",
        file_types=frozenset({"hl7", "fhir", "json", "tcx", "fit", "gpx"}),
        vocabulary=frozenset({
            "fhir", "hl7", "dicom", "clinical", "pace", "marathon", "vo2", "heart", "zone",
            "cadence", "power", "ftp", "macro", "hydration", "sleep", "bmi", "tdee", "workout",
            "athletics", "training", "health", "biometrics",
        }),
        action_verbs=frozenset({"calculate", "parse", "validate", "plan", "analyze", "track"}),
        audiences=frozenset({"athletes", "clinicians", "coaches", "everyone"}),
    ),
    DomainAnchor(
        slug="web-scraping-automation",
        name="Web Extraction & Automation",
        description="Extract tables, test CSS/XPath selectors, parse feeds, and clean structured web captures.",
        icon="workflow",
        file_types=frozenset({"html", "xml", "rss", "atom", "har", "json", "csv"}),
        vocabulary=frozenset({
            "scrape", "extract", "selector", "xpath", "css", "dom", "rss", "atom", "feed",
            "har", "crawl", "link", "links", "table", "automate", "webhook", "pipeline", "parse",
        }),
        action_verbs=frozenset({"extract", "scrape", "parse", "select", "clean", "automate", "transform"}),
        audiences=frozenset({"analysts", "developers", "researchers", "marketers"}),
    ),
    DomainAnchor(
        slug="web-publishing-cms-nocode",
        name="Web Publishing & No-Code",
        description="Build email-safe HTML, craft landing blocks, convert Markdown to CMS posts, and check WCAG.",
        icon="layout",
        file_types=frozenset({"html", "md", "css", "rss", "json"}),
        vocabulary=frozenset({
            "cms", "blog", "newsletter", "email", "mjml", "wcag", "accessibility", "a11y",
            "typography", "scale", "grid", "flexbox", "embed", "widget", "notion", "webflow",
            "wordpress", "ghost", "publish", "static",
        }),
        action_verbs=frozenset({"build", "preview", "inline", "convert", "check", "publish", "style"}),
        audiences=frozenset({"creators", "publishers", "designers", "nocode", "marketers"}),
    ),
    DomainAnchor(
        slug="ecommerce-retail-supply-chain",
        name="E-Commerce, Retail & Supply Chain",
        description="Generate barcodes and SKUs, price landed costs, plan carton packing, and audit product feeds.",
        icon="shopping-bag",
        file_types=frozenset({"csv", "xml", "xlsx", "svg", "png"}),
        vocabulary=frozenset({
            "sku", "barcode", "ean", "upc", "gtin", "qr", "inventory", "reorder", "eoq",
            "shipping", "freight", "dim", "carton", "pallet", "landed", "duty", "tariff",
            "shopify", "product", "feed", "pricing", "discount", "bundle", "ecommerce", "retail",
        }),
        action_verbs=frozenset({"generate", "calculate", "price", "pack", "validate", "audit"}),
        audiences=frozenset({"merchants", "operations", "supply-chain", "founders"}),
    ),
    DomainAnchor(
        slug="architecture-realestate-construction",
        name="Architecture, Real Estate & Construction",
        description="Estimate concrete, framing, floor area, solar tilt, cap rates, and architectural scale drawings.",
        icon="building",
        file_types=frozenset({"dxf", "pdf", "csv", "svg"}),
        vocabulary=frozenset({
            "floorplan", "sqft", "area", "scale", "concrete", "lumber", "roof", "pitch", "stair",
            "paint", "tile", "hvac", "btu", "solar", "azimuth", "caprate", "rental", "property",
            "real-estate", "construction", "blueprint", "architecture", "material", "takeoff",
        }),
        action_verbs=frozenset({"estimate", "measure", "scale", "calculate", "plan", "compare"}),
        audiences=frozenset({"architects", "builders", "investors", "homeowners"}),
    ),
    DomainAnchor(
        slug="hardware-diagnostics-everyday",
        name="Hardware Diagnostics & Everyday",
        description="Test displays, keyboards, microphones, time zones, QR codes, timers, and everyday utilities.",
        icon="sliders",
        file_types=frozenset({"ics", "vcf", "txt", "svg"}),
        vocabulary=frozenset({
            "keyboard", "mouse", "gamepad", "monitor", "dead-pixel", "refresh", "microphone",
            "speaker", "camera", "timezone", "world-clock", "countdown", "pomodoro", "calendar",
            "ics", "vcard", "qr", "wifi", "unit", "date", "age", "stopwatch", "everyday",
        }),
        action_verbs=frozenset({"test", "diagnose", "check", "generate", "convert", "time", "schedule"}),
        audiences=frozenset({"everyone", "remote-workers", "travelers", "support"}),
    ),
)

ANCHOR_BY_SLUG: dict[str, DomainAnchor] = {a.slug: a for a in DOMAIN_ANCHORS}

_TOKEN_RE = re.compile(r"[a-z0-9][a-z0-9+\-]{1,31}")
_STOPWORDS = frozenset({
    "the", "and", "for", "with", "from", "into", "your", "that", "this", "tool", "tools",
    "studio", "online", "fast", "free", "browser", "local", "file", "files", "data",
    "make", "create", "build", "using", "across", "all", "one", "instant", "private",
    "workspace", "tab", "tabs", "mode", "option", "options", "help", "guide", "input", "output",
})

# Weight breakdown (sum = 1.0)
W_MIME = 0.35
W_VOCAB = 0.35
W_VERB_AUDIENCE = 0.20
W_HINT = 0.10

EMERGENT_AFFINITY_THRESHOLD = 0.35
EMERGENT_MIN_CLUSTER = 3
EMERGENT_PAIRWISE_THRESHOLD = 0.25


def _tokenize(text: str) -> list[str]:
    if not text:
        return []
    return [tok for tok in _TOKEN_RE.findall(text.lower()) if tok not in _STOPWORDS]


def _build_anchor_idf() -> dict[str, float]:
    n = len(DOMAIN_ANCHORS)
    df: Counter[str] = Counter()
    for anchor in DOMAIN_ANCHORS:
        terms = set(anchor.vocabulary) | set(anchor.action_verbs) | set(anchor.file_types)
        for term in terms:
            df[term.lower()] += 1
    return {term: math.log((n + 1.0) / (count + 0.5)) + 1.0 for term, count in df.items()}


_ANCHOR_IDF = _build_anchor_idf()


def _extract_studio_features(manifest: dict[str, Any]) -> dict[str, Any]:
    signals = manifest.get("categorizer_signals") or {}
    file_types = {
        str(ft).lower().lstrip(".")
        for ft in (signals.get("file_types") or []) + (signals.get("mime_types") or [])
        if ft
    }
    action_verbs = {str(v).lower().strip() for v in (signals.get("action_verbs") or []) if v}
    audiences = {str(a).lower().strip() for a in (signals.get("audience") or signals.get("audiences") or []) if a}
    hint = str(signals.get("hint_category") or "").strip().lower()

    text_parts: list[str] = [
        str(manifest.get("name") or ""),
        str(manifest.get("tagline") or ""),
        " ".join(str(t) for t in (signals.get("domain_terms") or [])),
    ]
    for sub in manifest.get("sub_tools") or []:
        text_parts.append(str(sub.get("title") or ""))
        text_parts.append(str(sub.get("summary") or ""))
        text_parts.extend(str(p) for p in (sub.get("intent_phrases") or []))
        for verb in _tokenize(str(sub.get("title") or "")):
            action_verbs.add(verb)

    tokens = _tokenize(" ".join(text_parts))
    return {
        "file_types": file_types,
        "tokens": tokens,
        "token_counts": Counter(tokens),
        "token_set": set(tokens),
        "action_verbs": action_verbs,
        "audiences": audiences,
        "hint": hint,
    }


def _score_against_anchor(features: dict[str, Any], anchor: DomainAnchor) -> float:
    # 1. MIME / artifact signature overlap (35%)
    ft_studio: set[str] = features["file_types"]
    if ft_studio:
        ft_hits = len(ft_studio & anchor.file_types)
        mime_score = min(1.0, ft_hits / max(1.0, min(len(ft_studio), 3.0)))
    else:
        mime_score = 0.0

    # 2. BM25 / TF-IDF vocabulary overlap (35%)
    token_counts: Counter[str] = features["token_counts"]
    k1 = 1.5
    weighted_hits = 0.0
    for term in anchor.vocabulary:
        tf = token_counts.get(term, 0)
        if tf > 0:
            idf = _ANCHOR_IDF.get(term, 1.5)
            bm25_tf = (tf * (k1 + 1.0)) / (tf + k1)
            weighted_hits += idf * bm25_tf
    # Normalize smoothly so 3–4 distinctive domain matches yield strong ~0.85–1.0 score
    vocab_score = min(1.0, weighted_hits / 8.5)

    # 3. Action-verb & audience profile (20%)
    verb_hits = len(features["action_verbs"] & anchor.action_verbs)
    aud_hits = len(features["audiences"] & anchor.audiences)
    verb_part = min(1.0, verb_hits / 2.0) if features["action_verbs"] else 0.0
    aud_part = min(1.0, aud_hits / 1.5) if features["audiences"] else 0.0
    profile_score = 0.6 * verb_part + 0.4 * aud_part

    # 4. Optional author tie-breaker hint (10%)
    hint_score = 1.0 if features["hint"] == anchor.slug else 0.0

    total = (
        W_MIME * mime_score
        + W_VOCAB * vocab_score
        + W_VERB_AUDIENCE * profile_score
        + W_HINT * hint_score
    )
    return round(min(1.0, total), 4)


def _redirects_file(base_dir: Path) -> Path:
    if os.environ.get("VERCEL"):
        out = Path("/tmp/solviqua/_generated")
    else:
        out = base_dir / "_generated"
    out.mkdir(parents=True, exist_ok=True)
    return out / "redirects_301.json"


def load_redirect_map(base_dir: Path) -> dict[str, str]:
    """Load persisted 301 redirects (emergent re-categorizations + legacy paths)."""
    defaults = {
        "/docs-guide": "/docs",
        "/docs-guide/": "/docs",
    }
    path = _redirects_file(base_dir)
    if path.exists():
        try:
            stored = json.loads(path.read_text(encoding="utf-8"))
            if isinstance(stored, dict):
                defaults.update({str(k): str(v) for k, v in stored.items()})
        except Exception:
            pass
    return defaults


def record_redirects(base_dir: Path, new_entries: dict[str, str]) -> dict[str, str]:
    """Append newly superseded paths to the persistent 301 redirect log."""
    current = load_redirect_map(base_dir)
    changed = False
    for old_path, target_path in new_entries.items():
        if old_path and target_path and old_path != target_path and current.get(old_path) != target_path:
            current[old_path] = target_path
            changed = True
    if changed:
        path = _redirects_file(base_dir)
        try:
            path.write_text(json.dumps(current, indent=2, sort_keys=True), encoding="utf-8")
        except OSError:
            pass
    return current


def _pairwise_similarity(tokens_a: set[str], tokens_b: set[str]) -> float:
    if not tokens_a or not tokens_b:
        return 0.0
    inter = len(tokens_a & tokens_b)
    if inter == 0:
        return 0.0
    return inter / math.sqrt(len(tokens_a) * len(tokens_b))


def _synthesize_emergent_category(cluster_studios: list[tuple[dict[str, Any], dict[str, Any]]]) -> dict[str, Any]:
    """Deterministically generate a clean slug & display name from shared cluster terms."""
    df: Counter[str] = Counter()
    tf: Counter[str] = Counter()
    for _, feat in cluster_studios:
        for tok in feat["token_set"]:
            if len(tok) >= 3 and not tok.isdigit():
                df[tok] += 1
        for tok, count in feat["token_counts"].items():
            if len(tok) >= 3 and not tok.isdigit():
                tf[tok] += count

    # Prefer terms shared across >= 2 studios in the cluster
    ranked = sorted(
        df.keys(),
        key=lambda t: (df[t], tf[t], -len(t), t),
        reverse=True,
    )
    top_terms = [t for t in ranked if df[t] >= 2][:2] or ranked[:2] or ["emergent", "studio"]
    slug = "-".join(re.sub(r"[^a-z0-9]+", "", term) for term in top_terms if term)[:48]
    if slug in ANCHOR_BY_SLUG or not slug:
        slug = f"emergent-{slug or 'domain'}"
    title = " & ".join(term.replace("-", " ").title() for term in top_terms)
    return {
        "slug": slug,
        "name": title,
        "description": f"Auto-grouped studios centered around {', '.join(top_terms)}.",
        "icon": "layers",
        "emergent": True,
    }


def categorize_studios(
    manifests: list[dict[str, Any]],
    *,
    base_dir: Path,
    previous_assignments: dict[str, str] | None = None,
) -> tuple[dict[str, dict[str, Any]], list[dict[str, Any]], dict[str, str]]:
    """Assign primary canonical category + up to 2 secondary tags for every live studio.

    Returns:
        assignments: map of studio_slug -> {primary_category, secondary_categories, affinity_score, scores}
        active_categories: sorted list of categories having >= 1 live studio
        redirects: merged persistent 301 redirect map
    """
    features_by_slug: dict[str, dict[str, Any]] = {}
    scores_by_slug: dict[str, list[tuple[str, float]]] = {}
    unmapped: list[tuple[dict[str, Any], dict[str, Any]]] = []
    assignments: dict[str, dict[str, Any]] = {}
    emergent_meta: dict[str, dict[str, Any]] = {}

    for manifest in manifests:
        slug = manifest["slug"]
        feat = _extract_studio_features(manifest)
        features_by_slug[slug] = feat
        scored = sorted(
            ((anchor.slug, _score_against_anchor(feat, anchor)) for anchor in DOMAIN_ANCHORS),
            key=lambda item: (item[1], item[0]),
            reverse=True,
        )
        scores_by_slug[slug] = scored
        best_slug, best_score = scored[0]

        if best_score >= EMERGENT_AFFINITY_THRESHOLD:
            secondary = [cat for cat, sc in scored[1:3] if sc >= 0.20]
            assignments[slug] = {
                "primary_category": best_slug,
                "secondary_categories": secondary,
                "affinity_score": best_score,
                "emergent": False,
            }
        else:
            unmapped.append((manifest, feat))

    # Emergent category clustering for unmapped studios (< 0.35 affinity)
    claimed_unmapped: set[str] = set()
    if len(unmapped) >= EMERGENT_MIN_CLUSTER:
        for i, (m_i, f_i) in enumerate(unmapped):
            s_i = m_i["slug"]
            if s_i in claimed_unmapped:
                continue
            cluster = [(m_i, f_i)]
            for j, (m_j, f_j) in enumerate(unmapped):
                if i == j or m_j["slug"] in claimed_unmapped:
                    continue
                if _pairwise_similarity(f_i["token_set"], f_j["token_set"]) >= EMERGENT_PAIRWISE_THRESHOLD:
                    cluster.append((m_j, f_j))
            if len(cluster) >= EMERGENT_MIN_CLUSTER:
                meta = _synthesize_emergent_category(cluster)
                cat_slug = meta["slug"]
                emergent_meta[cat_slug] = meta
                for m_c, _ in cluster:
                    c_slug = m_c["slug"]
                    claimed_unmapped.add(c_slug)
                    top_secondary = [cat for cat, sc in scores_by_slug[c_slug][:2] if sc >= 0.12]
                    assignments[c_slug] = {
                        "primary_category": cat_slug,
                        "secondary_categories": top_secondary,
                        "affinity_score": scores_by_slug[c_slug][0][1],
                        "emergent": True,
                    }

    # Any remaining unmapped studios (< 3 peers) map deterministically to best anchor
    for manifest, _ in unmapped:
        slug = manifest["slug"]
        if slug in assignments:
            continue
        scored = scores_by_slug[slug]
        best_slug, best_score = scored[0]
        if best_score <= 0.0:
            best_slug = "hardware-diagnostics-everyday"
        secondary = [cat for cat, sc in scored[1:3] if sc >= 0.15 and cat != best_slug]
        assignments[slug] = {
            "primary_category": best_slug,
            "secondary_categories": secondary,
            "affinity_score": best_score,
            "emergent": False,
        }

    # Record 301 redirects if any studio moved from a prior canonical category
    new_redirects: dict[str, str] = {}
    if previous_assignments:
        for studio_slug, old_cat in previous_assignments.items():
            if studio_slug in assignments:
                new_cat = assignments[studio_slug]["primary_category"]
                if old_cat and new_cat and old_cat != new_cat:
                    new_redirects[f"/category/{old_cat}/{studio_slug}"] = f"/tool/{studio_slug}"
                    # If old category is now empty, redirect old category URL to the new emergent/canonical category
                    still_has_old = any(a["primary_category"] == old_cat for a in assignments.values())
                    if not still_has_old:
                        new_redirects[f"/category/{old_cat}"] = f"/category/{new_cat}"

    redirects = record_redirects(base_dir, new_redirects)

    # Assemble strictly non-empty active categories (>= 1 live studio)
    counts: Counter[str] = Counter(a["primary_category"] for a in assignments.values())
    active_categories: list[dict[str, Any]] = []
    for cat_slug, count in counts.items():
        if count < 1:
            continue
        if cat_slug in ANCHOR_BY_SLUG:
            anchor = ANCHOR_BY_SLUG[cat_slug]
            active_categories.append({
                "slug": anchor.slug,
                "name": anchor.name,
                "description": anchor.description,
                "icon": anchor.icon,
                "studio_count": count,
                "emergent": False,
            })
        elif cat_slug in emergent_meta:
            em = emergent_meta[cat_slug]
            active_categories.append({
                "slug": em["slug"],
                "name": em["name"],
                "description": em["description"],
                "icon": em["icon"],
                "studio_count": count,
                "emergent": True,
            })

    active_categories.sort(key=lambda c: (-c["studio_count"], c["name"]))
    return assignments, active_categories, redirects
