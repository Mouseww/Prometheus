"""Pixel-exact raster icons for the desktop app, rendered straight from the vector at every target size.

`tauri icon` rasterises the 1024 px artwork once and scales it down, so small sizes go soft and Windows has to resample
again for the sizes the .ico lacks (20, 40 ... at 125/150/175 % display scaling). Here each size is drawn by Chrome from
the SVG at exactly that many pixels: the small-size artwork (bigger ears, heavier rim) up to 48 px, the full artwork above.

Rewrites in apps/desktop/src-tauri/icons: icon.ico (15 sizes), and every top-level PNG at its current dimensions.
Run after gen.py and `npx tauri icon app-icon.json`:  python -I docs/brand/final-v2/raster.py
"""
import os
import struct
import subprocess
import tempfile
import zlib
from pathlib import Path

REPO = Path(__file__).resolve().parents[3]
ICONS = REPO / "apps/desktop/src-tauri/icons"
BIG = REPO / "docs/brand/bambao.svg"
SMALL = REPO / "docs/brand/bambao-small.svg"
SMALL_MAX = 48
ICO_SIZES = [16, 20, 24, 30, 32, 36, 40, 48, 60, 64, 72, 80, 96, 128, 256]
CHROME = os.environ.get("CHROME", r"C:\Program Files\Google\Chrome\Application\chrome.exe")
GAP = 8


def png_size(path: Path) -> tuple[int, int]:
    w, h = struct.unpack(">II", path.read_bytes()[16:24])
    return w, h


def decode_rgba(data: bytes) -> tuple[int, int, list[bytearray]]:
    """Minimal PNG decoder for Chrome's 8-bit RGBA screenshots."""
    i, idat, w, h = 8, b"", 0, 0
    while i < len(data):
        n = struct.unpack(">I", data[i:i + 4])[0]
        kind, body = data[i + 4:i + 8], data[i + 8:i + 8 + n]
        if kind == b"IHDR":
            w, h, depth, ctype = struct.unpack(">IIBB", body[:10])
            if depth != 8 or ctype != 6:
                raise ValueError(f"expected 8-bit RGBA, got depth {depth} type {ctype}")
        elif kind == b"IDAT":
            idat += body
        i += 12 + n
    raw, bpp, rows = zlib.decompress(idat), 4, []
    stride, prev = w * 4 + 1, bytearray(w * 4)
    for r in range(h):
        f, line = raw[r * stride], bytearray(raw[r * stride + 1:(r + 1) * stride])
        for k in range(len(line)):
            a = line[k - bpp] if k >= bpp else 0
            b, c = prev[k], (prev[k - bpp] if k >= bpp else 0)
            if f == 1:
                line[k] = (line[k] + a) & 255
            elif f == 2:
                line[k] = (line[k] + b) & 255
            elif f == 3:
                line[k] = (line[k] + (a + b) // 2) & 255
            elif f == 4:
                pa, pb, pc = abs(b - c), abs(a - c), abs(a + b - 2 * c)
                line[k] = (line[k] + (a if pa <= pb and pa <= pc else b if pb <= pc else c)) & 255
        rows.append(line)
        prev = line
    return w, h, rows


def encode_rgba(rows: list[bytes], w: int, h: int) -> bytes:
    def chunk(kind: bytes, body: bytes) -> bytes:
        return struct.pack(">I", len(body)) + kind + body + struct.pack(">I", zlib.crc32(kind + body) & 0xFFFFFFFF)
    raw = b"".join(b"\x00" + bytes(r) for r in rows)
    return (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 6, 0, 0, 0))
            + chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b""))


def render(svg: Path, sizes: list[int]) -> dict[int, bytes]:
    """One Chrome run lays every size out in a row at 1 device pixel per CSS pixel, then each is cropped out."""
    sizes = sorted(set(sizes))
    xs, x = {}, 0
    for s in sizes:
        xs[s] = x
        x += s + GAP
    width, height = x, max(sizes)
    imgs = "".join(f'<img src="{svg.as_uri()}" style="position:absolute;left:{xs[s]}px;top:0;width:{s}px;height:{s}px">'
                   for s in sizes)
    with tempfile.TemporaryDirectory() as tmp:
        page, shot = Path(tmp) / "r.html", Path(tmp) / "r.png"
        page.write_text(f'<!doctype html><body style="margin:0;background:transparent">{imgs}</body>', encoding="utf-8")
        subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=1",
                        "--default-background-color=00000000", f"--window-size={width},{height}",
                        f"--screenshot={shot}", page.as_uri()], check=True, capture_output=True, timeout=120)
        w, h, rows = decode_rgba(shot.read_bytes())
    if w < width or h < height:
        raise RuntimeError(f"screenshot {w}x{h} smaller than layout {width}x{height}")
    return {s: encode_rgba([rows[y][xs[s] * 4:(xs[s] + s) * 4] for y in range(s)], s, s) for s in sizes}


def icon_at(sizes: list[int]) -> dict[int, bytes]:
    small = [s for s in sizes if s <= SMALL_MAX]
    big = [s for s in sizes if s > SMALL_MAX]
    out = render(SMALL, small) if small else {}
    out.update(render(BIG, big) if big else {})
    return out


def write_ico(path: Path, pngs: dict[int, bytes]) -> None:
    sizes = sorted(pngs)
    head = struct.pack("<HHH", 0, 1, len(sizes))
    offset, entries, blobs = 6 + 16 * len(sizes), b"", b""
    for s in sizes:
        data = pngs[s]
        entries += struct.pack("<BBBBHHII", s % 256, s % 256, 0, 0, 1, 32, len(data), offset)
        blobs += data
        offset += len(data)
    path.write_bytes(head + entries + blobs)


def main() -> None:
    pngs = sorted(p for p in ICONS.glob("*.png"))
    dims = {p: png_size(p) for p in pngs}
    for p, (w, h) in dims.items():
        if w != h:
            raise RuntimeError(f"{p.name} is not square ({w}x{h})")
    wanted = sorted(set(ICO_SIZES) | {w for w, _ in dims.values()})
    rendered = icon_at(wanted)
    write_ico(ICONS / "icon.ico", {s: rendered[s] for s in ICO_SIZES})
    print(f"icon.ico: {ICO_SIZES}")
    for p, (w, _) in dims.items():
        p.write_bytes(rendered[w])
        print(f"{p.name}: {w}px")


if __name__ == "__main__":
    main()
