"""docs/brand/v16: separate the ears with light (volume, rim light, backlight) instead of colour.

The approved mark (docs/brand/bambao.svg / bambao-small.svg) is kept; lighting layers are inserted.
Run from the repo root: python -I docs/brand/v16/gen.py
"""
from pathlib import Path

out = Path(__file__).resolve().parent
BIG = (out.parent / "bambao.svg").read_text(encoding="utf-8")
SMALL = (out.parent / "bambao-small.svg").read_text(encoding="utf-8")

BG = '<stop offset="0" stop-color="#151517"/><stop offset="1" stop-color="#030304"/>'
HALO = '<circle cx="512" cy="810" r="580" fill="url(#haloStrong)"/>'
FACE = '<ellipse cx="512" cy="960" rx="556.4" ry="499.2" fill="url(#face)"/>'
EDGE = 'stroke="#fff" stroke-opacity=".10" stroke-width="6"'
EAR_FILL = 'fill="url(#earGrey)"'
BIG_EARS = [(179.2, 455.6, 150.8), (844.8, 455.6, 150.8)]
SMALL_EARS = [(196, 430, 182), (828, 430, 182)]
SMALL_EAR_SWAPS = [('cx="179.2" cy="455.6" r="150.79999999999998"', 'cx="196" cy="430" r="182"'),
                   ('cx="844.8" cy="455.6" r="150.79999999999998"', 'cx="828" cy="430" r="182"')]

DEFS = '''<radialGradient id="earBall" cx=".36" cy=".30" r=".78">
<stop offset="0" stop-color="#5a5c64"/><stop offset=".38" stop-color="#1c1d21"/><stop offset="1" stop-color="#000"/></radialGradient>
<linearGradient id="rim" x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stop-color="#fff" stop-opacity=".85"/><stop offset=".42" stop-color="#fff" stop-opacity="0"/></linearGradient>
<radialGradient id="back"><stop offset="0" stop-color="#e8ecf2" stop-opacity=".34"/><stop offset=".6" stop-color="#e8ecf2" stop-opacity=".10"/>
<stop offset="1" stop-color="#e8ecf2" stop-opacity="0"/></radialGradient>
<radialGradient id="faceBall" cx=".5" cy=".22" r=".75"><stop offset="0" stop-color="#fff"/><stop offset=".55" stop-color="#fbfbfc"/>
<stop offset="1" stop-color="#d9dce1"/></radialGradient>
<filter id="rimBlur" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3"/></filter>
<filter id="spec" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="10"/></filter>'''


def bg(top, bottom):
    return (BG, f'<stop offset="0" stop-color="{top}"/><stop offset="1" stop-color="{bottom}"/>')


def ear_light(ears, ball, rim, spec):
    s = ""
    for x, y, r in ears:
        if ball:
            s += f'<circle cx="{x}" cy="{y}" r="{r}" fill="url(#earBall)"/>'
        if rim:
            s += (f'<circle cx="{x}" cy="{y}" r="{r - 5}" fill="none" stroke="url(#rim)" stroke-width="{rim}" '
                  f'filter="url(#rimBlur)"/>')
        if spec:
            s += (f'<ellipse cx="{x - r * .30}" cy="{y - r * .42}" rx="{r * .30}" ry="{r * .16}" fill="#fff" '
                  f'opacity=".30" transform="rotate(-28 {x - r * .30} {y - r * .42})" filter="url(#spec)"/>')
    return s


def build(svg, ears, o):
    s = svg.replace("</defs>", DEFS + "</defs>", 1)
    if o.get("bg"):
        s = s.replace(*bg(*o["bg"]))
    if o.get("halo") == "none":
        s = s.replace(HALO, "")
    if o.get("back"):
        s = s.replace(HALO, ('' if o.get("halo") == "none" else HALO) +
                      '<circle cx="512" cy="470" r="560" fill="url(#back)"/>', 1) if HALO in s else s
    if o.get("ball"):
        s = s.replace(EAR_FILL, 'fill="url(#earBall)"')
    s = s.replace(FACE, ear_light(ears, False, o.get("rim"), o.get("spec")) +
                  (FACE.replace("url(#face)", "url(#faceBall)") if o.get("face") else FACE), 1)
    if o.get("edge"):
        s = s.replace(EDGE, o["edge"])
    return s


V = [
    ("00", "现在的版本", None),
    ("01", "黑底 · 耳朵变成有光泽的小球", dict(ball=True, spec=True)),
    ("02", "黑底 · 耳朵上沿加轮廓光", dict(rim=14)),
    ("03", "黑底 · 球体 + 轮廓光", dict(ball=True, spec=True, rim=12)),
    ("04", "黑底 · 球体 + 轮廓光 + 背光晕 + 脸部明暗", dict(ball=True, spec=True, rim=12, back=True, face=True)),
    ("06", "黑底 · 04 + 小图专用加粗轮廓光和外圈", dict(ball=True, spec=True, rim=12, back=True, face=True,
                                                 small_rim=46, small_edge='stroke="#fff" stroke-opacity=".45" stroke-width="44"')),
    ("05", "白底 · 同样的立体处理", dict(ball=True, spec=True, face=True, bg=("#ffffff", "#e2e5ea"), halo="none",
                                     edge='stroke="#000" stroke-opacity=".10" stroke-width="10"')),
]

rows = []
for k, name, o in V:
    big = BIG if o is None else build(BIG, BIG_EARS, o)
    small = SMALL
    if o is not None:
        for a, b in SMALL_EAR_SWAPS:
            small = small.replace(a, b)
        # Small sizes are drawn separately: exaggerate rim light and tile edge so they survive at 16-32 px.
        so = {**o, "rim": o.get("small_rim", o.get("rim")), "edge": o.get("small_edge", o.get("edge"))}
        small = build(small, SMALL_EARS, so)
    (out / f"{k}.svg").write_text(big, encoding="utf-8")
    (out / f"{k}-small.svg").write_text(small, encoding="utf-8")
    strip = "".join(f'<img src="{k}-small.svg" style="width:{w}px">' for w in (48, 32, 24, 16))
    rows.append(f'<div class="r"><img class="big" src="{k}.svg"><div class="lt">{strip}</div>'
                f'<div class="dk">{strip}</div><div class="cap"><b>{k}</b><br>{name}</div></div>')

(out / "gallery.html").write_text(f'''<!doctype html><meta charset="utf-8"><style>
body{{margin:0;padding:20px 24px;background:#fff;font:14px system-ui,"Microsoft YaHei"}}
.h,.r{{display:grid;grid-template-columns:190px 1fr 1fr 170px;gap:16px;align-items:center}}
.h{{color:#666;margin-bottom:8px}}.r{{margin-bottom:12px}}
.big{{width:170px;filter:drop-shadow(0 8px 14px rgba(0,0,0,.22))}}
.lt,.dk{{display:flex;gap:26px;align-items:center;justify-content:center;height:170px;border-radius:14px}}
.lt{{background:#f6f7f9}}.dk{{background:#111214}}.cap{{color:#222;line-height:1.6}}
</style><div class="h"><span>大图</span><span>浅色主题 48 / 32 / 24 / 16</span><span>夜间主题 48 / 32 / 24 / 16</span><span></span></div>
{"".join(rows)}''', encoding="utf-8")
