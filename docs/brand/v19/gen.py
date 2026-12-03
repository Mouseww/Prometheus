"""docs/brand/v19: a properly proportioned panda head (round head, ears on top, muzzle), in the v16/v17 finish.

Run from the repo root: python -I docs/brand/v19/gen.py
"""
import re
from pathlib import Path

out = Path(__file__).resolve().parent
TILE = re.search(r'<clipPath id="tile"><path d="([^"]+)"', (out.parent / "bambao.svg").read_text(encoding="utf-8")).group(1)
PATCH = "M6 -98C58 -96 78 -30 70 24C62 82 20 112 -22 104C-66 95 -78 40 -64 -14C-50 -66 -36 -100 6 -98Z"

DEFS = f'''<clipPath id="tile"><path d="{TILE}"/></clipPath>
<linearGradient id="bgDark" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1c1d21"/><stop offset="1" stop-color="#050506"/></linearGradient>
<linearGradient id="bgLight" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#dfe2e7"/></linearGradient>
<radialGradient id="back"><stop offset="0" stop-color="#e8ecf2" stop-opacity=".30"/><stop offset=".6" stop-color="#e8ecf2" stop-opacity=".08"/><stop offset="1" stop-color="#e8ecf2" stop-opacity="0"/></radialGradient>
<radialGradient id="earBall" cx=".36" cy=".30" r=".78"><stop offset="0" stop-color="#5a5c64"/><stop offset=".38" stop-color="#1c1d21"/><stop offset="1" stop-color="#000"/></radialGradient>
<linearGradient id="rim" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".85"/><stop offset=".42" stop-color="#fff" stop-opacity="0"/></linearGradient>
<radialGradient id="face" cx=".5" cy=".18" r=".9"><stop offset="0" stop-color="#fff"/><stop offset=".45" stop-color="#f8f9fa"/><stop offset=".8" stop-color="#dde0e5"/><stop offset="1" stop-color="#b9bec7"/></radialGradient>
<radialGradient id="patch" cx=".34" cy=".22" r=".9"><stop offset="0" stop-color="#4a4c53"/><stop offset=".35" stop-color="#151518"/><stop offset="1" stop-color="#000"/></radialGradient>
<radialGradient id="snout" cx=".5" cy=".35" r=".6"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
<linearGradient id="body" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a2b30"/><stop offset=".3" stop-color="#0c0c0e"/><stop offset="1" stop-color="#000"/></linearGradient>
<filter id="shadow" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="22" stdDeviation="26" flood-color="#000" flood-opacity=".32"/></filter>
<filter id="b3"><feGaussianBlur stdDeviation="3"/></filter>
<filter id="b8" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="8"/></filter>
<filter id="b20" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="20"/></filter>'''


def ear(x, y, r, rim):
    return (f'<circle cx="{x}" cy="{y}" r="{r}" fill="url(#earBall)"/>'
            f'<circle cx="{x}" cy="{y}" r="{r - 5}" fill="none" stroke="url(#rim)" stroke-width="{rim}" filter="url(#b3)"/>'
            f'<ellipse cx="{x - r * .30}" cy="{y - r * .42}" rx="{r * .30}" ry="{r * .16}" fill="#fff" opacity=".30" '
            f'transform="rotate(-28 {x - r * .30} {y - r * .42})" filter="url(#b8)"/>')


def eye(x, y, s, mirror):
    sx = -s if mirror else s
    return (f'<g transform="translate({x} {y}) scale({sx} {s}) rotate(-26)"><path d="{PATCH}" fill="url(#patch)"/>'
            f'<ellipse cx="-26" cy="-58" rx="30" ry="12" fill="#fff" opacity=".22" transform="rotate(-62 -26 -58)" filter="url(#b8)"/>'
            f'<circle cx="10" cy="-20" r="28" fill="#fff"/><circle cx="13" cy="-33" r="15" fill="#141417"/>'
            f'<circle cx="18" cy="-39" r="5.5" fill="#fff"/></g>')


