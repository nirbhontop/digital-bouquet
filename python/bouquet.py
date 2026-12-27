"""OBJECT_006 // THE DIGITAL BOUQUET — ASCII rose bouquet renderer.

A rose bouquet grown out of characters, generated with Python + NumPy and
rendered frame by frame with a small "code editor" strip underneath.

    pip install numpy pillow imageio-ffmpeg
    python bouquet.py                     # full 450-frame render -> out/bouquet.mp4
    python bouquet.py --still 303         # single preview frame -> PNG
"""
import math, os, re, time, argparse
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageChops, ImageFilter

W, H = 1080, 1920
GRID_W, GRID_H = 180, 260        # glyph cells for the bouquet area
CELL_W, CELL_H = 6, 6
GLYPHS = np.array(list(" .:-=+*#%@&$%#*+=-:. ") + ["@", "#", "%", "&"])
RAMP = " .,:;~+*x&%#@"

LIGHT = np.array([-0.45, 0.65, 0.62]); LIGHT /= np.linalg.norm(LIGHT)

PALETTES = {
    "pearl":   (np.array([1.00, 0.95, 0.93]), 0.52),
    "blush":   (np.array([1.00, 0.52, 0.62]), 0.34),
    "rose":    (np.array([1.00, 0.25, 0.40]), 0.24),
    "crimson": (np.array([0.94, 0.07, 0.12]), 0.14),
    "wine":    (np.array([0.64, 0.08, 0.22]), 0.08),
    "silver":  (np.array([0.85, 0.86, 0.95]), 0.44),
    "stem":    (np.array([0.18, 0.68, 0.36]), 0.30),
    "leaf":    (np.array([0.18, 0.70, 0.34]), 0.26),
}


def smooth(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0 + 1e-9), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def rot(axis, ang):
    c, s = math.cos(ang), math.sin(ang)
    if axis == "x": return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
    if axis == "y": return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])


class Rose:
    """A single rose = petal spiral surface sampled into a point cloud."""

    def __init__(self, name, pos, radius, tilt=(0.0, 0.0, 0.0), petals=7, seed=0):
        self.name = name
        self.pos = np.array(pos, dtype=float)
        self.radius = radius
        self.rot = rot("x", tilt[0]) @ rot("y", tilt[1]) @ rot("z", tilt[2])
        self.petals = petals
        self.seed = seed

    def generate_ascii_petals(self, name, shape):
        """Deep at the heart, pale on the lip of each petal."""
        s, v, kw = shape
        side = smooth(0.80, 1.0, np.abs(s))
        lip = smooth(0.55, 1.0, v)
        vein = 0.08 * np.cos(9.0 * np.pi * s) * (1.0 - v) ** 0.5
        heart = 0.22 * (1.0 - kw) * smooth(0.04, 0.30, v)
        groove = 0.14 * (1.0 - smooth(0.18, 0.50, v))
        base = PALETTES[name][1]
        tone = base + 0.22 * v + 0.50 * lip + 0.14 * side + vein + heart - groove
        return np.clip(tone, 0.0, 1.0)


# ---------------- part 2: stems, leaves, bouquet assembly ----------------
DENSITY = 1.25


def _unit(v):
    return v / (np.linalg.norm(v) + 1e-9)


def _empty():
    return np.zeros((0, 3)), np.zeros((0, 3)), np.zeros(0)


def _bezier(p0, p1, p2, p3, n=1):
    n = max(int(n), 2)
    t = np.linspace(0.0, 1.0, n)[:, None]
    return ((1 - t) ** 3) * p0 + 3 * ((1 - t) ** 2) * t * p1 \
        + 3 * (1 - t) * (t ** 2) * p2 + (t ** 3) * p3


def _shade(base, tone):
    t = np.clip(tone, 0.0, 1.0)[:, None]
    col = base[None, :] * (0.60 + 0.62 * t)
    hot = np.clip((t - 0.68) * 2.4, 0.0, 1.0) * 0.58
    return np.clip(col + (1.0 - col) * hot, 0.0, 1.0).astype(np.float32)


class Stem:
    def __init__(self, p0, p1, p2, p3, thickness, t0, t1):
        self.p0, self.p1, self.p2, self.p3 = map(lambda a: np.asarray(a, float), (p0, p1, p2, p3))
        self.thickness, self.t0, self.t1 = thickness, t0, t1

    def point(self, s):
        u = 1.0 - s
        return (u ** 3) * self.p0 + 3 * u * u * s * self.p1 + 3 * u * s * s * self.p2 + s ** 3 * self.p3

    def curve(self, n=300):
        return _bezier(self.p0, self.p1, self.p2, self.p3, n)


