"""Export each scene's glyph grid (characters + colours + glow) for the live ASCII web player.

Runs the scene painter headlessly, captures the per-cell character/colour grids it
would rasterise, packs them into a gzip blob and writes site/ascii/<stem>.js
(window.FLOWER_ASCII[stem] = "<base64 gzip>").
"""
from __future__ import annotations

import base64
import gzip
import importlib.util
import io
import json
import os
import struct
import sys
import time
from pathlib import Path

os.environ.setdefault("SDL_VIDEODRIVER", "dummy")
os.environ.setdefault("SDL_AUDIODRIVER", "dummy")

import numpy as np  # noqa: E402
import pygame  # noqa: E402
from PIL import Image  # noqa: E402

HERE = Path(__file__).resolve().parent
OUT = HERE.parent / "site" / "ascii"
OUT.mkdir(parents=True, exist_ok=True)
GLOW_W, GLOW_H = 72, 128


def load(path: Path):
    spec = importlib.util.spec_from_file_location(path.stem, path)
    mod = importlib.util.module_from_spec(spec)
    sys.modules[path.stem] = mod
    spec.loader.exec_module(mod)
    return mod


def u8(arr) -> bytes:
    return np.clip(arr, 0, 255).astype(np.uint8).tobytes()


def pack(mod, stem: str) -> dict:
    painter = mod.Painter(mod.WIDTH, mod.HEIGHT)
    painter.draw()
    ex = painter._glyph_export
    chars = "".join(ex["chars"])
    assert len(chars) <= 255, f"{stem}: too many chars ({len(chars)})"
    cols, rows = int(ex["cols"]), int(ex["rows"])
    cell_w, cell_h = int(ex["cell_w"]), int(ex["cell_h"])
    grid_w, grid_h = int(ex["grid_size"][0]), int(ex["grid_size"][1])
    header = {
        "kind": ex["kind"], "cols": cols, "rows": rows, "cellW": cell_w, "cellH": cell_h,
        "gridW": grid_w, "gridH": grid_h, "size": int(round(mod.CHAR_SIZE)),
        "cellFill": float(getattr(mod, "CELL_FILL", 0.6)),
        "background": list(ex["background"]), "chars": chars,
    }
    if ex["kind"] == "mask":
        header["dustSize"] = int(getattr(mod, "DUST_SIZE", 24))
        header["dustColor"] = list(getattr(mod, "DUST_COLOR", (255, 206, 130)))
    parts = [np.asarray(ex["char"], dtype=np.uint8).tobytes()]
    if ex["kind"] == "standard":
        front = np.clip(ex["front"], 0, 1)
        back = np.clip(ex["back"], 0, 1)
        parts.append(u8(front * 255 + 0.5))
        parts.append(u8(back * 255 + 0.5))
        glow = np.clip(ex["glow"], 0, 1) * 255
        # glow is HxWx3; resize each channel separately
        chans = []
        for c in range(3):
            im = Image.fromarray(np.ascontiguousarray(glow[..., c]).astype(np.float32), mode="F")
            chans.append(np.asarray(im.resize((GLOW_W, GLOW_H), Image.BOX)))
        g = np.clip(np.stack(chans, axis=-1), 0, 255).astype(np.uint8)
        header["glowW"], header["glowH"] = GLOW_W, GLOW_H
        parts.append(g.tobytes())
    else:
        color = np.clip(np.asarray(ex["color"]), 0, 255)
        parts.append(u8(color))
        if "bg" in ex:
            bg = np.asarray(ex["bg"], dtype=np.uint8)
            header["bgW"], header["bgH"] = int(bg.shape[0]), int(bg.shape[1])
            parts.append(bg.tobytes())
        if "dust" in ex:
            dust = ex["dust"]
            header["dustCount"] = len(dust)
            dbuf = bytearray()
            for px, py, gi, alpha in dust:
                dbuf += struct.pack("<HHBB", max(0, min(65535, round(px))), max(0, min(65535, round(py))),
                                    max(0, min(2, int(gi))), max(0, min(255, int(alpha))))
            parts.append(bytes(dbuf))
    head = json.dumps(header, separators=(",", ":")).encode("utf-8")
    raw = struct.pack("<I", len(head)) + head + b"".join(parts)
    gz = gzip.compress(raw, compresslevel=9)
    b64 = base64.b64encode(gz).decode("ascii")
    js = "window.FLOWER_ASCII=window.FLOWER_ASCII||{};window.FLOWER_ASCII[" + json.dumps(stem) + "]=\"" + b64 + "\";\n"
    (OUT / f"{stem}.js").write_text(js, encoding="utf-8")
    return {
        "stem": stem, "cols": cols, "rows": rows, "cell": f"{cell_w}x{cell_h}", "chars": len(chars),
        "raw": len(raw), "gz": len(gz), "js": len(js), "glow": ex["kind"] == "standard",
    }


def main(names: list[str]) -> None:
    pygame.init()
    pygame.display.set_mode((1, 1), pygame.HIDDEN)
    files = sorted(f for f in HERE.glob("*.py") if f.stem not in {"render_all", "render_all_parallel", "build_assets", "export_glyphs"})
    if names:
        files = [f for f in files if f.stem in names]
    for f in files:
        t0 = time.perf_counter()
        try:
            mod = load(f)
            info = pack(mod, f.stem)
            print(f"{info['stem']:20s} {info['cols']}x{info['rows']} cell {info['cell']} chars {info['chars']:3d} "
                  f"raw {info['raw']//1024:4d}K gz {info['gz']//1024:4d}K js {info['js']//1024:4d}K "
                  f"{time.perf_counter()-t0:6.1f}s", flush=True)
        except Exception as exc:
            print(f"{f.stem:20s} FAILED: {type(exc).__name__}: {exc}", flush=True)
            raise
    pygame.quit()


if __name__ == "__main__":
    main(sys.argv[1:])
