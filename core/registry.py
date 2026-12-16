"""Zero-Config Single-File Drop-In Discovery & Dynamic Registry (`core/registry.py`).

Adding a new Giant Studio to Solviqua requires dropping a single file at
``tools/<studio_slug>.py`` containing a top-level ``STUDIO_MANIFEST`` dict
(plus optional lazy client script ``static/studios/<studio_slug>.js``).

No edits to ``main.py``, navigation templates, sitemaps, or search indexes are
ever needed:
  - Manifests are parsed statically via ``ast.literal_eval`` (zero imports at
    discovery time).
  - Studios are auto-categorized by ``core/categorizer.py``.
  - Compiled index is cached to ``_generated/catalog_index.json`` (or
    ``/tmp/solviqua/_generated/catalog_index.json`` on Vercel) and automatically
    refreshed whenever files in ``tools/`` change.
"""

from __future__ import annotations

import ast
import importlib
import json
import os
import sys
from pathlib import Path
from typing import Any, Callable

from core.categorizer import categorize_studios, load_redirect_map

BASE_DIR = Path(__file__).resolve().parent.parent

REQUIRED_MANIFEST_KEYS = (
    "id",
    "slug",
    "name",
    "tagline",
    "categorizer_signals",
    "sub_tools",
    "workflow_links",
    "guide_pages",
    "execution_tier",
)

VALID_TIERS = {"browser", "vercel", "worker", "hybrid"}

# End-user Help & Guides entries indexed alongside live studios for unified Search + Smart Assist
DOCS_SEARCH_ENTRIES: list[dict[str, Any]] = [
    {
        "id": "doc:quick-start",
        "kind": "guide",
        "title": "Quick Start Guide",
        "summary": "Learn how Solviqua's all-in-one studios let you switch tabs without re-uploading files and export cleanly with zero watermarks.",
        "url": "/docs#quick-start",
        "studio_slug": "",
        "studio_name": "Help & Guides",
        "category": "Help & Guides",
        "intent_phrases": ["quick start", "getting started", "how to use solviqua", "beginner guide", "first steps"],
        "aliases": ["دليل البدء السريع", "شروع کرنے کا طریقہ", "guia rapida", "demarrage rapide"],
    },
    {
        "id": "doc:smart-search",
        "kind": "guide",
        "title": "Search & Smart Suggestions",
        "summary": "Use Command+K to jump to specific actions, describe a multi-step goal in plain English, or paste URLs, JSON, or colors directly.",
        "url": "/docs#smart-search",
        "studio_slug": "",
        "studio_name": "Help & Guides",
        "category": "Help & Guides",
        "intent_phrases": ["smart search", "smart assist", "paste url", "find a tool", "describe goal"],
        "aliases": ["البحث الذكي", "سمارٹ تلاش", "busqueda inteligente", "recherche intelligente"],
    },
    {
        "id": "doc:privacy-safety",
        "kind": "guide",
        "title": "Privacy & How Your Files Are Handled",
        "summary": "Plain-English explanation of private on-device browser processing versus temporary encrypted cloud handling.",
        "url": "/docs#privacy-safety",
        "studio_slug": "",
        "studio_name": "Help & Guides",
        "category": "Help & Guides",
        "intent_phrases": ["privacy", "file safety", "on device", "cloud processing", "files deleted", "safe"],
        "aliases": ["الخصوصية وأمان الملفات", "رازداری", "privacidad", "confidentialite"],
    },
    {
        "id": "doc:guide-shortcuts",
        "kind": "guide",
        "title": "Corner Guide & Keyboard Shortcuts",
        "summary": "Open the ? Guide inside any studio, load safe sample files, and navigate faster with Command+K, ?, Command+Enter, and Esc.",
        "url": "/docs#guide-shortcuts",
        "studio_slug": "",
        "studio_name": "Help & Guides",
        "category": "Help & Guides",
        "intent_phrases": ["keyboard shortcuts", "corner guide", "load sample", "hotkeys", "shortcuts"],
        "aliases": ["اختصارات لوحة المفاتيح", "کی بورڈ شارٹ کٹس", "atajos de teclado", "raccourcis clavier"],
    },
    {
        "id": "doc:install-offline",
        "kind": "guide",
        "title": "Offline Use & Installing Solviqua",
        "summary": "Install Solviqua as an app on Chrome, Edge, Safari, and Android so on-device studios keep working offline.",
        "url": "/docs#install-offline",
        "studio_slug": "",
        "studio_name": "Help & Guides",
        "category": "Help & Guides",
        "intent_phrases": ["install app", "offline mode", "pwa", "safari", "chrome", "android", "iphone"],
        "aliases": ["التثبيت والعمل دون اتصال", "آف لائن استعمال", "instalar aplicacion", "utiliser hors ligne"],
    },
    {
        "id": "doc:directory-faq",
        "kind": "guide",
        "title": "Live Studio Directory & Troubleshooting FAQ",
        "summary": "Plain-English directory of live studios plus practical help for large mobile files, encrypted files, and browser settings.",
        "url": "/docs#directory-faq",
        "studio_slug": "",
        "studio_name": "Help & Guides",
        "category": "Help & Guides",
        "intent_phrases": ["faq", "troubleshooting", "large files", "encrypted pdf", "supported formats", "help"],
        "aliases": ["الأسئلة الشائعة", "عمومی سوالات", "preguntas frecuentes", "foire aux questions"],
    },
]


