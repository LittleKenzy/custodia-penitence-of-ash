#!/usr/bin/env python3
"""Bakes all 32 PNG pixel-art sprite sheets from assets/sprites/ into a compact
RLE-compressed C++ header native/sprites_embedded.h so CustodiaPenitence.exe
is a 100% self-contained single-file standalone Windows executable.
"""

from __future__ import annotations

import json
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
MANIFEST = ROOT / "assets" / "manifest.json"
SPRITE_DIR = ROOT / "assets" / "sprites"
OUT_H = ROOT / "native" / "sprites_embedded.h"


def rle_encode_bgra(img: Image.Image) -> list[int]:
    """Encode RGBA image into (count, 0xAARRGGBB) pairs as uint32 list."""
    rgba = img.convert("RGBA")
    data = list(rgba.getdata())
    out: list[int] = []
    n = len(data)
    i = 0
    while i < n:
        r, g, b, a = data[i]
        px = (a << 24) | (r << 16) | (g << 8) | b
        run = 1
        while i + run < n and run < 65535:
            r2, g2, b2, a2 = data[i + run]
            if ((a2 << 24) | (r2 << 16) | (g2 << 8) | b2) != px:
                break
            run += 1
        out.append(run)
        out.append(px)
        i += run
    return out


def main() -> None:
    man = json.loads(MANIFEST.read_text(encoding="utf-8"))
    sprites = man["sprites"]
    OUT_H.parent.mkdir(parents=True, exist_ok=True)

    lines: list[str] = [
        "#pragma once",
        "#include <cstdint>",
        "#include <vector>",
        "#include <string>",
        "#include <unordered_map>",
        "",
        "struct SpriteSheet {",
        "    int sheetW = 0;",
        "    int sheetH = 0;",
        "    int frameW = 0;",
        "    int frameH = 0;",
        "    int frames = 1;",
        "    std::vector<uint32_t> pixels; // 0xAARRGGBB",
        "};",
        "",
        "struct EmbeddedSpriteDesc {",
        "    const char* key;",
        "    int sheetW, sheetH, frameW, frameH, frames;",
        "    const uint32_t* rle;",
        "    size_t rleLen;",
        "};",
        "",
    ]

    descs: list[str] = []
    total_u32 = 0
    for idx, (key, meta) in enumerate(sprites.items()):
        img = Image.open(SPRITE_DIR / meta["path"])
        rle = rle_encode_bgra(img)
        total_u32 += len(rle)
        arr_name = f"kSprRle_{idx}"
        lines.append(f"static const uint32_t {arr_name}[] = {{")
        for j in range(0, len(rle), 16):
            chunk = ",".join(f"0x{v:08X}u" for v in rle[j : j + 16])
            lines.append(f"    {chunk},")
        lines.append("};")
        descs.append(
            f'    {{"{key}", {img.width}, {img.height}, {meta["w"]}, {meta["h"]}, {meta["frames"]}, {arr_name}, {len(rle)}}},'
        )

    lines.append("")
    lines.append("static const EmbeddedSpriteDesc kEmbeddedSprites[] = {")
    lines.extend(descs)
    lines.append("};")
    lines.append("")
    lines.append("inline std::unordered_map<std::string, SpriteSheet> decodeEmbeddedSprites() {")
    lines.append("    std::unordered_map<std::string, SpriteSheet> map;")
    lines.append("    for (const auto& d : kEmbeddedSprites) {")
    lines.append("        SpriteSheet s;")
    lines.append("        s.sheetW = d.sheetW; s.sheetH = d.sheetH;")
    lines.append("        s.frameW = d.frameW; s.frameH = d.frameH; s.frames = d.frames;")
    lines.append("        s.pixels.reserve(size_t(d.sheetW) * size_t(d.sheetH));")
    lines.append("        for (size_t i = 0; i + 1 < d.rleLen; i += 2) {")
    lines.append("            uint32_t cnt = d.rle[i];")
    lines.append("            uint32_t px = d.rle[i + 1];")
    lines.append("            s.pixels.insert(s.pixels.end(), cnt, px);")
    lines.append("        }")
    lines.append("        map.emplace(d.key, std::move(s));")
    lines.append("    }")
    lines.append("    return map;")
    lines.append("}")
    lines.append("")

    OUT_H.write_text("\n".join(lines), encoding="utf-8")
    print(f"Baked {len(sprites)} sprites ({total_u32 * 4 / 1024:.1f} KB RLE) into {OUT_H}")


if __name__ == "__main__":
    main()
