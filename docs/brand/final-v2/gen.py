"""Final Bambao icon set (2026-12-01): lit panda, white tile for dark theme / OS, black tile for light theme.

Sources (picked by the user from the exploration rounds, copied into final-v2/src so this runs on its own):
  src/white.svg, white-small.svg   round v25 #01: light-grey tile, neutral grey-white face key-lit from the top left
  src/black.svg                    round v16 #04: black tile, glossy ears with rim light and backlight
  src/black-small.svg              round v16 #06: the black tile's small icon with a heavier rim light

Writes:
  docs/brand/bambao.svg, bambao-small.svg              white tile: OS icon, dark theme
  docs/brand/bambao-black.svg, bambao-black-small.svg  black tile: light theme
  apps/desktop/app-icon.svg, app-icon-fg.svg, app-icon-bg.svg   sources for `tauri icon app-icon.json`
  apps/web/public/favicon.svg                          follows the system colour scheme

Run from the repo root: python -I docs/brand/final-v2/gen.py
"""
import re
from pathlib import Path

repo = Path(__file__).resolve().parents[3]
src = Path(__file__).resolve().parent / "src"

WHITE = (src / "white.svg").read_text(encoding="utf-8")
WHITE_SMALL = (src / "white-small.svg").read_text(encoding="utf-8")
BLACK = (src / "black.svg").read_text(encoding="utf-8")
BLACK_SMALL = (src / "black-small.svg").read_text(encoding="utf-8")
WHITE_TILE = ("#eef0f3", "#cfd4dc")

PANDA_START = '<g filter="url(#shadow)">'
PANDA_END = '<rect width="1024" height="1024" fill="url(#light)"/>'


def write(rel, text):
    path = repo / rel
    path.write_text(text, encoding="utf-8")
    print(f"wrote {rel} ({len(text)} bytes)")


def prefixed(svg, p):
    """Prefix every id (and its references) so two drawings can share one SVG document."""
    ids = set(re.findall(r'id="([^"]+)"', svg))
    for i in sorted(ids, key=len, reverse=True):
        svg = svg.replace(f'id="{i}"', f'id="{p}{i}"').replace(f"url(#{i})", f"url(#{p}{i})")
    return svg


def inner(svg):
    return svg[svg.index(">") + 1: svg.rindex("</svg>")]


def android_fg(svg):
    """Panda only (no tile), shrunk into the adaptive-icon safe zone, like the previous app-icon-fg.svg."""
    defs = svg[svg.index("<defs>"): svg.index("</defs>") + 7]
    panda = svg[svg.index(PANDA_START): svg.index(PANDA_END)]
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">{defs}'
            f'<g transform="translate(512 512) scale(.78) translate(-512 -512)">{panda}</g></svg>')


def android_bg():
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"><defs>'
            f'<linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{WHITE_TILE[0]}"/>'
            f'<stop offset="1" stop-color="{WHITE_TILE[1]}"/></linearGradient></defs>'
            f'<rect width="1024" height="1024" fill="url(#g)"/></svg>')


def favicon():
    css = ('<style>.fb{display:none}@media (prefers-color-scheme: light){.fw{display:none}.fb{display:inline}}</style>')
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">{css}'
            f'<g class="fw">{inner(prefixed(WHITE_SMALL, "w-"))}</g>'
            f'<g class="fb">{inner(prefixed(BLACK_SMALL, "b-"))}</g></svg>')


write("docs/brand/bambao.svg", WHITE)
write("docs/brand/bambao-small.svg", WHITE_SMALL)
write("docs/brand/bambao-black.svg", BLACK)
write("docs/brand/bambao-black-small.svg", BLACK_SMALL)
write("apps/desktop/app-icon.svg", WHITE)
write("apps/desktop/app-icon-fg.svg", android_fg(WHITE))
write("apps/desktop/app-icon-bg.svg", android_bg())
write("apps/web/public/favicon.svg", favicon())
