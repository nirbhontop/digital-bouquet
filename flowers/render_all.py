"""Render every scene in flowers/ to a 1080x1920 PNG without opening a window."""
from __future__ import annotations

import importlib.util
import os
import sys
import time
from pathlib import Path

os.environ.setdefault("SDL_VIDEODRIVER", "dummy")
os.environ.setdefault("SDL_AUDIODRIVER", "dummy")

import pygame  # noqa: E402

HERE = Path(__file__).resolve().parent
OUT = HERE / "png"
OUT.mkdir(exist_ok=True)


def load(path: Path):
    spec = importlib.util.spec_from_file_location(path.stem, path)
    mod = importlib.util.module_from_spec(spec)
    sys.modules[path.stem] = mod
    spec.loader.exec_module(mod)
    return mod


def main(names: list[str]) -> None:
    pygame.init()
    pygame.display.set_mode((1, 1), pygame.HIDDEN)
    files = sorted(HERE.glob("*.py"))
    if names:
        files = [f for f in files if f.stem in names]
    for f in files:
        if f.name == Path(__file__).name:
            continue
        t0 = time.perf_counter()
        try:
            mod = load(f)
            surface = mod.Painter(mod.WIDTH, mod.HEIGHT).draw()
            out = OUT / f"{f.stem}.png"
            pygame.image.save(surface, str(out))
            print(f"{f.stem:20s} {time.perf_counter() - t0:6.2f}s -> {out.name} ({out.stat().st_size // 1024} KB)", flush=True)
        except Exception as exc:  # keep going so one broken scene doesn't block the rest
            print(f"{f.stem:20s} FAILED: {type(exc).__name__}: {exc}", flush=True)
    pygame.quit()


if __name__ == "__main__":
    main(sys.argv[1:])