class Leaf:
    def __init__(self, anchor, direction, normal, length, width, curl, t0, t1):
        self.anchor = np.asarray(anchor, float)
        self.direction = _unit(np.asarray(direction, float))
        self.normal = _unit(np.asarray(normal, float))
        self.length, self.width, self.curl, self.t0, self.t1 = length, width, curl, t0, t1


def stem_cloud(stem, grow):
    pts = stem.curve(300)
    seg = np.linalg.norm(np.diff(pts, axis=0), axis=1)
    arc = np.concatenate([[0.0], np.cumsum(seg)])
    arc /= max(arc[-1], 1e-9)
    keep = arc <= grow + 1e-6
    if keep.sum() < 3:
        return _empty()
    pts, arc = pts[keep], arc[keep]
    tan = np.gradient(pts, axis=0)
    perp = np.stack([-tan[:, 1], tan[:, 0], np.zeros(len(tan))], axis=1)
    perp /= (np.linalg.norm(perp, axis=1, keepdims=True) + 1e-9)
    w = stem.thickness * (1.0 - 0.45 * arc)
    base = PALETTES["stem"][0]
    P, C, T = [], [], []
    for u in (-0.85, -0.45, 0.0, 0.45, 0.85):
        P.append(pts + perp * (u * w)[:, None])
        lit = np.clip(0.52 - 0.40 * u, 0.0, 1.0)
        tone = np.clip(0.24 + 0.30 * lit + 0.10 * arc - 0.10 * abs(u), 0.08, 0.95)
        T.append(tone)
        C.append(_shade(base, tone))
    return np.concatenate(P), np.concatenate(C), np.concatenate(T)


def leaf_cloud(leaf, grow):
    g = 1.0 - (1.0 - grow) ** 2
    S, Q = 36, 15
    s = np.linspace(0.0, 1.0, S)[:, None]
    q = np.linspace(-1.0, 1.0, Q)[None, :]
    L, Wd = leaf.length * g, leaf.width * g
    U = leaf.direction
    N = _unit(leaf.normal - U * np.dot(leaf.normal, U))
    V = _unit(np.cross(N, U))
    width = np.sin(np.pi * np.clip(s, 0, 1) ** 0.92) ** 0.72 * (1.0 - 0.10 * s)
    down = np.array([0.0, -1.0, 0.0])
    spine = (leaf.anchor + U[None, None, :] * (L * s)[..., None]
             + N[None, None, :] * (leaf.curl * L * np.sin(np.pi * s) * 0.45)[..., None]
             + down[None, None, :] * (0.16 * L * s ** 2)[..., None])
    pts = spine + V[None, None, :] * (Wd * width * q)[..., None]
    aq = np.abs(q)
    midrib = np.exp(-(q / 0.13) ** 2) * (1.0 - 0.45 * s)
    vein = (0.5 + 0.5 * np.cos((s * 11.0 + aq * 2.2) * np.pi)) ** 3
    vein = vein * (1.0 - midrib) * (1.0 - s * 0.5) * 0.16
    edge = smooth(0.72, 1.0, aq) * (0.35 + 0.45 * s)
    tone = np.clip(0.24 + 0.10 * (1 - s) + 0.40 * midrib + vein + 0.24 * edge, 0.05, 1.0)
    col = _shade(PALETTES["leaf"][0], tone.ravel())
    return pts.reshape(-1, 3), col, tone.ravel()


