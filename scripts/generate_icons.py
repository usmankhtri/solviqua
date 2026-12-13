#!/usr/bin/env python3
"""
Solviqua PWA Icon Generator (Zero-Dependency Stdlib PNG Writer).
Generates crisp anti-aliased Solviqua prism icons in standard and maskable safe-zone layouts:
  - static/icon-192.png & public/icon-192.png
  - static/icon-512.png & public/icon-512.png
  - static/icon-maskable-512.png & public/icon-maskable-512.png
  - static/apple-touch-icon.png & public/apple-touch-icon.png (180x180)
"""
from __future__ import annotations

import math
import shutil
import struct
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
STATIC_DIR = ROOT / "static"
PUBLIC_DIR = ROOT / "public"


def _png_chunk(chunk_type: bytes, data: bytes) -> bytes:
    chunk = chunk_type + data
    return struct.pack(">I", len(data)) + chunk + struct.pack(">I", zlib.crc32(chunk) & 0xFFFFFFFF)


def _encode_png(width: int, height: int, rgba_rows: list[bytes]) -> bytes:
    raw = b"".join(b"\x00" + row for row in rgba_rows)
    ihdr = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    return (
        b"\x89PNG\r\n\x1a\n"
        + _png_chunk(b"IHDR", ihdr)
        + _png_chunk(b"IDAT", zlib.compress(raw, level=9))
        + _png_chunk(b"IEND", b"")
    )


def _lerp(a: float, b: float, t: float) -> float:
    return a + (b - a) * max(0.0, min(1.0, t))


def _blend(dst: tuple[float, float, float, float], src: tuple[float, float, float, float]) -> tuple[float, float, float, float]:
    sa = src[3]
    da = dst[3]
    out_a = sa + da * (1.0 - sa)
    if out_a <= 1e-6:
        return (0.0, 0.0, 0.0, 0.0)
    r = (src[0] * sa + dst[0] * da * (1.0 - sa)) / out_a
    g = (src[1] * sa + dst[1] * da * (1.0 - sa)) / out_a
    b = (src[2] * sa + dst[2] * da * (1.0 - sa)) / out_a
    return (r, g, b, out_a)


def _signed_area(px: float, py: float, ax: float, ay: float, bx: float, by: float) -> float:
    return (px - bx) * (ay - by) - (ax - bx) * (py - by)


def _point_in_triangle(px: float, py: float, a: tuple[float, float], b: tuple[float, float], c: tuple[float, float]) -> bool:
    d1 = _signed_area(px, py, a[0], a[1], b[0], b[1])
    d2 = _signed_area(px, py, b[0], b[1], c[0], c[1])
    d3 = _signed_area(px, py, c[0], c[1], a[0], a[1])
    has_neg = (d1 < 0) or (d2 < 0) or (d3 < 0)
    has_pos = (d1 > 0) or (d2 > 0) or (d3 > 0)
    return not (has_neg and has_pos)


