"""docs/brand/v18: v17 #03 (sculpted face, lit ears) with the panda raised so more of the head shows.

Run from the repo root: python -I docs/brand/v18/gen.py   (re-runs v17/v16 to reuse their builders)
"""
import runpy
from pathlib import Path

out = Path(__file__).resolve().parent
v17 = runpy.run_path(str(out.parent / "v17" / "gen.py"))
v16 = runpy.run_path(str(out.parent / "v16" / "gen.py"))
build, sculpt = v16["build"], v17["sculpt"]
BIG, SMALL = v16["BIG"], v16["SMALL"]
BIG_EARS, SMALL_EARS, SMALL_EAR_SWAPS = v16["BIG_EARS"], v16["SMALL_EARS"], v16["SMALL_EAR_SWAPS"]
BASE = v17["BASE"]
FACE3 = dict(sphere=True, patches=True, sockets=True, snout=True)

START = '<g filter="url(#shadow)">'
END = '<rect width="1024" height="1024" fill="url(#light)"/>'


def lift(svg, dy, scale=1.0):
    """Move the panda (ears, face, features) up by dy and scale it about the tile centre; background stays."""
    i, j = svg.index(START), svg.index(END)
    t = f"translate(512 {512 - dy}) scale({scale}) translate(-512 -512)"
    return svg[:i] + f'<g transform="{t}">' + svg[i:j] + "</g>" + svg[j:]


def make(src, ears, small, dy, scale):
    s = src
    o = BASE
    if small:
        for a, b in SMALL_EAR_SWAPS:
            s = s.replace(a, b)
        o = {**BASE, "rim": BASE["small_rim"], "edge": BASE["small_edge"]}
    return lift(sculpt(build(s, ears, o), FACE3), dy, scale)


V = [
    ("00", "上一轮 03 (现在的位置)", 0, 1.0),
    ("01", "上移一点", 70, 1.0),
    ("02", "上移更多", 140, 1.0),
    ("03", "上移 + 略缩小，头顶和耳朵完整留白", 150, .9),
    ("04", "上移 + 缩小，露出大半张脸", 220, .84),
]

rows = []
for k, name, dy, sc in V:
    (out / f"{k}.svg").write_text(make(BIG, BIG_EARS, False, dy, sc), encoding="utf-8")
    (out / f"{k}-small.svg").write_text(make(SMALL, SMALL_EARS, True, dy, sc), encoding="utf-8")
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