def rose_cloud(rose, grow, sub=0.5):
    """Paint a rose as layers of fan petals (outer first, heart last)."""
    if grow <= 0.0:
        return _empty()
    e = 1.0 - (1.0 - grow) ** 2.4
    o = 0.16 + (rose.open_max - 0.16) * e
    R = rose.radius * (0.42 + 0.58 * e)
    cell = (2.0 / GRID_W) * sub
    span = int(np.ceil((R / cell) * 1.06))
    g = np.arange(-span, span + 1) * cell
    LX, LY = np.meshgrid(g, g)
    rr = np.hypot(LX, LY)
    ph = np.arctan2(LY, LX)
    T = np.full(LX.shape, -1.0)
    rng = np.random.default_rng(rose.seed)
    K = 6
    counts = [max(2, int(round(rose.petals * (0.55 + 0.45 * i / (K - 1))))) for i in range(K)]
    for li in range(K - 1, -1, -1):
        kw = li / (K - 1)
        n = counts[li]
        f_open = 1.0 - (1.0 - o) * 0.55 * kw
        r_out_base = R * ((li + 1) / K) ** 1.6 * f_open
        r_in = 0.0 if li == 0 else 0.60 * R * (li / K) ** 1.6 * f_open
        off = rng.uniform(0.0, 2.0 * np.pi)
        w = (np.pi / n) * 1.45
        for j in range(n):
            ang0 = off + 2.0 * np.pi * j / n + 0.35 * li + rng.uniform(-0.10, 0.10)
            r_scale = rng.uniform(0.90, 1.08)
            ang_eff = ang0 + (0.80 + 0.70 * kw) * (rr / max(R, 1e-9))
            dphi = (ph - ang_eff + np.pi) % (2.0 * np.pi) - np.pi
            s = dphi / w
            inside = np.abs(s) <= 1.0
            if not inside.any():
                continue
            sv = np.clip(s, -1.0, 1.0)
            lobe = np.sqrt(np.clip(1.0 - sv ** 2, 0.0, 1.0))
            ruffle = 1.0 + 0.075 * (0.25 + 0.75 * kw) * np.sin(3.4 * np.pi * sv + j * 1.7 + li * 0.8)
            r_out = r_out_base * r_scale * (0.78 + 0.22 * lobe) * ruffle
            v = (rr - r_in) / np.maximum(r_out - r_in, 1e-9)
            mask = inside & (v >= 0.0) & (v <= 1.0)
            if not mask.any():
                continue
            tone = rose.generate_ascii_petals(rose.name, (sv, np.clip(v, 0.0, 1.0), kw))
            T[mask] = tone[mask]
    sel = T >= 0.0
    if not sel.any():
        return _empty()
    lx, ly, tt = LX[sel], LY[sel], T[sel]
    uu = rr[sel] / max(R, 1e-9)
    lz = R * 0.10 * np.clip(1.0 - uu ** 1.5, 0.0, 1.0) * (0.5 + 0.5 * o)
    loc = np.stack([lx, ly, lz], axis=-1)
    pts = loc @ rose.rot.T + rose.pos
    tt = np.clip(tt * (0.80 + 0.20 * e), 0.0, 1.0)
    col = _shade(PALETTES[rose.name][0], tt)
    return pts, col, tt


ROSE_LAYOUT = [
    # palette    pos (x, y, z)             radius  tilt (rx, ry, rz)       petals max_open
    ("crimson", (-0.50,  0.12,  0.18), 0.215, (-0.10, -0.22,  0.40), 7, 1.00),
    ("blush",   ( 0.24,  0.50,  0.02), 0.235, ( 0.18,  0.12, -0.30), 8, 1.00),
    ("rose",    (-0.42,  0.52, -0.06), 0.160, (-0.12, -0.18,  0.20), 6, 0.96),
    ("pearl",   (-0.03,  0.05,  0.34), 0.260, ( 0.08,  0.10,  0.00), 8, 1.00),
    ("rose",    ( 0.44, -0.10,  0.14), 0.225, ( 0.10,  0.22,  0.60), 7, 1.00),
    ("silver",  ( 0.80,  0.16, -0.12), 0.100, ( 0.05,  0.28,  0.10), 5, 0.92),
    ("wine",    (-0.10, -0.36, -0.02), 0.110, ( 0.26,  0.10,  0.30), 5, 0.62),
    ("wine",    (-0.70, -0.32, -0.18), 0.070, (-0.18, -0.15,  0.50), 4, 0.55),
    ("crimson", (-0.84,  0.44, -0.22), 0.060, (-0.15, -0.28,  0.20), 4, 0.52),
    ("silver",  (-0.62,  0.78, -0.18), 0.050, ( 0.15, -0.10,  0.40), 4, 0.50),
    ("rose",    ( 0.68, -0.40, -0.14), 0.075, ( 0.20,  0.15, -0.30), 4, 0.55),
    ("crimson", ( 0.03,  0.90, -0.12), 0.055, (-0.12,  0.05,  0.30), 4, 0.50),
]


