"""Solviqua Giant Studio #2 — All-in-One Photo & AI Image Studio.

Zero-config single-file drop-in module adhering strictly to the Solviqua
STUDIO_MANIFEST contract. All heavy image editing, smart background cutout,
color grading, palette extraction, target-KB compression, and metadata scrubbing
run 100% locally in browser memory via `/static/studios/photo_image_studio.js`.
The lightweight Python helpers here provide safe magic-byte image dimension and
metadata inspection without requiring heavy image binaries on Vercel.
"""

from __future__ import annotations

import struct
from pathlib import Path
from typing import Any, Callable

STUDIO_MANIFEST: dict[str, Any] = {
    "id": "photo-image-studio",
    "slug": "photo_image_studio",
    "name": "All-in-One Photo & AI Image Studio",
    "tagline": "Crop, remove backgrounds, color grade, add text or blur, extract palettes, compress to exact KB, and scrub EXIF metadata privately on your device.",
    "icon": "image",
    "execution_tier": "browser",
    "local_only": True,
    "cross_origin_isolated": False,
    "supports_batch": True,
    "sample_label": "Load Sample Photos",
    "client_bundle": "photo_image_studio.js",
    "localized_aliases": [
        "استوديو الصور الشامل",
        "إزالة خلفية الصور وضغطها",
        "آل ان ون فوٹو اسٹوڈیو",
        "Estudio de Fotos e Imágenes",
        "quitar fondo y comprimir imagen",
        "Studio Photo Tout-en-Un",
        "supprimer fond et compresser photo",
    ],
    "categorizer_signals": {
        "file_types": ["png", "jpg", "jpeg", "webp", "avif", "gif", "ico", "bmp", "svg"],
        "mime_types": ["image/png", "image/jpeg", "image/webp", "image/gif", "image/bmp"],
        "domain_terms": [
            "photo",
            "image",
            "picture",
            "background",
            "cutout",
            "remove",
            "transparent",
            "crop",
            "resize",
            "compress",
            "webp",
            "png",
            "jpg",
            "exif",
            "palette",
            "color",
            "filter",
            "retouch",
            "blur",
            "watermark",
            "favicon",
            "mockup",
        ],
        "action_verbs": ["resize", "crop", "remove", "compress", "convert", "enhance", "recolor", "optimize"],
        "audience": ["designers", "creators", "marketers", "photographers", "frontend", "everyone"],
        "hint_category": "imaging-visual-design",
    },
    "sub_tools": [
        {
            "id": "crop_resize",
            "title": "Crop, Resize & Transform",
            "summary": "Resize to exact pixels, lock social aspect ratios, rotate 90 degrees, or flip images cleanly.",
            "intent_phrases": [
                "resize image",
                "crop photo to square",
                "change image dimensions",
                "rotate flip picture",
                "16:9 thumbnail crop",
                "social media image size",
            ],
            "aliases": [
                "تغيير حجم الصورة",
                "قص الصورة",
                "تصویر کا سائز بدلیں",
                "recortar imagen",
                "redimensionner photo",
            ],
        },
        {
            "id": "cutout",
            "title": "Smart Background Cutout",
            "summary": "Remove solid or studio backgrounds into clean transparent PNGs or swap in a fresh backdrop.",
            "intent_phrases": [
                "remove image background",
                "make background transparent",
                "cut out product photo",
                "erase photo backdrop",
                "transparent png cutout",
                "change photo background color",
            ],
            "aliases": [
                "إزالة خلفية الصورة",
                "تفريغ الصورة",
                "تصویر کا پس منظر ہٹائیں",
                "quitar fondo imagen",
                "supprimer arriere plan",
            ],
        },
        {
            "id": "color_filters",
            "title": "Filters, Tone & Color Grade",
            "summary": "Adjust exposure, contrast, saturation, warmth, sharpness, vignette, or apply one-click studio looks.",
            "intent_phrases": [
                "color grade photo",
                "adjust photo brightness contrast",
                "sharpen blurry image",
                "black and white filter",
                "auto enhance photo lighting",
                "warm film photo look",
            ],
            "aliases": [
                "تعديل ألوان الصورة",
                "تحسين الإضاءة",
                "تصویر کے رنگ درست کریں",
                "filtros de foto",
                "retouche couleur photo",
            ],
        },
        {
            "id": "retouch_text",
            "title": "Text, Watermark, Blur & Frame",
            "summary": "Add clean captions or watermarks, blur sensitive areas, or wrap screenshots in a studio frame.",
            "intent_phrases": [
                "blur face or license plate",
                "pixelate sensitive info in screenshot",
                "add text watermark to photo",
                "screenshot mockup shadow frame",
                "censor part of image",
            ],
            "aliases": [
                "تمويه جزء من الصورة",
                "إضافة علامة مائية للصورة",
                "تصویر پر تحریر لکھیں",
                "difuminar imagen",
                "flouter visage photo",
            ],
        },
        {
            "id": "compress_convert",
            "title": "Compress (Target KB) & Convert",
            "summary": "Shrink images to an exact KB budget and convert cleanly between WebP, PNG, JPEG, and icon sizes.",
            "intent_phrases": [
                "compress image under 100kb",
                "reduce photo file size",
                "convert png to webp",
                "convert webp to jpg",
                "shrink image for email",
                "generate favicon png sizes",
            ],
            "aliases": [
                "ضغط الصورة",
                "تحويل صيغة الصورة",
                "تصویر کا سائز کم کریں",
                "comprimir imagen",
                "compresser photo webp",
            ],
        },
        {
            "id": "palette_mockup",
            "title": "Color Palette & Contrast Lab",
            "summary": "Extract dominant brand colors from any photo with HEX/RGB codes, WCAG contrast checks, and CSS variables.",
            "intent_phrases": [
                "extract color palette from image",
                "get hex colors from photo",
                "dominant colors image picker",
                "brand palette css variables",
                "image color contrast wcag",
            ],
            "aliases": [
                "استخراج الألوان من الصورة",
                "لوحة ألوان الصورة",
                "تصویر سے رنگ نکالیں",
                "extraer paleta de colores",
                "palette couleurs image",
            ],
        },
        {
            "id": "exif_inspect",
            "title": "Inspect, Histogram & EXIF Scrub",
            "summary": "Inspect hidden camera metadata, GPS tags, and RGB histograms, then strip private EXIF data cleanly.",
            "intent_phrases": [
                "remove exif metadata from photo",
                "strip gps location from image",
                "check photo metadata exif",
                "inspect image dimensions transparency",
                "clean photo privacy tags",
            ],
            "aliases": [
                "حذف بيانات exif من الصورة",
                "إزالة الموقع من الصورة",
                "تصویر کا میٹا ڈیٹا ہٹائیں",
                "eliminar metadatos exif",
                "supprimer exif photo",
            ],
        },
    ],
    "presets": [
        {
            "id": "balanced",
            "label": "Balanced",
            "description": "Sharp everyday output with clean WebP/PNG sizing",
        },
        {
            "id": "compact",
            "label": "Compact Web",
            "description": "Fast web-ready compression targeting smaller KB budgets",
        },
        {
            "id": "archival",
            "label": "Lossless Studio",
            "description": "Full-resolution lossless PNG export with crisp details",
        },
    ],
    "workflow_links": [
        {
            "label": "Combine Photos into a PDF",
            "url": "/tool/universal_pdf_studio?tab=convert",
            "description": "Turn edited PNG or JPG images into a clean multi-page PDF document.",
        }
    ],
    "guide_pages": [
        {
            "title": "What This Studio Does",
            "summary": "All-in-One Photo & AI Image Studio keeps your photos in browser memory so you can crop, cut out backgrounds, grade colors, blur sensitive regions, extract palettes, compress to target KB, and scrub EXIF metadata without re-uploading.",
            "bullets": [
                "7 composable image tabs sharing one live photo tray.",
                "Click Use Output in Workspace to chain edits—like Cutout -> Frame -> Compress to 100 KB.",
                "Zero watermarks, zero daily limits, and zero server uploads.",
            ],
        },
        {
            "title": "Steps & Presets",
            "summary": "Drop one or more PNG, JPG, or WebP images (or click Load Sample Photos), pick any tab on the left, adjust controls or choose a preset, and run.",
            "bullets": [
                "Use Balanced for sharp everyday exports, Compact Web for fast page loads, or Lossless Studio for full-resolution PNGs.",
                "In Smart Background Cutout, click anywhere on the image preview to sample a custom background color.",
            ],
        },
        {
            "title": "How It Works & Privacy",
            "summary": "Every pixel transform, background matte, palette extraction, and EXIF strip runs directly inside your browser using native Canvas and typed-array processing.",
            "bullets": [
                "Your personal photos and product shots never leave your device.",
                "EXIF scrubbing creates a fresh pixel export with zero hidden GPS coordinates, camera serials, or embedded thumbnails.",
            ],
        },
    ],
}


