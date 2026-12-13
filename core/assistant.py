"""
Solviqua Assist (`core/assistant.py`).

Multilingual natural-language companion finder and error-code diagnostic engine supporting:
English (en), Arabic (ar), Urdu / Roman Urdu (ur), Spanish (es), and French (fr).
Detects user intent across all 30 categories, diagnoses structured tool error codes with concrete
fix steps + companion tool routing, and suggests multi-step companion workflows.
"""
from __future__ import annotations

import re
from typing import Any

from core.registry import CATEGORY_META, REGISTRY

INTENT_KEYWORDS: dict[str, list[str]] = {
    "ai_visual_studio": ["logo", "monogram", "wallpaper", "avatar", "identicon", "duotone", "isometric", "mockup", "ai image", "شعار", "لوگو", "تصویر بناؤ", "logotipo", "créer logo"],
    "ai_video_motion": ["ken burns", "kinetic", "storyboard", "shorts", "reels", "lower third", "countdown", "audiogram", "gif maker", "فيديو", "ویڈیو", "animación", "vidéo"],
    "voice_audio_mastering": ["audio", "voice", "tts", "podcast", "denoise", "loudness", "lufs", "mp3", "wav", "trimmer", "صوت", "آڈیو", "sonido", "audio nettoyer"],
    "video_stream_downloader": ["download", "video", "reel", "reels", "shorts", "youtube", "mp4", "hls", "dash", "m3u8", "subtitle", "vtt", "srt", "descargar", "télécharger", "تحميل فيديو", "ویڈیو ڈاؤن لوڈ"],
    "web_intelligence": ["markdown", "table csv", "html table", "flipbook", "rss", "atom", "opengraph", "json-ld", "tech stack", "link graph", "extract", "scrape", "استخراج"],
    "website_builder": ["website", "landing", "portfolio", "site", "html", "page", "waitlist", "pricing", "ویب سائٹ", "website banao", "sitio web", "site web", "موقع"],
    "wordpress_cms": ["wordpress", "wp", "plugin", "theme.json", "gutenberg", "block.json", "htaccess", "cpt", "woocommerce", "wp-cli", "ووردبريس"],
    "fullstack_pwa": ["fastapi", "express", "pwa", "manifest", "service worker", "openapi", "drizzle", "prisma", "playwright", "sse", "rate limit"],
    "technical_seo_auditors": ["seo", "audit", "crawl", "broken link", "sitemap", "robots", "redirect", "ssl", "tls", "headers", "hreflang", "canonical", "soft 404", "spf", "dmarc", "auditoría", "فحص الموقع", "audit seo", "ویب سائٹ چیک"],
    "seo_research_growth": ["json-ld", "rich snippet", "flesch", "ngram", "serp", "utm", "faqpage", "keyword cluster", "cannibalization", "ice score", "content brief"],
    "deep_research": ["research", "paper", "arxiv", "doi", "bibtex", "citation", "wikipedia", "academic", "openalex", "crossref", "pico", "prisma", "bayes", "تحقیق", "investigación", "recherche", "بحث علمي"],
    "study_memory_lab": ["study", "flashcard", "flip card", "anki", "mind map", "quiz", "gpa", "summarize", "sm-2", "cornell", "feynman", "پڑھائی", "estudio", "étude", "دراسة"],
    "content_social_growth": ["repurpose", "carousel", "linkedin", "x thread", "youtube chapters", "srt", "vtt", "hook", "content calendar", "newsletter", "quote card"],
    "workflow_automation": ["n8n", "webhook", "github actions", "ci/cd", "hmac", "backoff", "state machine", "idempotency", "automation", "slack block", "runbook"],
    "freelance_agency_ops": ["invoice", "receipt", "proposal", "sow", "freelance", "hourly rate", "retainer", "sla", "gantt", "agency", "milestone", "factura", "فاتورة", "facture"],
    "smart_documents_ocr": ["pdf", "ocr", "scan", "redact", "pii", "bates", "markdown to pdf", "document", "compress pdf", "پی ڈی ایف", "documento", "مستند", "compresser pdf"],
    "image_design_studio": ["image", "photo", "compress", "resize", "exif", "favicon", "og banner", "png", "jpg", "webp", "svg", "colorblind", "تصویر", "imagen", "صورة", "comprimir imagen", "compresser image"],
    "uiux_accessibility": ["color", "contrast", "wcag", "accessibility", "a11y", "clamp", "fluid type", "palette", "design tokens", "tonal ramp", "رنگ", "contraste", "تباين", "accessibilité"],
    "frontend_dev_lab": ["typescript", "zod", "json to ts", "minify", "css", "base64", "data uri", "tailwind", "grid", "flexbox", "shadow"],
    "backend_api_db": ["curl", "fetch", "httpx", "pydantic", "sql", "ddl", "postgres", "yaml", "xml", "api diff", "graphql", "migration"],
    "cybersecurity_network": ["password", "jwt", "hash", "sha256", "checksum", "dns", "redos", "sri", "ssrf", "totp", "cvss", "ssh", "security", "پاس ورڈ", "seguridad", "sécurité", "أمان"],
    "devops_cloud": ["cron", "crontab", "cidr", "subnet", "nginx", "docker", "compose", "env", "secret leak", "systemd", "caddy", "kubernetes", "chmod", "ufw", "sre"],
    "data_analytics": ["csv", "pivot", "diff", "ab test", "z-test", "regression", "cohort", "heatmap", "histogram", "sparkline", "outlier", "analytics", "profiler"],
    "finance_business_math": ["margin", "profit", "roi", "saas", "mrr", "ltv", "cac", "loan", "emi", "compound", "roas", "rule of 40", "npv", "eoq", "cap table", "finanzas", "تمويل"],
    "gaming_esports": ["fps", "cm/360", "edpi", "valorant", "cs2", "crosshair", "fov", "twitch", "bracket", "esports", "obs", "elo", "tickrate", "ttk", "minecraft", "dice"],
    "creator_entertainment": ["panorama", "film look", "lut", "podcast cover", "video bitrate", "bpm", "delay", "chords", "transpose", "lighting", "sd card", "exposure", "timelapse", "capo"],
    "fitness_performance": ["tdee", "bmr", "macros", "riegel", "5k", "marathon", "1rm", "karvonen", "heart rate", "dots", "barbell", "pace", "hydration", "vo2max", "ftp", "protein", "sleep"],
    "culinary_recipes": ["recipe", "themealdb", "cook", "meal", "fridge", "grocery", "sourdough", "coffee", "espresso", "baking", "oven", "roast", "pizza dough", "brine", "کھانا", "receta", "وصفة", "recette"],
    "everyday_productivity": ["qr code", "wifi qr", "vcard", "zip", "zip bomb", "timezone", "meeting", "business days", "unit converter", "dedupe", "unix", "epoch", "pomodoro", "kanban", "eisenhower", "bill split"],
    "writing_language_craft": ["readability", "passive voice", "headline", "markdown toc", "rtl brief", "filler words", "sentence rhythm", "slug", "ttr", "bluf email", "proofread", "cta", "press release", "plain english"],
}

