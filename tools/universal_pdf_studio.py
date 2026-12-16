"""Universal PDF Studio (`tools/universal_pdf_studio.py`).

Flagship Studio #1 in Solviqua:
  Unifies Merge/Split/Organize, Compress, Edit/Forms/Page Numbers,
  Sign/Watermark, Redact/Sanitize, Convert (Images/Markdown/Report), and
  Inspect/Compare/Spread-Split inside one private on-device workspace.

Zero-config single-file drop-in contract:
  - Top-level pure literal ``STUDIO_MANIFEST`` parsed statically via AST.
  - Lazy ``run(tab, params, workdir, progress)`` imports only when invoked.
"""

from __future__ import annotations

STUDIO_MANIFEST = {
    "id": "universal-pdf-studio",
    "slug": "universal_pdf_studio",
    "name": "Universal PDF Studio",
    "tagline": "Merge, split, organize, compress, edit forms, sign, watermark, redact, convert, and inspect PDFs privately on your device.",
    "execution_tier": "browser",
    "cross_origin_isolated": False,
    "supports_batch": True,
    "sample_label": "Load Sample PDFs",
    "localized_aliases": [
        "استوديو PDF الشامل",
        "دمج وضغط ملفات PDF",
        "یونیورسل پی ڈی ایف اسٹوڈیو",
        "Estudio PDF Universal",
        "unir y comprimir PDF",
        "Studio PDF Universel",
        "fusionner et compresser PDF",
    ],
    "categorizer_signals": {
        "file_types": ["pdf", "application/pdf", "png", "jpg", "jpeg", "md", "txt"],
        "domain_terms": [
            "pdf",
            "document",
            "pages",
            "merge",
            "split",
            "organize",
            "compress",
            "sign",
            "signature",
            "watermark",
            "redact",
            "forms",
            "bates",
            "convert",
            "compare",
            "spread",
            "inspect",
        ],
        "action_verbs": [
            "merge",
            "split",
            "compress",
            "sign",
            "redact",
            "annotate",
            "reorder",
            "convert",
            "flatten",
        ],
        "audience": ["office", "legal", "students", "publishers", "writers", "everyone"],
        "hint_category": "documents-publishing",
    },
    "presets": [
        {
            "id": "balanced",
            "label": "Balanced",
            "hint": "Clean everyday quality with smart defaults",
        },
        {
            "id": "compact",
            "label": "Compact",
            "hint": "Smaller file size with stream optimization and metadata cleanup",
        },
        {
            "id": "archival",
            "label": "Highest Clarity",
            "hint": "Preserve original layout and full visual fidelity",
        },
    ],
    "sub_tools": [
        {
            "id": "organize",
            "title": "Organize, Merge & Split",
            "summary": "Combine multiple PDFs, reorder, rotate, duplicate, or remove pages, and split by custom page ranges.",
            "intent_phrases": [
                "merge pdf files",
                "combine multiple pdfs into one",
                "split pdf pages",
                "extract pages from pdf",
                "rotate pdf pages",
                "reorder pdf pages",
                "delete pages from pdf",
            ],
            "aliases": ["دمج PDF", "تقسيم PDF", "unir PDF", "dividir PDF", "fusionner PDF"],
            "supports_batch": True,
            "execution_tier": "browser",
        },
        {
            "id": "compress",
            "title": "Compress & Optimize",
            "summary": "Shrink PDF size across five optimization profiles with object-stream packing and metadata scrubbing.",
            "intent_phrases": [
                "compress pdf",
                "compress a large pdf",
                "reduce pdf file size",
                "shrink pdf for email",
                "optimize pdf under 2mb",
            ],
            "aliases": ["ضغط PDF", "comprimir PDF", "reduire taille PDF"],
            "supports_batch": True,
            "execution_tier": "browser",
        },
        {
            "id": "edit",
            "title": "Edit, Forms & Page Numbers",
            "summary": "Fill interactive PDF form fields, add headers, footers, text stamps, and sequential Bates page numbers.",
            "intent_phrases": [
                "fill pdf form",
                "add page numbers to pdf",
                "bates numbering pdf",
                "add header footer to pdf",
                "edit pdf text stamp",
                "flatten pdf form",
            ],
            "aliases": ["تعبئة نماذج PDF", "numerar paginas PDF", "remplir formulaire PDF"],
            "supports_batch": False,
            "execution_tier": "browser",
        },
        {
            "id": "sign",
            "title": "Sign & Watermark",
            "summary": "Draw or type a crisp signature on any page and add clean diagonal or tiled text watermarks.",
            "intent_phrases": [
                "sign pdf online",
                "add signature to pdf",
                "watermark pdf",
                "stamp confidential on pdf",
                "e-sign pdf locally",
            ],
            "aliases": ["توقيع PDF", "علامة مائية PDF", "firmar PDF", "signer PDF"],
            "supports_batch": False,
            "execution_tier": "browser",
        },
        {
            "id": "redact",
            "title": "Redact & Sanitize",
            "summary": "Permanently mask sensitive regions on chosen pages and scrub hidden author, software, and date metadata.",
            "intent_phrases": [
                "redact pdf",
                "black out text in pdf",
                "remove pdf metadata",
                "sanitize pdf before sharing",
                "strip author info from pdf",
            ],
            "aliases": ["حجب بيانات PDF", "censurar PDF", "masquer PDF"],
            "supports_batch": False,
            "execution_tier": "browser",
        },
        {
            "id": "convert",
            "title": "Convert to & from PDF",
            "summary": "Turn PNG or JPG images and Markdown documents into cleanly typeset PDFs, or export structured reports.",
            "intent_phrases": [
                "images to pdf",
                "jpg to pdf",
                "png to pdf",
                "markdown to pdf",
                "text to pdf",
                "export pdf report",
            ],
            "aliases": ["تحويل الصور إلى PDF", "imagenes a PDF", "images vers PDF"],
            "supports_batch": True,
            "execution_tier": "browser",
        },
        {
            "id": "inspect",
            "title": "Inspect, Compare & Spread Split",
            "summary": "Inspect exact page dimensions and forms, compare two PDFs side by side, or split 2-up landscape spreads.",
            "intent_phrases": [
                "inspect pdf metadata",
                "compare two pdf files",
                "split two page spread pdf",
                "check pdf page size",
                "prepare pdf for ocr",
            ],
            "aliases": ["مقارنة ملفي PDF", "comparar PDF", "comparer PDF"],
            "supports_batch": False,
            "execution_tier": "browser",
        },
    ],
    "workflow_links": [],
    "guide_pages": [
        {
            "title": "Overview",
            "summary": "Universal PDF Studio brings merging, splitting, compression, form filling, signing, redaction, conversion, and inspection into one calm tab.",
            "bullets": [
                "Load one or multiple PDFs once — they stay in memory as you move across every tab.",
                "Use 'Use Output in Workspace' after any step to chain edits (for example: Merge -> Compress -> Sign) without re-uploading.",
            ],
        },
        {
            "title": "Steps & Presets",
            "summary": "Drop your PDFs (or click Load Sample PDFs), choose a tab along the side rail, pick a preset, and press Run Action.",
            "bullets": [
                "Use Balanced for everyday work, Compact for smaller email attachments, or Highest Clarity for print.",
                "Expand Quality & output options only when you want custom filename prefixes, exact coordinates, or metadata controls.",
            ],
        },
        {
            "title": "How It Works & Privacy",
            "summary": "All PDF operations run directly inside your browser memory on your device — your files never leave your computer or phone.",
            "bullets": [
                "Zero uploads, zero accounts, zero watermarks, and works offline once installed.",
                "Real PDF header signatures are verified automatically so corrupted or renamed files are caught safely.",
            ],
        },
    ],
}


