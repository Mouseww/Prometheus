"""docs/brand/v24: v23 #04 background kept; the panda's face itself gets colour, fur edge and relief.

Run from the repo root: python -I docs/brand/v24/gen.py
"""
from pathlib import Path

out = Path(__file__).resolve().parent
BIG = (out.parent / "v23" / "04.svg").read_text(encoding="utf-8")
SMALL = (out.parent / "v23" / "04-small.svg").read_text(encoding="utf-8")
FACE = '<ellipse cx="512" cy="960" rx="556.4" ry="499.2" fill="url(#faceSculpt)"/>'


def grad(id_, stops):
    s = "".join(f'<stop offset="{o}" stop-color="{c}"/>' for o, c in stops)
    return f'<radialGradient id="{id_}" cx=".5" cy=".16" r=".86">{s}</radialGradient>'


DEFS = (grad("ivory", [(0, "#fffefb"), (.45, "#fcf9f2"), (.78, "#ebe4d6"), (1, "#c9bfae")])
        + grad("cream", [(0, "#fffaf0"), (.45, "#faf1df"), (.78, "#eadcc2"), (1, "#c8b796")])
        + '<radialGradient id="sheen" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff" stop-opacity=".95"/>'
          '<stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>'
        + '<clipPath id="faceClip"><ellipse cx="512" cy="960" rx="556.4" ry="499.2"/></clipPath>'
        + '<filter id="fur" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" '
          'baseFrequency=".9" numOctaves="1" seed="7" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" '
          'scale="9" xChannelSelector="R" yChannelSelector="G"/></filter>'
        + '<filter id="s20" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="20"/></filter>')

# Relief: soft hollows around the eye patches, a raised muzzle with a shadow under it, a forehead sheen.
RELIEF = ('<g clip-path="url(#faceClip)">'
          + ''.join(f'<ellipse cx="{x}" cy="684" rx="150" ry="190" fill="#6f6a60" opacity=".20" '
                    f'transform="rotate({r} {x} 684)" filter="url(#s20)"/>' for x, r in ((338, 26), (686, -26)))
          + '<ellipse cx="512" cy="870" rx="150" ry="60" fill="#7a7266" opacity=".22" filter="url(#s20)"/>'
            '<ellipse cx="512" cy="826" rx="160" ry="92" fill="url(#sheen)"/>'
            '<ellipse cx="512" cy="540" rx="210" ry="56" fill="url(#sheen)" opacity=".8"/></g>')


def make(svg, fill=None, fur=False, relief=False):
    s = svg.replace("</defs>", DEFS + "</defs>", 1)
    assert FACE in s
    face = FACE
    if fill:
        face = face.replace("url(#faceSculpt)", f"url(#{fill})")
    if fur:
        face = face.replace("/>", ' filter="url(#fur)"/>')
    s = s.replace(FACE, face)
    if relief:
        i = s.index(face)
        j = s.index("</g>", i) + 4  # right after the face group, under the eye patches and nose
        s = s[:j] + RELIEF + s[j:]
    return s


V = [
    ("00", "v23-04 (脸是普通的冷白)", {}),
    ("01", "脸改成象牙白 (偏暖)", dict(fill="ivory")),
    ("02", "脸改成奶油白 (真熊猫的毛色)", dict(fill="cream")),
    ("03", "象牙白 + 毛茸茸的脸部边缘", dict(fill="ivory", fur=True)),
    ("04", "象牙白 + 眼窝、鼻梁和额头的起伏", dict(fill="ivory", relief=True)),
    ("05", "象牙白 + 毛边 + 起伏", dict(fill="ivory", fur=True, relief=True)),
    ("06", "奶油白 + 毛边 + 起伏", dict(fill="cream", fur=True, relief=True)),
]

cards = []
for k, name, o in V:
    (out / f"{k}.svg").write_text(make(BIG, **o), encoding="utf-8")
    (out / f"{k}-small.svg").write_text(make(SMALL, **o), encoding="utf-8")
    strip = "".join(f'<img src="{k}-small.svg" style="width:{w}px">' for w in (48, 32, 24, 16))
    cards.append(f'<div class="c"><img class="big" src="{k}.svg"><div class="lt">{strip}</div><div class="dk">{strip}</div>'
                 f'<div class="cap"><b>{k}</b> {name}</div></div>')

(out / "gallery.html").write_text(f'''<!doctype html><meta charset="utf-8"><style>
body{{margin:0;padding:24px;background:#fff;font:14px system-ui,"Microsoft YaHei";color:#222}}
.g{{display:grid;grid-template-columns:repeat(4,1fr);gap:20px}}.big{{width:100%;filter:drop-shadow(0 8px 14px rgba(0,0,0,.2))}}
.lt,.dk{{display:flex;gap:14px;align-items:center;justify-content:center;margin-top:10px;padding:12px 4px;border-radius:10px}}
.lt{{background:#f6f7f9}}.dk{{background:#111214}}.cap{{margin-top:10px}}
</style><div class="g">{"".join(cards)}</div>''', encoding="utf-8")
