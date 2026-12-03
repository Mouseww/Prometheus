"""docs/brand/v23: white-tile icon (v22 #02 shadow) with a face that holds its shape at small sizes.

Levers: a slightly grey tile, sphere shading toward the face edge, and a fine edge line.
Run from the repo root: python -I docs/brand/v23/gen.py
"""
from pathlib import Path

out = Path(__file__).resolve().parent
BIG = (out.parent / "v22" / "02.svg").read_text(encoding="utf-8")
SMALL = (out.parent / "v22" / "02-small.svg").read_text(encoding="utf-8")

FACE = '<ellipse cx="512" cy="960" rx="556.4" ry="499.2" fill="url(#faceBall)"/>'
TILE_STOPS = '<stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#e2e5ea"/>'
SCULPT = ('<radialGradient id="faceSculpt" cx=".5" cy=".16" r=".86"><stop offset="0" stop-color="#ffffff"/>'
          '<stop offset=".45" stop-color="#fafbfc"/><stop offset=".78" stop-color="#dfe2e7"/>'
          '<stop offset="1" stop-color="#b4bac4"/></radialGradient>')


def make(svg, small, tile=None, sculpt=False, line=0):
    s = svg.replace("</defs>", SCULPT + "</defs>", 1)
    assert FACE in s and TILE_STOPS in s
    if tile:
        s = s.replace(TILE_STOPS, f'<stop offset="0" stop-color="{tile[0]}"/><stop offset="1" stop-color="{tile[1]}"/>')
    face = FACE.replace("url(#faceBall)", "url(#faceSculpt)") if sculpt else FACE
    if line:
        w = line * (2.4 if small else 1)  # small icons need a heavier line to survive 16-32 px
        face += (f'<ellipse cx="512" cy="960" rx="{556.4 - w / 2}" ry="{499.2 - w / 2}" fill="none" stroke="#8d95a1" '
                 f'stroke-opacity=".55" stroke-width="{w}"/>')
    return s.replace(FACE, face)


GREY = ("#eef0f3", "#cfd4dc")
V = [
    ("00", "上一版 v22-02", {}),
    ("01", "底色改成浅灰", dict(tile=GREY)),
    ("02", "脸部边缘加明暗 (球面)", dict(sculpt=True)),
    ("03", "脸部边缘加一圈细线", dict(line=8)),
    ("04", "浅灰底 + 球面明暗", dict(tile=GREY, sculpt=True)),
    ("05", "浅灰底 + 球面明暗 + 细线", dict(tile=GREY, sculpt=True, line=8)),
    ("06", "05 加强：底再灰一档，线更明显", dict(tile=("#e2e5ea", "#b9c0ca"), sculpt=True, line=12)),
]

cards = []
for k, name, o in V:
    (out / f"{k}.svg").write_text(make(BIG, False, **o), encoding="utf-8")
    (out / f"{k}-small.svg").write_text(make(SMALL, True, **o), encoding="utf-8")
    strip = "".join(f'<img src="{k}-small.svg" style="width:{w}px">' for w in (48, 32, 24, 16))
    cards.append(f'<div class="c"><img class="big" src="{k}.svg"><div class="lt">{strip}</div><div class="dk">{strip}</div>'
                 f'<div class="cap"><b>{k}</b> {name}</div></div>')

(out / "gallery.html").write_text(f'''<!doctype html><meta charset="utf-8"><style>
body{{margin:0;padding:24px;background:#fff;font:14px system-ui,"Microsoft YaHei";color:#222}}
.g{{display:grid;grid-template-columns:repeat(7,1fr);gap:18px}}.big{{width:100%;filter:drop-shadow(0 8px 14px rgba(0,0,0,.2))}}
.lt,.dk{{display:flex;gap:12px;align-items:center;justify-content:center;margin-top:10px;padding:12px 4px;border-radius:10px}}
.lt{{background:#f6f7f9}}.dk{{background:#111214}}.cap{{margin-top:10px}}
</style><div class="g">{"".join(cards)}</div>''', encoding="utf-8")