def panda(cx, cy, rx, ry, rim, body=False):
    """Round head (slightly wider than tall), ears sitting on the upper outline, eyes mid-face, muzzle below."""
    ear_r = rx * .33
    ex, ey = rx * .80, ry * .70
    eye_dx, eye_y, eye_s = rx * .36, cy + ry * .02, rx / 300
    muzzle_y = cy + ry * .42
    nose_w = rx * .12
    shoulders = (f'<ellipse cx="{cx}" cy="{cy + ry * 1.55}" rx="{rx * 1.45}" ry="{ry * .95}" fill="url(#body)"/>'
                 if body else "")
    sockets = "".join(f'<ellipse cx="{cx + s * eye_dx}" cy="{eye_y + 10}" rx="{rx * .36}" ry="{rx * .46}" fill="#7d838d" '
                      f'opacity=".22" transform="rotate({-s * 26} {cx + s * eye_dx} {eye_y})" filter="url(#b20)"/>' for s in (-1, 1))
    muzzle = (f'<ellipse cx="{cx}" cy="{muzzle_y + ry * .16}" rx="{rx * .34}" ry="{ry * .12}" fill="#8a909a" opacity=".22" filter="url(#b20)"/>'
              f'<ellipse cx="{cx}" cy="{muzzle_y}" rx="{rx * .36}" ry="{ry * .24}" fill="url(#snout)"/>')
    nose = (f'<path d="M{cx - nose_w} {muzzle_y - ry * .06}c{nose_w * .6} {-nose_w * .34} {nose_w * 1.4} {-nose_w * .34} {nose_w * 2} 0'
            f'c{-nose_w * .12} {nose_w * .62} {-nose_w * .52} {nose_w * .9} {-nose_w} {nose_w * .96}'
            f'c{-nose_w * .48} {-nose_w * .06} {-nose_w * .88} {-nose_w * .34} {-nose_w} {-nose_w * .96}Z" fill="#141417"/>')
    return (f'<g filter="url(#shadow)">{shoulders}{ear(cx - ex, cy - ey, ear_r, rim)}{ear(cx + ex, cy - ey, ear_r, rim)}'
            f'<ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" fill="url(#face)"/></g>'
            f'<g>{sockets}{muzzle}</g>{eye(cx - eye_dx, eye_y, eye_s, False)}{eye(cx + eye_dx, eye_y, eye_s, True)}{nose}')


def icon(dark, body, cx, cy, rx, ry, small=False):
    bg = "url(#bgDark)" if dark else "url(#bgLight)"
    back = '<circle cx="512" cy="430" r="560" fill="url(#back)"/>' if dark else ""
    rim = 40 if small else 12
    edge = (f'<path d="{TILE}" fill="none" stroke="#fff" stroke-opacity="{.45 if small else .30}" stroke-width="{44 if small else 30}" clip-path="url(#tile)"/>'
            if dark else f'<path d="{TILE}" fill="none" stroke="#000" stroke-opacity=".10" stroke-width="10"/>')
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"><defs>{DEFS}</defs>'
            f'<g clip-path="url(#tile)"><rect width="1024" height="1024" fill="{bg}"/>{back}'
            f'{panda(cx, cy, rx, ry, rim, body)}</g>{edge}</svg>')


V = [
    ("01", "完整的头 · 黑底", True, False, (512, 560, 330, 290)),
    ("02", "头更大，下巴出框 · 黑底", True, False, (512, 610, 390, 345)),
    ("03", "完整的头 · 白底", False, False, (512, 560, 330, 290)),
    ("04", "头 + 黑色肩膀 · 白底", False, True, (512, 520, 320, 282)),
    ("05", "头 + 黑色肩膀 · 黑底", True, True, (512, 520, 320, 282)),
]

rows = []
for k, name, dark, body, g in V:
    (out / f"{k}.svg").write_text(icon(dark, body, *g), encoding="utf-8")
    (out / f"{k}-small.svg").write_text(icon(dark, body, *g, small=True), encoding="utf-8")
    strip = "".join(f'<img src="{k}-small.svg" style="width:{w}px">' for w in (48, 32, 24, 16))
    rows.append(f'<div class="r"><img class="big" src="{k}.svg"><div class="lt">{strip}</div>'
                f'<div class="dk">{strip}</div><div class="cap"><b>{k}</b><br>{name}</div></div>')

(out / "gallery.html").write_text(f'''<!doctype html><meta charset="utf-8"><style>
body{{margin:0;padding:20px 24px;background:#fff;font:14px system-ui,"Microsoft YaHei"}}
.h,.r{{display:grid;grid-template-columns:250px 1fr 1fr 160px;gap:16px;align-items:center}}
.h{{color:#666;margin-bottom:8px}}.r{{margin-bottom:12px}}
.big{{width:230px;filter:drop-shadow(0 8px 14px rgba(0,0,0,.22))}}
.lt,.dk{{display:flex;gap:22px;align-items:center;justify-content:center;height:230px;border-radius:14px}}
.lt{{background:#f6f7f9}}.dk{{background:#111214}}.cap{{color:#222;line-height:1.6}}
</style><div class="h"><span>大图</span><span>浅色主题 48 / 32 / 24 / 16</span><span>夜间主题 48 / 32 / 24 / 16</span><span></span></div>
{"".join(rows)}''', encoding="utf-8")