ERROR_DIAGNOSES: dict[str, dict[str, Any]] = {
    "SSRF_BLOCKED": {
        "title": "Private or Local Network Address Blocked",
        "explanation": "Solviqua blocks loopback (127.0.0.1), private LAN (10.x, 192.168.x), and cloud metadata IPs to keep self-hosted deployments safe.",
        "steps": [
            "Replace localhost or private IP addresses with a public https:// domain.",
            "If inspecting a staging site, expose it on a public domain with TLS or test with https://example.com.",
        ],
        "companion_tool_id": "ssrf_url_guard_tester",
    },
    "SSRF_DNS_BLOCKED": {
        "title": "Domain Resolved to Restricted Internal IP",
        "explanation": "DNS resolution for this hostname returned a loopback, link-local, or private network address.",
        "steps": [
            "Verify the domain's public DNS A/AAAA records point to a routable internet address.",
            "Test public DNS resolution with the DNS Record Inspector.",
        ],
        "companion_tool_id": "dns_spf_dmarc_auditor",
    },
    "WAF_BOT_WALL": {
        "title": "Target Site Presented a Bot Challenge (blocked_by_waf)",
        "explanation": "The destination firewall (Cloudflare, Akamai, or DataDome) returned an automated verification page instead of real HTML. Scores are withheld to avoid false low grades.",
        "steps": [
            "Confirm the target URL opens normally in a browser without a CAPTCHA.",
            "Re-run with Playwright headless rendering or allowlist your self-hosted server IP.",
            "For sites you own, audit a direct origin or staging hostname.",
        ],
        "companion_tool_id": "http_security_headers_grader",
    },
    "DRM_PROTECTED": {
        "title": "DRM-Protected Media Refused",
        "explanation": "The stream manifest uses Widevine, PlayReady, FairPlay, or SAMPLE-AES encryption.",
        "steps": [
            "Solviqua strictly refuses encrypted or DRM-restricted streams.",
            "Provide a public, unencrypted MP4, WebM, or open HLS URL instead.",
        ],
        "companion_tool_id": "hls_variant_bitrate_table",
    },
    "FFMPEG_MISSING": {
        "title": "FFmpeg Binary Not Found",
        "explanation": "Audio/video rendering requires FFmpeg or the bundled imageio-ffmpeg wheel.",
        "steps": [
            "Run `pip install --prefer-binary imageio-ffmpeg` inside your virtual environment.",
            "Restart Solviqua so the automatic FFmpeg executable bridge activates.",
        ],
        "companion_tool_id": "audio_spectrum_inspector",
    },
    "CORRUPT_IMAGE": {
        "title": "Invalid or Corrupt Image File Signature",
        "explanation": "The uploaded file's magic bytes do not match PNG, JPEG, GIF, WebP, or SVG — it may be truncated or a renamed text file.",
        "steps": [
            "Open the file locally to confirm it renders as an image.",
            "Re-export as PNG, JPEG, WebP, or SVG and upload again.",
        ],
        "companion_tool_id": "image_privacy_optimizer",
    },
    "CORRUPT_PDF": {
        "title": "Invalid PDF Header Signature",
        "explanation": "The file does not begin with a valid `%PDF-` magic header.",
        "steps": [
            "Confirm the file is a real PDF document rather than an HTML error page or renamed text file.",
            "Re-save the source document as PDF/A and retry.",
        ],
        "companion_tool_id": "pdf_permission_inspector",
    },
    "PDF_PASSWORD_LOCKED": {
        "title": "Password-Encrypted PDF Detected",
        "explanation": "This PDF contains an `/Encrypt` dictionary and cannot be compressed or OCR'd while locked.",
        "steps": [
            "Inspect its encryption permissions in the PDF Permission Inspector.",
            "Unlock or print an unencrypted copy locally, then re-run compression or OCR.",
        ],
        "companion_tool_id": "pdf_permission_inspector",
    },
    "CORRUPT_ZIP": {
        "title": "Invalid ZIP Archive Header",
        "explanation": "The uploaded archive is missing the standard PK ZIP header signature or is truncated.",
        "steps": [
            "Verify the archive opens cleanly with `unzip -t` or your OS archiver.",
            "Re-package the files into a fresh `.zip` archive and upload again.",
        ],
        "companion_tool_id": "zip_security_auditor",
    },
    "CORRUPT_MEDIA": {
        "title": "Unrecognized Audio or Video Container",
        "explanation": "Magic-byte inspection did not detect a valid MP4, MKV, WebM, WAV, MP3, OGG, or FLAC header.",
        "steps": [
            "Confirm the file is not an HTML download stub or zero-byte capture.",
            "Convert to standard MP4 or 16-bit PCM WAV before uploading.",
        ],
        "companion_tool_id": "audio_spectrum_inspector",
    },
    "EMPTY_FILE": {
        "title": "Empty (0-Byte) File Uploaded",
        "explanation": "The selected file contains zero bytes of data.",
        "steps": [
            "Choose a non-empty file or tap a built-in sample preset to test the workspace.",
        ],
        "companion_tool_id": "",
    },
    "JOB_TIMEOUT": {
        "title": "Execution Timed Out Safely",
        "explanation": "The worker stopped this job cleanly after hitting its wall-clock safety limit and cleaned up partial temp files.",
        "steps": [
            "Reduce input size, choose a faster preset, or verify the target URL responds quickly.",
            "Retry with Fresh Run enabled once the remote origin is healthy.",
        ],
        "companion_tool_id": "",
    },
    "JOB_CANCELLED": {
        "title": "Job Cancelled Cleanly",
        "explanation": "Cooperative cancellation stopped active subprocesses and purged partial workspace files.",
        "steps": [
            "Adjust your settings or preset and click Run to start a fresh execution.",
        ],
        "companion_tool_id": "",
    },
    "VALIDATION_REQUIRED": {
        "title": "Required Input Missing",
        "explanation": "One or more required fields were left blank.",
        "steps": [
            "Fill in the highlighted field or click a 1-tap sample chip above the workspace.",
        ],
        "companion_tool_id": "",
    },
    "REDOS_DETECTED": {
        "title": "Catastrophic Regex Backtracking (ReDoS)",
        "explanation": "Nested quantifiers caused exponential backtracking and were terminated safely by the timeout sandbox.",
        "steps": [
            "Remove nested quantifiers like `(a+)+` or `(.*)*` and replace with atomic/possessive or linear character classes.",
            "Verify your revised pattern inside the ReDoS Regex Safety Scanner.",
        ],
        "companion_tool_id": "redos_regex_safety_scanner",
    },
    "INVALID_JSON": {
        "title": "Malformed JSON Syntax",
        "explanation": "The JSON parser encountered unexpected tokens, trailing commas, or unquoted keys.",
        "steps": [
            "Inspect the exact line/column caret (`^`) pointer in the diagnostic message.",
            "Validate and auto-format the payload in the JSON Schema & Linter Workbench.",
        ],
        "companion_tool_id": "json_to_typescript_zod",
    },
    "INVALID_XML": {
        "title": "Malformed or Unsafe XML Document",
        "explanation": "XML parsing failed due to unclosed tags, malformed entities, or blocked DTD/XXE declarations.",
        "steps": [
            "Remove `<!DOCTYPE>` / `<!ENTITY>` declarations and verify matching opening/closing tags.",
        ],
        "companion_tool_id": "yaml_xml_json_converter",
    },
}

