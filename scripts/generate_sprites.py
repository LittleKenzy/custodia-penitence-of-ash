#!/usr/bin/env python3
"""Procedural high-craft dark-baroque pixel-art PNG sprite generator for CUSTODIA: PENITENCE OF ASH.

Zero external dependencies (pure Python stdlib zlib + struct PNG encoder).
Generates crisp, shaded, multi-frame RGBA PNG sprite sheets for:
  - El Penitente de Ceniza (all animations & 3 distinct sacred weapons)
  - All 6 multi-phase gothic bosses (idle, telegraph, attack, phase2)
  - Projectiles, sacred VFX, cathedral architecture, Prie Dieu altar, and HUD icons
  - assets/manifest.json with exact dimensions, frame counts, and footprints
"""

from __future__ import annotations

import json
import math
import struct
import zlib
from pathlib import Path
from typing import Dict, List, Tuple

ROOT = Path(__file__).resolve().parent.parent
SPRITE_DIR = ROOT / "assets" / "sprites"
MANIFEST_PATH = ROOT / "assets" / "manifest.json"

RGBA = Tuple[int, int, int, int]

# Dark Spanish-Baroque Palette (Blasphemous 2 inspired: tarnished gold, bone, iron, oxblood, ash)
PAL: Dict[str, RGBA] = {
    "trans": (0, 0, 0, 0),
    "ink": (12, 9, 13, 255),
    "obsidian": (22, 18, 25, 255),
    "iron_dark": (44, 42, 52, 255),
    "iron_mid": (78, 76, 88, 255),
    "iron_hi": (132, 130, 146, 255),
    "steel_hi": (192, 196, 210, 255),
    "gold_dark": (118, 82, 26, 255),
    "gold_mid": (196, 148, 52, 255),
    "gold_hi": (246, 212, 108, 255),
    "gold_glow": (255, 240, 178, 255),
    "crimson_dark": (78, 12, 20, 255),
    "crimson_mid": (146, 22, 34, 255),
    "crimson_hi": (214, 48, 58, 255),
    "crimson_glow": (255, 112, 108, 255),
    "bone_dark": (116, 102, 88, 255),
    "bone_mid": (188, 172, 148, 255),
    "bone_hi": (236, 224, 200, 255),
    "cloth_dark": (34, 26, 36, 255),
    "cloth_mid": (58, 44, 58, 255),
    "cloth_hi": (92, 74, 88, 255),
    "fire_dark": (184, 58, 14, 255),
    "fire_mid": (240, 128, 28, 255),
    "fire_hi": (255, 224, 110, 255),
    "bolt_dark": (36, 98, 178, 255),
    "bolt_mid": (92, 194, 255, 255),
    "bolt_hi": (218, 248, 255, 255),
    "stone_dark": (32, 28, 34, 255),
    "stone_mid": (62, 56, 62, 255),
    "stone_hi": (98, 90, 94, 255),
    "emerald_dark": (24, 72, 60, 255),
    "emerald_mid": (46, 138, 106, 255),
    "violet_dark": (54, 24, 68, 255),
    "violet_mid": (116, 54, 144, 255),
    "violet_hi": (186, 114, 218, 255),
    "amber_glow": (255, 190, 74, 210),
    "red_glass": (168, 26, 42, 235),
    "blue_glass": (32, 54, 118, 235),
    "gold_glass": (216, 158, 44, 235),
}


def encode_png(width: int, height: int, pixels: bytearray) -> bytes:
    """Write a lossless RGBA PNG from a flat bytearray (width*height*4)."""
    def chunk(tag: bytes, data: bytes) -> bytes:
        crc = zlib.crc32(tag + data) & 0xFFFFFFFF
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", crc)

    raw = bytearray()
    stride = width * 4
    for y in range(height):
        raw.append(0)
        raw.extend(pixels[y * stride : (y + 1) * stride])

    ihdr = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    return (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", ihdr)
        + chunk(b"IDAT", zlib.compress(bytes(raw), 6))
        + chunk(b"IEND", b"")
    )


