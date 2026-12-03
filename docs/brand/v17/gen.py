"""docs/brand/v17: v16 #06 (lit ears, black tile) plus a sculpted face: sphere shading, glossy eye patches, snout.

Run from the repo root: python -I docs/brand/v17/gen.py   (re-runs v16 to reuse its builder)
"""
import runpy
from pathlib import Path

out = Path(__file__).resolve().parent
v16 = runpy.run_path(str(out.parent / "v16" / "gen.py"))
build, BIG, SMALL = v16["build"], v16["BIG"], v16["SMALL"]
BIG_EARS, SMALL_EARS, SMALL_EAR_SWAPS = v16["BIG_EARS"], v16["SMALL_EARS"], v16["SMALL_EAR_SWAPS"]

FACE_FILL = 'fill="url(#faceBall)"/>'
NOSE_START = '<path d="M48'  # both nose paths start with M48x.x
FACE_DEFS = '''<radialGradient id="faceSculpt" cx=".5" cy=".16" r=".86">
<stop offset="0" stop-color="#ffffff"/><stop offset=".42" stop-color="#f8f9fa"/><stop offset=".78" stop-color="#dde0e5"/>
<stop offset="1" stop-color="#b9bec7"/></radialGradient>
<radialGradient id="patchBall" cx=".34" cy=".22" r=".9"><stop offset="0" stop-color="#4a4c53"/>
<stop offset=".35" stop-color="#151518"/><stop offset="1" stop-color="#000"/></radialGradient>
<radialGradient id="snout" cx=".5" cy=".35" r=".6"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
<clipPath id="faceClip"><ellipse cx="512" cy="960" rx="556.4" ry="499.2"/></clipPath>
<filter id="soft20" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="20"/></filter>
<filter id="soft8" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="8"/></filter>'''

# Sockets: soft occlusion around each eye patch; cheeks: soft shade under them; snout: raised highlight + shadow below.
SOCKETS = ''.join(
    f'<ellipse cx="{x}" cy="684" rx="150" ry="190" fill="#7d838d" opacity=".22" transform="rotate({r} {x} 684)" filter="url(#soft20)"/>'
    for x, r in ((338, 26), (686, -26)))
SNOUT = ('<ellipse cx="512" cy="868" rx="150" ry="62" fill="#8a909a" opacity=".22" filter="url(#soft20)"/>'
         '<ellipse cx="512" cy="826" rx="160" ry="92" fill="url(#snout)"/>')
PATCH_SHEEN = ('<ellipse cx="-26" cy="-58" rx="30" ry="12" fill="#fff" opacity=".22" transform="rotate(-62 -26 -58)" '
               'filter="url(#soft8)"/>')
PATCH_PATH_END = 'fill="url(#ink)"/>'


def sculpt(svg, o):
    s = svg.replace("</defs>", FACE_DEFS + "</defs>", 1)
    if o.get("sphere"):
        s = s.replace(FACE_FILL, 'fill="url(#faceSculpt)"/>', 1)
    layers = (SOCKETS if o.get("sockets") else "") + (SNOUT if o.get("snout") else "")
    if layers:
        # Face layers go right after the face group, under the eye patches and nose.
        i = s.index(FACE_FILL if FACE_FILL in s else 'fill="url(#faceSculpt)"/>')
        j = s.index("</g>", i) + 4
        s = s[:j] + f'<g clip-path="url(#faceClip)">{layers}</g>' + s[j:]
    if o.get("patches"):
        s = s.replace(PATCH_PATH_END, 'fill="url(#patchBall)"/>' + PATCH_SHEEN)
    return s


BASE = dict(ball=True, spec=True, rim=12, back=True, face=True,
            small_rim=46, small_edge='stroke="#fff" stroke-opacity=".45" stroke-width="44"')
WHITE = dict(ball=True, spec=True, face=True, bg=("#ffffff", "#e2e5ea"), halo="none",
             edge='stroke="#000" stroke-opacity=".10" stroke-width="10"')

V = [
    ("00", "上一轮 06 (脸是平的)", BASE, {}),
    ("01", "脸做成球面明暗", BASE, dict(sphere=True)),
    ("02", "球面 + 眼斑有光泽", BASE, dict(sphere=True, patches=True)),
    ("03", "球面 + 眼斑光泽 + 眼窝和鼻梁起伏", BASE, dict(sphere=True, patches=True, sockets=True, snout=True)),
    ("04", "03 的白底版", WHITE, dict(sphere=True, patches=True, sockets=True, snout=True)),
]

rows = []
for k, name, o, f in V:
    big = sculpt(build(BIG, BIG_EARS, o), f)
    small = SMALL
    for a, b in SMALL_EAR_SWAPS:
        small = small.replace(a, b)
    so = {**o, "rim": o.get("small_rim", o.get("rim")), "edge": o.get("small_edge", o.get("edge"))}
    small = sculpt(build(small, SMALL_EARS, so), f)
    (out / f"{k}.svg").write_text(big, encoding="utf-8")
    (out / f"{k}-small.svg").write_text(small, encoding="utf-8")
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