def _extract_manifest_ast(file_path: Path) -> dict[str, Any] | None:
    """Safely extract top-level ``STUDIO_MANIFEST`` via AST without importing the module."""
    source = file_path.read_text(encoding="utf-8")
    tree = ast.parse(source, filename=str(file_path))

    for node in tree.body:
        target_name: str | None = None
        value_node: ast.AST | None = None
        if isinstance(node, ast.Assign):
            for target in node.targets:
                if isinstance(target, ast.Name) and target.id == "STUDIO_MANIFEST":
                    target_name = target.id
                    value_node = node.value
                    break
        elif isinstance(node, ast.AnnAssign):
            if isinstance(node.target, ast.Name) and node.target.id == "STUDIO_MANIFEST":
                target_name = node.target.id
                value_node = node.value

        if target_name == "STUDIO_MANIFEST" and value_node is not None:
            parsed = ast.literal_eval(value_node)
            if not isinstance(parsed, dict):
                raise ValueError(f"STUDIO_MANIFEST in {file_path.name} must be a dict.")
            return parsed
    return None


def _normalize_manifest(raw: dict[str, Any], file_path: Path, static_dir: Path) -> dict[str, Any]:
    missing = [key for key in REQUIRED_MANIFEST_KEYS if key not in raw]
    if missing:
        raise ValueError(f"Studio '{file_path.name}' missing required STUDIO_MANIFEST keys: {missing}")

    slug = str(raw["slug"]).strip().lower()
    if not slug or slug != file_path.stem.lower():
        slug = file_path.stem.lower()

    tier = str(raw.get("execution_tier") or "browser").strip().lower()
    if tier not in VALID_TIERS:
        tier = "browser"

    sub_tools: list[dict[str, Any]] = []
    for idx, sub in enumerate(raw.get("sub_tools") or []):
        if not isinstance(sub, dict):
            continue
        sub_id = str(sub.get("id") or f"tab-{idx + 1}").strip().lower()
        sub_tools.append({
            "id": sub_id,
            "title": str(sub.get("title") or sub_id.replace("-", " ").title()).strip(),
            "summary": str(sub.get("summary") or "").strip(),
            "intent_phrases": [str(p).strip() for p in (sub.get("intent_phrases") or []) if str(p).strip()],
            "aliases": [str(a).strip() for a in (sub.get("aliases") or []) if str(a).strip()],
            "supports_batch": bool(sub.get("supports_batch", False)),
            "execution_tier": str(sub.get("execution_tier") or tier).strip().lower(),
            "presets": list(sub.get("presets") or []),
            "advanced_options": list(sub.get("advanced_options") or []),
        })

    guide_pages = list(raw.get("guide_pages") or [])
    if len(guide_pages) < 3:
        guide_pages = [
            {
                "title": "Overview",
                "summary": str(raw.get("tagline") or ""),
                "bullets": ["All related tasks live in one workspace without re-uploading files."],
            },
            {
                "title": "Steps & Presets",
                "summary": "Drop your file or click Load Sample, pick a preset, and run.",
                "bullets": ["Switch tabs along the side rail to keep your active work in memory."],
            },
            {
                "title": "How It Works & Privacy",
                "summary": (
                    "Runs directly inside your browser so files never leave your device."
                    if tier == "browser"
                    else "Processes securely in an isolated temporary workspace and clears files immediately afterward."
                ),
                "bullets": ["No accounts, watermarks, or tracking required."],
            },
        ]

    client_script = static_dir / "studios" / f"{slug}.js"
    client_bundle_url = f"/static/studios/{slug}.js" if client_script.exists() else None

    return {
        "id": str(raw["id"]).strip(),
        "slug": slug,
        "module_name": f"tools.{file_path.stem}",
        "source_file": file_path.name,
        "name": str(raw["name"]).strip(),
        "tagline": str(raw["tagline"]).strip(),
        "execution_tier": tier,
        "local_only": tier == "browser",
        "supports_batch": bool(raw.get("supports_batch") or any(s["supports_batch"] for s in sub_tools)),
        "cross_origin_isolated": bool(raw.get("cross_origin_isolated") or raw.get("requires_wasm_threads", False)),
        "categorizer_signals": dict(raw.get("categorizer_signals") or {}),
        "sub_tools": sub_tools,
        "sub_tool_count": len(sub_tools),
        "workflow_links": list(raw.get("workflow_links") or []),
        "guide_pages": guide_pages[:3],
        "presets": list(raw.get("presets") or []),
        "sample_label": str(raw.get("sample_label") or "Load Sample"),
        "sample_payload": raw.get("sample_payload"),
        "localized_aliases": [str(a).strip() for a in (raw.get("localized_aliases") or []) if str(a).strip()],
        "client_bundle_url": client_bundle_url,
        "url": f"/tool/{slug}",
    }