def render_icon(size: int, maskable: bool = False) -> bytes:
    """Render the Solviqua Midnight Navy + Royal Blue geometric prism icon."""
    # Maskable safe-zone keeps logo inside central 68% with full-bleed background
    scale = 0.68 if maskable else 0.84
    corner_r = 0.0 if maskable else 0.21 * size

    cx = size / 2.0
    cy = size / 2.0
    rx = size * 0.34 * scale
    ry = size * 0.39 * scale

    top = (cx, cy - ry)
    right = (cx + rx, cy)
    bottom = (cx, cy + ry)
    left = (cx - rx, cy)
    center = (cx, cy + ry * 0.14)
    core_r = size * 0.055 * scale

    rows: list[bytes] = []
    for y in range(size):
        row = bytearray(size * 4)
        fy = y + 0.5
        for x in range(size):
            fx = x + 0.5

            # Rounded rectangle SDF for non-maskable icons
            alpha_bg = 1.0
            if corner_r > 0.0:
                dx = abs(fx - cx) - (size / 2.0 - corner_r)
                dy = abs(fy - cy) - (size / 2.0 - corner_r)
                dist = math.hypot(max(dx, 0.0), max(dy, 0.0)) + min(max(dx, dy), 0.0) - corner_r
                alpha_bg = max(0.0, min(1.0, 0.5 - dist))

            if alpha_bg <= 0.0:
                continue

            # Subtle diagonal Midnight Navy gradient (#0B1326 -> #060C1A)
            grad_t = (fx + fy) / (2.0 * size)
            bg_r = _lerp(14.0, 6.0, grad_t)
            bg_g = _lerp(24.0, 12.0, grad_t)
            bg_b = _lerp(48.0, 26.0, grad_t)

            # Soft radial royal blue aura behind prism
            dist_center = math.hypot(fx - cx, fy - cy) / (size * 0.5)
            glow = max(0.0, 1.0 - dist_center * 1.25) ** 2
            bg_r = min(255.0, bg_r + 37.0 * glow * 0.48)
            bg_g = min(255.0, bg_g + 99.0 * glow * 0.48)
            bg_b = min(255.0, bg_b + 235.0 * glow * 0.55)

            px_col = (bg_r, bg_g, bg_b, alpha_bg)

            # Subtle inner hairline border (non-maskable)
            if not maskable:
                inset = size * 0.05
                b_r = max(2.0, corner_r - inset)
                bdx = abs(fx - cx) - (size / 2.0 - inset - b_r)
                bdy = abs(fy - cy) - (size / 2.0 - inset - b_r)
                bdist = abs(math.hypot(max(bdx, 0.0), max(bdy, 0.0)) + min(max(bdx, bdy), 0.0) - b_r)
                if bdist < max(1.2, size * 0.006):
                    px_col = _blend(px_col, (96.0, 165.0, 250.0, 0.24 * alpha_bg))

            # Faceted Geometric Prism (4 crisp facets)
            if _point_in_triangle(fx, fy, top, right, center):
                t = max(0.0, min(1.0, (fy - top[1]) / max(1.0, right[1] - top[1])))
                px_col = _blend(px_col, (_lerp(147, 59, t), _lerp(197, 130, t), _lerp(253, 246, t), 0.96))
            elif _point_in_triangle(fx, fy, top, left, center):
                t = max(0.0, min(1.0, (fy - top[1]) / max(1.0, left[1] - top[1])))
                px_col = _blend(px_col, (_lerp(191, 96, t), _lerp(219, 165, t), _lerp(254, 250, t), 0.72))
            elif _point_in_triangle(fx, fy, center, right, bottom):
                px_col = _blend(px_col, (37.0, 99.0, 235.0, 0.94))
            elif _point_in_triangle(fx, fy, center, left, bottom):
                px_col = _blend(px_col, (96.0, 165.0, 250.0, 0.42))

            # Precision white center core
            d_core = math.hypot(fx - cx, fy - cy) - core_r
            if d_core < 1.0:
                c_alpha = max(0.0, min(1.0, 0.5 - d_core))
                px_col = _blend(px_col, (248.0, 250.0, 252.0, c_alpha))

            idx = x * 4
            row[idx] = int(max(0, min(255, round(px_col[0]))))
            row[idx + 1] = int(max(0, min(255, round(px_col[1]))))
            row[idx + 2] = int(max(0, min(255, round(px_col[2]))))
            row[idx + 3] = int(max(0, min(255, round(px_col[3] * 255.0))))
        rows.append(bytes(row))

    return _encode_png(size, size, rows)


