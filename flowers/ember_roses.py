from __future__ import annotations

import math
import os
from pathlib import Path

import numpy as np
import pygame


WIDTH, HEIGHT = 1080, 1920
BACKGROUND = (0, 0, 0)
SEED = 47
VIEW_WIDTH = 1.0

FRAME_WIDTH = 752.0
CAMERA_CENTER = (376.0, 668.0)
BOUQUET_SHIFT = (0.0, 4.95)  # buketin kayması
SPRITE_DETAIL = 1.25
SUPERSAMPLE = 2

CHAR_SIZE = 6.75
LINE_HEIGHT = 0.90
BOLD = True
CELL_SAMPLES = (3, 5)
CELL_FILL = 0.66
BRIGHTNESS = 1.24
SHARPNESS = 0.75
GLOW_INTENSITY = 0.931
GLOW_TINT = 0.24
EDGE_CONTRAST, EDGE_SHARE = 0.09, 0.30
EDGE_FILL = 0.35
EDGE_LIGHT = 1.10
DARKEST_LETTER = 0.035
FONT_NAMES = "consolas,jetbrainsmono,couriernew,dejavusansmono,menlo,monospace"
HUD_SIZE, HUD_MARGIN = 26, 56
USERNAME = "diamondart.dev"
HUD_COLOR = (225, 225, 230)
HUD_DIM = (140, 112, 100)

KNOT = (310.0, 805.0)
LIGHT = (-0.28, -0.78, 0.56)
CREAM, CRIMSON = range(2)
ROSES = (
    (380.4, 305.6, 104.0, 0.06, -1.30, 0.4, 0.90, CREAM),
    (588.3, 351.3, 116.0, 0.50, -0.85, 2.2, 0.95, CRIMSON),
    (237.4, 383.6, 112.0, -0.42, -1.05, 1.2, 0.95, CREAM),
    (476.8, 413.0, 106.0, 0.12, -1.10, 5.2, 0.92, CREAM),
    (651.4, 507.1, 98.0, 0.85, -0.42, 4.1, 0.92, CREAM),
    (277.6, 512.3, 116.0, -0.20, -0.36, 3.3, 1.00, CREAM),
    (481.6, 510.7, 124.0, 0.12, -0.42, 0.9, 1.00, CRIMSON),
)
PETAL_LAYERS = ((0.00, 2), (0.15, 3), (0.32, 3), (0.52, 4), (0.76, 4), (1.00, 5))
PETAL_STRAY, LEAN_STRAY = 0.24, 0.13
PETAL_RUFFLE = 0.030
PETAL_POINT, PETAL_ROLL = 0.11, 0.15
FOLD_SHADOW = 0.70
SEPALS = 5

PAPER_BACK = (
    (((150, 660), (128, 520), (200, 440), (400, 420), (600, 470), (690, 640), (560, 740)), (38, 12, 18), (112, 44, 44), 0.96, 0.24),
)
PAPER_FRONT = (
    (((232, 772), (138, 668), (106, 566), (126, 462), (176, 424), (188, 506), (232, 588), (300, 640), (372, 668)),
     (40, 9, 16), (176, 62, 54), 0.98, 0.35),
    (((300, 700), (352, 650), (470, 642), (560, 634), (640, 616), (706, 660), (622, 738), (520, 772), (420, 806), (366, 812)),
     (42, 10, 17), (184, 72, 62), 0.98, 0.34),
)
PAPER_SKIRT = (((282, 822), (254, 880), (246, 950), (282, 984), (322, 966), (362, 902), (412, 848), (352, 812)),
               (38, 9, 15), (170, 64, 56), 0.98, 0.32)
BACK_ANGLES, FRONT_ANGLES, SKIRT_ANGLE = (-0.0049,), (-0.0039, 0.0033), 0.0034
PAPER_CREASES = 11
PAPER_FACET, PAPER_WASH = 0.20, 0.20

STEMS = (
    ((306, 795), (330, 620), (382, 340), 5.0),
    ((314, 795), (430, 620), (570, 380), 5.0),
    ((300, 795), (280, 620), (240, 420), 5.0),
    ((312, 795), (400, 640), (470, 450), 5.0),
    ((316, 795), (480, 690), (640, 540), 5.0),
    ((302, 795), (300, 680), (280, 540), 5.0),
    ((310, 795), (390, 680), (470, 540), 5.0),
)
LOWER_STEMS = (
    ((300, 830), (200, 890), (72, 992), 5.0),
    ((302, 834), (210, 910), (92, 998), 4.4),
    ((304, 838), (226, 920), (150, 988), 4.6),
    ((306, 842), (240, 950), (186, 1088), 5.4),
    ((308, 842), (256, 940), (210, 1040), 4.4),
)
LEAVES = (
    ((330, 700), (330, 620), (404, 590), 26.0, 0.42),
    ((360, 690), (400, 640), (396, 560), 25.0, 0.55),
    ((380, 690), (440, 640), (540, 650), 24.0, 0.42),
    ((480, 680), (560, 640), (600, 570), 24.0, 0.46),
    ((560, 640), (610, 620), (660, 640), 21.0, 0.50),
    ((300, 690), (290, 640), (350, 590), 20.0, 0.38),
    ((340, 470), (356, 430), (330, 392), 17.0, 0.50),
    ((420, 480), (400, 540), (380, 590), 18.0, 0.42),
    ((560, 470), (590, 480), (604, 530), 18.0, 0.42),
    ((284, 824), (214, 748), (126, 766), 25.0, 0.95),
)
LEAF_ANGLES = (-0.045, -0.001, 0.045, -0.011, -0.042, 0.022, 0.037, -0.031, -0.029, 0.039)
BOW_ANGLE = -0.0224
BOW_RINGS = (
    (((0, 0), (-30, -16), (-74, -22), (-108, -2), (-96, 34), (-54, 28), (-22, 14), (0, 4)), 11.0, (0.30, 0.95), 0.4),
    (((0, 0), (26, -14), (62, -20), (94, 4), (80, 40), (46, 30), (20, 16), (0, 4)), 11.0, (-0.26, 0.96), 1.4),
)
TAILS = (
    (((-4, 4), (-17, 11), (-30, 18), (-43, 25), (-56, 34), (-69, 43), (-81, 55), (-94, 69), (-107, 87),
      (-119, 106), (-123, 126), (-117, 146), (-109, 161), (-105, 171), (-104, 184), (-106, 200), (-108, 216)), 9.5, 0.5),
    (((-2, 6), (-11, 26), (-21, 46), (-31, 68), (-43, 93), (-54, 118), (-62, 146), (-67, 174), (-67, 199),
      (-60, 222), (-47, 245), (-34, 265), (-15, 281), (-2, 297), (-5, 309), (-18, 326), (-31, 347)), 12.0, 2.4),
    (((6, 6), (16, 17), (26, 27), (35, 40), (42, 57), (47, 77), (53, 97), (62, 115), (75, 131),
      (87, 146), (93, 163), (91, 183), (87, 198), (87, 204), (90, 210), (99, 220), (109, 231)), 10.5, 4.1),
)
RIBBON_TWIST = 1.05
RIBBON_FORK = 0.030

SHEEN_LIGHT, SHEEN_PLACE = 0.14, 1.714  # ışık bantlarının gücü ve yeri
FIRE_FLICKER, FIRE_WIDTH = 0.26, 170.0

HALO_CENTER, HALO_SIZE, HALO_LIGHT = (430.0, 335.0), (235.0, 185.0), 0.20

