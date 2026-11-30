#!/usr/bin/env python3
"""Generate the "AE" monogram icons (Bebas Neue, #111 on #F5F2EB).

Outputs app/icon.svg (glyphs converted to paths, so no font is needed),
app/apple-icon.png (180x180) and app/favicon.ico (16/32/48).
Run from the repo root: python3 scripts/gen-icons.py
"""
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.transformPen import TransformPen
from PIL import Image, ImageDraw, ImageFont
import re

BG, INK = "#F5F2EB", "#111111"
font = TTFont("assets/fonts/BebasNeue-Regular.woff")
gs, cmap = font.getGlyphSet(), font.getBestCmap()
TRACKING = 40  # font units between letters

# Lay out "AE" in font units, y flipped later.
x, parts = 0, []
for ch in "AE":
    name = cmap[ord(ch)]
    parts.append((name, x))
    x += gs[name].width + TRACKING
bp = BoundsPen(gs)
for name, dx in parts:
    gs[name].draw(TransformPen(bp, (1, 0, 0, 1, dx, 0)))
xmin, ymin, xmax, ymax = bp.bounds
w, h = xmax - xmin, ymax - ymin

def svg(size=64, fill_ratio=0.62, radius=0.18):
    scale = size * fill_ratio / max(w, h)
    ox = (size - w * scale) / 2 - xmin * scale
    oy = (size + h * scale) / 2 + ymin * scale
    pen = SVGPathPen(gs)
    for name, dx in parts:
        # flip y: font units are y-up, SVG is y-down
        gs[name].draw(TransformPen(pen, (scale, 0, 0, -scale, ox + dx * scale, oy)))
    d = re.sub(r"(\d+\.\d{2})\d+", r"\1", pen.getCommands())
    r = size * radius
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {size} {size}">'
            f'<rect width="{size}" height="{size}" rx="{r:.1f}" fill="{BG}"/>'
            f'<path d="{d}" fill="{INK}"/></svg>\n')

def png(size, radius=0.18, fill_ratio=0.62, rounded=True):
    """Raster version drawn with FreeType from the same font, 8x supersampled."""
    S = 8
    big = size * S
    img = Image.new("RGBA", (big, big), (0, 0, 0, 0))
    dr = ImageDraw.Draw(img)
    if rounded:
        dr.rounded_rectangle([0, 0, big - 1, big - 1], radius=int(big * radius), fill=BG)
    else:
        dr.rectangle([0, 0, big, big], fill=BG)
    upm = font["head"].unitsPerEm
    px = big * fill_ratio / max(w, h) * upm  # font size so the glyph box matches the SVG
    f = ImageFont.truetype("assets/fonts/BebasNeue-Regular.woff", int(px))
    scale = px / upm
    ox = (big - w * scale) / 2 - xmin * scale
    baseline = (big + h * scale) / 2 + ymin * scale
    for name, dx in parts:
        ch = {v: k for k, v in cmap.items()}[name]
        dr.text((ox + dx * scale, baseline), chr(ch), font=f, fill=INK, anchor="ls")
    return img.resize((size, size), Image.LANCZOS)

open("app/icon.svg", "w").write(svg())
png(180, rounded=False).convert("RGB").save("app/apple-icon.png")  # iOS rounds corners itself
png(48).save("app/favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)])
print("wrote app/icon.svg, app/apple-icon.png, app/favicon.ico")
