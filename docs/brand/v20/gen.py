"""docs/brand/v20: the v19 head (proper proportions) back in the peek-up composition, cut by the tile's bottom edge.

Run from the repo root: python -I docs/brand/v20/gen.py   (re-runs v19 to reuse its builder)
"""
import runpy
from pathlib import Path

out = Path(__file__).resolve().parent
icon = runpy.run_path(str(out.parent / "v19" / "gen.py"))["icon"]

RX, RY = 410, 360
V = [
    ("01", "露到眼睛下方 (鼻子刚好被切)", True, 850),
    ("02", "露到鼻子 · 黑底", True, 770),
    ("03", "露到嘴边 · 黑底", True, 705),
    ("04", "露到鼻子 · 白底", False, 770),
    ("05", "露到嘴边 · 白底", False, 705),
]

rows = []
for k, name, dark, cy in V:
    (out / f"{k}.svg").write_text(icon(dark, False, 512, cy, RX, RY), encoding="utf-8")
    (out / f"{k}-small.svg").write_text(icon(dark, False, 512, cy, RX, RY, small=True), encoding="utf-8")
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