EMBERS, FRONT_EMBERS = 84, 36
EMBER_HEAT, EMBER_LIFT = (0.75, 1.5), (260.0, 640.0)
EMBER_CURL, EMBER_SIZE = (10.0, 48.0), (1.0, 3.2)
EMBER_TAIL = 5
FIREWORK_CENTER, FIREWORK_REACH = (384.0, 120.0), 300.0
SPARKS, SPARK_SIZE, SPARK_HEAT = 380, (1.5, 2.8), (0.9, 1.6)
SPARK_SPREAD = (0.944, 0.938, 0.931, 0.924, 0.916, 0.907, 0.897, 0.886, 0.874)  # iz boyunca açılma
SPARK_DROP = (59.2, 55.5, 52.0, 48.5, 45.2, 42.0, 38.8, 35.8, 32.9)  # iz boyunca düşüş
FLASHES = (((622.0, 150.0), 0.036), ((384.0, 120.0), 0.422))  # patlamaların güllere vuran ışığı
FLASH_REACH, FLASH_LIGHT, FLASH_RIM = 430.0, 0.26, 0.55
FLASH_COLOR = (255, 176, 92)
GOLD_DEEP, GOLD_PALE = (255, 122, 34), (255, 226, 160)
DUST, DUST_SIZE = 380, (0.8, 2.1)
PETALS = (  # uçuşan yapraklar: yer, boy, ışık, opaklık, eğim, dalga, renk
    ((740.2, 464.9), 25.8, 0.84, 0.87, (0.66, 1.19, 6.22), (0.12, 1.25), CREAM),
    ((375.3, 676.8), 40.2, 0.96, 1.0, (0.29, 0.88, 4.78), (2.23, 2.43), CREAM),
    ((329.9, 647.6), 31.6, 0.9, 1.0, (0.23, 0.22, 5.36), (0.71, 5.49), CRIMSON),
    ((189.8, 477.7), 17.7, 0.98, 0.22, (0.73, 1.15, 4.05), (1.16, 1.55), CREAM),
    ((699.2, 757.4), 29.7, 0.97, 1.0, (0.57, 0.92, 3.06), (0.48, 4.7), CRIMSON),
    ((479.5, 305.6), 30.3, 0.76, 1.0, (0.37, 1.03, 0.65), (4.26, 0.99), CREAM),
    ((436.7, 978.5), 35.8, 0.84, 1.0, (-0.53, -0.29, 4.63), (2.02, 5.94), CREAM),
)
PETAL_SLIM = 0.80
SPARKLES = (  # yıldız parıltıları: x, y, boy, parlaklık
    (554.1, 421.2, 12.6, 0.11),
    (726.3, 440.2, 19.0, 1.22),
    (611.4, 316.0, 10.6, 0.23),
    (702.0, 537.5, 11.4, 0.82),
    (488.6, 468.9, 24.6, 0.09),
    (266.0, 291.3, 10.3, 1.17),
    (588.2, 598.1, 12.6, 0.13),
    (363.2, 489.0, 11.7, 0.06),
    (373.3, 356.3, 22.9, 1.03),
)
STAR_THIN = 1.0

ROSE_COLORS = (
    ((116, 58, 40), (212, 158, 104), (248, 222, 180), (214, 126, 58), (255, 208, 158)),
    ((34, 2, 12), (138, 8, 34), (214, 34, 58), (92, 3, 20), (255, 84, 84)),
)
RIM_WARM = (255, 138, 84)
PAPER_RIM = (255, 158, 128)
PAPER_LINE = (40, 10, 16)
PAPER_WARM = (92, 26, 26)
BACK_FIRE, BACK_LIGHT = (255, 74, 24), 0.70
STEM_DARK, STEM_LIGHT = (18, 26, 20), (104, 104, 62)
LEAF_DARK, LEAF_LIGHT = (10, 22, 18), (104, 122, 72)
RIBBON_DARK = (40, 5, 12)
RIBBON_BODY = (128, 18, 28)
RIBBON_LIGHT = (212, 70, 62)
RIBBON_SHINE = (255, 126, 98)
STAR_COLOR, STAR_WARM = (255, 236, 206), (255, 150, 78)
HALO_COLOR = (255, 62, 34)

BLOOM_SCALE = 4
BLOOM_RADII = (2, 6, 18)
BLOOM_GAINS = (0.22, 0.17, 0.13)
BLOOM_THRESHOLD = 0.46
BLOOM_CEILING = 1.0
BLOOM_TINT = (1.0, 0.60, 0.40)

NONE_M, PETAL_M, STEM_M, LEAF_M, PAPER_M, RIBBON_M, SPARK_M = range(7)
WORDS = {
    PETAL_M: "rosepetalemberflame",
    STEM_M: "stem",
    LEAF_M: "leaf",
    RIBBON_M: "ribbonsatin",
    SPARK_M: "*+\u00b7",
}
PAPER_STROKES = "\\|/"
EDGE_CHARS = "/\\|_-=()[]<>^v~'`\",.:;+*LJTYV7rjilcoxzbdpq"
LUMA = np.array([0.30, 0.59, 0.11], np.float32)

TAU = 2 * math.pi


def tone(color) -> np.ndarray:
    return np.array(color, np.float32) / 255.0


def smoothstep(low, high, value):
    t = np.clip((value - low) / (high - low), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def mix(first, second, amount) -> np.ndarray:
    amount = np.asarray(amount, np.float32)
    return first + (second - first) * amount[..., None]


def unit(vector) -> np.ndarray:
    vector = np.asarray(vector, np.float32)
    return vector / np.linalg.norm(vector)


def curve(points, t: np.ndarray) -> np.ndarray:
    points = np.asarray(points, np.float32)
    padded = np.vstack([2 * points[0] - points[1], points, 2 * points[-1] - points[-2]])
    place = np.clip(t, 0.0, 1.0) * (len(points) - 1)
    index = np.minimum(place.astype(np.int64), len(points) - 2)
    f = (place - index)[..., None]
    a, b, c, d = (padded[index + k] for k in range(4))
    return 0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f ** 2 + (3 * b - a - 3 * c + d) * f ** 3)


def bezier(start, control, end, t: np.ndarray) -> np.ndarray:
    start, control, end = (np.asarray(p, np.float32) for p in (start, control, end))
    t = t[..., None]
    return (1 - t) ** 2 * start + 2 * t * (1 - t) * control + t ** 2 * end


def sideways(line: np.ndarray) -> np.ndarray:
    along = np.gradient(line, axis=0)
    side = np.stack([-along[:, 1], along[:, 0]], -1)
    return side / np.maximum(np.linalg.norm(side, axis=1, keepdims=True), 1e-6)


def surface_normals(position: np.ndarray) -> np.ndarray:
    normal = np.cross(np.gradient(position, axis=0), np.gradient(position, axis=1))
    normal /= np.maximum(np.linalg.norm(normal, axis=-1, keepdims=True), 1e-9)
    return normal * np.where(normal[..., 2:] < 0, -1.0, 1.0)


def box_blur(image: np.ndarray, radius: int, axis: int) -> np.ndarray:
    pad = [(0, 0)] * image.ndim
    pad[axis] = (radius + 1, radius)
    total = np.cumsum(np.pad(image, pad), axis=axis, dtype=np.float32)
    size, width = image.shape[axis], 2 * radius + 1
    high = np.take(total, np.arange(width, width + size), axis=axis)
    return ((high - np.take(total, np.arange(size), axis=axis)) / width).astype(np.float32)


def soft_blur(image: np.ndarray, radius: int) -> np.ndarray:
    for _ in range(3):
        image = box_blur(box_blur(image, radius, 0), radius, 1)
    return image


class Sprite:
    def __init__(self, image: np.ndarray, kind: np.ndarray, low, detail: float):
        self.height, self.width = kind.shape
        self.image = image.reshape(-1, 7)
        self.kind = kind.reshape(-1)
        solid = self.image[:, 6] > 0
        self.seen = solid.copy()
        self.seen[:-self.width - 1] |= solid[self.width + 1:]
        self.low = np.asarray(low, np.float32)
        self.high = self.low + np.array([self.width, self.height]) / detail
        self.detail = detail


def wide_blur(image: np.ndarray, radius: float) -> np.ndarray:
    return soft_blur(image, max(1, round(radius)))