class Canvas:
    def __init__(self, w: int, h: int) -> None:
        self.w = w
        self.h = h
        self.buf = bytearray(w * h * 4)

    def px(self, x: int, y: int, c: RGBA) -> None:
        if 0 <= x < self.w and 0 <= y < self.h and c[3] > 0:
            i = (y * self.w + x) * 4
            if c[3] == 255 or self.buf[i + 3] == 0:
                self.buf[i : i + 4] = bytes(c)
            else:
                a = c[3] / 255.0
                ia = 1.0 - a
                self.buf[i] = int(c[0] * a + self.buf[i] * ia)
                self.buf[i + 1] = int(c[1] * a + self.buf[i + 1] * ia)
                self.buf[i + 2] = int(c[2] * a + self.buf[i + 2] * ia)
                self.buf[i + 3] = min(255, int(c[3] + self.buf[i + 3] * ia))

    def get(self, x: int, y: int) -> RGBA:
        if 0 <= x < self.w and 0 <= y < self.h:
            i = (y * self.w + x) * 4
            return (self.buf[i], self.buf[i + 1], self.buf[i + 2], self.buf[i + 3])
        return (0, 0, 0, 0)

    def rect(self, x: int, y: int, w: int, h: int, c: RGBA) -> None:
        for yy in range(y, y + h):
            for xx in range(x, x + w):
                self.px(xx, yy, c)

    def circle(self, cx: float, cy: float, r: float, c: RGBA) -> None:
        r2 = r * r
        for yy in range(int(cy - r) - 1, int(cy + r) + 2):
            for xx in range(int(cx - r) - 1, int(cx + r) + 2):
                if (xx - cx) ** 2 + (yy - cy) ** 2 <= r2:
                    self.px(xx, yy, c)

    def ellipse(self, cx: float, cy: float, rx: float, ry: float, c: RGBA) -> None:
        if rx <= 0 or ry <= 0:
            return
        for yy in range(int(cy - ry) - 1, int(cy + ry) + 2):
            for xx in range(int(cx - rx) - 1, int(cx + rx) + 2):
                if ((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2 <= 1.0:
                    self.px(xx, yy, c)

    def line(self, x0: int, y0: int, x1: int, y1: int, c: RGBA, thick: int = 1) -> None:
        dx = abs(x1 - x0)
        dy = abs(y1 - y0)
        sx = 1 if x0 < x1 else -1
        sy = 1 if y0 < y1 else -1
        err = dx - dy
        x, y = x0, y0
        while True:
            if thick <= 1:
                self.px(x, y, c)
            else:
                self.circle(x, y, thick * 0.5, c)
            if x == x1 and y == y1:
                break
            e2 = 2 * err
            if e2 > -dy:
                err -= dy
                x += sx
            if e2 < dx:
                err += dx
                y += sy

    def poly(self, pts: List[Tuple[float, float]], c: RGBA) -> None:
        if len(pts) < 3:
            return
        min_y = max(0, int(min(p[1] for p in pts)))
        max_y = min(self.h - 1, int(max(p[1] for p in pts)))
        n = len(pts)
        for y in range(min_y, max_y + 1):
            xs: List[float] = []
            for i in range(n):
                x1, y1 = pts[i]
                x2, y2 = pts[(i + 1) % n]
                if (y1 <= y < y2) or (y2 <= y < y1):
                    t = (y - y1) / (y2 - y1)
                    xs.append(x1 + t * (x2 - x1))
            xs.sort()
            for i in range(0, len(xs) - 1, 2):
                for x in range(int(xs[i]), int(xs[i + 1]) + 1):
                    self.px(x, y, c)

    def outline(self, color: RGBA = PAL["ink"]) -> None:
        """Add a crisp 1px dark silhouette outline around all opaque pixels."""
        to_mark: List[Tuple[int, int]] = []
        for y in range(self.h):
            for x in range(self.w):
                if self.get(x, y)[3] == 0:
                    for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
                        if 0 <= nx < self.w and 0 <= ny < self.h and self.get(nx, ny)[3] > 180:
                            to_mark.append((x, y))
                            break
        for x, y in to_mark:
            self.px(x, y, color)

    def blit(self, other: "Canvas", ox: int, oy: int) -> None:
        for y in range(other.h):
            for x in range(other.w):
                c = other.get(x, y)
                if c[3] > 0:
                    self.px(ox + x, oy + y, c)

    def save(self, path: Path) -> None:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(encode_png(self.w, self.h, self.buf))


def draw_penitent_frame(
    pose: str, frame: int, weapon: str = "ruego", ignited: bool = False
) -> Canvas:
    """Draw a 64x64 frame of El Penitente de Ceniza facing RIGHT."""
    c = Canvas(64, 64)
    bob = int(round(math.sin(frame * math.pi * 0.5))) if pose in ("idle", "run") else 0
    lean = 0
    cape_wave = math.sin(frame * 1.4) * 3.0

    if pose == "run":
        lean = 4
        bob = -1 if frame % 2 == 1 else 1
        cape_wave = 5.0 + math.sin(frame * 1.6) * 2.5
    elif pose == "dash":
        lean = 10
        cape_wave = 11.0
    elif pose == "jump":
        bob = -4
        cape_wave = -2.0
    elif pose == "fall":
        bob = -2
        cape_wave = -6.0
    elif pose == "parry":
        lean = -2
        cape_wave = -3.0
    elif pose == "heal":
        bob = 2
    elif pose.startswith("atk"):
        lean = 5 if frame in (1, 2) else 1
        cape_wave = 6.0 if frame in (1, 2) else 2.0

    cx = 28 + lean
    gy = 59  # foot baseline

    # --- Tattered Crimson & Bone Cape (back layer) ---
    cape_top_x = cx - 4
    cape_top_y = 28 + bob
    cape_pts = [
        (cape_top_x, cape_top_y),
        (cape_top_x - 7 - cape_wave, cape_top_y + 11),
        (cape_top_x - 12 - cape_wave * 1.3, cape_top_y + 24),
        (cape_top_x - 6 - cape_wave * 0.8, cape_top_y + 27),
        (cape_top_x - 2 - cape_wave * 0.5, cape_top_y + 23),
        (cape_top_x + 3, cape_top_y + 18),
    ]
    c.poly(cape_pts, PAL["crimson_dark"])
    c.poly(
        [
            (cape_top_x, cape_top_y + 1),
            (cape_top_x - 5 - cape_wave * 0.85, cape_top_y + 11),
            (cape_top_x - 8 - cape_wave, cape_top_y + 21),
            (cape_top_x - 1 - cape_wave * 0.3, cape_top_y + 17),
        ],
        PAL["crimson_mid"],
    )
    # Gold hem stitches on cape
    c.line(
        int(cape_top_x - 11 - cape_wave * 1.2),
        int(cape_top_y + 23),
        int(cape_top_x - 5 - cape_wave * 0.7),
        int(cape_top_y + 26),
        PAL["gold_dark"],
    )

    # --- Legs & Armored Greaves ---
    if pose == "run":
        stride = [-7, -2, 7, 2][frame % 4]
        l_foot = (cx - 2 - stride, gy - (2 if stride > 0 else 0))
        r_foot = (cx + 2 + stride, gy - (2 if stride < 0 else 0))
    elif pose == "jump":
        l_foot = (cx - 5, gy - 5)
        r_foot = (cx + 5, gy - 8)
    elif pose == "fall":
        l_foot = (cx - 4, gy - 3)
        r_foot = (cx + 4, gy - 6)
    elif pose == "dash":
        l_foot = (cx - 12, gy - 4)
        r_foot = (cx - 3, gy - 2)
    elif pose == "wall":
        l_foot = (cx + 5, gy - 4)
        r_foot = (cx + 2, gy - 10)
    else:
        l_foot = (cx - 4, gy)
        r_foot = (cx + 5, gy)

    hip_y = 43 + bob
    # Back leg
    c.line(cx - 2, hip_y, l_foot[0], l_foot[1], PAL["iron_dark"], 4)
    c.line(cx - 2, hip_y, l_foot[0], l_foot[1], PAL["iron_mid"], 2)
    c.rect(l_foot[0] - 2, l_foot[1] - 2, 6, 3, PAL["iron_hi"])
    # Front leg
    c.line(cx + 2, hip_y, r_foot[0], r_foot[1], PAL["iron_dark"], 4)
    c.line(cx + 2, hip_y, r_foot[0], r_foot[1], PAL["iron_hi"], 2)
    c.rect(r_foot[0] - 2, r_foot[1] - 2, 6, 3, PAL["steel_hi"])

    # --- Torso: Ornate Dark Penitent Cuirass + Crimson Sash ---
    ty = 28 + bob
    c.poly(
        [(cx - 6, ty), (cx + 7, ty), (cx + 5, ty + 16), (cx - 5, ty + 16)],
        PAL["iron_dark"],
    )
    c.poly(
        [(cx - 4, ty + 1), (cx + 5, ty + 1), (cx + 4, ty + 13), (cx - 3, ty + 13)],
        PAL["iron_mid"],
    )
    # Ribbed chest highlight + golden cross-filigree
    c.line(cx + 1, ty + 2, cx + 1, ty + 13, PAL["gold_mid"], 1)
    c.line(cx - 2, ty + 6, cx + 4, ty + 6, PAL["gold_hi"], 1)
    # Crimson waist tabard
    c.poly(
        [(cx - 5, ty + 13), (cx + 6, ty + 13), (cx + 7, ty + 22), (cx - 3, ty + 21)],
        PAL["crimson_mid"],
    )
    c.line(cx - 4, ty + 14, cx + 6, ty + 14, PAL["gold_mid"], 1)
    # Armored Pauldron (baroque spiked shoulder)
    c.ellipse(cx - 5, ty + 2, 5, 4, PAL["iron_mid"])
    c.ellipse(cx - 4, ty + 1, 3, 2, PAL["steel_hi"])
    c.line(cx - 7, ty + 1, cx - 10, ty - 2, PAL["gold_mid"], 1)  # shoulder thorn

    # --- Iconic Tall Ornate Capirote Cone Helm (Blasphemous Penitent Silhouette!) ---
    hy = 23 + bob
    # Base face mask (weathered silver-iron death mask)
    c.ellipse(cx + 1, hy + 1, 5, 5, PAL["iron_mid"])
    c.ellipse(cx + 2, hy, 4, 4, PAL["iron_hi"])
    # Glowing crimson-amber eye slit under helm brow
    c.rect(cx + 1, hy, 4, 2, PAL["ink"])
    c.px(cx + 3, hy + 1, PAL["fire_hi"])
    c.px(cx + 4, hy + 1, PAL["crimson_hi"])
    # Tall pointed baroque iron capirote cone
    cone_tip_x = cx - 1 - (2 if pose == "dash" else 0)
    cone_tip_y = hy - 19
    c.poly(
        [(cx - 5, hy - 1), (cx + 6, hy - 1), (cone_tip_x, cone_tip_y)],
        PAL["iron_dark"],
    )
    c.poly(
        [(cx - 2, hy - 1), (cx + 5, hy - 1), (cone_tip_x + 1, cone_tip_y + 2)],
        PAL["iron_mid"],
    )
    c.line(cx + 4, hy - 2, cone_tip_x + 1, cone_tip_y + 2, PAL["steel_hi"], 1)
    # Golden Crown of Thorns wrapped around the capirote!
    for dy_bar in (-3, -8, -13):
        w_bar = max(1, int(5 + dy_bar * 0.24))
        c.line(cx - w_bar, hy + dy_bar, cx + w_bar + 1, hy + dy_bar - 1, PAL["gold_mid"], 1)
        c.px(cx + w_bar + 2, hy + dy_bar - 2, PAL["gold_hi"])
        c.px(cx - w_bar - 1, hy + dy_bar, PAL["gold_hi"])
    # Finial spike at very top of helm
    c.line(cone_tip_x, cone_tip_y, cone_tip_x, cone_tip_y - 3, PAL["gold_hi"], 1)

    # --- Arms & Active Sacred Weapon ---
    sh_x, sh_y = cx + 3, ty + 4
    if pose == "parry":
        # Raised gleaming crimson blade vertical guard + golden ward spark
        c.line(sh_x, sh_y, cx + 11, ty + 2, PAL["iron_hi"], 3)
        c.line(cx + 12, ty - 14, cx + 12, ty + 16, PAL["steel_hi"], 3)
        c.line(cx + 13, ty - 14, cx + 13, ty + 14, PAL["gold_glow"], 1)
        c.circle(cx + 14, ty + 1, 4, PAL["gold_glow"])
    elif pose == "heal":
        # Raising crimson Bile Flask to mouth with glowing ruby aura
        c.line(sh_x, sh_y, cx + 8, hy + 2, PAL["iron_hi"], 3)
        c.circle(cx + 9, hy + 1, 3, PAL["crimson_hi"])
        c.circle(cx + 9, hy, 2, PAL["crimson_glow"])
    elif pose == "atk_veredicto":
        # Massive heavy censer flail on burning iron chain!
        angles = [-2.2, -0.4, 0.55, 1.3]
        ang = angles[frame % 4]
        hx = int(sh_x + math.cos(ang) * 7)
        hy2 = int(sh_y + math.sin(ang) * 7)
        bx = int(sh_x + math.cos(ang) * 26)
        by = int(sh_y + math.sin(ang) * 22)
        c.line(sh_x, sh_y, hx, hy2, PAL["iron_hi"], 3)
        # Chain links
        for t in (0.25, 0.5, 0.75):
            lx = int(hx + (bx - hx) * t)
            ly = int(hy2 + (by - hy2) * t)
            c.circle(lx, ly, 2, PAL["gold_mid"])
        # Ornate censer bell head
        c.circle(bx, by, 6, PAL["gold_dark"])
        c.circle(bx, by, 4, PAL["fire_mid"] if ignited else PAL["gold_hi"])
        if ignited or frame in (1, 2):
            c.circle(bx, by, 3, PAL["fire_hi"])
    elif pose == "atk_ruego":
        # Crimson jagged greatblade wide arc!
        angles = [-2.0, -0.35, 0.45, 1.1]
        ang = angles[frame % 4]
        tip_x = int(sh_x + math.cos(ang) * 27)
        tip_y = int(sh_y + math.sin(ang) * 24)
        c.line(sh_x, sh_y, int(sh_x + math.cos(ang) * 8), int(sh_y + math.sin(ang) * 8), PAL["iron_hi"], 3)
        c.line(sh_x + 2, sh_y, tip_x, tip_y, PAL["crimson_dark"], 5)
        c.line(sh_x + 2, sh_y, tip_x, tip_y, PAL["crimson_hi"], 3)
        c.line(sh_x + 3, sh_y - 1, tip_x, tip_y, PAL["steel_hi"], 1)
    elif pose == "atk_sarmiento":
        # Blistering twin lightning rapiers thrust!
        reach = [12, 29, 25, 14][frame % 4]
        c.line(sh_x, sh_y, cx + 10, sh_y - 1, PAL["iron_hi"], 3)
        c.line(cx + 8, sh_y - 3, cx + 8 + reach, sh_y - 4, PAL["bolt_mid"], 3)
        c.line(cx + 8, sh_y - 3, cx + 8 + reach, sh_y - 4, PAL["bolt_hi"], 1)
        c.line(cx + 6, sh_y + 2, cx + 4 + int(reach * 0.85), sh_y + 3, PAL["steel_hi"], 2)
        if frame in (1, 2):
            # Crackling electric tip
            c.line(cx + 8 + reach - 5, sh_y - 9, cx + 8 + reach + 1, sh_y - 4, PAL["bolt_hi"], 1)
            c.line(cx + 8 + reach - 4, sh_y + 2, cx + 8 + reach + 1, sh_y - 4, PAL["bolt_hi"], 1)
    else:
        # Resting stance holding currently equipped weapon
        c.line(sh_x, sh_y, cx + 8, ty + 11, PAL["iron_hi"], 3)
        if weapon == "veredicto":
            c.line(cx + 8, ty + 11, cx - 8, ty - 2, PAL["gold_mid"], 2)
            c.circle(cx - 10, ty - 4, 5, PAL["gold_dark"])
            c.circle(cx - 10, ty - 4, 3, PAL["fire_mid"] if ignited else PAL["gold_hi"])
        elif weapon == "sarmiento":
            c.line(cx + 7, ty + 10, cx + 22, ty + 5, PAL["steel_hi"], 2)
            c.line(cx + 5, ty + 12, cx + 19, ty + 15, PAL["bolt_mid"], 2)
        else:
            # Ruego Al Alba angled ready
            c.line(cx + 7, ty + 11, cx + 21, ty - 4, PAL["crimson_mid"], 3)
            c.line(cx + 8, ty + 10, cx + 21, ty - 4, PAL["steel_hi"], 1)
            c.line(cx + 5, ty + 9, cx + 10, ty + 14, PAL["gold_hi"], 2)

    c.outline(PAL["ink"])
    return c


def draw_boss_facilis(state: str, frame: int) -> Canvas:
    """128x128: FACILIS, THE IRON CENSER-BEARER (Armored Cathedral Bell Colossus)."""
    c = Canvas(128, 128)
    p2 = state == "phase2"
    bob = int(math.sin(frame * 1.5) * 2)
    cx, gy = 64, 120

    # Massive cathedral cloak & legs
    c.poly([(cx - 30, 56 + bob), (cx + 30, 56 + bob), (cx + 38, gy), (cx - 38, gy)], PAL["cloth_dark"])
    c.poly([(cx - 22, 60 + bob), (cx + 22, 60 + bob), (cx + 26, gy), (cx - 26, gy)], PAL["crimson_dark"])
    c.line(cx - 18, gy - 3, cx + 18, gy - 3, PAL["gold_dark"], 3)

    # Hulking Iron Furnace Cuirass
    c.ellipse(cx, 62 + bob, 28, 26, PAL["iron_dark"])
    c.ellipse(cx, 59 + bob, 23, 21, PAL["iron_mid"])
    # Glowing furnace ribcage grate
    for ry in range(50, 74, 6):
        c.rect(cx - 12, ry + bob, 24, 3, PAL["fire_hi"] if p2 else PAL["fire_mid"])
    for rx in range(-10, 12, 5):
        c.line(cx + rx, 48 + bob, cx + rx, 75 + bob, PAL["iron_dark"], 2)

    # Massive Ornate Bell-Shaped Helm with Spikes
    c.poly([(cx - 16, 40 + bob), (cx + 16, 40 + bob), (cx + 10, 16 + bob), (cx - 10, 16 + bob)], PAL["gold_dark"])
    c.poly([(cx - 12, 39 + bob), (cx + 12, 39 + bob), (cx + 7, 18 + bob), (cx - 7, 18 + bob)], PAL["gold_mid"])
    c.rect(cx - 10, 31 + bob, 20, 4, PAL["ink"])
    c.circle(cx - 4, 33 + bob, 2, PAL["fire_hi"])
    c.circle(cx + 4, 33 + bob, 2, PAL["fire_hi"])
    # Crown spire
    c.line(cx, 16 + bob, cx, 6 + bob, PAL["gold_hi"], 3)

    # Giant Chained Censer Bell Weapon
    swing = -34 if state == "telegraph" else (38 if state == "attack" else 14 + frame * 4)
    bx = cx + swing
    by = 40 + bob if state == "telegraph" else (96 if state == "attack" else 84 + bob)
    c.line(cx + 20, 56 + bob, bx, by, PAL["gold_mid"], 3)
    c.poly([(bx - 16, by + 14), (bx + 16, by + 14), (bx + 10, by - 12), (bx - 10, by - 12)], PAL["iron_mid"])
    c.poly([(bx - 12, by + 12), (bx + 12, by + 12), (bx + 7, by - 10), (bx - 7, by - 10)], PAL["gold_mid"])
    if p2 or state == "attack":
        c.circle(bx, by + 12, 10, PAL["fire_mid"])
        c.circle(bx, by + 12, 5, PAL["fire_hi"])

    c.outline()
    return c


def draw_boss_carmina(state: str, frame: int) -> Canvas:
    """128x128: SOROR CARMINA, THE WEEPING BLADE (Crimson Executioner Duelist)."""
    c = Canvas(128, 128)
    p2 = state == "phase2"
    bob = int(math.sin(frame * 1.8) * 3)
    cx, gy = 64, 120

    # Thorny Golden Halo behind head
    for deg in range(0, 360, 20):
        a = math.radians(deg)
        r1 = 22
        r2 = 30 if deg % 40 == 0 else 25
        c.line(
            int(cx + math.cos(a) * r1),
            int(34 + bob + math.sin(a) * r1),
            int(cx + math.cos(a) * r2),
            int(34 + bob + math.sin(a) * r2),
            PAL["crimson_hi"] if p2 else PAL["gold_mid"],
            2,
        )

    # Flowing tattered crimson executioner gown
    c.poly([(cx - 14, 48 + bob), (cx + 14, 48 + bob), (cx + 28, gy), (cx - 28, gy)], PAL["crimson_dark"])
    c.poly([(cx - 10, 50 + bob), (cx + 10, 50 + bob), (cx + 18, gy - 4), (cx - 18, gy - 4)], PAL["crimson_mid"])
    c.poly([(cx - 4, 54 + bob), (cx + 4, 54 + bob), (cx + 7, gy - 6), (cx - 7, gy - 6)], PAL["cloth_dark"])

    # Slender silver-armored torso + veiled head
    c.ellipse(cx, 52 + bob, 11, 14, PAL["iron_mid"])
    c.ellipse(cx, 33 + bob, 9, 11, PAL["bone_mid"])
    # Crimson blindfold & weeping blood tears
    c.rect(cx - 8, 30 + bob, 16, 4, PAL["crimson_hi"])
    c.line(cx - 4, 34 + bob, cx - 4, 42 + bob, PAL["crimson_hi"], 2)
    c.line(cx + 4, 34 + bob, cx + 4, 42 + bob, PAL["crimson_hi"], 2)
    # Tall nun veil
    c.poly([(cx - 13, 38 + bob), (cx + 13, 38 + bob), (cx, 12 + bob)], PAL["crimson_dark"])
    c.line(cx - 10, 34 + bob, cx, 14 + bob, PAL["gold_hi"], 1)

    # Twin Curved Blood Scythes
    spread = 46 if state == "attack" else (24 if state == "telegraph" else 34)
    for side in (-1, 1):
        hx = cx + side * 14
        hy = 56 + bob
        tipx = cx + side * spread
        tipy = 32 + bob if state == "telegraph" else (68 + bob if state == "attack" else 48 + bob)
        c.line(hx, hy, tipx, tipy, PAL["steel_hi"], 3)
        # Crescent scythe blade
        c.line(tipx, tipy, tipx - side * 12, tipy + 20, PAL["crimson_hi"], 4)
        c.line(tipx, tipy, tipx - side * 10, tipy + 18, PAL["crimson_glow"] if p2 else PAL["steel_hi"], 2)

    c.outline()
    return c


def draw_boss_malacor(state: str, frame: int) -> Canvas:
    """128x128: ARZOBISPO MALACOR, VOICE OF ASH (Floating Reliquary Lich)."""
    c = Canvas(128, 128)
    p2 = state == "phase2"
    hover = int(math.sin(frame * 1.4) * 5)
    cx = 64

    # Floating tattered violet-and-gold liturgical vestments
    c.poly([(cx - 24, 52 + hover), (cx + 24, 52 + hover), (cx + 34, 114 + hover), (cx, 102 + hover), (cx - 34, 114 + hover)], PAL["violet_dark"])
    c.poly([(cx - 16, 54 + hover), (cx + 16, 54 + hover), (cx + 20, 102 + hover), (cx - 20, 102 + hover)], PAL["cloth_mid"])
    c.line(cx, 54 + hover, cx, 100 + hover, PAL["gold_mid"], 4)

    # Golden Reliquary Ribs & Skeletal Skull
    c.ellipse(cx, 62 + hover, 16, 15, PAL["gold_dark"])
    c.circle(cx, 62 + hover, 8, PAL["violet_hi"] if p2 else PAL["gold_glow"])
    c.ellipse(cx, 38 + hover, 10, 12, PAL["bone_mid"])
    c.circle(cx - 4, 37 + hover, 2, PAL["violet_hi"] if p2 else PAL["fire_hi"])
    c.circle(cx + 4, 37 + hover, 2, PAL["violet_hi"] if p2 else PAL["fire_hi"])
    # Tall Split Golden Mitre Crown
    c.poly([(cx - 12, 30 + hover), (cx + 12, 30 + hover), (cx + 8, 6 + hover), (cx, 15 + hover), (cx - 8, 6 + hover)], PAL["gold_mid"])
    c.line(cx - 9, 28 + hover, cx - 7, 10 + hover, PAL["gold_hi"], 2)
    c.line(cx + 9, 28 + hover, cx + 7, 10 + hover, PAL["gold_hi"], 2)

    # Orbiting Censer Skulls & Crozier Staff
    for i in (-1, 1):
        ox = cx + i * (36 if state != "attack" else 44)
        oy = 46 + hover + int(math.sin(frame * 2 + i) * 6)
        c.circle(ox, oy, 8, PAL["bone_mid"])
        c.circle(ox, oy, 3, PAL["violet_hi"] if p2 else PAL["fire_hi"])
    if state == "telegraph":
        c.circle(cx, 62 + hover, 14, PAL["gold_glow"])

    c.outline()
    return c


def draw_boss_custodio(state: str, frame: int) -> Canvas:
    """128x128: EL CUSTODIO DE HIERRO (Colossal Iron Maiden Juggernaut)."""
    c = Canvas(128, 128)
    p2 = state == "phase2"
    bob = int(math.sin(frame * 1.2) * 2)
    cx, gy = 64, 122

    # Heavy piston legs
    c.rect(cx - 26, 84 + bob, 16, 36, PAL["iron_dark"])
    c.rect(cx + 10, 84 + bob, 16, 36, PAL["iron_dark"])
    c.rect(cx - 23, 86 + bob, 10, 32, PAL["iron_mid"])
    c.rect(cx + 13, 86 + bob, 10, 32, PAL["iron_mid"])

    # Iron Maiden Coffin Torso with giant exterior spikes
    c.poly([(cx - 34, 34 + bob), (cx + 34, 34 + bob), (cx + 28, 92 + bob), (cx - 28, 92 + bob)], PAL["iron_dark"])
    c.poly([(cx - 28, 38 + bob), (cx + 28, 38 + bob), (cx + 22, 88 + bob), (cx - 22, 88 + bob)], PAL["iron_mid"])
    # Central iron-maiden seam (glows molten orange/crimson in Phase 2!)
    c.line(cx, 38 + bob, cx, 88 + bob, PAL["fire_hi"] if p2 else PAL["ink"], 4 if p2 else 2)
    if p2:
        c.line(cx - 12, 54 + bob, cx + 12, 62 + bob, PAL["fire_mid"], 3)
        c.line(cx + 14, 68 + bob, cx - 10, 76 + bob, PAL["fire_mid"], 3)

    # Massive shoulder spikes & horned bull-iron helm
    for side in (-1, 1):
        c.poly([(cx + side * 32, 36 + bob), (cx + side * 48, 22 + bob), (cx + side * 34, 52 + bob)], PAL["steel_hi"])
        # Horns on head
        c.line(cx + side * 12, 24 + bob, cx + side * 28, 10 + bob, PAL["gold_mid"], 4)
        # Giant iron gauntlets
        gx = cx + side * (36 if state != "attack" else 48)
        gy2 = 66 + bob if state != "telegraph" else 34 + bob
        c.circle(gx, gy2, 13, PAL["iron_mid"])
        c.circle(gx, gy2, 8, PAL["steel_hi"])

    # Visor
    c.rect(cx - 14, 18 + bob, 28, 18, PAL["iron_hi"])
    c.rect(cx - 10, 25 + bob, 20, 4, PAL["fire_hi"] if (p2 or state == "telegraph") else PAL["crimson_hi"])

    c.outline()
    return c


def draw_boss_seraphina(state: str, frame: int) -> Canvas:
    """128x128: SERAPHINA, THE SIX-WINGED PENANCE (Baroque Weeping Seraph)."""
    c = Canvas(128, 128)
    p2 = state == "phase2"
    flap = math.sin(frame * 1.6) * 8
    cx = 64

    # 6 Majestic Wings (3 pairs: upper, mid, lower)
    wing_col = PAL["crimson_mid"] if p2 else PAL["bone_mid"]
    wing_hi = PAL["crimson_glow"] if p2 else PAL["gold_hi"]
    for idx, (wy, span, tilt) in enumerate(((42, 54, -18), (58, 48, 4), (74, 38, 22))):
        dy = int(flap * (1.0 if idx % 2 == 0 else -0.7))
        for side in (-1, 1):
            c.poly(
                [
                    (cx + side * 8, wy),
                    (cx + side * span, wy + tilt + dy),
                    (cx + side * (span - 8), wy + tilt + 16 + dy),
                    (cx + side * 12, wy + 12),
                ],
                wing_col,
            )
            c.line(cx + side * 10, wy + 2, cx + side * (span - 3), wy + tilt + 3 + dy, wing_hi, 2)

    # Ethereal Golden-Alabaster Body
    c.poly([(cx - 10, 44), (cx + 10, 44), (cx + 16, 102), (cx - 16, 102)], PAL["bone_hi"])
    c.poly([(cx - 6, 48), (cx + 6, 48), (cx + 8, 98), (cx - 8, 98)], PAL["gold_mid"])
    # Head & Eclipse Crown
    c.circle(cx, 32, 10, PAL["bone_hi"])
    c.rect(cx - 9, 30, 18, 3, PAL["gold_dark"])  # golden blindfold
    c.circle(cx, 24, 15, PAL["crimson_dark"] if p2 else PAL["gold_glow"])
    c.circle(cx, 24, 11, PAL["ink"] if p2 else PAL["bone_hi"])
    c.circle(cx, 32, 9, PAL["bone_hi"])
    c.rect(cx - 8, 30, 16, 3, PAL["crimson_hi"] if p2 else PAL["gold_dark"])

    # Radiant Spear
    sy = 46 if state == "telegraph" else 64
    c.line(cx - 26, sy + 20, cx + 38, sy - 22, PAL["gold_hi"], 3)
    c.poly([(cx + 34, sy - 24), (cx + 46, sy - 28), (cx + 40, sy - 16)], PAL["bolt_hi"] if p2 else PAL["gold_glow"])

    c.outline()
    return c


def draw_boss_miracle(state: str, frame: int) -> Canvas:
    """128x128: INCARNATE MIRACLE, THE GOLDEN HEART (Final Boss God-King)."""
    c = Canvas(128, 128)
    p2 = state == "phase2"
    hover = int(math.sin(frame * 1.5) * 4)
    cx = 64

    # Grand Baroque Sunburst Cathedral Halo behind torso
    for deg in range(0, 360, 15):
        a = math.radians(deg)
        r_out = 48 if deg % 30 == 0 else 36
        c.line(
            cx,
            52 + hover,
            int(cx + math.cos(a) * r_out),
            int(52 + hover + math.sin(a) * r_out),
            PAL["crimson_glow"] if (p2 and deg % 30 == 0) else PAL["gold_hi"],
            2,
        )
    c.circle(cx, 52 + hover, 26, PAL["obsidian"])

    # Alabaster-and-Gold Royal Robes
    c.poly([(cx - 18, 50 + hover), (cx + 18, 50 + hover), (cx + 30, 116 + hover), (cx - 30, 116 + hover)], PAL["bone_hi"])
    c.poly([(cx - 12, 54 + hover), (cx + 12, 54 + hover), (cx + 16, 112 + hover), (cx - 16, 112 + hover)], PAL["crimson_mid"])
    # Burning Crimson Golden Heart exposed in chest!
    c.circle(cx, 62 + hover, 9, PAL["crimson_hi"])
    c.circle(cx, 62 + hover, 5, PAL["gold_glow"] if p2 else PAL["fire_hi"])

    # Tall Gilded God-King Capirote Mask
    c.poly([(cx - 11, 42 + hover), (cx + 11, 42 + hover), (cx, 8 + hover)], PAL["gold_mid"])
    c.line(cx + 2, 40 + hover, cx, 10 + hover, PAL["gold_glow"], 2)
    c.ellipse(cx, 40 + hover, 9, 8, PAL["gold_hi"])
    c.rect(cx - 6, 38 + hover, 12, 3, PAL["crimson_hi"])

    # Celestial Greatsword held in radiance
    ang = -1.2 if state == "telegraph" else (0.35 if state == "attack" else -0.5)
    x1 = cx + 16
    y1 = 64 + hover
    x2 = int(x1 + math.cos(ang) * 48)
    y2 = int(y1 + math.sin(ang) * 48)
    c.line(x1, y1, x2, y2, PAL["gold_mid"], 7)
    c.line(x1, y1, x2, y2, PAL["gold_glow"], 3)

    c.outline()
    return c


def build_spritesheet(frames: List[Canvas]) -> Canvas:
    fw, fh = frames[0].w, frames[0].h
    sheet = Canvas(fw * len(frames), fh)
    for idx, f in enumerate(frames):
        sheet.blit(f, idx * fw, 0)
    return sheet


def draw_env_and_props() -> Dict[str, dict]:
    entries: Dict[str, dict] = {}

    # 1. Prie Dieu Gothic Altar (64x80)
    altar = Canvas(64, 80)
    altar.rect(10, 68, 44, 12, PAL["stone_mid"])
    altar.rect(14, 62, 36, 8, PAL["stone_hi"])
    altar.rect(18, 36, 28, 28, PAL["stone_dark"])
    altar.rect(22, 40, 20, 22, PAL["crimson_dark"])
    altar.line(32, 12, 32, 58, PAL["gold_mid"], 4)
    altar.line(20, 24, 44, 24, PAL["gold_mid"], 4)
    altar.line(32, 14, 32, 56, PAL["gold_hi"], 2)
    # Lit golden candles
    for cx_c in (16, 48):
        altar.rect(cx_c - 2, 50, 4, 12, PAL["bone_hi"])
        altar.circle(cx_c, 47, 3, PAL["fire_mid"])
        altar.circle(cx_c, 46, 2, PAL["fire_hi"])
    altar.outline()
    altar.save(SPRITE_DIR / "env_prie_dieu.png")
    entries["env_prie_dieu"] = {"path": "env_prie_dieu.png", "w": 64, "h": 80, "frames": 1}

    # 2. Cathedral Floor Flagstone Tile (64x32)
    fl = Canvas(64, 32)
    fl.rect(0, 0, 64, 32, PAL["stone_dark"])
    fl.rect(0, 0, 64, 5, PAL["stone_hi"])
    fl.rect(0, 5, 64, 2, PAL["gold_dark"])
    for bx in (0, 32):
        fl.rect(bx + 2, 8, 28, 10, PAL["stone_mid"])
        fl.rect(bx + 10, 20, 22, 10, PAL["stone_mid"])
    fl.save(SPRITE_DIR / "env_floor_tile.png")
    entries["env_floor_tile"] = {"path": "env_floor_tile.png", "w": 64, "h": 32, "frames": 1}

    # 3. Baroque Iron Platform (96x18)
    pl = Canvas(96, 18)
    pl.rect(0, 0, 96, 6, PAL["iron_hi"])
    pl.rect(0, 6, 96, 6, PAL["iron_dark"])
    for x in range(6, 94, 12):
        pl.line(x, 6, x + 6, 16, PAL["gold_dark"], 2)
        pl.line(x + 6, 6, x, 16, PAL["gold_dark"], 2)
    pl.outline()
    pl.save(SPRITE_DIR / "env_platform.png")
    entries["env_platform"] = {"path": "env_platform.png", "w": 96, "h": 18, "frames": 1}

    # 4. Stained Glass Cathedral Window (96x192)
    sg = Canvas(96, 192)
    # Pointed gothic arch fill
    for y in range(10, 186):
        if y < 60:
            half_w = int(math.sqrt(max(0, 1 - ((60 - y) / 50.0) ** 2)) * 38)
        else:
            half_w = 38
        for x in range(48 - half_w, 48 + half_w):
            col = PAL["red_glass"] if ((x // 12 + y // 18) % 2 == 0) else PAL["blue_glass"]
            if abs(x - 48) < 6 or (y % 36 < 5):
                col = PAL["gold_glass"]
            sg.px(x, y, col)
    # Rose medallion
    sg.circle(48, 56, 18, PAL["gold_dark"])
    sg.circle(48, 56, 14, PAL["red_glass"])
    sg.circle(48, 56, 7, PAL["gold_glass"])
    # Lead mullions & stone frame
    sg.line(48, 12, 48, 186, PAL["ink"], 3)
    sg.line(28, 42, 28, 186, PAL["ink"], 2)
    sg.line(68, 42, 68, 186, PAL["ink"], 2)
    sg.outline(PAL["stone_mid"])
    sg.save(SPRITE_DIR / "env_stained_glass.png")
    entries["env_stained_glass"] = {"path": "env_stained_glass.png", "w": 96, "h": 192, "frames": 1}

    # 5. Projectiles (32x32)
    proj_specs = [
        ("proj_fire_orb", PAL["fire_dark"], PAL["fire_mid"], PAL["fire_hi"], "orb"),
        ("proj_blood_crescent", PAL["crimson_dark"], PAL["crimson_hi"], PAL["crimson_glow"], "crescent"),
        ("proj_skull", PAL["bone_dark"], PAL["bone_mid"], PAL["violet_hi"], "skull"),
        ("proj_feather", PAL["crimson_mid"], PAL["bone_hi"], PAL["gold_hi"], "spear"),
        ("proj_spear", PAL["gold_dark"], PAL["gold_hi"], PAL["bolt_hi"], "spear"),
        ("proj_holy_orb", PAL["gold_dark"], PAL["gold_mid"], PAL["gold_glow"], "orb"),
    ]
    for name, c1, c2, c3, shape in proj_specs:
        p = Canvas(32, 32)
        if shape == "orb":
            p.circle(16, 16, 10, c1)
            p.circle(16, 16, 7, c2)
            p.circle(15, 14, 3, c3)
        elif shape == "crescent":
            p.circle(16, 16, 12, c1)
            p.circle(18, 16, 10, c2)
            p.circle(11, 16, 9, PAL["trans"])
            p.line(18, 6, 24, 16, c3, 2)
            p.line(24, 16, 18, 26, c3, 2)
        elif shape == "skull":
            p.circle(16, 14, 9, c2)
            p.rect(11, 20, 10, 6, c1)
            p.circle(13, 14, 2, c3)
            p.circle(19, 14, 2, c3)
        else:
            p.line(4, 16, 28, 16, c1, 4)
            p.line(6, 16, 28, 16, c2, 2)
            p.poly([(22, 11), (30, 16), (22, 21)], c3)
        p.outline()
        p.save(SPRITE_DIR / f"{name}.png")
        entries[name] = {"path": f"{name}.png", "w": 32, "h": 32, "frames": 1}

    # 6. HUD Icons (32x32)
    # Bile Flask Full & Empty
    for fname, filled in (("ui_flask_full", True), ("ui_flask_empty", False)):
        ic = Canvas(32, 32)
        ic.rect(13, 5, 6, 5, PAL["gold_mid"])
        ic.circle(16, 19, 9, PAL["iron_mid"])
        ic.circle(16, 19, 7, PAL["crimson_hi"] if filled else PAL["obsidian"])
        if filled:
            ic.circle(14, 17, 3, PAL["crimson_glow"])
        ic.outline()
        ic.save(SPRITE_DIR / f"{fname}.png")
        entries[fname] = {"path": f"{fname}.png", "w": 32, "h": 32, "frames": 1}

    # Weapon HUD Icons
    w_icons = [
        ("ui_weapon_veredicto", "veredicto"),
        ("ui_weapon_ruego", "ruego"),
        ("ui_weapon_sarmiento", "sarmiento"),
    ]
    for wname, kind in w_icons:
        ic = Canvas(32, 32)
        if kind == "veredicto":
            ic.line(6, 26, 20, 12, PAL["gold_mid"], 3)
            ic.circle(22, 10, 7, PAL["gold_dark"])
            ic.circle(22, 10, 4, PAL["fire_hi"])
        elif kind == "ruego":
            ic.line(6, 26, 26, 6, PAL["crimson_hi"], 5)
            ic.line(7, 25, 26, 6, PAL["steel_hi"], 2)
            ic.line(7, 19, 15, 27, PAL["gold_hi"], 3)
        else:
            ic.line(5, 24, 27, 8, PAL["bolt_mid"], 3)
            ic.line(5, 24, 27, 8, PAL["bolt_hi"], 1)
            ic.line(7, 27, 27, 15, PAL["steel_hi"], 2)
        ic.outline()
        ic.save(SPRITE_DIR / f"{wname}.png")
        entries[wname] = {"path": f"{wname}.png", "w": 32, "h": 32, "frames": 1}

    return entries


def main() -> None:
    SPRITE_DIR.mkdir(parents=True, exist_ok=True)
    manifest: Dict[str, dict] = {"version": 1, "sprites": {}}

    # Player sprite sheets (64x64 per frame)
    player_anims = [
        ("player_idle", "idle", 4, "ruego", False),
        ("player_run", "run", 4, "ruego", False),
        ("player_jump", "jump", 2, "ruego", False),
        ("player_fall", "fall", 2, "ruego", False),
        ("player_dash", "dash", 2, "ruego", False),
        ("player_parry", "parry", 2, "ruego", False),
        ("player_wall", "wall", 2, "ruego", False),
        ("player_heal", "heal", 2, "ruego", False),
        ("player_atk_veredicto", "atk_veredicto", 4, "veredicto", True),
        ("player_atk_ruego", "atk_ruego", 4, "ruego", False),
        ("player_atk_sarmiento", "atk_sarmiento", 4, "sarmiento", False),
    ]
    for key, pose, count, weap, ign in player_anims:
        frames = [draw_penitent_frame(pose, i, weap, ign) for i in range(count)]
        sheet = build_spritesheet(frames)
        sheet.save(SPRITE_DIR / f"{key}.png")
        manifest["sprites"][key] = {
            "path": f"{key}.png",
            "w": 64,
            "h": 64,
            "frames": count,
        }

    # 6 Boss sprite sheets (128x128 per frame, 4 states x 2 frames = 8 frames each:
    # frames 0-1 idle, 2-3 telegraph, 4-5 attack, 6-7 phase2)
    boss_builders = [
        ("boss_facilis", draw_boss_facilis),
        ("boss_carmina", draw_boss_carmina),
        ("boss_malacor", draw_boss_malacor),
        ("boss_custodio", draw_boss_custodio),
        ("boss_seraphina", draw_boss_seraphina),
        ("boss_miracle", draw_boss_miracle),
    ]
    for key, fn in boss_builders:
        frames: List[Canvas] = []
        for st in ("idle", "telegraph", "attack", "phase2"):
            frames.append(fn(st, 0))
            frames.append(fn(st, 1))
        sheet = build_spritesheet(frames)
        sheet.save(SPRITE_DIR / f"{key}.png")
        manifest["sprites"][key] = {
            "path": f"{key}.png",
            "w": 128,
            "h": 128,
            "frames": len(frames),
            "states": {"idle": [0, 1], "telegraph": [2, 3], "attack": [4, 5], "phase2": [6, 7]},
        }

    # Environment, projectiles, HUD icons
    manifest["sprites"].update(draw_env_and_props())

    MANIFEST_PATH.parent.mkdir(parents=True, exist_ok=True)
    MANIFEST_PATH.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    print(f"Generated {len(manifest['sprites'])} PNG sprite assets into {SPRITE_DIR}")


if __name__ == "__main__":
    main()