def parse_page_ranges_spec(spec: str, total_pages: int) -> list[int]:
    """Parse human page ranges like '1-3, 5, 7-end', 'even', 'odd', or 'all' into 1-based page numbers."""
    if total_pages < 1:
        return []
    cleaned = (spec or "").strip().lower()
    if not cleaned or cleaned == "all":
        return list(range(1, total_pages + 1))
    if cleaned == "even":
        return [p for p in range(1, total_pages + 1) if p % 2 == 0]
    if cleaned == "odd":
        return [p for p in range(1, total_pages + 1) if p % 2 == 1]

    result: list[int] = []
    seen: set[int] = set()
    for part in cleaned.split(","):
        token = part.strip()
        if not token:
            continue
        if "-" in token:
            raw_start, raw_end = token.split("-", 1)
            start = 1 if raw_start.strip() in ("", "start") else int(raw_start.strip())
            end = total_pages if raw_end.strip() in ("", "end", "last") else int(raw_end.strip())
            step = 1 if end >= start else -1
            for page in range(start, end + step, step):
                if 1 <= page <= total_pages and page not in seen:
                    seen.add(page)
                    result.append(page)
        else:
            page = total_pages if token in ("end", "last") else int(token)
            if 1 <= page <= total_pages and page not in seen:
                seen.add(page)
                result.append(page)
    return result


