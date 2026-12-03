"""docs/brand/v13: the approved mark (docs/brand/bambao.svg) untouched except ear/background contrast.

Run from the repo root: python -I docs/brand/v13/gen.py
"""
from pathlib import Path

out = Path(__file__).resolve().parent
base = (out.parent / "bambao.svg").read_text(encoding="utf-8")

BG = '<stop offset="0" stop-color="#151517"/><stop offset="1" stop-color="#030304"/>'
EAR = '<stop offset="0" stop-color="#2e2f35"/><stop offset="1" stop-color="#0f0f11"/>'
EAR_FILL = 'fill="url(#earGrey)"/>'
HALO = '<circle cx="512" cy="810" r="580" fill="url(#haloStrong)"/>'
BLACK_EAR = '<stop offset="0" stop-color="#0a0a0b"/><stop offset="1" stop-color="#000000"/>'


def bg(top, bottom):
    return f'<stop offset="0" stop-color="{top}"/><stop offset="1" stop-color="{bottom}"/>'


def variant(swaps):
    s = base
    for old, new in swaps:
        assert old in s, old
        s = s.replace(old, new)
    return s


RIM = (EAR_FILL, 'fill="url(#earGrey)" stroke="#fff" stroke-opacity=".22" stroke-width="10"/>')
HALO_UP = (HALO, HALO + '<circle cx="512" cy="470" r="470" fill="url(#halo)"/>')

C = {
    "00": ("现在的版本 (对照)", []),
    "01": ("底色提亮成炭灰，耳朵纯黑", [(BG, bg("#2c2d33", "#17181b")), (EAR, BLACK_EAR)]),
    "02": ("底色不变，耳朵纯黑 + 一圈细亮边", [(EAR, BLACK_EAR), RIM]),
    "03": ("底色不变，绿光上移到耳朵后面", [(EAR, BLACK_EAR), HALO_UP]),
    "04": ("炭灰底 + 绿光上移", [(BG, bg("#2a2b31", "#141518")), (EAR, BLACK_EAR), HALO_UP]),
    "05": ("墨绿底，耳朵纯黑", [(BG, bg("#164a35", "#06170f")), (EAR, BLACK_EAR)]),
    "06": ("深石板蓝底，耳朵纯黑", [(BG, bg("#2a3344", "#0f131b")), (EAR, BLACK_EAR)]),
}

cards = []
for k, (name, swaps) in C.items():
    (out / f"{k}.svg").write_text(variant(swaps), encoding="utf-8")
    sizes = "".join(f'<img src="{k}.svg" style="width:{w}px">' for w in (64, 32, 16))
    cards.append(f'<div class="card"><img class="big" src="{k}.svg"><div class="row"><span class="lt">{sizes}</span>'
                 f'<span class="dk">{sizes}</span></div><div class="cap"><b>{k}</b> {name}</div></div>')
(out / "gallery.html").write_text(f'''<!doctype html><meta charset="utf-8"><style>
body{{margin:0;padding:24px;background:#f4f5f7;font:14px system-ui,"Microsoft YaHei"}}
.grid{{display:grid;grid-template-columns:repeat(4,1fr);gap:20px}}
.card{{background:#fff;border-radius:16px;padding:16px;box-shadow:0 4px 16px rgba(0,0,0,.08)}}
.big{{width:100%;display:block;filter:drop-shadow(0 10px 16px rgba(0,0,0,.25))}}
.row{{display:flex;gap:6px;margin-top:12px}}.row span{{flex:1;display:flex;gap:8px;align-items:center;justify-content:center;padding:8px 2px;border-radius:8px}}
.lt{{background:#eef0f2}}.dk{{background:#1d1e22}}.cap{{margin-top:10px;color:#222}}
</style><div class="grid">{"".join(cards)}</div>''', encoding="utf-8")