class Bouquet:
    def __init__(self, seed=6):
        rng = np.random.default_rng(seed)
        self.roses, self.stems, self.leaves = [], [], []
        self.rose_items, self.stem_items, self.leaf_items = [], [], []
        for i, (pal, pos, radius, tilt, petals, open_max) in enumerate(ROSE_LAYOUT):
            rose = Rose(pal, pos, radius, tilt=tilt, petals=petals, seed=seed * 101 + i)
            rose.open_max = open_max
            self.roses.append(rose)
            bx = 0.30 * pos[0] + rng.uniform(-0.05, 0.05) - 0.02
            base = np.array([bx, -1.41 + 0.05 * rng.random(), -0.10 + 0.05 * rng.random()])
            tip = np.array(pos) + np.array([0.0, -0.04 - 0.18 * radius, -0.15])
            bend = rng.uniform(-0.22, 0.22)
            dy = tip[1] - base[1]
            c1 = base + np.array([bend, 0.48 * dy, 0.06])
            c2 = tip + np.array([-0.45 * bend, -0.40 * dy, 0.02])
            st_t0 = 0.015 + 0.007 * i
            stem = Stem(base, c1, c2, tip, 0.008 + 0.030 * radius, st_t0, st_t0 + 0.225)
            self.stems.append(stem)
            self.stem_items.append((stem, stem.t0, stem.t1))
            side = 1.0 if pos[0] >= 0 else -1.0
            for k, s_leaf in enumerate((0.26 + 0.12 * rng.random(), 0.50 + 0.12 * rng.random())):
                anchor = stem.point(s_leaf)
                sgn = side if k == 0 else -side
                ang = sgn * rng.uniform(0.60, 0.95)
                d = _unit(np.array([math.sin(ang), rng.uniform(0.40, 0.72), rng.uniform(0.15, 0.35)]))
                nrm = _unit(np.array([0.25 * sgn, -0.30, 1.0]))
                length = rng.uniform(0.20, 0.29) * (0.85 + 0.65 * radius)
                width = length * rng.uniform(0.30, 0.38)
                lf_t0 = stem.t0 + (stem.t1 - stem.t0) * s_leaf
                leaf = Leaf(anchor, d, nrm, length, width, rng.uniform(0.6, 1.3), lf_t0, lf_t0 + 0.075)
                self.leaves.append(leaf)
                self.leaf_items.append((leaf, leaf.t0, leaf.t1))
        order = [8, 4, 10, 6, 7, 5, 9, 11, 1, 2, 0, 3]
        for rank, idx in enumerate(order):
            r_t0 = 0.26 + 0.033 * rank
            self.rose_items.append((self.roses[idx], r_t0, r_t0 + 0.30))
        pts, _, _ = self.assemble(1.0)
        self.total_points = int(len(pts))

    def assemble(self, p):
        p = float(np.clip(p, 0.0, 1.0))
        chunks = []
        for rose, t0, t1 in self.rose_items:
            g = np.clip((p - t0) / (t1 - t0), 0.0, 1.0)
            if g > 0.002:
                chunks.append(rose_cloud(rose, float(g)))
        for stem, t0, t1 in self.stem_items:
            g = (p - t0) / (t1 - t0)
            if g > 0.0:
                chunks.append(stem_cloud(stem, float(min(g, 1.0))))
        for leaf, t0, t1 in self.leaf_items:
            g = (p - t0) / (t1 - t0)
            if g > 0.0:
                chunks.append(leaf_cloud(leaf, float(min(g, 1.0))))
        if not chunks:
            return np.zeros((0, 3)), np.zeros((0, 3)), np.zeros(0)
        pts = np.concatenate([c[0] for c in chunks])
        col = np.concatenate([c[1] for c in chunks])
        tone = np.concatenate([c[2] for c in chunks])
        ang = 0.050 * math.sin(2 * math.pi * 1.10 * p) + 0.018 * math.sin(2 * math.pi * 0.63 * p + 1.0)
        c, s = math.cos(ang), math.sin(ang)
        R = np.array([[c, 0.0, s], [0.0, 1.0, 0.0], [-s, 0.0, c]])
        return pts @ R.T, col, tone