def inspect_image_bytes_lightweight(raw: bytes, filename: str = "image.png") -> dict[str, Any]:
    """Pure-Python lightweight image header & metadata inspector (zero heavy deps)."""
    if not raw or len(raw) < 12:
        raise ValueError("Uploaded file is empty or too short to be a valid image.")

    fmt = "unknown"
    width = 0
    height = 0
    has_exif = False
    has_gps_hint = False
    has_text_chunks = False

    if raw[:8] == b"\x89PNG\r\n\x1a\n" and len(raw) >= 24:
        fmt = "png"
        width, height = struct.unpack(">II", raw[16:24])
        has_exif = b"eXIf" in raw
        has_text_chunks = (b"tEXt" in raw) or (b"iTXt" in raw) or (b"zTXt" in raw)
    elif raw[:3] == b"\xff\xd8\xff":
        fmt = "jpeg"
        has_exif = b"Exif\x00\x00" in raw[:65536]
        has_gps_hint = b"GPS" in raw[:65536]
        # Scan JPEG SOF markers for width/height
        pos = 2
        n = len(raw)
        while pos + 4 < n:
            if raw[pos] != 0xFF:
                pos += 1
                continue
            marker = raw[pos + 1]
            if marker == 0xD9 or marker == 0xDA:
                break
            if 0xD0 <= marker <= 0xD8 or marker == 0x01:
                pos += 2
                continue
            seg_len = struct.unpack(">H", raw[pos + 2 : pos + 4])[0]
            if marker in (0xC0, 0xC1, 0xC2, 0xC3) and pos + 9 < n:
                height, width = struct.unpack(">HH", raw[pos + 5 : pos + 9])
                break
            pos += 2 + max(2, seg_len)
    elif raw[:4] == b"RIFF" and raw[8:12] == b"WEBP":
        fmt = "webp"
        has_exif = b"EXIF" in raw[:65536]
        if raw[12:16] == b"VP8X" and len(raw) >= 30:
            width = 1 + int.from_bytes(raw[24:27], "little")
            height = 1 + int.from_bytes(raw[27:30], "little")
    elif raw[:6] in (b"GIF87a", b"GIF89a") and len(raw) >= 10:
        fmt = "gif"
        width, height = struct.unpack("<HH", raw[6:10])
    else:
        raise ValueError("Unsupported image format. Please provide a PNG, JPEG, WebP, or GIF image.")

    return {
        "filename": filename,
        "format": fmt,
        "width": width,
        "height": height,
        "size_bytes": len(raw),
        "megapixels": round((width * height) / 1_000_000, 2) if width and height else 0.0,
        "has_exif": has_exif,
        "has_gps_hint": has_gps_hint,
        "has_text_chunks": has_text_chunks,
    }