class Parts:
    def __init__(self):
        self.items = []

    def add(self, position, color, shine, kind: int, alpha=1.0) -> None:
        position = np.asarray(position, np.float32)
        shape = position.shape[:-1]
        layer = np.empty((*shape, 7), np.float32)
        opacity = np.broadcast_to(np.asarray(alpha, np.float32), shape)
        layer[..., :3] = np.broadcast_to(color, (*shape, 3)) * opacity[..., None]
        layer[..., 3:6] = np.broadcast_to(shine, (*shape, 3))
        layer[..., 6] = opacity
        self.items.append((position.reshape(-1, 3), layer.reshape(-1, 7), np.full(position.size // 3, kind, np.uint8)))

    def sprite(self, detail: float, shadow: float = 0.0, fold: float = 0.0) -> Sprite:
        bounds = np.stack([edge for position, _, _ in self.items for edge in (position[:, :2].min(axis=0), position[:, :2].max(axis=0))])
        pad = 4.0 + 12.0 * (shadow > 0)
        low = np.floor(bounds.min(axis=0) - pad)
        size = np.ceil((bounds.max(axis=0) + pad - low) * detail).astype(np.int64)
        fine = size * SUPERSAMPLE
        image = np.zeros((fine[0] * fine[1], 7), np.float32)
        kinds = np.zeros(fine[0] * fine[1], np.uint8)
        height = np.full(fine[0] * fine[1], -np.inf, np.float32)
        top = np.empty(fine[0] * fine[1], np.int64)
        for position, layer, kind in self.items:
            cell = ((position[:, :2] - low) * detail * SUPERSAMPLE).astype(np.int64)
            flat = cell[:, 1] * fine[0] + cell[:, 0]
            order = np.argsort(position[:, 2], kind="stable")
            top[flat[order]] = order
            chosen = order[(top[flat[order]] == order) & (position[order, 2] >= height[flat[order]])]
            target = flat[chosen]
            image[target], kinds[target], height[target] = layer[chosen], kind[chosen], position[chosen, 2]
        if fold:
            filled = np.flatnonzero(np.isfinite(height))
            self._shade_folds(image, filled, height[filled], fine, detail * SUPERSAMPLE, fold)
        image = image.reshape(size[1], SUPERSAMPLE, size[0], SUPERSAMPLE, 7).mean(axis=(1, 3))
        kinds = kinds.reshape(size[1], SUPERSAMPLE, size[0], SUPERSAMPLE).max(axis=(1, 3))
        if shadow:
            dark = wide_blur(image[..., 6], 3.6 * detail) * shadow
            image[..., 6] += (1 - image[..., 6]) * dark
        return Sprite(image, kinds, low, detail)

    @staticmethod
    def _shade_folds(image, filled, height, fine, scale: float, strength: float) -> None:
        depth = np.zeros((fine[1], fine[0], 2), np.float32)
        base = height.min()
        depth.reshape(-1, 2)[filled] = np.stack([height - base, np.ones_like(height)], -1)
        dark = np.zeros(len(filled), np.float32)
        for radius, reach, weight in ((0.9, 5.0, 0.60), (3.2, 12.0, 0.65)):
            soft = wide_blur(depth, radius * scale).reshape(-1, 2)[filled]
            above = soft[:, 0] / np.maximum(soft[:, 1], 1e-3) - (height - base)
            dark += weight * np.clip(above / reach, 0, 1)
        dark = np.clip(dark, 0, 1)[:, None] * strength
        image[filled, :3] *= 1 - dark * np.array([0.72, 1.0, 0.94], np.float32)
        image[filled, 3:6] *= 1 - 0.8 * dark


def facing(x: float, y: float, spin: float) -> np.ndarray:
    normal = unit((x, y, 1.0))
    side = unit(np.cross((0.0, 1.0, 0.0), normal))
    up = np.cross(normal, side)
    c, s = math.cos(spin), math.sin(spin)
    turn = np.array([[c, s, 0], [-s, c, 0], [0, 0, 1]], np.float32)
    return turn @ np.stack([side, up, normal]).astype(np.float32)


def rose_profile(layer: float, opened: float) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    u = np.linspace(0, 1, 96)
    lean = math.radians(-9 * (1 - layer) + opened * (5 + 64 * layer ** 1.25))
    curl = math.radians(opened * (20 + 72 * layer ** 1.3))
    angle = math.radians(80) * (1 - smoothstep(0, 0.40, u)) + lean * smoothstep(0.08, 0.55, u) + curl * smoothstep(0.66, 1.0, u)
    length = (0.60 + 0.42 * layer) / len(u)
    radius = 0.14 * layer * (0.5 + 0.5 * opened) + length * np.cumsum(np.sin(angle))
    radius *= 0.42 + 0.58 * smoothstep(0.0, 0.24, layer)
    return u, radius, 0.05 * (1 - layer) + length * np.cumsum(np.cos(angle))


def rose_petal(u, v, layer: float, around: float, opened: float, wave, size: float) -> np.ndarray:
    spots, radii, heights = rose_profile(layer, opened)
    ripple = np.sin(4.4 * v + wave[0]) + 0.6 * np.sin(9.5 * v + wave[1])
    tip = 1 - (0.10 + 0.20 * layer) * np.abs(v) ** 3 - PETAL_POINT * layer * (1 - np.exp(-(v / 0.30) ** 2))
    along = u * tip
    half = math.radians(118 - 66 * layer ** 0.8) * (0.52 + 0.48 * smoothstep(0.0, 0.6, u))
    angle = around + half * v
    ruffle = PETAL_RUFFLE * (0.4 + layer) * ripple * u ** 4
    spiral = 1 + 0.17 * v * (1 - 0.45 * layer) + 0.10 * layer * v ** 4 * u ** 2
    radius = size * (np.interp(along, spots, radii) * spiral + ruffle)
    height = size * (np.interp(along, spots, heights) + 0.8 * ruffle - PETAL_ROLL * opened * layer * np.abs(v) ** 3 * u ** 3)
    return np.stack([radius * np.cos(angle), radius * np.sin(angle), height], -1).astype(np.float32)


def rose_color(u, v, light, heart, palette: int) -> np.ndarray:
    shadow, body, pale, warm = (tone(color) for color in ROSE_COLORS[palette][:4])
    color = mix(shadow, body, smoothstep(0.06, 0.46, light))
    color = mix(color, pale, smoothstep(0.52, 0.94, light + 0.10 * (u - 0.6)))
    vein = np.exp(-(np.sin(math.pi * (3.5 * v + 0.4 * np.sin(3 * u) * v)) / 0.16) ** 2)
    color = color * (1 - 0.07 * vein * smoothstep(0.25, 0.6, u) * smoothstep(1.0, 0.8, u))[..., None]
    return mix(color, warm * (0.45 + 0.75 * light)[..., None], heart)


def build_rose(spec, number: int, detail: float) -> Sprite:
    _, _, size, tilt_x, tilt_y, spin, spread, palette = spec
    rng = np.random.default_rng((SEED, 10, number))
    matrix = facing(tilt_x, tilt_y, spin)
    toward, sun = unit(LIGHT[:2]), unit(LIGHT)
    parts = Parts()
    for level, (layer, count) in enumerate(PETAL_LAYERS):
        rows, columns = (max(26, round(side * size * detail * SUPERSAMPLE)) for side in (1.05 + 0.15 * layer, 0.95 + 1.45 * layer))
        u, v = np.meshgrid(np.linspace(0.12 * (1 - layer), 1, rows, dtype=np.float32), np.linspace(-1, 1, columns, dtype=np.float32), indexing="ij")
        for petal in range(count):
            wave = rng.uniform(0, TAU, 2)
            around = TAU * (petal + 0.5 * (level % 2)) / count + rng.normal(0, PETAL_STRAY * (0.4 + 0.6 * layer)) + 0.8 * level
            own = size * rng.uniform(0.94, 1.06)
            leaning = spread * (1 + rng.uniform(-LEAN_STRAY, LEAN_STRAY) * (0.3 + layer))
            place = rose_petal(u, v, layer, around, leaning, wave, own) @ matrix
            normal = surface_normals(place)
            lean = (place[..., 0] * toward[0] + place[..., 1] * toward[1]) / size
            light = 0.06 + 0.62 * np.clip(normal @ sun, 0, 1) + 0.22 * lean + 0.12 * u + rng.uniform(-0.06, 0.06)
            heart = (0.62 * (1 - layer) ** 1.7 + 0.16) * smoothstep(1.0, 0.35, u)
            edge = np.maximum(smoothstep(0.955, 0.985, u), smoothstep(0.945, 0.985, np.abs(v)) * smoothstep(0.5, 0.8, u))
            color = rose_color(u, v, light, heart, palette)
            color = mix(color, tone(ROSE_COLORS[palette][2]) * (0.60 + 0.42 * np.clip(light, 0, 1))[..., None], 0.6 * edge)
            lit = smoothstep(-0.10, 0.80, lean + 0.2 * light)
            shine = tone(ROSE_COLORS[palette][4]) * ((0.06 + 0.50 * lit) * edge)[..., None]
            shine = shine + tone(RIM_WARM) * (0.16 * lit * smoothstep(0.55, 0.9, light))[..., None]
            behind = smoothstep(0.55, 1.0, lean) * smoothstep(0.5, 1.0, layer) * smoothstep(520, 380, spec[1])
            shine = shine + tone(BACK_FIRE) * (BACK_LIGHT * behind * (0.35 + 0.65 * edge))[..., None]
            parts.add(place, color, shine, PETAL_M)
    add_calyx(parts, 0.95 * size, matrix, rng, detail, 0.45)
    return parts.sprite(detail, shadow=0.55, fold=FOLD_SHADOW)


def add_calyx(parts: Parts, size: float, matrix, rng: np.random.Generator, detail: float, rise: float) -> None:
    sun = unit(LIGHT)
    count = max(24, round(1.5 * size * detail))
    turn, down = np.meshgrid(np.linspace(0, TAU, 2 * count), np.linspace(0, math.pi, count), indexing="ij")
    knob = np.stack([0.13 * np.sin(down) * np.cos(turn), 0.13 * np.sin(down) * np.sin(turn), 0.16 * np.cos(down) - 0.02], -1)
    place = (size * knob).astype(np.float32) @ matrix
    lit = np.clip(0.1 + 0.8 * (surface_normals(place) @ sun), 0, 1)
    parts.add(place, mix(tone(LEAF_DARK), tone(LEAF_LIGHT), lit), 0.0, LEAF_M)
    t, v = np.meshgrid(np.linspace(0, 1, 2 * count, dtype=np.float32), np.linspace(-1, 1, max(12, count // 3), dtype=np.float32), indexing="ij")
    for number in range(SEPALS):
        angle = TAU * number / SEPALS + rng.normal(0, 0.15)
        bend = rng.uniform(0.8, 1.25)
        out = 0.10 + 0.50 * bend * t ** 1.1
        height = rise * (1.15 * t - 1.10 * bend * t ** 2.4) - 0.03
        wide = v * 0.095 * np.sin(math.pi * (0.08 + 0.91 * t)) ** 0.8
        local = np.stack([out * np.cos(angle) - wide * np.sin(angle), out * np.sin(angle) + wide * np.cos(angle), height + 0.4 * np.abs(wide)], -1)
        place = (size * local).astype(np.float32) @ matrix
        lit = np.clip(0.12 + 0.62 * np.abs(surface_normals(place) @ sun) + 0.15 * t, 0, 1)
        edge = smoothstep(0.75, 0.95, np.abs(v))
        parts.add(place, mix(tone(LEAF_DARK), tone(LEAF_LIGHT), lit), tone(RIM_WARM) * (0.16 * edge)[..., None], LEAF_M)


def build_leaf(spec, detail: float) -> Sprite:
    start, control, end, width, bright = spec
    length = 1.2 * math.dist(start, end)
    t = np.linspace(0, 1, round(3 * detail * length))
    v = np.linspace(-1, 1, round(6 * detail * width))
    line = bezier(start, control, end, t) - np.asarray(start, np.float32)
    side = sideways(line)
    teeth = 1 - 0.13 * ((11 * t) % 1.0) * smoothstep(0.08, 0.2, t)
    shape = width * np.sin(math.pi * t ** 0.75) ** 0.85 * teeth
    flat = line[:, None] + side[:, None] * (shape[:, None] * v)[..., None]
    branching = np.sin(math.pi * (6 * t[:, None] - 1.8 * np.abs(v)))
    vein = np.exp(-(v / 0.06) ** 2) + 0.45 * np.exp(-(branching / 0.18) ** 2)
    half = np.sign(v) * (side @ unit(LIGHT[:2]))[:, None]
    lit = np.clip(bright * (0.52 + 0.34 * half + 0.24 * vein), 0, 1)
    edge = smoothstep(0.86, 0.97, np.abs(v)) * smoothstep(0.1, 0.4, t)[:, None]
    parts = Parts()
    place = np.concatenate([flat, np.zeros((*flat.shape[:2], 1))], -1)
    parts.add(place, mix(tone(LEAF_DARK), tone(LEAF_LIGHT), lit), tone(RIM_WARM) * (0.30 * bright * edge)[..., None], LEAF_M)
    return parts.sprite(detail, shadow=0.45)


def satin(parts: Parts, flat, depth, shade, silk, edge, keep=None) -> None:
    lit = np.clip(shade * (0.80 + 0.26 * silk), 0, 1)
    color = mix(tone(RIBBON_DARK) * 0.8, tone(RIBBON_BODY), smoothstep(0.05, 0.50, lit))
    color = mix(color, tone(RIBBON_LIGHT), smoothstep(0.48, 0.95, lit))
    shine = tone(RIBBON_SHINE) * ((0.10 + 0.34 * shade) * edge + 0.26 * shade ** 4 * silk)[..., None]
    place = np.concatenate([flat, np.broadcast_to(depth, flat.shape[:2])[..., None]], -1)
    if keep is not None:
        place, color, shine = place[keep], color[keep], shine[keep]
    parts.add(place, color, shine, RIBBON_M)


def build_bow(detail: float) -> Sprite:
    parts = Parts()
    s = np.linspace(0, 1, round(1300 * detail))
    v = np.linspace(-1, 1, round(150 * detail), dtype=np.float32)
    edge = np.broadcast_to(smoothstep(0.88, 0.96, np.abs(v)), (len(s), len(v)))
    for points, width, axis, offset in BOW_RINGS:
        spine = curve(points, s)
        size = width * (0.34 + 0.66 * np.sin(math.pi * s) ** 0.7)
        front = smoothstep(0.40, 0.56, s)
        shade = 0.52 + 0.42 * np.sin(math.pi * (1.6 * s + 0.1)) ** 2 - 0.30 * front + 0.10 * np.sin(9 * s + offset)
        shade = np.clip(shade * smoothstep(0.0, 0.18, np.minimum(s, 1 - s) + 0.04), 0, 1)
        flat = spine[:, None] + (size[:, None] * v)[..., None] * unit(axis)
        silk = 0.5 + 0.5 * np.sin(TAU * 1.2 * v[None] + 5 * s[:, None] + offset)
        satin(parts, flat, 2.5 - 1.5 * front[:, None], np.broadcast_to(shade[:, None], silk.shape), silk, edge)
    bulge = np.sin(math.pi * s)
    knot = np.stack([1.5 * np.sin(5 * s), -12 + 26 * s], -1)
    flat = knot[:, None] + ((12.0 - 2.5 * bulge)[:, None] * v)[..., None] * unit((1.0, 0.12))
    shade = np.clip(0.34 + 0.56 * bulge[:, None] ** 2 - 0.25 * v[None], 0, 1)
    satin(parts, flat, np.full((len(s), 1), 6.0), shade, np.full_like(shade, 0.5), edge)
    return parts.sprite(detail, shadow=0.5)


def polyline(points, a: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    length = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(points, axis=0), axis=1))])
    corners = length / length[-1]
    return np.stack([np.interp(a, corners, points[:, 0]), np.interp(a, corners, points[:, 1])], -1), corners


def build_paper(spec, rng: np.random.Generator, detail: float) -> Sprite:
    outline, shade, pale, opacity, bright = spec
    points = np.asarray(outline, np.float32) - np.asarray(KNOT, np.float32)
    span = float(np.linalg.norm(np.diff(points, axis=0), axis=1).sum())
    far = float(np.linalg.norm(points, axis=1).max())
    rows, columns = (round(side * detail * SUPERSAMPLE * 1.08) for side in (far, span))
    t, a = np.meshgrid(np.linspace(0.02, 1, rows, dtype=np.float32), np.linspace(0, 1, columns, dtype=np.float32), indexing="ij")
    rim, corners = polyline(points, a[0])
    place = rim[None] * t[..., None]
    swell = 5.0 * np.sin(math.pi * t) * np.sin(TAU * 1.5 * a + rng.uniform(0, TAU))
    place = place + swell[..., None] * np.array([0.3, 0.1])
    facet = np.clip(np.searchsorted(corners, a[0], side="right") - 1, 0, len(corners) - 2)
    lean = (place @ unit(LIGHT[:2])) / far
    level = bright + rng.uniform(-PAPER_FACET, PAPER_FACET, len(corners))[facet][None] + 0.26 * lean
    wash = np.sin(7 * a + 3.1 * t + rng.uniform(0, TAU)) + np.sin(15 * a - 4.3 * t + rng.uniform(0, TAU))
    level = level + PAPER_WASH * smoothstep(0.3, 0.6, wash) - PAPER_WASH * smoothstep(-0.3, -0.7, wash)
    line, glint = np.zeros_like(t), np.zeros_like(t)
    width = 0.95 / span
    for spot in corners[1:-1]:
        line += 0.8 * np.exp(-((a - spot) * t / width) ** 2)
        level += 0.16 * np.exp(-np.maximum(a - spot, 0) / 0.05) * (a > spot) * t
    for _ in range(PAPER_CREASES):
        spot, bend, begin = rng.uniform(0.05, 0.95), rng.normal(0, 0.10), rng.uniform(0.0, 0.35)
        offset = (a - spot - bend * (1 - t) ** 2) * np.maximum(t, 0.1)
        fade = smoothstep(begin + 0.6, begin + 0.25, t)
        line += 0.7 * fade * np.exp(-(offset / width) ** 2)
        glint += fade * np.exp(-((offset - 3.2 * width) / (2.2 * width)) ** 2)
        level += 0.12 * fade * np.exp(-np.maximum(offset, 0) / 0.04) * (offset > 0)
    cross = t - 0.62 - 0.35 * (a - 0.5)
    level += 0.10 * smoothstep(-0.004, 0.004, cross)
    glint += 0.45 * np.exp(-(cross / (1.4 / far)) ** 2)
    border = np.exp(-((1 - t) * far / 1.9) ** 2) + np.exp(-(np.minimum(a, 1 - a) * span * np.maximum(t, 0.2) / 1.6) ** 2)
    border = np.minimum(border, 1)
    level = np.clip(level, 0, 1)
    color = mix(tone(shade) * 0.72, tone(pale), level)
    color = mix(color, tone(PAPER_WARM) * (0.55 + 0.4 * level)[..., None], 0.55 * smoothstep(0.42, 0.05, t))
    color = mix(color, tone(PAPER_LINE), 0.75 * np.minimum(line, 1))
    lit = np.clip(0.30 + 0.9 * lean, 0, 1) * bright
    shine = tone(PAPER_RIM) * ((0.16 + 0.95 * lit) * border + 0.30 * lit * np.minimum(glint, 1))[..., None]
    shine = shine + tone(RIM_WARM) * (0.30 * lit ** 2 * smoothstep(0.5, 1.0, t) * smoothstep(0.35, 0.8, level))[..., None]
    alpha = np.clip(opacity * (0.90 + 0.12 * level) + 0.2 * border, 0, 0.96)
    parts = Parts()
    parts.add(np.concatenate([place, np.zeros((*t.shape, 1), np.float32)], -1), color, shine, PAPER_M, alpha)
    return parts.sprite(detail)


def add_strip(parts: Parts, line, width, depth: float, dark, light, shine, kind: int, rows: int) -> None:
    side = sideways(line)
    v = np.linspace(-1, 1, rows, dtype=np.float32)
    flat = line[:, None] + side[:, None] * (width[:, None] * v)[..., None]
    toward = side @ unit(LIGHT[:2])
    lit = np.clip(0.42 + 0.55 * toward[:, None] * v, 0, 1) * np.sqrt(np.clip(1 - 0.75 * v ** 2, 0, 1))
    glint = smoothstep(0.50, 0.9, toward[:, None] * v) * np.asarray(shine)[:, None]
    place = np.concatenate([flat, np.full((*flat.shape[:2], 1), depth)], -1)
    parts.add(place, mix(tone(dark), tone(light), lit), tone(RIM_WARM) * glint[..., None], kind)


def build_stems(stems, detail: float) -> Sprite:
    parts = Parts()
    for number, (start, control, end, width) in enumerate(stems):
        start, control, end = (np.subtract(point, KNOT) for point in (start, control, end))
        t = np.linspace(0, 1, round(4 * detail * math.dist(start, end)))
        line = bezier(start, control, end, t)
        knots = np.exp(-((t - 0.60 - 0.06 * (number % 4)) / 0.02) ** 2)
        add_strip(parts, line, width * (1 - 0.2 * t) * (1 + 0.22 * knots), -0.2 * number, STEM_DARK, STEM_LIGHT,
                  0.30 * t, STEM_M, round(6 * width * detail))
        if stems is LOWER_STEMS:
            turn = np.linspace(0, TAU, 60)[:, None] * np.ones(12)
            disc = np.stack([np.cos(turn), 0.5 * np.sin(turn), 0 * turn], -1) * np.linspace(0, 0.8 * width, 12)[:, None]
            parts.add(disc + (*end, 1), tone(STEM_LIGHT) * 1.1, tone(RIM_WARM) * 0.1, STEM_M)
    return parts.sprite(detail, shadow=0.35)


def heat_color(heat) -> np.ndarray:
    heat = np.clip(heat, 0, 1.6)[..., None]
    return np.concatenate([1.05 * heat ** 0.9, 0.52 * heat ** 1.9, 0.20 * heat ** 3.6], -1).astype(np.float32)


class Scene:
    def __init__(self, width: int, height: int):
        self.width, self.height = width, height
        self.k = width / (FRAME_WIDTH * VIEW_WIDTH)
        self.shift = np.array([width / 2, height / 2], np.float32) - np.array(CAMERA_CENTER, np.float32) * self.k
        self.detail = self.k * SPRITE_DETAIL
        self.roses = [build_rose(spec, i, self.detail) for i, spec in enumerate(ROSES)]
        papers = (*PAPER_BACK, *PAPER_FRONT, PAPER_SKIRT)
        papers = [build_paper(spec, np.random.default_rng((SEED, 40, i)), self.detail) for i, spec in enumerate(papers)]
        self.back, self.front, self.skirt = papers[:len(PAPER_BACK)], papers[len(PAPER_BACK):-1], papers[-1]
        self.stems, self.lower_stems = (build_stems(stems, self.detail) for stems in (STEMS, LOWER_STEMS))
        self.leaves = [build_leaf(spec, self.detail) for spec in LEAVES]
        self.bow = build_bow(self.detail)
        x, y = self._world(0, self.width, 0, self.height)
        away = ((x - HALO_CENTER[0]) / HALO_SIZE[0]) ** 2 + ((y - HALO_CENTER[1]) / HALO_SIZE[1]) ** 2
        self.halo = np.exp(-away).ravel().astype(np.float32)[:, None] * tone(HALO_COLOR) * HALO_LIGHT

    def _world(self, left: int, right: int, top: int, bottom: int) -> tuple[np.ndarray, np.ndarray]:
        x = ((np.arange(left, right) + 0.5 - self.shift[0]) / self.k).astype(np.float32)[None]
        return x, ((np.arange(top, bottom) + 0.5 - self.shift[1]) / self.k).astype(np.float32)[:, None]

    def stamp(self, sprite: Sprite, place, angle: float = 0.0, sheen: float = SHEEN_PLACE,
              fade: float = 1.0, posed: bool = True) -> None:
        corners = np.array([[x, y] for x in (sprite.low[0], sprite.high[0]) for y in (sprite.low[1], sprite.high[1])])
        if posed:
            place = np.add(place, BOUQUET_SHIFT)
        c, s = math.cos(angle), math.sin(angle)
        turned = np.stack([c * corners[:, 0] - s * corners[:, 1], s * corners[:, 0] + c * corners[:, 1]], -1)
        origin = np.asarray(place, np.float32) * self.k + self.shift
        low = np.floor(origin + (turned.min(axis=0) - 1) * self.k).astype(np.int64)
        high = np.ceil(origin + (turned.max(axis=0) + 1) * self.k).astype(np.int64)
        left, top = max(0, low[0]), max(0, low[1])
        right, bottom = min(self.width, high[0]), min(self.height, high[1])
        if left >= right or top >= bottom:
            return
        x = ((np.arange(left, right) + 0.5 - origin[0]) / self.k).astype(np.float32)[None]
        y = ((np.arange(top, bottom) + 0.5 - origin[1]) / self.k).astype(np.float32)[:, None]
        sx, sy = c * x + s * y, -s * x + c * y
        sx, sy = (sx - sprite.low[0]) * sprite.detail - 0.5, (sy - sprite.low[1]) * sprite.detail - 0.5
        inside = np.flatnonzero((sx >= 0) & (sy >= 0) & (sx < sprite.width - 1) & (sy < sprite.height - 1))
        sx, sy = sx.ravel()[inside], sy.ravel()[inside]
        ix, iy = sx.astype(np.int64), sy.astype(np.int64)
        base = iy * sprite.width + ix
        image = sprite.image
        seen = sprite.seen.take(base)
        base, inside = base[seen], inside[seen]
        fx, fy = (sx - ix)[seen, None].astype(np.float32), (sy - iy)[seen, None].astype(np.float32)
        value = image.take(base, axis=0)
        value += (image.take(base + 1, axis=0) - value) * fx
        lower = image.take(base + sprite.width, axis=0)
        lower += (image.take(base + sprite.width + 1, axis=0) - lower) * fx
        lower -= value
        lower *= fy
        value += lower
        if fade != 1:
            value *= np.float32(fade)
        columns = right - left
        row, col = inside // columns + top, inside % columns + left
        target = row * self.width + col
        ripple = np.sin(sheen + (0.9 * col + 1.6 * row) / (self.k * 84.0)).astype(np.float32)
        shimmer = 1 + SHEEN_LIGHT * ripple
        result = self.image.take(target, axis=0)
        result *= 1 - value[:, 6:]
        result[:, :3] += value[:, :3]
        result[:, :3] += value[:, 3:6] * shimmer[:, None]
        result[:, 3] += value[:, 3:6].max(axis=1)
        result[:, 4] += value[:, 6]
        self.image[target] = result
        kind = sprite.kind[base + (fx[:, 0] > 0.5) + sprite.width * (fy[:, 0] > 0.5)]
        shown = (kind > 0) & (fade > 0.4)
        self.kind[target[shown]] = kind[shown]

    def _dots(self, places, radii, colors, floor: float = 0.16) -> None:
        places = np.asarray(places) * self.k + self.shift
        radii = np.maximum(0.72, np.asarray(radii) * self.k)
        colors = np.asarray(colors, np.float32)
        keep = (colors[:, 0] > 0.02) & (places > -4).all(axis=1) & (places < (self.width + 4, self.height + 4)).all(axis=1)
        places, radii, colors = places[keep], radii[keep], colors[keep]
        if not len(places):
            return
        reach = math.ceil(2.0 * radii.max())
        dy, dx = (side.ravel() for side in np.mgrid[-reach:reach + 1, -reach:reach + 1])
        base = np.floor(places).astype(np.int64)
        x, y = base[:, :1] + dx, base[:, 1:] + dy
        far = (x + 0.5 - places[:, :1]) ** 2 + (y + 0.5 - places[:, 1:]) ** 2
        share = np.exp(-far / radii[:, None] ** 2)
        inside = (x >= 0) & (y >= 0) & (x < self.width) & (y < self.height) & (share > 0.02)
        owner = np.broadcast_to(np.arange(len(places))[:, None], x.shape)[inside]
        target, share = (y * self.width + x)[inside], share[inside].astype(np.float32)
        light = share[:, None] * colors[owner]
        np.add.at(self.image, (target[:, None], np.arange(3)[None]), light)
        self.kind[target[light[:, 0] > floor]] = SPARK_M

    def _star(self, place, size: float, light: float, thin: float = STAR_THIN) -> None:
        x, y = np.asarray(place) * self.k + self.shift
        arm = size * self.k * (0.50 + 0.50 * min(light, 1.2))
        reach = math.ceil(1.5 * arm)
        left, right = max(0, int(x) - reach), min(self.width, int(x) + reach + 1)
        top, bottom = max(0, int(y) - reach), min(self.height, int(y) + reach + 1)
        if left >= right or top >= bottom or light < 0.03:
            return
        dx = np.abs(np.arange(left, right) + 0.5 - x)[None]
        dy = np.abs(np.arange(top, bottom) + 0.5 - y)[:, None]
        thick = max(0.6, thin * self.k)
        cross = np.exp(-(dy / (thick * np.maximum(0.45, 1.5 - dx / arm))) ** 2 - (dx / (0.60 * arm)) ** 2)
        cross = cross + np.exp(-(dx / (thick * np.maximum(0.45, 1.5 - dy / arm))) ** 2 - (dy / (0.72 * arm)) ** 2)
        far = dx ** 2 + dy ** 2
        core = 0.9 * np.exp(-far / (0.11 * arm + 1.2) ** 2)
        halo = (0.20 * light * np.exp(-far / (0.32 * arm) ** 2)).ravel().astype(np.float32)
        target = (np.arange(top, bottom)[:, None] * self.width + np.arange(left, right)).ravel()
        glow = (light * (cross + core)).ravel().astype(np.float32)
        self.image[target, :3] += glow[:, None] * tone(STAR_COLOR) + halo[:, None] * tone(STAR_WARM)
        self.kind[target[glow > 0.22]] = SPARK_M

    def render(self) -> tuple[np.ndarray, np.ndarray]:
        self._bouquet()
        self._firelight()
        self._flash()
        self._backdrop(np.random.default_rng((SEED, 52)))
        for x, y, size, light in SPARKLES:
            self._star((x, y), size, light)
        for petal in PETALS:
            self._petal(*petal)
        self._embers(np.random.default_rng((SEED, 53)), FRONT_EMBERS)
        shape = (self.height, self.width)
        return self.image[:, :3].reshape(*shape, 3), self.kind.reshape(shape)

    def _bouquet(self) -> None:
        self.image = np.zeros((self.width * self.height, 5), np.float32)
        self.kind = np.zeros(self.width * self.height, np.uint8)
        self.stamp(self.lower_stems, KNOT)
        for paper, angle in zip(self.back, BACK_ANGLES):
            self.stamp(paper, KNOT, angle)
        self.stamp(self.stems, KNOT)
        for leaf, spec, angle in zip(self.leaves, LEAVES, LEAF_ANGLES):
            self.stamp(leaf, spec[0], angle)
        for i, (rose, spec) in enumerate(zip(self.roses, ROSES)):
            lift = 0.42 * spec[2] * unit((spec[3], spec[4], 1.0))[:2]
            self.stamp(rose, np.subtract(spec[:2], lift), sheen=SHEEN_PLACE - 1.9 * i)
        for i, (paper, angle) in enumerate(zip(self.front, FRONT_ANGLES)):
            self.stamp(paper, KNOT, angle, sheen=SHEEN_PLACE - i)
        self.stamp(self.skirt, KNOT, SKIRT_ANGLE)
        for tail in TAILS:
            self._tail(tail)
        self.stamp(self.bow, KNOT, BOW_ANGLE)

    def _tail(self, spec) -> None:
        points, width, offset = spec
        length = float(np.linalg.norm(np.diff(points, axis=0), axis=1).sum())
        s = np.linspace(0, 1, max(8, round(2.9 * self.k * length)), dtype=np.float32)
        spine = curve(points, s)
        side = sideways(spine)
        twist = RIBBON_TWIST * np.sin(TAU * 1.15 * s + offset + 0.55 * np.sin(4 * s - 1.43))
        size = width * (0.55 + 0.45 * smoothstep(0.0, 0.30, s)) * (0.92 + 0.25 * s)
        v = np.linspace(-1, 1, max(10, round(5.8 * self.k * width)), dtype=np.float32)
        flat = spine[:, None] + side[:, None] * ((size * np.cos(twist))[:, None] * v)[..., None]
        depth = (size * np.sin(twist))[:, None] * v
        sun = unit(LIGHT)
        toward = np.cos(twist) * sun[2] - np.sin(twist) * (side @ sun[:2])
        shade = np.clip(0.30 + 0.78 * smoothstep(-0.10, 0.85, toward), 0, 1)[:, None] + 0.06 * v * np.sin(6 * s + offset)[:, None]
        silk = 0.5 + 0.5 * np.sin(TAU * 1.1 * v[None] + 7 * s[:, None] + 3.43 + offset)
        edge = np.broadcast_to(smoothstep(0.80, 0.94, np.abs(v)), silk.shape)
        parts = Parts()
        satin(parts, flat, depth, np.clip(shade, 0, 1.1), silk, edge, s[:, None] < 0.995 - RIBBON_FORK * (1 - np.abs(v)))
        self.stamp(parts.sprite(self.k, shadow=0.35), KNOT)

    def _firelight(self) -> None:
        step = 4
        x, y = self._world(0, self.width, 0, self.height)
        x, y = x[:, ::step], y[::step]
        along = y / FIRE_WIDTH + 0.6 * np.sin(x / 130 + 4.57)
        wave = 0.5 * np.sin(along + 2.86) + 0.3 * np.sin(1.7 * along + 4.00 + x / 210) + 0.2 * np.sin(2.9 * along + 3.43 - x / 160)
        near = np.exp(-((y - HALO_CENTER[1]) / 420) ** 2)
        flame = (FIRE_FLICKER * wave * (0.45 + 0.55 * near))[..., None]
        tint = (1 + flame * np.array([1.0, 1.15, 1.3], np.float32)).reshape(-1, 3).astype(np.float32)
        lit = np.flatnonzero(self.kind)
        self.image[lit, :3] *= tint[lit // self.width // step * along.shape[1] + lit % self.width // step]

    def _flash(self) -> None:
        x, y = self._world(0, self.width, 0, self.height)
        lit = np.flatnonzero(self.kind)
        for (left, top), light in FLASHES:
            near = np.exp(-((x - left) ** 2 + (y - top) ** 2) / FLASH_REACH ** 2).ravel()
            part, near = self.image[lit], (light * near[lit])[:, None]
            glow = FLASH_LIGHT * part[:, :3] + FLASH_RIM * np.clip(part[:, 3:4], 0, 1) * (0.2 + 0.8 * part[:, :3].max(axis=1, keepdims=True))
            self.image[lit, :3] = part[:, :3] + near * glow * tone(FLASH_COLOR)

    def _backdrop(self, rng: np.random.Generator) -> None:
        front, kinds = self.image, self.kind
        self.image, self.kind = np.zeros_like(front), np.zeros_like(kinds)
        self.image[:, :3] = self.halo
        places = np.array(HALO_CENTER) + rng.normal(0, 1, (DUST, 2)) * (190, 125) - (0, 70)
        heat = rng.uniform(0.7, 1.5, DUST) * (0.25 + 0.75 * (0.5 + 0.5 * np.sin(rng.uniform(0, TAU, DUST))) ** 2)
        self._dots(places, rng.uniform(*DUST_SIZE, DUST), heat_color(heat))
        self._embers(rng, EMBERS - FRONT_EMBERS)
        self._firework(np.random.default_rng((SEED, 55)))
        self.image[:, :3] *= 1 - front[:, 4:]
        self.image += front
        self.kind = np.where(front[:, 4] > 0.5, kinds, np.maximum(self.kind, kinds))

    def _firework(self, rng: np.random.Generator) -> None:
        rng.bit_generator.advance(4160)  # kıvılcımların dizilişi
        turn, height = rng.uniform(0, TAU, SPARKS), rng.uniform(-1, 1, SPARKS)
        flat = np.sqrt(1 - height ** 2)
        way = FIREWORK_REACH * rng.uniform(0.72, 1.0, SPARKS) * np.stack([flat * np.cos(turn), flat * np.sin(turn)])
        lag = np.linspace(0, 1, len(SPARK_SPREAD))[:, None]
        spread, drop = np.array(SPARK_SPREAD)[:, None], np.array(SPARK_DROP)[:, None]
        burnt = 1.15 / rng.uniform(2.0, 3.5, SPARKS)
        x = FIREWORK_CENTER[0] + way[0] * spread
        y = FIREWORK_CENTER[1] + way[1] * spread + rng.uniform(0.75, 1.25, SPARKS) * drop
        size = rng.uniform(*SPARK_SIZE, SPARKS) * (1 - 0.45 * lag)
        heat = rng.uniform(*SPARK_HEAT, SPARKS) * (1 - burnt) ** 0.6 * (1 - 0.90 * lag)
        heat = heat * (1 - 0.55 * smoothstep(0.35, 0.8, burnt) * (0.5 + 0.5 * np.sin(rng.uniform(0, TAU, SPARKS) + 2.47)))
        gold = mix(tone(GOLD_DEEP), tone(GOLD_PALE), smoothstep(0.4, 1.2, heat.ravel())) * heat.ravel()[:, None]
        self._dots(np.stack([x.ravel(), y.ravel()], -1), size.ravel(), gold)

    def _embers(self, rng: np.random.Generator, count: int) -> None:
        home = np.array(ROSES)[rng.integers(0, len(ROSES), count), :3]
        angle, far = rng.uniform(0, TAU, count), np.sqrt(rng.random(count)) * home[:, 2]
        share = np.linspace(0, 1, EMBER_TAIL)[:, None]
        height = rng.random(count)
        trail = np.maximum(height - 0.025 * share, 0)
        bend, wave = rng.uniform(*EMBER_CURL, count), rng.uniform(0, TAU, count)
        x = home[:, 0] + far * np.cos(angle) + rng.normal(0, 70, count) * trail + bend * (np.sin(5.65 * trail + wave) - np.sin(wave))
        y = home[:, 1] + far * np.sin(angle) - rng.uniform(*EMBER_LIFT, count) * (0.45 * trail + 0.55 * trail ** 1.6)
        heat = rng.uniform(*EMBER_HEAT, count) * rng.uniform(0.5, 1.0, count) * (1 - height) ** 0.8 * (1 - 0.75 * share)
        size = EMBER_SIZE[0] + (EMBER_SIZE[1] - EMBER_SIZE[0]) * rng.random(count) ** 2.4
        size = size * (1 - 0.5 * share) * (1 - 0.35 * height)
        self._dots(np.stack([x.ravel(), y.ravel()], -1), size.ravel(), heat_color(heat.ravel()))

    def _petal(self, spot, size: float, light: float, fade: float, tilt, wave, palette: int) -> None:
        place, reach = np.asarray(spot) * self.k + self.shift, 1.2 * size * self.k
        if np.any(place < -reach) or np.any(place > np.array([self.width, self.height]) + reach):
            return
        count = max(16, round(3.4 * size * self.k))
        u, v = np.meshgrid(np.linspace(0.02, 1, count, dtype=np.float32), np.linspace(-1, 1, count, dtype=np.float32), indexing="ij")
        wide = 0.62 * u ** 0.62 * np.sqrt(np.clip(1.01 - u ** 5, 0, 1)) * PETAL_SLIM
        ripple = np.sin(5 * v + wave[0]) + 0.6 * np.sin(11 * v + wave[1])
        local = np.stack([u * (1 - 0.08 * v ** 2) + 0.018 * ripple * u ** 6 - 0.55, v * wide,
                          0.42 * u ** 1.8 + 0.26 * v ** 2 * u + 0.02 * ripple * u ** 3 - 0.15], -1)
        place = local @ facing(*tilt) * np.float32(size)
        level = light * (0.40 + 0.72 * np.clip(surface_normals(place) @ unit(LIGHT), 0, 1)) + 0.12 * u
        edge = np.maximum(smoothstep(0.93, 0.985, u), smoothstep(0.91, 0.98, np.abs(v)) * smoothstep(0.2, 0.5, u))
        color = rose_color(u, v, level, 0.30 * smoothstep(0.45, 0.0, u), palette)
        shine = tone(ROSE_COLORS[palette][4]) * (light * (0.14 * u ** 2 + 0.50 * edge))[..., None]
        parts = Parts()
        parts.add(place, color, shine, PETAL_M)
        self.stamp(parts.sprite(self.k), spot, fade=fade, posed=False)


def load_font(size: int, bold: bool = False) -> pygame.font.Font:
    return pygame.font.Font(pygame.font.match_font(FONT_NAMES, bold=bold), size)


class Painter:
    def __init__(self, width: int, height: int):
        self.size = (width, height)
        self.k = width / WIDTH
        self.canvas = pygame.Surface(self.size, 0, 32)
        size = max(5, round(CHAR_SIZE * self.k))
        font = load_font(size, BOLD)
        self.cell_w = font.size("0")[0]
        self.cell_h = max(1, round(size * LINE_HEIGHT))
        self.cols, self.rows = width // self.cell_w, height // self.cell_h
        self.grid_size = (self.cols * self.cell_w, self.rows * self.cell_h)
        self.hud_font = load_font(max(11, round(HUD_SIZE * self.k)))
        self.sample = (self.cols * CELL_SAMPLES[0], self.rows * CELL_SAMPLES[1])
        self.scene = Scene(self.sample[0], round(self.sample[0] * self.grid_size[1] / self.grid_size[0]))
        self._build_atlas(font)
        self._build_letters()
        self._build_bloom()

    def _build_atlas(self, font: pygame.font.Font) -> None:
        self.chars = sorted(set(" " + "".join(WORDS.values()) + PAPER_STROKES + EDGE_CHARS))
        self.blank = self.chars.index(" ")
        self.atlas = np.zeros((len(self.chars), self.cell_w, self.cell_h), np.uint32)
        shapes = np.zeros((len(self.chars), CELL_SAMPLES[0] * CELL_SAMPLES[1]), np.float32)
        for i, char in enumerate(self.chars):
            cell = pygame.Surface((self.cell_w, self.cell_h), 0, 32)
            glyph = font.render(char, True, (255, 255, 255))
            cell.blit(glyph, (0, (self.cell_h - glyph.get_height()) // 2))
            self.atlas[i] = pygame.surfarray.array3d(cell)[:, :, 0].astype(np.uint32) * 0x010101
            small = pygame.transform.smoothscale(cell, CELL_SAMPLES)
            shapes[i] = pygame.surfarray.array3d(small)[:, :, 0].T.ravel() / 255.0
        self.edge_codes = np.array([self.chars.index(char) for char in dict.fromkeys(EDGE_CHARS)])
        shapes = shapes[self.edge_codes]
        shapes = shapes - shapes.mean(axis=1, keepdims=True)
        self.edge_shapes = (shapes / np.maximum(np.linalg.norm(shapes, axis=1, keepdims=True), 1e-6)).T

    def _build_letters(self) -> None:
        row, col = np.mgrid[0:self.rows, 0:self.cols]
        self.letters = np.full((SPARK_M + 1, self.rows, self.cols), self.blank, np.int64)
        for kind, word in WORDS.items():
            codes = np.array([self.chars.index(char) for char in word])
            self.letters[kind] = codes[(col + 5 * row) % len(word)]
        x = (col + 0.5) * self.scene.width / self.cols / self.scene.k - self.scene.shift[0] / self.scene.k - KNOT[0]
        y = (row + 0.5) * self.scene.height / self.rows / self.scene.k - self.scene.shift[1] / self.scene.k - KNOT[1] - 6
        slope = x / np.where(np.abs(y) < 1, 1, y)
        strokes = np.array([self.chars.index(char) for char in PAPER_STROKES])
        self.letters[PAPER_M] = strokes[np.where(slope > 0.35, 0, np.where(slope < -0.35, 2, 1))]

    def _build_bloom(self) -> None:
        self.shrink = max(1, round(BLOOM_SCALE * self.scene.width / WIDTH))
        self.small = tuple(math.ceil(side / self.shrink) for side in (self.scene.height, self.scene.width))
        self.lerp = []
        for full, small in zip((self.scene.height, self.scene.width), self.small):
            place = np.clip((np.arange(full) + 0.5) / self.shrink - 0.5, 0, small - 1)
            low = np.minimum(place.astype(np.int64), small - 2)
            self.lerp.append((low, (place - low).astype(np.float32)))

    def _bloom(self, image: np.ndarray) -> np.ndarray:
        rows, cols = self.small
        padded = np.zeros((rows * self.shrink, cols * self.shrink, 3), np.float32)
        padded[:image.shape[0], :image.shape[1]] = np.minimum(image, BLOOM_CEILING)
        small = padded.reshape(rows, self.shrink, cols, self.shrink, 3).mean(axis=(1, 3))
        peak = small.max(axis=2, keepdims=True)
        bright = small * np.clip((peak - BLOOM_THRESHOLD) / (1 - BLOOM_THRESHOLD), 0, 1)
        glow = sum(gain * soft_blur(bright, max(1, round(radius * self.scene.width / WIDTH * BLOOM_SCALE / self.shrink))) for radius, gain in zip(BLOOM_RADII, BLOOM_GAINS))
        glow = np.maximum(glow * np.array(BLOOM_TINT, np.float32) * GLOW_INTENSITY - 0.003, 0)
        (low, part), (left, share) = self.lerp
        glow = glow[low] * (1 - part)[:, None, None] + glow[low + 1] * part[:, None, None]
        return glow[:, left] * (1 - share)[None, :, None] + glow[:, left + 1] * share[None, :, None]

    def _cells(self, image: np.ndarray, kind: np.ndarray):
        across, down = CELL_SAMPLES
        if image.shape[:2] != self.sample[::-1]:
            surface = pygame.surfarray.make_surface((np.clip(image, 0, 1) * 255).astype(np.uint8).transpose(1, 0, 2))
            surface = pygame.transform.smoothscale(surface, self.sample)
            image = pygame.surfarray.array3d(surface).transpose(1, 0, 2).astype(np.float32) / 255.0
        blocks = image.reshape(self.rows, down, self.cols, across, 3).transpose(0, 2, 1, 3, 4)
        row = ((np.arange(self.sample[1]) + 0.5) * kind.shape[0] / self.sample[1]).astype(np.int64)
        col = ((np.arange(self.sample[0]) + 0.5) * kind.shape[1] / self.sample[0]).astype(np.int64)
        kind = kind[row[:, None], col].reshape(self.rows, down, self.cols, across).max(axis=(1, 3))
        return blocks.reshape(self.rows, self.cols, down * across, 3), kind

    def _characters(self, blocks: np.ndarray, kind: np.ndarray):
        color = blocks.mean(axis=2)
        char = np.take_along_axis(self.letters, kind[None].astype(np.int64), axis=0)[0]
        char[color.max(axis=2) < DARKEST_LETTER] = self.blank
        level = np.maximum(color @ LUMA, 1e-4)
        around = box_blur(box_blur(level, 1, 0), 1, 1)
        color = color * np.clip(1 + SHARPNESS * (1 - around / level), 0.65, 1.5)[..., None]
        front = self._expose(color)
        back = front * CELL_FILL
        light = blocks @ LUMA
        low, high = light.min(axis=2), light.max(axis=2)
        edge = np.flatnonzero(((high - low) > np.maximum(EDGE_CONTRAST, EDGE_SHARE * high)).ravel())
        block, light = blocks.reshape(-1, *blocks.shape[2:])[edge], light.reshape(-1, light.shape[2])[edge]
        low, high = low.ravel()[edge, None], high.ravel()[edge, None]
        share = (light - low) / (high - low)
        match = (share - share.mean(axis=1, keepdims=True)) @ self.edge_shapes
        star = kind.ravel()[edge] == SPARK_M
        char.reshape(-1)[edge] = np.where(star, char.ravel()[edge], self.edge_codes[np.argmax(match, axis=1)])
        bright = (block * (share ** 2)[..., None]).sum(axis=1) / (share ** 2).sum(axis=1, keepdims=True)
        dark = (block * ((1 - share) ** 2)[..., None]).sum(axis=1) / ((1 - share) ** 2).sum(axis=1, keepdims=True)
        front.reshape(-1, 3)[edge] = self._expose(bright * EDGE_LIGHT)
        back.reshape(-1, 3)[edge] = self._expose(dark + (block.mean(axis=1) - dark) * EDGE_FILL) * CELL_FILL
        return char, front, back

    @staticmethod
    def _expose(color: np.ndarray) -> np.ndarray:
        color = color * BRIGHTNESS
        peak = np.maximum(color.max(axis=-1, keepdims=True), 1e-6)
        shown = np.where(peak > 0.75, 1 - 0.25 * np.exp(-(np.maximum(peak, 0.75) - 0.75) / 0.25), peak)
        soft = np.where(color > 0.75, 1 - 0.25 * np.exp(-(np.maximum(color, 0.75) - 0.75) / 0.25), color)
        return 0.5 * (color * (shown / peak) + soft)

    def _layer(self, color: np.ndarray) -> pygame.Surface:
        pixels = (np.clip(color, 0, 1) * 255 + 0.5).astype(np.uint8).transpose(1, 0, 2)
        return pygame.transform.scale(pygame.surfarray.make_surface(pixels), self.grid_size).convert(self.canvas)

    def draw(self) -> pygame.Surface:
        image, kind = self.scene.render()
        glow = self._bloom(image)
        char, front, back = self._characters(*self._cells(image + GLOW_TINT * glow, kind))
        ink = self.atlas[char.T].transpose(0, 2, 1, 3).reshape(self.grid_size)
        mask = pygame.Surface(self.grid_size, 0, 32)
        pygame.surfarray.blit_array(mask, ink)
        letters = self._layer(front)
        letters.blit(mask, (0, 0), special_flags=pygame.BLEND_RGB_MULT)
        pygame.surfarray.blit_array(mask, 0xFFFFFF - ink)
        ground = self._layer(back)
        ground.blit(mask, (0, 0), special_flags=pygame.BLEND_RGB_MULT)
        letters.blit(ground, (0, 0), special_flags=pygame.BLEND_RGB_ADD)
        light = pygame.surfarray.make_surface((np.clip(glow, 0, 1) * 255 + 0.5).astype(np.uint8).transpose(1, 0, 2))
        self.canvas.fill(BACKGROUND)
        self.canvas.blit(pygame.transform.smoothscale(light, self.grid_size), (0, 0))
        self.canvas.blit(letters, (0, 0), special_flags=pygame.BLEND_RGB_MAX)
        self._glyph_export = {"kind": "standard", "chars": self.chars, "char": char, "front": front, "back": back,
                              "glow": glow, "cell_w": self.cell_w, "cell_h": self.cell_h, "cols": self.cols,
                              "rows": self.rows, "grid_size": self.grid_size, "background": BACKGROUND}
        # HUD removed for the web build: self._draw_hud(int((char != self.blank).sum()))
        return self.canvas

    def _draw_hud(self, letters: int) -> None:
        font, margin = self.hud_font, round(HUD_MARGIN * self.k)
        line = round(font.get_linesize() * 1.25)
        lines = ((USERNAME, HUD_COLOR),
                 (f"bloom 100%   embers {EMBERS + SPARKS}", HUD_DIM),
                 (f"letters {letters:,}", HUD_DIM))
        top = self.size[1] - margin - line * len(lines)
        for i, (text, color) in enumerate(lines):
            self.canvas.blit(font.render(text, True, color), (margin, top + i * line))


def show(image: pygame.Surface) -> None:
    desk_w, desk_h = pygame.display.get_desktop_sizes()[0]
    fit = min(1.0, desk_w * 0.95 / image.get_width(), desk_h * 0.88 / image.get_height())
    size = (round(image.get_width() * fit), round(image.get_height() * fit))
    window = pygame.display.set_mode(size)
    window.blit(pygame.transform.smoothscale(image, size), (0, 0))
    pygame.display.flip()
    while True:
        event = pygame.event.wait()
        if event.type == pygame.QUIT or (event.type == pygame.KEYDOWN and event.key == pygame.K_ESCAPE):
            return


def main() -> None:
    os.environ.setdefault("SDL_WINDOWS_DPI_AWARENESS", "permonitorv2")
    pygame.init()
    try:
        pygame.display.set_mode((1, 1), pygame.HIDDEN)
        print("Görsel çiziliyor...")
        image = Painter(WIDTH, HEIGHT).draw()
        path = Path(__file__).with_suffix(".png")
        pygame.image.save(image, str(path))
        print(f"Kaydedildi: {path}")
        pygame.display.set_caption(f"{path.name} - kapatmak için Esc")
        show(image)
    finally:
        pygame.quit()


if __name__ == "__main__":
    main()