class StudioRegistry:
    """Auto-discovering registry with directory-mtime cache invalidation."""

    def __init__(self, base_dir: Path | None = None) -> None:
        self.base_dir = Path(base_dir).resolve() if base_dir else BASE_DIR
        self.tools_dir = self.base_dir / "tools"
        self.static_dir = self.base_dir / "static"
        self._fingerprint: tuple[tuple[str, int, int], ...] | None = None
        self._studios: list[dict[str, Any]] = []
        self._studios_by_slug: dict[str, dict[str, Any]] = {}
        self._categories: list[dict[str, Any]] = []
        self._categories_by_slug: dict[str, dict[str, Any]] = {}
        self._redirects: dict[str, str] = {}
        self._search_index: list[dict[str, Any]] = []
        self._previous_primary: dict[str, str] = {}

    @property
    def cache_path(self) -> Path:
        if os.environ.get("VERCEL"):
            gen_dir = Path("/tmp/solviqua/_generated")
        else:
            gen_dir = self.base_dir / "_generated"
        gen_dir.mkdir(parents=True, exist_ok=True)
        return gen_dir / "catalog_index.json"

    def _compute_fingerprint(self) -> tuple[tuple[str, int, int], ...]:
        if not self.tools_dir.exists():
            return ()
        entries: list[tuple[str, int, int]] = []
        for path in sorted(self.tools_dir.glob("*.py")):
            if path.name.startswith("_"):
                continue
            stat = path.stat()
            entries.append((path.name, stat.st_mtime_ns, stat.st_size))
        return tuple(entries)

    def _load_prior_assignments(self) -> dict[str, str]:
        if self._previous_primary:
            return dict(self._previous_primary)
        if self.cache_path.exists():
            try:
                cached = json.loads(self.cache_path.read_text(encoding="utf-8"))
                return {
                    str(s["slug"]): str(s.get("primary_category") or "")
                    for s in (cached.get("studios") or [])
                    if isinstance(s, dict) and s.get("slug")
                }
            except Exception:
                return {}
        return {}

    def refresh(self, *, force: bool = False) -> None:
        fp = self._compute_fingerprint()
        if not force and fp == self._fingerprint:
            return

        prior_assignments = self._load_prior_assignments()
        manifests: list[dict[str, Any]] = []

        if self.tools_dir.exists():
            for path in sorted(self.tools_dir.glob("*.py")):
                if path.name.startswith("_"):
                    continue
                raw = _extract_manifest_ast(path)
                if raw is None:
                    continue
                manifests.append(_normalize_manifest(raw, path, self.static_dir))

        assignments, active_categories, redirects = categorize_studios(
            manifests,
            base_dir=self.base_dir,
            previous_assignments=prior_assignments,
        )

        cat_lookup = {c["slug"]: c for c in active_categories}
        enriched_studios: list[dict[str, Any]] = []
        for studio in manifests:
            slug = studio["slug"]
            assigned = assignments[slug]
            primary_slug = assigned["primary_category"]
            primary_meta = cat_lookup.get(primary_slug, {"slug": primary_slug, "name": primary_slug.replace("-", " ").title()})
            studio_copy = {
                **studio,
                "primary_category": primary_slug,
                "primary_category_name": primary_meta["name"],
                "primary_category_url": f"/category/{primary_slug}",
                "secondary_categories": assigned["secondary_categories"],
                "affinity_score": assigned["affinity_score"],
            }
            enriched_studios.append(studio_copy)

        enriched_studios.sort(key=lambda s: s["name"].lower())

        self._studios = enriched_studios
        self._studios_by_slug = {s["slug"]: s for s in enriched_studios}
        self._categories = active_categories
        self._categories_by_slug = cat_lookup
        self._redirects = redirects
        self._previous_primary = {s["slug"]: s["primary_category"] for s in enriched_studios}
        self._search_index = self._compile_search_index(enriched_studios)
        self._fingerprint = fp

        payload = {
            "live_count": len(enriched_studios),
            "sub_tool_count": sum(s["sub_tool_count"] for s in enriched_studios),
            "categories": active_categories,
            "studios": enriched_studios,
            "redirects": redirects,
        }
        try:
            self.cache_path.write_text(json.dumps(payload, indent=2), encoding="utf-8")
        except OSError:
            pass

    def _compile_search_index(self, studios: list[dict[str, Any]]) -> list[dict[str, Any]]:
        """Build a flat two-tier search index: Giant Studios + nested ?tab= sub-tools + docs."""
        items: list[dict[str, Any]] = []
        for studio in studios:
            items.append({
                "id": f"studio:{studio['slug']}",
                "kind": "studio",
                "title": studio["name"],
                "studio_name": studio["name"],
                "studio_slug": studio["slug"],
                "tab_id": "",
                "summary": studio["tagline"],
                "url": studio["url"],
                "category": studio["primary_category_name"],
                "category_slug": studio["primary_category"],
                "execution_tier": studio["execution_tier"],
                "local_only": studio["local_only"],
                "supports_batch": studio["supports_batch"],
                "intent_phrases": list(studio["categorizer_signals"].get("domain_terms") or []),
                "aliases": studio["localized_aliases"],
                "file_types": list(studio["categorizer_signals"].get("file_types") or []),
                "sub_tool_count": studio["sub_tool_count"],
                "workflow_links": studio["workflow_links"],
            })
            for sub in studio["sub_tools"]:
                items.append({
                    "id": f"action:{studio['slug']}:{sub['id']}",
                    "kind": "action",
                    "title": sub["title"],
                    "studio_name": studio["name"],
                    "studio_slug": studio["slug"],
                    "tab_id": sub["id"],
                    "summary": sub["summary"] or studio["tagline"],
                    "url": f"/tool/{studio['slug']}?tab={sub['id']}",
                    "category": studio["primary_category_name"],
                    "category_slug": studio["primary_category"],
                    "execution_tier": sub["execution_tier"],
                    "local_only": sub["execution_tier"] == "browser",
                    "supports_batch": sub["supports_batch"],
                    "intent_phrases": sub["intent_phrases"],
                    "aliases": sub["aliases"] + studio["localized_aliases"],
                    "file_types": list(studio["categorizer_signals"].get("file_types") or []),
                    "workflow_links": studio["workflow_links"],
                })

        items.extend(DOCS_SEARCH_ENTRIES)
        return items

    def live_count(self) -> int:
        self.refresh()
        return len(self._studios)

    def sub_tool_count(self) -> int:
        self.refresh()
        return sum(s["sub_tool_count"] for s in self._studios)

    def list_studios(self) -> list[dict[str, Any]]:
        self.refresh()
        return list(self._studios)

    def get_studio(self, slug: str) -> dict[str, Any] | None:
        self.refresh()
        return self._studios_by_slug.get((slug or "").strip().lower())

    def active_categories(self) -> list[dict[str, Any]]:
        self.refresh()
        return list(self._categories)

    def get_category(self, slug: str) -> dict[str, Any] | None:
        self.refresh()
        return self._categories_by_slug.get((slug or "").strip().lower())

    def studios_in_category(self, cat_slug: str) -> list[dict[str, Any]]:
        self.refresh()
        target = (cat_slug or "").strip().lower()
        primary = [s for s in self._studios if s["primary_category"] == target]
        secondary = [s for s in self._studios if target in s.get("secondary_categories", []) and s["primary_category"] != target]
        return primary + secondary

    def build_search_index(self) -> dict[str, Any]:
        self.refresh()
        return {
            "live_count": len(self._studios),
            "sub_tool_count": sum(s["sub_tool_count"] for s in self._studios),
            "active_categories": len(self._categories),
            "items": list(self._search_index),
        }

    def resolve_redirect(self, path: str) -> str | None:
        self.refresh()
        clean = (path or "").rstrip("/") or "/"
        merged = {**load_redirect_map(self.base_dir), **self._redirects}
        return merged.get(path) or merged.get(clean)

    def requires_cross_origin_isolation(self, slug: str) -> bool:
        studio = self.get_studio(slug)
        return bool(studio and studio.get("cross_origin_isolated"))

    def load_runner(self, slug: str) -> Callable[..., Any] | None:
        """Lazily import ``tools.<slug>.run`` only when a studio tab is invoked."""
        studio = self.get_studio(slug)
        if not studio:
            return None
        module_name = studio["module_name"]
        if str(self.base_dir) not in sys.path:
            sys.path.insert(0, str(self.base_dir))
        mod = importlib.import_module(module_name)
        runner = getattr(mod, "run", None)
        return runner if callable(runner) else None

    def snapshot(self) -> dict[str, Any]:
        self.refresh()
        return {
            "live_count": len(self._studios),
            "sub_tool_count": sum(s["sub_tool_count"] for s in self._studios),
            "categories": list(self._categories),
            "studios": list(self._studios),
            "search_index": self.build_search_index(),
            "redirects": dict(self._redirects),
        }


registry = StudioRegistry()


def main() -> None:
    """CLI entrypoint (`python3 -m core.registry`) emitting live JSON snapshot."""
    print(json.dumps(registry.snapshot()))


if __name__ == "__main__":
    main()
