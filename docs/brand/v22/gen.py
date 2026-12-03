"""docs/brand/v22: white-tile icon (v21 dark-theme pick) with a stronger panda shadow on the tile.

Run from the repo root: python -I docs/brand/v22/gen.py
"""
from pathlib import Path

out = Path(__file__).resolve().parent
src = out.parent / "v21"
BIG = (src / "dark-theme.svg").read_text(encoding="utf-8")
SMALL = (src / "dark-theme-small.svg").read_text(encoding="utf-8")
OLD = ('<filter id="shadow" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="22" '
       'stdDeviation="26" flood-color="#000" flood-opacity=".28"/></filter>')


def shadow(*layers):
    """Stack drop shadows: each layer is (dx, dy, blur, opacity)."""
    drops = "".join(f'<feDropShadow in="SourceGraphic" dx="{dx}" dy="{dy}" stdDeviation="{b}" flood-color="#1a1f2b" '
                    f'flood-opacity="{o}" result="s{i}"/>' for i, (dx, dy, b, o) in enumerate(layers))
    merge = "".join(f'<feMergeNode in="s{i}"/>' for i in range(len(layers)))
    return f'<filter id="shadow" x="-40%" y="-40%" width="180%" height="180%">{drops}<feMerge>{merge}</feMerge></filter>'


V = [
    ("00", "上一版 (阴影很淡)", OLD),
    ("01", "柔和加深", shadow((0, 28, 30, .34))),
    ("02", "大范围柔影 + 贴边接触阴影", shadow((0, 44, 56, .26), (0, 8, 8, .26))),
    ("03", "光从左上来，影子落在右下", shadow((26, 34, 34, .34), (6, 8, 8, .22))),
    ("04", "02 再加重一档", shadow((0, 50, 60, .36), (0, 10, 10, .32))),
]

cards = []
for k, name, f in V:
    assert OLD in BIG and OLD in SMALL
    (out / f"{k}.svg").write_text(BIG.replace(OLD, f), encoding="utf-8")
    (out / f"{k}-small.svg").write_text(SMALL.replace(OLD, f), encoding="utf-8")
    strip = "".join(f'<img src="{k}-small.svg" style="width:{w}px">' for w in (48, 32, 16))
    cards.append(f'<div class="c"><img class="big" src="{k}.svg"><div class="dk">{strip}</div>'
                 f'<div class="cap"><b>{k}</b> {name}</div></div>')

(out / "gallery.html").write_text(f'''<!doctype html><meta charset="utf-8"><style>
body{{margin:0;padding:24px;background:#111214;font:14px system-ui,"Microsoft YaHei";color:#ddd}}
.g{{display:grid;grid-template-columns:repeat(5,1fr);gap:22px}}.big{{width:100%}}
.dk{{display:flex;gap:16px;align-items:center;justify-content:center;margin-top:14px}}.cap{{margin-top:12px}}
</style><div class="g">{"".join(cards)}</div>''', encoding="utf-8")