GREETINGS_BY_LANG = {
    "en": "Here are the best matching Solviqua workspaces, diagnostics, and next-step workflows.",
    "ar": "إليك أفضل أدوات سولفيكوا المطابقة والتشخيص وسير العمل المقترح.",
    "ur": "یہ آپ کی ضرورت کے مطابق بہترین سولفيکوا ٹولز، حل اور اگلے مراحل ہیں۔",
    "es": "Aquí tienes las herramientas de Solviqua más relevantes, el diagnóstico y el flujo recomendado.",
    "fr": "Voici les outils Solviqua les plus adaptés, le diagnostic ainsi que le flux conseillé.",
}


def detect_language(text: str, explicit_lang: str | None = None) -> str:
    if explicit_lang in GREETINGS_BY_LANG:
        return explicit_lang
    if re.search(r"[\u0600-\u06FF]", text):
        if re.search(r"[ےٹڈڑہپچگ]", text):
            return "ur"
        return "ar"
    lower = text.lower()
    if any(w in lower for w in ("karna", "banao", "chahiye", "mera", "kaise", "hai", "madad", "theek")):
        return "ur"
    if any(w in lower for w in ("cómo", "quiero", "herramienta", "sitio web", "comprimir", "auditoría", "arreglar")):
        return "es"
    if any(w in lower for w in ("comment", "outil", "compresser", "télécharger", "site web", "corriger")):
        return "fr"
    return "en"


