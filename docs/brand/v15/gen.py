"""docs/brand/v15: approved panda on near-black / near-white tiles only (no green), checked on both themes.

Run from the repo root: python -I docs/brand/v15/gen.py
"""
from pathlib import Path

out = Path(__file__).resolve().parent
BIG = (out.parent / "bambao.svg").read_text(encoding="utf-8")
SMALL = (out.parent / "bambao-small.svg").read_text(encoding="utf-8")

BG = '<stop offset="0" stop-color="#151517"/><stop offset="1" stop-color="#030304"/>'
EAR = '<stop offset="0" stop-color="#2e2f35"/><stop offset="1" stop-color="#0f0f11"/>'
BLACK_EAR = (EAR, '<stop offset="0" stop-color="#0a0a0b"/><stop offset="1" stop-color="#000000"/>')
HALO_STOPS = '<stop offset="0" stop-color="#3fd68a" stop-opacity=".55"/><stop offset="1" stop-color="#3fd68a" stop-opacity="0"/>'
EDGE = 'stroke="#fff" stroke-opacity=".10" stroke-width="6"'
SMALL_EARS = [('cx="179.2" cy="455.6" r="150.79999999999998"', 'cx="196" cy="430" r="182"'),
              ('cx="844.8" cy="455.6" r="150.79999999999998"', 'cx="828" cy="430" r="182"')]


def bg(top, bottom):
    return (BG, f'<stop offset="0" stop-color="{top}"/><stop offset="1" stop-color="{bottom}"/>')


def halo(opacity):
    return (HALO_STOPS, f'<stop offset="0" stop-color="#3fd68a" stop-opacity="{opacity}"/>'
                        f'<stop offset="1" stop-color="#3fd68a" stop-opacity="0"/>')


def edge(color, opacity, width):
    return (EDGE, f'stroke="{color}" stroke-opacity="{opacity}" stroke-width="{width}"')


def apply(svg, swaps):
    for old, new in swaps:
        svg = svg.replace(old, new)
    return svg


# Light tiles need a faint dark hairline so they still hold their shape on a white page.
WHITE = [bg("#ffffff", "#e4e7eb"), BLACK_EAR, halo(.22), edge("#000", .10, 10)]
IVORY = [bg("#faf7f2", "#e6e0d6"), BLACK_EAR, halo(.18), edge("#000", .10, 10)]
GREY = [bg("#eceef1", "#c9ced6"), BLACK_EAR, halo(.25), edge("#000", .08, 10)]
# Dark tiles: lift to graphite so pure-black ears separate, and a brighter rim so the tile shows on a dark page.
GRAPHITE = [bg("#3a3b41", "#1c1d21"), BLACK_EAR, edge("#fff", .28, 14)]
INK_RIM = [bg("#26272c", "#0e0e10"), BLACK_EAR, edge("#fff", .38, 22)]

ROWS = [
    ("00", "现在的版本", None, None),
    ("01", "纯白底", WHITE, WHITE),
    ("02", "象牙白底", IVORY, IVORY),
    ("03", "浅雾灰底", GREY, GREY),
    ("04", "石墨灰底 + 亮边", GRAPHITE, GRAPHITE),
    ("05", "近黑底 + 更亮的外圈", INK_RIM, INK_RIM),
    ("06", "随主题切换：浅色用黑、夜间用白", GRAPHITE, WHITE),
]


def write(name, swaps):
    big = BIG if swaps is None else apply(BIG, swaps)
    small = SMALL if swaps is None else apply(SMALL, swaps + SMALL_EARS)
    (out / f"{name}.svg").write_text(big, encoding="utf-8")
    (out / f"{name}-small.svg").write_text(small, encoding="utf-8")


rows = []
for k, name, light, dark in ROWS:
    write(f"{k}-l", light)
    write(f"{k}-d", dark)

    def strip(v):
        return "".join(f'<img src="{v}-small.svg" style="width:{w}px">' for w in (48, 32, 24, 16))

    bigs = (f'<img class="big" src="{k}-l.svg">' if light is dark else
            f'<img class="big half" src="{k}-l.svg"><img class="big half" src="{k}-d.svg">')
    rows.append(f'<div class="r"><div class="bg">{bigs}</div><div class="lt">{strip(k + "-l")}</div>'
                f'<div class="dk">{strip(k + "-d")}</div><div class="cap"><b>{k}</b><br>{name}</div></div>')

(out / "gallery.html").write_text(f'''<!doctype html><meta charset="utf-8"><style>
body{{margin:0;padding:20px 24px;background:#fff;font:14px system-ui,"Microsoft YaHei"}}
.h,.r{{display:grid;grid-template-columns:150px 1fr 1fr 170px;gap:16px;align-items:center}}
.h{{color:#666;margin-bottom:8px}}.r{{margin-bottom:12px}}.bg{{display:flex;gap:6px}}
.big{{width:120px;filter:drop-shadow(0 8px 14px rgba(0,0,0,.22))}}.half{{width:70px}}
.lt,.dk{{display:flex;gap:26px;align-items:center;justify-content:center;height:120px;border-radius:14px}}
.lt{{background:#f6f7f9}}.dk{{background:#111214}}.cap{{color:#222;line-height:1.6}}
</style><div class="h"><span>大图</span><span>浅色主题 48 / 32 / 24 / 16</span><span>夜间主题 48 / 32 / 24 / 16</span><span></span></div>
{"".join(rows)}''', encoding="utf-8")