def render_og_card(width: int = 1200, height: int = 630) -> bytes:
    """Render a crisp 1200x630 Midnight Navy + Royal Blue Solviqua OpenGraph social card."""
    cx = width * 0.5
    cy = height * 0.48
    rx = 118.0
    ry = 136.0
    top = (cx, cy - ry)
    right = (cx + rx, cy)
    bottom = (cx, cy + ry)
    left = (cx - rx, cy)
    center = (cx, cy + ry * 0.14)
    core_r = 18.0

    rows: list[bytes] = []
    for y in range(height):
        row = bytearray(width * 4)
        fy = y + 0.5
        for x in range(width):
            fx = x + 0.5
            grad_t = (fx / width * 0.55) + (fy / height * 0.45)
            bg_r = _lerp(12.0, 6.0, grad_t)
            bg_g = _lerp(24.0, 12.0, grad_t)
            bg_b = _lerp(48.0, 26.0, grad_t)

            d_center = math.hypot((fx - cx) / 1.45, fy - cy) / 360.0
            glow = max(0.0, 1.0 - d_center) ** 2
            bg_r = min(255.0, bg_r + 37.0 * glow * 0.55)
            bg_g = min(255.0, bg_g + 99.0 * glow * 0.55)
            bg_b = min(255.0, bg_b + 235.0 * glow * 0.62)

            px_col = (bg_r, bg_g, bg_b, 1.0)

            # Subtle border frame
            if (28 <= x <= width - 29 and (y == 28 or y == height - 29)) or (
                28 <= y <= height - 29 and (x == 28 or x == width - 29)
            ):
                px_col = _blend(px_col, (147.0, 197.0, 253.0, 0.25))

            if _point_in_triangle(fx, fy, top, right, center):
                t = max(0.0, min(1.0, (fy - top[1]) / max(1.0, right[1] - top[1])))
                px_col = _blend(px_col, (_lerp(147, 59, t), _lerp(197, 130, t), _lerp(253, 246, t), 0.96))
            elif _point_in_triangle(fx, fy, top, left, center):
                t = max(0.0, min(1.0, (fy - top[1]) / max(1.0, left[1] - top[1])))
                px_col = _blend(px_col, (_lerp(191, 96, t), _lerp(219, 165, t), _lerp(254, 250, t), 0.72))
            elif _point_in_triangle(fx, fy, center, right, bottom):
                px_col = _blend(px_col, (37.0, 99.0, 235.0, 0.94))
            elif _point_in_triangle(fx, fy, center, left, bottom):
                px_col = _blend(px_col, (96.0, 165.0, 250.0, 0.42))

            d_core = math.hypot(fx - cx, fy - cy) - core_r
            if d_core < 1.0:
                c_alpha = max(0.0, min(1.0, 0.5 - d_core))
                px_col = _blend(px_col, (248.0, 250.0, 252.0, c_alpha))

            idx = x * 4
            row[idx] = int(max(0, min(255, round(px_col[0]))))
            row[idx + 1] = int(max(0, min(255, round(px_col[1]))))
            row[idx + 2] = int(max(0, min(255, round(px_col[2]))))
            row[idx + 3] = 255
        rows.append(bytes(row))

    return _encode_png(width, height, rows)


def main() -> None:
    STATIC_DIR.mkdir(parents=True, exist_ok=True)
    PUBLIC_DIR.mkdir(parents=True, exist_ok=True)

    targets = [
        ("icon-192.png", 192, False),
        ("icon-maskable-192.png", 192, True),
        ("icon-512.png", 512, False),
        ("icon-maskable-512.png", 512, True),
        ("apple-touch-icon.png", 180, False),
    ]

    for filename, size, maskable in targets:
        png_bytes = render_icon(size, maskable=maskable)
        (STATIC_DIR / filename).write_bytes(png_bytes)
        (PUBLIC_DIR / filename).write_bytes(png_bytes)
        print(f"Generated {filename} ({size}x{size}, maskable={maskable}, {len(png_bytes)} bytes)")

    og_bytes = render_og_card(1200, 630)
    (STATIC_DIR / "og-card.png").write_bytes(og_bytes)
    (PUBLIC_DIR / "og-card.png").write_bytes(og_bytes)
    print(f"Generated og-card.png (1200x630, {len(og_bytes)} bytes)")

    # Mirror logo.svg & sw.js into public/ for Vite PWA preview parity
    for asset in ("logo.svg", "sw.js"):
        src = STATIC_DIR / asset
        if src.exists():
            shutil.copy2(src, PUBLIC_DIR / asset)


if __name__ == "__main__":
    main()
