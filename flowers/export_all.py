"""Export all scene glyph grids concurrently, then rebuild the site/ascii/*.js bundles."""
from __future__ import annotations

import subprocess
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
SKIP = {"render_all.py", "render_all_parallel.py", "build_assets.py", "export_glyphs.py", "export_all.py"}
stems = [p.stem for p in sorted(HERE.glob("*.py")) if p.name not in SKIP]
t0 = time.perf_counter()
procs = {s: subprocess.Popen([sys.executable, str(HERE / "export_glyphs.py"), s], cwd=str(HERE.parent),
                             stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True) for s in stems}
failed = 0
for s, p in procs.items():
    out, _ = p.communicate()
    line = next((l for l in out.splitlines() if s in l and "x" in l), out.strip().splitlines()[-1] if out.strip() else "no output")
    print(line, flush=True)
    if p.returncode != 0:
        failed += 1
print(f"done in {time.perf_counter() - t0:.1f}s, failures: {failed}", flush=True)
sys.exit(1 if failed else 0)
