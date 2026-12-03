"""docs/brand/v12: grown-up reduction. Two tones, no nose, no blush; character from eye placement only.

Run from the repo root: python -I docs/brand/v12/gen.py
"""
from pathlib import Path

out = Path(__file__).resolve().parent
INK, WHITE = "#000000", "#ffffff"


def pill(cx, cy, w, h, deg, fill):
    return (f'<rect x="{cx - w / 2:.1f}" y="{cy - h / 2:.1f}" width="{w}" height="{h}" rx="{w / 2}" '
            f'fill="{fill}" transform="rotate({deg} {cx:.1f} {cy:.1f})"/>')


def mark(tile, p):
    """White ball; ears are black discs centred near its rim (bites on a dark tile, ears on a light one)."""
    hx, hy, r = p["hx"], p["hy"], p["r"]
    ex, ey, gap, ew, eh, tilt = p["ex"], p["ey"], p["gap"], p["ew"], p["eh"], p["tilt"]
    ears = "".join(f'<circle cx="{hx + s * p["ear_dx"]}" cy="{hy - p["ear_dy"]}" r="{p["ear_r"]}" fill="{INK}"/>'
                   for s in (-1, 1))
    ball = f'<circle cx="{hx}" cy="{hy}" r="{r}" fill="{WHITE}"/>'
    shade = (f'<circle cx="{hx}" cy="{hy + 18}" r="{r}" fill="#000" opacity=".10" filter="url(#b)"/>'
             if p.get("shadow") else "")
    layers = ball + ears if p.get("bites") else ears + shade + ball
    # Mirrored tilt reads calm; parallel tilt (Grok Bot style) reads as a sideways glance.
    eyes = "".join(pill(ex + s * gap, ey, ew, eh, tilt if p.get("parallel") else -s * tilt, INK) for s in (-1, 1))
    glint = "".join(f'<circle cx="{ex + s * gap + p["g"][0]}" cy="{ey + p["g"][1]}" r="{p["g"][2]}" fill="{WHITE}"/>'
                    for s in (-1, 1)) if p.get("g") else ""
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"><defs>'
            f'<clipPath id="t"><rect width="1024" height="1024" rx="232"/></clipPath>'
            f'<filter id="b" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="22"/></filter></defs>'
            f'<g clip-path="url(#t)"><rect width="1024" height="1024" fill="{tile}"/>{layers}{eyes}{glint}</g></svg>')


BITE = dict(hx=512, hy=560, r=318, ear_r=104, ear_dx=222, ear_dy=228, bites=True,
            ex=512, ey=560, gap=96, ew=94, eh=156, tilt=22)
GLANCE = {**BITE, "hx": 494, "hy": 572, "ex": 572, "ey": 520, "gap": 90, "ew": 84, "eh": 150,
          "tilt": -28, "parallel": True}
EARS_OUT = dict(hx=512, hy=580, r=300, ear_r=108, ear_dx=236, ear_dy=232, ex=512, ey=575, gap=94,
                ew=90, eh=150, tilt=22, shadow=True)

C = {
    "01": ("墨黑 · 耳朵是缺口 · 正视", "#000", BITE),
    "02": ("墨黑 · 耳朵是缺口 · 侧目", "#000", GLANCE),
    "03": ("墨黑 · 侧目 + 一点高光", "#000", {**GLANCE, "g": (-14, -48, 14)}),
    "04": ("墨绿 · 侧目", "#0e2a1f", GLANCE),
    "05": ("石灰白 · 正视", "#e9e7e2", EARS_OUT),
    "06": ("竹绿 (沉) · 正视", "#1d7a52", {**EARS_OUT, "shadow": False}),
}

cards = []
for k, (name, tile, p) in C.items():
    (out / f"{k}.svg").write_text(mark(tile, p), encoding="utf-8")
    sizes = "".join(f'<img src="{k}.svg" style="width:{w}px">' for w in (48, 32, 16))
    cards.append(f'<div class="card"><img class="big" src="{k}.svg"><div class="row"><span class="lt">{sizes}</span>'
                 f'<span class="dk">{sizes}</span></div><div class="cap"><b>{k}</b> {name}</div></div>')
(out / "gallery.html").write_text(f'''<!doctype html><meta charset="utf-8"><style>
body{{margin:0;padding:24px;background:#f4f5f7;font:14px system-ui,"Microsoft YaHei"}}
.grid{{display:grid;grid-template-columns:repeat(3,1fr);gap:22px}}
.card{{background:#fff;border-radius:16px;padding:16px;box-shadow:0 4px 16px rgba(0,0,0,.08)}}
.big{{width:100%;display:block;border-radius:22%;box-shadow:0 0 0 1px rgba(0,0,0,.06),0 10px 22px -8px rgba(0,0,0,.25)}}
.row{{display:flex;gap:6px;margin-top:12px}}.row span{{flex:1;display:flex;gap:8px;align-items:center;justify-content:center;padding:8px 2px;border-radius:8px}}
.lt{{background:#eef0f2}}.dk{{background:#1d1e22}}.cap{{margin-top:10px;color:#222}}
</style><div class="grid">{"".join(cards)}</div>''', encoding="utf-8")