def rasterize(pts, cols, tones, p):
    g_glyph = np.zeros((GRID_H, GRID_W), np.int8)
    g_col = np.zeros((GRID_H, GRID_W, 3), np.float32)
    if len(pts) == 0:
        return g_glyph, g_col, 0
    focal, zoom = 2.55, 1.0 + 0.045 * p
    x, y, z = pts[:, 0], pts[:, 1], pts[:, 2]
    persp = focal / (focal - z)
    gx = ((x * persp * zoom) * 0.5 + 0.5) * GRID_W - 0.5
    gy = (0.5 - ((y + 0.04) * persp * zoom) / (2.0 * (GRID_H / GRID_W))) * GRID_H - 0.5
    ix = np.floor(gx).astype(np.int32)
    iy = np.floor(gy).astype(np.int32)
    ok = (ix >= 0) & (ix < GRID_W) & (iy >= 0) & (iy < GRID_H)
    if not ok.any():
        return g_glyph, g_col, 0
    ix, iy, zz, tt, cc = ix[ok], iy[ok], z[ok], tones[ok], cols[ok]
    order = np.argsort(zz, kind="stable")
    ix, iy, tt, cc = ix[order], iy[order], tt[order], cc[order]
    n = len(RAMP)
    jit = ((((ix * 73856093) ^ (iy * 19349663)) & 0xFFFF) % 7 - 3) * 0.035
    q = np.floor(np.clip(tt, 0.0, 1.0) * (n - 1) + jit).astype(np.int32)
    q = np.clip(q, 1, n - 1).astype(np.int8)
    g_glyph[iy, ix] = q
    g_col[iy, ix] = cc
    return g_glyph, g_col, int(ok.sum())


# ---------------- part 3: compositing, editor strip, CLI ----------------
PANEL_BG = (9, 11, 15)
SCENE_BG = np.array([7, 6, 10], np.float32)
C_TEXT = (203, 213, 225)
C_DIM = (100, 112, 128)
C_KEY = (244, 114, 182)
C_STR = (134, 239, 172)
C_NUM = (253, 200, 110)
C_FN = (125, 211, 252)
C_GRN = (74, 222, 128)

CODE_FIRST_LINE = 435
CODE_LINES = [
    "    def generate_ascii_petals(self, name, shape):",
    '        """Deep at the heart, pale on the lip of each petal."""',
    "        s, v, kw = shape",
    "        side = smooth(0.80, 1.0, np.abs(s))",
    "        lip = smooth(0.55, 1.0, v)",
    "        vein = 0.08 * np.cos(9.0 * np.pi * s) * (1.0 - v) ** 0.5",
    "        heart = 0.22 * (1.0 - kw) * smooth(0.04, 0.30, v)",
    "        groove = 0.14 * (1.0 - smooth(0.18, 0.50, v))",
    "        base = PALETTES[name][1]",
    "        tone = base + 0.22 * v + 0.50 * lip + 0.14 * side + vein + heart - groove",
    "        return np.clip(tone, 0.0, 1.0)",
    "",
    "def rose_cloud(rose, grow, sub=0.5):",
    '    """Paint a rose as layers of fan petals (outer first, heart last)."""',
]

_TOK = re.compile(
    r'(""".*?"""|"[^"]*"|\b(?:def|return|for|in|if|else|import|from|as|class|with|lambda|None|True|False)\b'
    r'|\b\d+(?:\.\d+)?\b|[A-Za-z_]\w*|\s+|.)'
)
_KEYWORDS = {"def", "return", "for", "in", "if", "else", "import", "from", "as", "class",
             "with", "lambda", "None", "True", "False"}
_CALLS = {"generate_ascii_petals", "linspace", "tile", "ceil", "clip", "smooth", "cos", "abs", "print"}


def _load_font(size, bold=False):
    names = (["consolab.ttf", "CascadiaMono.ttf"] if bold else ["consola.ttf", "CascadiaMono.ttf"])
    roots = ["C:/Windows/Fonts", os.path.expanduser("~/.fonts"), "/usr/share/fonts/truetype/dejavu",
             "/usr/share/fonts/truetype/liberation", "/Library/Fonts", "/System/Library/Fonts"]
    for root in roots:
        for nm in names + ["DejaVuSansMono.ttf", "Menlo.ttc"]:
            path = os.path.join(root, nm)
            if os.path.isfile(path):
                try:
                    return ImageFont.truetype(path, size)
                except Exception:
                    pass
    return ImageFont.load_default()


