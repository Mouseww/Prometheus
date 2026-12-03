"""docs/brand/v14: keep the approved panda; fix small-size ears and dark-theme visibility.

Big sizes use docs/brand/bambao.svg, small sizes use docs/brand/bambao-small.svg, both with colour swaps.
The small variant additionally gets bigger ears. Run from the repo root: python -I docs/brand/v14/gen.py
"""
from pathlib import Path

out = Path(__file__).resolve().parent
BIG = (out.parent / "bambao.svg").read_text(encoding="utf-8")
SMALL = (out.parent / "bambao-small.svg").read_text(encoding="utf-8")

BG = '<stop offset="0" stop-color="#151517"/><stop offset="1" stop-color="#030304"/>'
EAR = '<stop offset="0" stop-color="#2e2f35"/><stop offset="1" stop-color="#0f0f11"/>'
BLACK_EAR = '<stop offset="0" stop-color="#0a0a0b"/><stop offset="1" stop-color="#000000"/>'
HALO_STOPS = '<stop offset="0" stop-color="#3fd68a" stop-opacity=".55"/><stop offset="1" stop-color="#3fd68a" stop-opacity="0"/>'
HALO = '<circle cx="512" cy="810" r="580" fill="url(#haloStrong)"/>'
SMALL_EARS = [('cx="179.2" cy="455.6" r="150.79999999999998"', 'cx="196" cy="430" r="182"'),
              ('cx="844.8" cy="455.6" r="150.79999999999998"', 'cx="828" cy="430" r="182"')]


def bg(top, bottom):
    return (BG, f'<stop offset="0" stop-color="{top}"/><stop offset="1" stop-color="{bottom}"/>')


def halo(color, opacity):
    return (HALO_STOPS, f'<stop offset="0" stop-color="{color}" stop-opacity="{opacity}"/>'
                        f'<stop offset="1" stop-color="{color}" stop-opacity="0"/>')


HALO_UP = (HALO, '<circle cx="512" cy="470" r="520" fill="url(#haloStrong)"/>')


def apply(svg, swaps):
    for old, new in swaps:
        if old in svg:
            svg = svg.replace(old, new)
    return svg


V = {
    "00": ("现在的版本", None),
    "01": ("竹叶绿底 (同皮肤主色)", [bg("#3fd68a", "#0f9a5c"), (EAR, BLACK_EAR), halo("#ffffff", .30)]),
    "02": ("沉竹绿底", [bg("#22a86a", "#0b6e43"), (EAR, BLACK_EAR), halo("#7cf0b4", .45), HALO_UP]),
    "03": ("薄荷浅底", [bg("#e3f6ec", "#a9dfc2"), (EAR, BLACK_EAR), halo("#3fd68a", .35)]),
    "04": ("雾白浅底 + 绿光", [bg("#f3f4f6", "#cfd5dc"), (EAR, BLACK_EAR), halo("#3fd68a", .45), HALO_UP]),
}

rows = []
for k, (name, swaps) in V.items():
    big = BIG if swaps is None else apply(BIG, swaps)
    small = SMALL if swaps is None else apply(SMALL, swaps + SMALL_EARS)
    (out / f"{k}.svg").write_text(big, encoding="utf-8")
    (out / f"{k}-small.svg").write_text(small, encoding="utf-8")
    strip = "".join(f'<img src="{k}-small.svg" style="width:{w}px">' for w in (48, 32, 24, 16))
    rows.append(f'<div class="r"><img class="big" src="{k}.svg"><div class="lt">{strip}</div>'
                f'<div class="dk">{strip}</div><div class="cap"><b>{k}</b><br>{name}</div></div>')

(out / "gallery.html").write_text(f'''<!doctype html><meta charset="utf-8"><style>
body{{margin:0;padding:20px 24px;background:#fff;font:14px system-ui,"Microsoft YaHei"}}
.h,.r{{display:grid;grid-template-columns:150px 1fr 1fr 150px;gap:16px;align-items:center}}
.h{{color:#666;margin-bottom:8px}}.r{{margin-bottom:14px}}
.big{{width:130px;filter:drop-shadow(0 8px 14px rgba(0,0,0,.25))}}
.lt,.dk{{display:flex;gap:26px;align-items:center;justify-content:center;height:130px;border-radius:14px}}
.lt{{background:#f6f7f9}}.dk{{background:#111214}}.cap{{color:#222;line-height:1.6}}
</style><div class="h"><span>大图</span><span>浅色主题 48 / 32 / 24 / 16</span><span>夜间主题 48 / 32 / 24 / 16</span><span></span></div>
{"".join(rows)}''', encoding="utf-8")