def inspect_pdf_bytes_lightweight(raw: bytes) -> dict:
    """Pure-stdlib lightweight PDF structural verification & header summary."""
    import re
    from core.security import validate_upload_magic

    ext, mime = validate_upload_magic(raw, {"pdf"})
    header_match = re.match(rb"%PDF-(\d+\.\d+)", raw[:24])
    version = header_match.group(1).decode("ascii") if header_match else "unknown"
    page_markers = len(re.findall(rb"/Type\s*/Page\b", raw))
    encrypted = bool(re.search(rb"/Encrypt\b", raw))
    return {
        "ext": ext,
        "mime": mime,
        "pdf_version": version,
        "estimated_pages": max(1, page_markers) if page_markers else 0,
        "encrypted": encrypted,
        "size_bytes": len(raw),
    }


def run(tab: str, params: dict, workdir, progress) -> dict:
    """Lightweight server helper for range parsing & PDF validation; primary execution runs in-browser."""
    import base64
    from core.jobs import ToolError
    from core.security import SecurityError

    active_tab = (tab or "organize").strip().lower()
    valid_tabs = {sub["id"] for sub in STUDIO_MANIFEST["sub_tools"]}
    if active_tab not in valid_tabs:
        raise ToolError(
            f"Unknown Universal PDF Studio tab '{active_tab}'.",
            status_code=400,
            suggestion="Choose one of: " + ", ".join(sorted(valid_tabs)),
        )

    progress(15, f"Validating request for {active_tab}")

    if params.get("pdf_base64"):
        try:
            raw = base64.b64decode(str(params["pdf_base64"]), validate=True)
            info = inspect_pdf_bytes_lightweight(raw)
        except (ValueError, SecurityError) as exc:
            raise ToolError(
                f"Could not read the uploaded PDF: {exc}",
                status_code=400,
                suggestion="Make sure the file is a valid, uncorrupted PDF document.",
            ) from exc
        progress(100, "Inspection complete")
        return {
            "summary": f"Verified valid PDF {info['pdf_version']} ({info['size_bytes']} bytes).",
            "data": {"tab": active_tab, "inspection": info},
        }

    if active_tab == "organize" and params.get("range_spec"):
        total = int(params.get("total_pages") or 1)
        try:
            pages = parse_page_ranges_spec(str(params["range_spec"]), total)
        except ValueError as exc:
            raise ToolError(
                "Invalid page range syntax.",
                status_code=400,
                suggestion="Try formats like '1-3, 5', 'even', 'odd', or 'all'.",
            ) from exc
        progress(100, "Page range parsed")
        return {
            "summary": f"Selected {len(pages)} page(s) from {total}.",
            "data": {"tab": active_tab, "pages": pages, "total_pages": total},
        }

    progress(100, "Browser-first studio ready")
    return {
        "summary": "Universal PDF Studio runs directly in your browser with zero file uploads.",
        "data": {
            "tab": active_tab,
            "execution_tier": "browser",
            "local_only": True,
        },
    }
