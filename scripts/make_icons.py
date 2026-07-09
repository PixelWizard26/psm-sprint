#!/usr/bin/env python3
"""Generate PWA icons (a sticky note) as PNGs with no image libraries."""
import struct
import zlib
from pathlib import Path

INK = (34, 48, 60)
STICKY = (255, 201, 51)
STICKY_DEEP = (229, 164, 0)
BOARD = (246, 247, 245)


def make_icon(size: int) -> bytes:
    px = bytearray()
    pad = size // 8            # board margin around the note
    fold = size // 4           # folded corner size
    for y in range(size):
        row = bytearray()
        for x in range(size):
            inside = pad <= x < size - pad and pad <= y < size - pad
            if not inside:
                c = BOARD
            else:
                fx, fy = x - (size - pad - fold), y - (size - pad - fold)
                if fx >= 0 and fy >= 0 and fx + fy >= fold:
                    c = BOARD  # cut corner
                elif fx >= 0 and fy >= 0 and fx + fy >= fold - max(2, size // 42):
                    c = STICKY_DEEP  # the fold's shadow line
                elif (
                    abs(x - pad) < max(2, size // 64)
                    or abs(y - pad) < max(2, size // 64)
                    or abs(x - (size - pad - 1)) < max(2, size // 64)
                    or abs(y - (size - pad - 1)) < max(2, size // 64)
                ) and not (fx >= 0 and fy >= 0 and fx + fy >= fold - max(2, size // 42)):
                    c = INK  # ink border
                else:
                    # a marker tick on the note
                    tx, ty = x / size, y / size
                    on_tick = (
                        0.3 < tx < 0.68
                        and abs((ty - 0.62) - (-0.55 * (tx - 0.44)) * (1 if tx < 0.44 else -0.8)) < 0.045
                        and 0.4 < ty < 0.75
                    )
                    c = INK if on_tick else STICKY
            row += bytes(c)
        px += b"\x00" + row  # filter byte 0 per scanline

    def chunk(tag: bytes, data: bytes) -> bytes:
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data))

    ihdr = struct.pack(">IIBBBBB", size, size, 8, 2, 0, 0, 0)
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(bytes(px), 9)) + chunk(b"IEND", b"")


out = Path(__file__).resolve().parent.parent / "public"
for size in (192, 512):
    (out / f"icon-{size}.png").write_bytes(make_icon(size))
    print(f"wrote public/icon-{size}.png")