def build_atlas():
    font = _load_font(7)
    atlas = np.zeros((len(RAMP), CELL_H, CELL_W), np.float32)
    for i, ch in enumerate(RAMP):
        if ch == " ":
            continue
        tile = Image.new("L", (CELL_W, CELL_H), 0)
        d = ImageDraw.Draw(tile)
        try:
            d.text((CELL_W / 2, CELL_H / 2), ch, fill=255, font=font, anchor="mm")
        except Exception:
            d.text((0, 0), ch, fill=255, font=font)
        atlas[i] = np.asarray(tile, np.float32) / 255.0
    return atlas


def compose_scene(g_glyph, g_col, atlas, glow=True):
    h_g, w_g = g_glyph.shape
    alpha = atlas[g_glyph].transpose(0, 2, 1, 3).reshape(h_g * CELL_H, w_g * CELL_W)
    col = np.repeat(np.repeat(g_col, CELL_H, axis=0), CELL_W, axis=1)
    px = SCENE_BG[None, None, :] + alpha[..., None] * col * 255.0
    img = Image.fromarray(np.clip(px, 0, 255).astype(np.uint8))
    if glow:
        soft = img.filter(ImageFilter.GaussianBlur(4))
        img = ImageChops.add(img, soft.point(lambda v: int(v * 0.5)))
    return img


def _line_tokens(line):
    out = []
    for m in _TOK.finditer(line):
        tok = m.group(0)
        if tok.isspace():
            col = C_TEXT
        elif tok.startswith('"'):
            col = C_STR
        elif tok in _KEYWORDS:
            col = C_KEY
        elif tok[0].isdigit():
            col = C_NUM
        elif tok[0].isalpha() or tok[0] == "_":
            col = C_FN if tok in _CALLS else C_TEXT
        else:
            col = C_TEXT
        out.append((tok, col))
    return out


def draw_panel(canvas, frame, frames, count, total, p, fonts):
    f_ui, f_code, f_num, f_small = fonts
    d = ImageDraw.Draw(canvas, "RGBA")
    y0 = GRID_H * CELL_H
    d.rectangle([0, y0, W, H], fill=PANEL_BG)
    d.line([(0, y0), (W, y0)], fill=(30, 36, 46), width=1)

    # header: file path >> active function, plus the green tag pill
    x = 22
    for txt, col in (("episodes/bouquet.py", C_TEXT), ("  \u203a  ", C_DIM),
                     ("generate_ascii_petals()", (148, 163, 184))):
        d.text((x, y0 + 24), txt, font=f_ui, fill=col, anchor="lm")
        x += d.textlength(txt, font=f_ui)
    label = "\u25cf ascii petals"
    lw = d.textlength(label, font=f_small)
    px1, px0 = W - 20, W - 20 - lw - 24
    d.rounded_rectangle([px0, y0 + 11, px1, y0 + 37], radius=13, fill=(15, 44, 27),
                        outline=(34, 110, 62), width=1)
    d.text(((px0 + px1) / 2, y0 + 24), label, font=f_small, fill=C_GRN, anchor="mm")

    # code listing with a moving cursor line
    n_lines = len(CODE_LINES)
    cursor = min(n_lines - 1, int(p * n_lines * 1.02))
    y = y0 + 54
    line_h = 18
    for i, text in enumerate(CODE_LINES):
        ly = y + i * line_h
        if i == cursor:
            d.rounded_rectangle([10, ly - 1, W - 10, ly + line_h - 2], radius=4,
                                fill=(20, 56, 33, 255))
            d.rectangle([10, ly - 1, 13, ly + line_h - 2], fill=C_GRN)
        num_col = (140, 160, 150) if i == cursor else (88, 100, 116)
        d.text((56, ly + 7), str(CODE_FIRST_LINE + i), font=f_num, fill=num_col, anchor="rm")
        tx = 68
        for tok, col in _line_tokens(text):
            d.text((tx, ly + 7), tok, font=f_code, fill=col, anchor="lm")
            tx += d.textlength(tok, font=f_code)

    # status row: frame counter, bracketed progress bar, glyph counter
    sy = H - 44
    d.text((22, sy), f"frame {frame + 1}/{frames}", font=f_ui, fill=(226, 232, 240), anchor="lm")
    bar_n = 20
    filled = int(round(bar_n * (frame + 1) / max(frames, 1)))
    parts = [("[", C_DIM), ("#" * filled, C_GRN), ("." * (bar_n - filled), (71, 85, 105)), ("]", C_DIM)]
    total_w = sum(d.textlength(t, font=f_ui) for t, _ in parts)
    bx = (W - total_w) / 2 + 40
    for t, col in parts:
        d.text((bx, sy), t, font=f_ui, fill=col, anchor="lm")
        bx += d.textlength(t, font=f_ui)
    d.text((W - 22, sy), f"{count:,} / {total:,} glyphs", font=f_ui, fill=(148, 163, 184), anchor="rm")

    # bottom hairline progress
    by = H - 12
    d.rounded_rectangle([22, by, W - 22, by + 4], radius=2, fill=(28, 35, 45))
    fw = int((W - 44) * (frame + 1) / max(frames, 1))
    if fw > 2:
        d.rounded_rectangle([22, by, 22 + fw, by + 4], radius=2, fill=C_GRN)


