"""docs/brand/v25: neutral grey-white face lit like a matte ceramic under a studio key light (no warm tint).

Base: v23 #04 (cool light-grey tile). Run from the repo root: python -I docs/brand/v25/gen.py
"""
from pathlib import Path

out = Path(__file__).resolve().parent
BIG = (out.parent / "v23" / "04.svg").read_text(encoding="utf-8")
SMALL = (out.parent / "v23" / "04-small.svg").read_text(encoding="utf-8")
FACE = '<ellipse cx="512" cy="960" rx="556.4" ry="499.2" fill="url(#faceSculpt)"/>'
FACE_SHAPE = 'cx="512" cy="960" rx="556.4" ry="499.2"'


def key(id_, cx, cy, stops):
    s = "".join(f'<stop offset="{o}" stop-color="{c}"/>' for o, c in stops)
    return f'<radialGradient id="{id_}" cx="{cx}" cy="{cy}" r=".92">{s}</radialGradient>'


SOFT = [(0, "#ffffff"), (.30, "#f8f9fa"), (.60, "#e6e8eb"), (.86, "#ccd0d6"), (1, "#b6bbc3")]
DEEP = [(0, "#ffffff"), (.26, "#f6f7f9"), (.55, "#dfe2e6"), (.82, "#bfc4cc"), (1, "#a1a8b2")]

DEFS = (key("keyTL", .36, .10, SOFT) + key("keyTLdeep", .36, .10, DEEP) + key("keyTop", .5, .08, SOFT)
        + '<radialGradient id="sheen" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff" stop-opacity=".95"/>'
          '<stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>'
        + '<linearGradient id="rimTL" x1="0" y1="0" x2="1" y2=".35"><stop offset="0" stop-color="#fff" stop-opacity="1"/>'
          '<stop offset=".55" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>'
        + '<linearGradient id="bounce" x1="0" y1="0" x2="1" y2="0"><stop offset=".55" stop-color="#eef1f5" stop-opacity="0"/>'
          '<stop offset="1" stop-color="#eef1f5" stop-opacity=".55"/></linearGradient>'
        + f'<clipPath id="faceClip"><ellipse {FACE_SHAPE}/></clipPath>'
        + '<filter id="s20" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="20"/></filter>'
        + '<filter id="s30" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="30"/></filter>'
        + '<filter id="s2"><feGaussianBlur stdDeviation="2"/></filter>')


def relief(strength):
    a = .20 * strength
    return ('<g clip-path="url(#faceClip)">'
            # bounce light on the shadow side (right), so the dark side is not dead
            + f'<ellipse {FACE_SHAPE} fill="url(#bounce)"/>'
            + ''.join(f'<ellipse cx="{x}" cy="684" rx="150" ry="190" fill="#59606b" opacity="{a:.2f}" '
                      f'transform="rotate({r} {x} 684)" filter="url(#s20)"/>' for x, r in ((338, 26), (686, -26)))
            + f'<ellipse cx="512" cy="872" rx="150" ry="58" fill="#5d6470" opacity="{a * 1.1:.2f}" filter="url(#s20)"/>'
            + '<ellipse cx="512" cy="826" rx="160" ry="92" fill="url(#sheen)"/>'
            + '<ellipse cx="440" cy="545" rx="230" ry="60" fill="url(#sheen)" opacity=".85" transform="rotate(-8 440 545)"/>'
            + '</g>')


RIM = (f'<g clip-path="url(#faceClip)"><ellipse {FACE_SHAPE} fill="none" stroke="url(#rimTL)" stroke-width="14" '
       f'filter="url(#s2)"/></g>')


def make(svg, fill, rel=0.0, rim=False):
    s = svg.replace("</defs>", DEFS + "</defs>", 1)
    assert FACE in s
    s = s.replace(FACE, FACE.replace("url(#faceSculpt)", f"url(#{fill})"))
    extra = (relief(rel) if rel else "") + (RIM if rim else "")
    if extra:
        i = s.index(f'fill="url(#{fill})"')
        j = s.index("</g>", i) + 4  # after the face group, under eye patches and nose
        s = s[:j] + extra + s[j:]
    return s


V = [
    ("00", "v23-04 (原来的脸)", None, {}),
    ("01", "左上主光，中性灰白明暗", "keyTL", {}),
    ("02", "01 + 眼窝、鼻梁、额头的起伏 + 暗面反光", "keyTL", dict(rel=1.0)),
    ("03", "02 + 脸部上沿一道轮廓亮边", "keyTL", dict(rel=1.0, rim=True)),
    ("04", "03 加强明暗 (更有雕塑感)", "keyTLdeep", dict(rel=1.3, rim=True)),
    ("05", "03 改成正上方打光 (左右对称)", "keyTop", dict(rel=1.0, rim=True)),
]

cards = []
for k, name, fill, o in V:
    big = BIG if fill is None else make(BIG, fill, **o)
    small = SMALL if fill is None else make(SMALL, fill, **o)
    (out / f"{k}.svg").write_text(big, encoding="utf-8")
    (out / f"{k}-small.svg").write_text(small, encoding="utf-8")
    strip = "".join(f'<img src="{k}-small.svg" style="width:{w}px">' for w in (48, 32, 24, 16))
    cards.append(f'<div class="c"><img class="big" src="{k}.svg"><div class="lt">{strip}</div><div class="dk">{strip}</div>'
                 f'<div class="cap"><b>{k}</b> {name}</div></div>')

(out / "gallery.html").write_text(f'''<!doctype html><meta charset="utf-8"><style>
body{{margin:0;padding:24px;background:#fff;font:14px system-ui,"Microsoft YaHei";color:#222}}
.g{{display:grid;grid-template-columns:repeat(3,1fr);gap:22px}}.big{{width:100%;filter:drop-shadow(0 8px 14px rgba(0,0,0,.2))}}
.lt,.dk{{display:flex;gap:16px;align-items:center;justify-content:center;margin-top:10px;padding:12px 4px;border-radius:10px}}
.lt{{background:#f6f7f9}}.dk{{background:#111214}}.cap{{margin-top:10px}}
</style><div class="g">{"".join(cards)}</div>''', encoding="utf-8")