def assist_query(message: str, *, lang: str | None = None, error_code: str | None = None) -> dict[str, Any]:
    """Process a natural-language user question or error code and return recommendations."""
    detected_lang = detect_language(message, explicit_lang=lang)
    lower = message.lower().strip()

    diagnosis = None
    matched_code = ""
    if error_code and error_code.upper() in ERROR_DIAGNOSES:
        matched_code = error_code.upper()
        diagnosis = ERROR_DIAGNOSES[matched_code]
    else:
        for code in ERROR_DIAGNOSES:
            if code.lower() in lower:
                matched_code = code
                diagnosis = ERROR_DIAGNOSES[code]
                break
        if not diagnosis:
            if "127.0.0.1" in lower or "localhost" in lower or "ssrf" in lower or "169.254" in lower:
                matched_code = "SSRF_BLOCKED"
            elif "403" in lower or "cloudflare" in lower or "blocked_by_waf" in lower or "waf" in lower:
                matched_code = "WAF_BOT_WALL"
            elif "drm" in lower or "widevine" in lower:
                matched_code = "DRM_PROTECTED"
            elif "password" in lower and "pdf" in lower:
                matched_code = "PDF_PASSWORD_LOCKED"
            elif "corrupt" in lower and "pdf" in lower:
                matched_code = "CORRUPT_PDF"
            elif "corrupt" in lower and ("image" in lower or "png" in lower):
                matched_code = "CORRUPT_IMAGE"
            elif "redos" in lower or "backtrack" in lower:
                matched_code = "REDOS_DETECTED"
            elif "timeout" in lower or "timed out" in lower:
                matched_code = "JOB_TIMEOUT"
            elif "ffmpeg" in lower:
                matched_code = "FFMPEG_MISSING"
            if matched_code:
                diagnosis = ERROR_DIAGNOSES[matched_code]

    # Score categories
    cat_scores: list[tuple[int, str]] = []
    for slug, meta in CATEGORY_META.items():
        score = 0
        for kw in INTENT_KEYWORDS.get(slug, []):
            if kw in lower:
                score += 4
        if meta.name.lower() in lower or slug.replace("_", " ") in lower:
            score += 5
        for token in re.findall(r"[a-z0-9]{3,}", lower):
            if token in meta.description.lower() or token in meta.tagline.lower():
                score += 1
        if score > 0:
            cat_scores.append((score, slug))

    cat_scores.sort(key=lambda item: (-item[0], item[1]))
    matched_categories = [CATEGORY_META[slug].model_dump() for _, slug in cat_scores[:3]]

    # Find concrete live tools (prioritize diagnosis companion tool if present)
    matched_tools: list[dict[str, Any]] = []
    seen_ids: set[str] = set()
    if diagnosis and diagnosis.get("companion_tool_id"):
        comp_reg = REGISTRY.get(diagnosis["companion_tool_id"])
        if comp_reg:
            matched_tools.append(comp_reg.spec.model_dump())
            seen_ids.add(comp_reg.spec.id)

    for t in REGISTRY.search(message, limit=5):
        if t.id not in seen_ids:
            matched_tools.append(t.model_dump())
            seen_ids.add(t.id)
    if len(matched_tools) < 2 and matched_categories:
        for cat in matched_categories:
            for t in REGISTRY.list_by_category(cat["slug"])[:2]:
                if t.id not in seen_ids:
                    matched_tools.append(t.model_dump())
                    seen_ids.add(t.id)

    # Build multi-step companion workflow suggestion
    workflow: list[dict[str, str]] = []
    if matched_tools:
        primary = matched_tools[0]
        workflow.append({"step": "1", "tool_id": primary["id"], "title": primary["name"], "action": primary["short_pitch"]})
        for idx, comp in enumerate(REGISTRY.companions_for(primary["id"])[:2], start=2):
            workflow.append({"step": str(idx), "tool_id": comp.id, "title": comp.name, "action": comp.short_pitch})
    elif matched_categories:
        for idx, cat in enumerate(matched_categories[:3], start=1):
            workflow.append({"step": str(idx), "tool_id": "", "title": cat["name"], "action": cat["tagline"]})

    return {
        "language": detected_lang,
        "direction": "rtl" if detected_lang in ("ar", "ur") else "ltr",
        "reply": GREETINGS_BY_LANG.get(detected_lang, GREETINGS_BY_LANG["en"]),
        "error_code": matched_code or None,
        "diagnosis": diagnosis,
        "recommended_tools": matched_tools[:4],
        "recommended_categories": matched_categories,
        "workflow": workflow,
    }