def render_frame(bouquet, frame, frames, atlas, fonts, glow=True):
    p = frame / max(frames - 1, 1)
    pts, col, tone = bouquet.assemble(p)
    g_glyph, g_col, count = rasterize(pts, col, tone, p)
    scene = compose_scene(g_glyph, g_col, atlas, glow=glow)
    canvas = Image.new("RGB", (W, H), PANEL_BG)
    canvas.paste(scene, (0, 0))
    draw_panel(canvas, frame, frames, count, bouquet.total_points, p, fonts)
    return canvas


def _video_writer(path, fps):
    """Open an RGB frame sink. Prefers imageio-ffmpeg, falls back to imageio."""
    try:
        import imageio_ffmpeg
        gen = imageio_ffmpeg.write_frames(
            str(path), (W, H), fps=fps, codec="libx264", pix_fmt_in="rgb24",
            pix_fmt_out="yuv420p", quality=8, macro_block_size=1,
            output_params=["-movflags", "+faststart"])
        next(gen)                      # generator needs a first kick before send()

        def send(arr):
            gen.send(arr.tobytes())
        return send, gen.close
    except Exception:
        pass
    try:
        import imageio.v2 as imageio
        w = imageio.get_writer(str(path), fps=fps, codec="libx264", quality=8,
                               pixelformat="yuv420p", macro_block_size=1)

        def send(arr):
            w.append_data(arr)
        return send, w.close
    except Exception:
        return None


def main(argv=None):
    ap = argparse.ArgumentParser(description="OBJECT_006 // THE DIGITAL BOUQUET")
    ap.add_argument("--frames", type=int, default=450)
    ap.add_argument("--fps", type=int, default=30)
    ap.add_argument("--seed", type=int, default=6)
    ap.add_argument("--out", default="out/bouquet.mp4")
    ap.add_argument("--still", type=int, default=None, help="render one frame index to PNG and exit")
    ap.add_argument("--png-dir", default=None, help="also dump every frame as PNG here")
    ap.add_argument("--no-glow", action="store_true")
    args = ap.parse_args(argv)

    out_dir = Path(args.out).parent
    out_dir.mkdir(parents=True, exist_ok=True)
    fonts = (_load_font(16), _load_font(15), _load_font(13), _load_font(14))
    bouquet = Bouquet(seed=args.seed)
    atlas = build_atlas()
    glow = not args.no_glow

    if args.still is not None:
        frame = max(0, min(args.frames - 1, args.still))
        img = render_frame(bouquet, frame, args.frames, atlas, fonts, glow=glow)
        path = out_dir / f"still_{frame:04d}.png"
        img.save(path)
        print(f"saved {path}")
        return

    png_dir = Path(args.png_dir) if args.png_dir else None
    sink = _video_writer(args.out, args.fps)
    if sink is None and png_dir is None:
        png_dir = out_dir / "frames"
        print("[warn] no video encoder found; writing PNG frames to", png_dir)
    if png_dir is not None:
        png_dir.mkdir(parents=True, exist_ok=True)

    send = sink[0] if sink else None
    t0 = time.time()
    for f in range(args.frames):
        img = render_frame(bouquet, f, args.frames, atlas, fonts, glow=glow)
        if send is not None:
            send(np.asarray(img))
        if png_dir is not None:
            img.save(png_dir / f"frame_{f:04d}.png")
        if f % 15 == 0 or f == args.frames - 1:
            print(f"frame {f + 1}/{args.frames}  ({time.time() - t0:.1f}s)", flush=True)
    if sink is not None:
        sink[1]()
        print(f"saved {args.out}")


if __name__ == "__main__":
    main()