def run(
    tab: str,
    params: dict[str, Any],
    workdir: Path,
    progress: Callable[[int, str], None] | None = None,
) -> dict[str, Any]:
    """Optional lightweight server helper for inspection or graceful fallback."""
    import base64
    from core.jobs import ToolError
    from core.security import SecurityError, validate_upload_magic

    active_tab = (tab or "crop_resize").strip().lower()
    valid_tabs = {sub["id"] for sub in STUDIO_MANIFEST["sub_tools"]}
    if active_tab not in valid_tabs:
        raise ToolError(
            f"Unknown Photo & AI Image Studio tab '{active_tab}'.",
            status_code=400,
            suggestion="Choose one of: " + ", ".join(sorted(valid_tabs)),
        )

    if progress:
        progress(15, f"Checking {active_tab} image parameters")

    raw_bytes: bytes | None = None
    if params.get("image_base64"):
        try:
            raw_bytes = base64.b64decode(str(params["image_base64"]), validate=True)
        except ValueError as exc:
            raise ToolError("Invalid base64 image payload.", status_code=400) from exc
    elif isinstance(params.get("image_bytes"), (bytes, bytearray)):
        raw_bytes = bytes(params["image_bytes"])

    if raw_bytes is not None:
        try:
            ext, mime = validate_upload_magic(raw_bytes, {"png", "jpg", "jpeg", "webp", "gif"})
            info = inspect_image_bytes_lightweight(raw_bytes, str(params.get("filename") or f"image.{ext}"))
            info["ext"] = ext
            info["mime"] = mime
        except (ValueError, SecurityError) as exc:
            raise ToolError(
                f"Could not read the uploaded image: {exc}",
                status_code=400,
                suggestion="Upload a valid PNG, JPEG, WebP, or GIF image file.",
            ) from exc
        if progress:
            progress(100, "Image inspection complete")
        return {
            "summary": f"Verified {info['format'].upper()} image ({info['width']}x{info['height']} px).",
            "data": {"tab": active_tab, "inspection": info, "workdir": str(workdir)},
        }

    if progress:
        progress(100, "All-in-One Photo & AI Image Studio executes locally in browser")
    return {
        "summary": "All-in-One Photo & AI Image Studio runs directly in your browser with zero file uploads.",
        "data": {
            "tab": active_tab,
            "execution_tier": "browser",
            "local_only": True,
        },
    }
