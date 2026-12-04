"""Paints the background images (public/img/bg/*.webp): nebula skies, planet landscapes and
seamless ground textures for the planet games. Run: python3 tools/art/backgrounds.py [names...]"""
import math
import os
import sys

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

sys.path.insert(0, os.path.dirname(__file__))
from noise import fbm3, hexrgb, ramp, ridged3, smoothstep  # noqa: E402

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(ROOT, 'public', 'img', 'bg')


def save(name, rgb, q=80):
    os.makedirs(OUT, exist_ok=True)
    im = Image.fromarray((np.clip(rgb, 0, 1) * 255 + 0.5).astype(np.uint8), 'RGB')
    path = os.path.join(OUT, f'{name}.webp')
    im.save(path, 'WEBP', quality=q, method=6)
    print(f'{name}: {im.size} {os.path.getsize(path) // 1024} KB')


def coords(W, H):
    x = np.linspace(0, W / H, W, dtype=np.float32)
    y = np.linspace(0, 1, H, dtype=np.float32)
    return np.meshgrid(x, y)


def tile_x(X, W, H, scale):
    """3D coords that wrap seamlessly left-right (sampling noise on a cylinder)."""
    a = X / (W / H) * 2 * math.pi
    r = scale * (W / H) / (2 * math.pi)
    return np.cos(a) * r, np.sin(a) * r


def tiled(fn, W, H):
    """Makes any noise function fn(x, y) seamless in both directions by blending four shifted copies."""
    X, Y = coords(W, H)
    a = W / H
    u = X / a
    v = Y
    f00 = fn(X, Y)
    f10 = fn(X - a, Y)
    f01 = fn(X, Y - 1)
    f11 = fn(X - a, Y - 1)
    out = f00 * (1 - u) * (1 - v) + f10 * u * (1 - v) + f01 * (1 - u) * v + f11 * u * v
    w = np.sqrt(((1 - u) * (1 - v)) ** 2 + (u * (1 - v)) ** 2 + ((1 - u) * v) ** 2 + (u * v) ** 2)
    return out / w


def tile_y(Y, scale):
    a = Y * 2 * math.pi
    r = scale / (2 * math.pi)
    return np.cos(a) * r, np.sin(a) * r


def add_stars(img, n, seed, big=0.006, tint=True, region=None):
    H, W, _ = img.shape
    rng = np.random.default_rng(seed)
    layer = np.zeros((H, W), dtype=np.float32)
    col = np.zeros((H, W, 3), dtype=np.float32)
    ys = rng.integers(0, H, n)
    xs = rng.integers(0, W, n)
    br = rng.random(n) ** 3
    palette = [hexrgb('#ffffff'), hexrgb('#cfe0ff'), hexrgb('#fff1d1'), hexrgb('#bcd2ff')]
    for i in range(n):
        if region is not None and not region(xs[i] / W, ys[i] / H):
            continue
        layer[ys[i], xs[i]] += 0.35 + br[i] * 1.6
        col[ys[i], xs[i]] = palette[rng.integers(0, 4)] if tint else palette[0]
    glow = gaussian_filter(layer, 0.7) * 2.2 + gaussian_filter(layer, 2.5) * 1.2
    cglow = np.stack([gaussian_filter(col[..., c] * layer, 1.2) for c in range(3)], -1)
    cl = cglow / np.clip(gaussian_filter(layer, 1.2)[..., None], 1e-4, None)
    cl = np.where(gaussian_filter(layer, 1.2)[..., None] > 1e-4, cl, 1)
    img = img + cl * np.clip(glow, 0, 1.5)[..., None]
    # A few bright stars with soft cross spikes.
    nb = int(n * big)
    for i in range(nb):
        cx, cy = rng.integers(20, W - 20), rng.integers(20, H - 20)
        if region is not None and not region(cx / W, cy / H):
            continue
        s = 6 + rng.random() * 14
        yy, xx = np.ogrid[-cy:H - cy, -cx:W - cx]
        d = np.sqrt(xx * xx + yy * yy)
        g = np.exp(-d / (s * 0.3)) * 0.8 + np.exp(-d / (s * 1.4)) * 0.12 + np.exp(-(np.abs(xx) / 1.0)) * np.exp(-np.abs(yy) / (s * 1.6)) * 0.28 \
            + np.exp(-(np.abs(yy) / 1.0)) * np.exp(-np.abs(xx) / (s * 1.6)) * 0.28
        c = palette[rng.integers(0, 4)]
        img = img + c * g[..., None]
    return img


def nebula(W, H, stops, seed, density=0.9, dust=0.5, stars=2600):
    X, Y = coords(W, H)
    q = fbm3(X * 2.2, Y * 2.2, np.float32(seed), 4, seed=seed)
    d = fbm3(X * 1.6 + q * 1.4, Y * 1.6 - q, np.float32(seed + 3), 6, seed=seed + 1)
    t = np.clip(d * 1.45 + 0.52, 0, 1)
    img = ramp(stops, t)
    neb = smoothstep(0.35, 0.95, t) * density
    lanes = smoothstep(0.1, 0.5, fbm3(X * 3 + 4, Y * 3, np.float32(seed + 9), 5, seed=seed + 2)) * dust
    img = img * (1 - lanes[..., None] * 0.55 * neb[..., None])
    vign = 1 - 0.45 * (((X / (W / H) - 0.5) * 1.6) ** 2 + ((Y - 0.5) * 1.8) ** 2)
    img = img * np.clip(vign, 0.35, 1)[..., None]
    return add_stars(img, stars, seed + 5)


SPACE = {
    'space-deep': ([(0, '#04061a'), (0.45, '#0b1040'), (0.62, '#2a1d6e'), (0.78, '#6a2c8f'), (0.9, '#c04a8f'), (1, '#ff9ab8')], 11),
    'space-warm': ([(0, '#0d0510'), (0.45, '#2a0b24'), (0.62, '#6b1d2e'), (0.78, '#c2452a'), (0.9, '#ff8a3a'), (1, '#ffd38a')], 21),
    'space-cold': ([(0, '#020a16'), (0.45, '#06203f'), (0.62, '#0d4a6e'), (0.78, '#177f93'), (0.9, '#4fd0c9'), (1, '#c8fff2')], 31),
    'space-violet': ([(0, '#05040f'), (0.5, '#120c2c'), (0.66, '#2b1a55'), (0.82, '#5a3a8a'), (0.94, '#9b7ad0'), (1, '#e0d0ff')], 41),
}


def space(name):
    stops, seed = SPACE[name]
    save(name, nebula(1600, 1200, stops, seed), q=78)


def base_dusk():
    """Earth launch base at dusk: glowing sky, layered hills, the launch field."""
    W, H = 1600, 1200
    X, Y = coords(W, H)
    sky = ramp([(0, '#0f1a4a'), (0.3, '#2a3a8c'), (0.52, '#7a5cc0'), (0.66, '#f08aa0'), (0.76, '#ffc38a')], Y)
    sx, sy = 0.62 * W / H, 0.7
    d = np.sqrt((X - sx) ** 2 + (Y - sy) ** 2)
    sky = sky + hexrgb('#ffd9a0') * (np.exp(-d / 0.12) * 0.9 + np.exp(-d / 0.35) * 0.35)[..., None]
    cl = fbm3(X * 3, Y * 10, np.float32(2), 5, seed=3)
    clouds = smoothstep(0.1, 0.4, cl) * smoothstep(0.2, 0.45, Y) * smoothstep(0.72, 0.5, Y)
    sky = sky * (1 - clouds[..., None] * 0.3) + ramp([(0, '#ffb3c1'), (1, '#ffe0b0')], np.clip(Y * 1.3, 0, 1)) * (clouds[..., None] * 0.35)
    img = add_stars(sky, 900, 7, big=0.01, region=lambda u, v: v < 0.4)
    layers = [
        (0.72, 0.06, 2.0, '#6c5aa8', '#8a76c0', 11),
        (0.77, 0.05, 3.0, '#4c3f8a', '#5e4f9e', 12),
        (0.83, 0.035, 4.0, '#2f6b5a', '#3f8a6a', 13),
        (0.9, 0.025, 5.0, '#24573f', '#2f7050', 14),
    ]
    xs = X[0]
    for base, amp, freq, c1, c2, seed in layers:
        h = base - (fbm3(xs * freq, np.zeros_like(xs), np.full_like(xs, seed), 4, seed=seed) * 0.5 + 0.5) * amp * 2
        mask = smoothstep(-0.002, 0.002, Y - h[None, :])
        col = ramp([(0, c1), (1, c2)], np.clip((Y - h[None, :]) * 6, 0, 1))
        rim = np.exp(-np.clip(Y - h[None, :], 0, None) / 0.006)[..., None] * hexrgb('#ffd2a8') * 0.35
        img = img * (1 - mask[..., None]) + (col + rim) * mask[..., None]
    pad = np.exp(-(((X - 0.5 * W / H) / 0.5) ** 2) - ((Y - 0.97) / 0.03) ** 2) * 0.25
    img = img + hexrgb('#ffe9c4') * pad[..., None]
    save('base-dusk', img, q=82)


def sky_tall():
    """Ground to space, bottom to top, for the Earth launch. 1 px of height = altitude."""
    W, H = 800, 3200
    X, Y = coords(W, H)
    t = 1 - Y
    img = ramp([(0, '#bfe6ff'), (0.18, '#7cc4ff'), (0.4, '#3d8ae6'), (0.6, '#1d3f9e'), (0.75, '#0c1a52'), (0.88, '#050a26'), (1, '#02040f')], t)
    for band, seed, a in [(0.08, 1, 0.95), (0.22, 2, 0.8), (0.36, 3, 0.55)]:
        c = fbm3(X * 4, Y * 18, np.float32(seed), 5, seed=seed)
        m = smoothstep(0.05, 0.4, c) * np.exp(-((t - band) / 0.045) ** 2) * a
        img = img * (1 - m[..., None]) + hexrgb('#ffffff') * m[..., None]
    img = add_stars(img, 2600, 9, big=0.01, region=lambda u, v: v < 0.32 + 0.1 * u * 0)
    fade = smoothstep(0.62, 0.78, t)
    img = img * (0.25 + 0.75 * (1 - fade * 0))[..., None]
    save('sky-tall', img, q=80)


def ground_tile(name, stops, seed, craters=40, size=1024, ripples=0.0, rock_tint=None, q=78):
    """Seamless top-down ground (tiles both ways) with bumpy shading and craters."""
    W = H = size
    X, Y = coords(W, H)
    n1 = tiled(lambda x, y: fbm3(x * 4, y * 4, np.float32(seed), 6, seed=seed), W, H)
    n2 = tiled(lambda x, y: fbm3(x * 9, y * 9, np.float32(seed + 1), 4, seed=seed + 1), W, H)
    h = n1 + n2 * 0.4
    if ripples:
        h = h + np.sin((X * 2 * math.pi * 9 + n1 * 8)) * ripples
    rng = np.random.default_rng(seed)
    for _ in range(craters):
        px, py = rng.random() * W, rng.random() * H
        r = (8 + rng.random() ** 2.5 * 70)
        for ox in (-W, 0, W):
            for oy in (-H, 0, H):
                dx = (X * H - (px + ox))
                dy = (Y * H - (py + oy))
                d = np.sqrt(dx * dx + dy * dy) / r
                if d.min() > 1.6:
                    continue
                h = h + np.where(d < 1, (d * d - 1) * 0.35, 0) * (r / 70) + np.exp(-((d - 1) / 0.18) ** 2) * 0.2 * (r / 70)
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / 2
    gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / 2
    shade = np.clip(0.75 + (-gx * 0.7 + -gy * 0.7) * 60, 0.35, 1.35)
    col = ramp(stops, np.clip(n1 * 1.3 + 0.5, 0, 1))
    img = col * shade[..., None]
    if rock_tint:
        rocks = smoothstep(0.32, 0.4, tiled(lambda x, y: fbm3(x * 10, y * 10, np.float32(seed + 7), 3, seed=seed + 7), W, H))
        img = img * (1 - rocks[..., None] * 0.35) + hexrgb(rock_tint) * rocks[..., None] * 0.35
    save(name, img, q=q)


def bands_tile():
    """Jupiter cloud bands seen from above, seamless left-right."""
    W, H = 1600, 1000
    X, Y = coords(W, H)
    cx, cz = tile_x(X, W, H, 3)
    w = fbm3(cx * 1.2, Y * 6, cz * 1.2, 5, seed=3)
    w2 = fbm3(cx * 4 + w, Y * 20, cz * 4, 4, seed=4)
    t = Y + w * 0.06 + w2 * 0.02
    img = ramp([(0, '#f3e4c8'), (0.1, '#d9a36e'), (0.2, '#f6ead6'), (0.32, '#b8754a'), (0.42, '#efd8b4'),
                (0.55, '#c98a5a'), (0.66, '#f5e7cf'), (0.78, '#a8643f'), (0.88, '#ebd1aa'), (1, '#f3e4c8')], t)
    sw = ridged3(cx * 3, Y * 14, cz * 3, 3, seed=5)
    img = img * (0.9 + 0.12 * sw[..., None])
    save('jupiter-bands', img, q=80)


def rings_tile():
    """Saturn's ring plane for the runner: icy grains with bands, seamless top-bottom."""
    W, H = 512, 1024
    X, Y = coords(W, H)
    cy, cw = tile_y(Y, 6)
    band = 0.5 + 0.5 * np.sin(X * 40 + fbm3(X * 3, cy, cw, 3, seed=8) * 2)
    grain = fbm3(X * 30, cy * 8, cw * 8, 3, seed=9)
    t = np.clip(band * 0.6 + grain * 0.6 + 0.2, 0, 1)
    img = ramp([(0, '#8a7558'), (0.4, '#d8c49c'), (0.75, '#f2e4c6'), (1, '#ffffff')], t)
    save('saturn-rings', img, q=80)


def neptune_deep():
    W, H = 1200, 1600
    X, Y = coords(W, H)
    cy, cw = tile_y(Y, 2)
    t = ramp([(0, '#0a1e6e'), (0.5, '#1a3fae'), (1, '#0d2a86')], Y)
    s = fbm3(X * 1.5, cy * 1.2 + X * 0.2, cw * 1.2, 5, seed=11)
    streak = smoothstep(0.2, 0.55, fbm3(X * 0.6, cy * 10, cw * 10, 4, seed=12))
    img = t * (0.85 + 0.3 * s[..., None]) + hexrgb('#9fc7ff') * (streak * 0.22)[..., None]
    img = add_stars(img * 0.95, 120, 13, big=0.0)
    save('neptune-deep', img, q=80)


def pluto_land():
    """Panorama of Pluto's icy plains and mountains under a dark sky; seamless left-right."""
    W, H = 2400, 1000
    X, Y = coords(W, H)
    cx, cz = tile_x(X, W, H, 2)
    sky = ramp([(0, '#020309'), (0.45, '#0a0f2a'), (0.62, '#2b4f9e'), (0.68, '#7fb2ff')], Y)
    img = add_stars(sky, 2400, 21, big=0.01, region=lambda u, v: v < 0.55)
    xs = X[0]
    cxs, czs = cx[0], cz[0]
    for base, amp, c1, c2, seed in [(0.62, 0.22, '#7d8ab0', '#c3cde6', 3), (0.7, 0.12, '#b9a48c', '#e6d6c2', 4), (0.8, 0.05, '#e8dccb', '#f7efe4', 5)]:
        hgt = base - np.abs(fbm3(cxs * 1.6, czs * 1.6, np.full_like(xs, seed), 5, seed=seed)) * amp * 2.2
        m = smoothstep(-0.002, 0.002, Y - hgt[None, :])
        col = ramp([(0, c2), (1, c1)], np.clip((Y - hgt[None, :]) * 4, 0, 1))
        img = img * (1 - m[..., None]) + col * m[..., None]
    haze = np.exp(-((Y - 0.6) / 0.05) ** 2) * 0.35
    img = img + hexrgb('#7fb2ff') * haze[..., None]
    save('pluto-land', img, q=80)


def cracks(W, H, seed, n):
    """Long curving double-ridge lines (Europa's lineae), wrapping around the tile edges."""
    from PIL import ImageDraw
    rng = np.random.default_rng(seed)
    canvas = Image.new('L', (W * 3, H * 3), 0)
    d = ImageDraw.Draw(canvas)
    for i in range(n):
        x, y = rng.random() * W, rng.random() * H
        ang = rng.random() * math.pi * 2
        turn = (rng.random() - 0.5) * 0.02
        width = int(2 + rng.random() ** 2 * 7)
        pts = []
        for _ in range(int(120 + rng.random() * 200)):
            pts.append((x, y))
            ang += turn + (rng.random() - 0.5) * 0.06
            x += math.cos(ang) * 6
            y += math.sin(ang) * 6
        shade = int(150 + rng.random() * 105)
        for ox in (0, W, 2 * W):
            for oy in (0, H, 2 * H):
                pp = [((px % W) + ox if False else px + ox, py + oy) for px, py in pts]
                d.line(pp, fill=shade, width=width, joint='curve')
                if width > 4:
                    d.line(pp, fill=int(shade * 0.4), width=max(1, width // 3), joint='curve')
    a = np.asarray(canvas, dtype=np.float32) / 255
    # Fold the 3x3 canvas back into one tile so lines leaving one edge come back on the other.
    tile = np.zeros((H, W), dtype=np.float32)
    for i in range(3):
        for j in range(3):
            tile = np.maximum(tile, a[i * H:(i + 1) * H, j * W:(j + 1) * W])
    return gaussian_filter(tile, 0.8)


def europa_ice():
    W = H = 1024
    X, Y = coords(W, H)
    n = tiled(lambda x, y: fbm3(x * 3, y * 3, np.float32(1), 5, seed=31), W, H)
    img = ramp([(0, '#d8c4a8'), (0.5, '#eee4d2'), (1, '#fbf6ee')], np.clip(n * 0.9 + 0.62, 0, 1))
    lines = cracks(W, H, 34, 14)
    img = img * (1 - lines[..., None] * 0.6) + hexrgb('#9a4b2c') * (lines * 0.6)[..., None]
    gx = (np.roll(n, -1, 1) - np.roll(n, 1, 1)) / 2
    gy = (np.roll(n, -1, 0) - np.roll(n, 1, 0)) / 2
    img = img * np.clip(0.9 + (-gx - gy) * 40, 0.7, 1.15)[..., None]
    save('europa-ice', img, q=80)


def ocean():
    """Deep water with sun shafts from above (Europa's ocean, the Bloop city)."""
    W, H = 1200, 1600
    X, Y = coords(W, H)
    img = ramp([(0, '#2a9bd8'), (0.25, '#13609e'), (0.6, '#0a2f63'), (1, '#04122c')], Y)
    a = (X - 0.37) * 3
    rays = np.clip(fbm3(a * 2.5, Y * 0.3, np.float32(1), 3, seed=41) * 1.6, 0, 1) * smoothstep(0.85, 0.0, Y)
    img = img + hexrgb('#9fe8ff') * (rays * 0.22)[..., None]
    c = ridged3(X * 6, Y * 6, np.float32(2), 3, seed=42)
    caust = smoothstep(0.75, 0.95, c) * smoothstep(0.45, 0.0, Y)
    img = img + hexrgb('#d6f7ff') * (caust * 0.18)[..., None]
    rng = np.random.default_rng(5)
    motes = np.zeros((H, W), dtype=np.float32)
    for _ in range(900):
        motes[rng.integers(0, H), rng.integers(0, W)] = rng.random() * 0.8
    img = img + hexrgb('#bdf2ff') * gaussian_filter(motes, 1.1)[..., None] * 3
    save('ocean', img, q=80)


def uranus_ice():
    W, H = 1200, 1200
    X, Y = coords(W, H)
    n = fbm3(X * 3, Y * 3, np.float32(5), 6, seed=51)
    img = ramp([(0, '#4fb6c8'), (0.5, '#9fe6ef'), (1, '#e8fdff')], np.clip(n * 1.2 + 0.55, 0, 1))
    cr = ridged3(X * 4, Y * 4, np.float32(6), 3, seed=52)
    img = img + hexrgb('#ffffff') * (smoothstep(0.85, 0.98, cr) * 0.18)[..., None]
    vign = 1 - 0.35 * (((X - 0.5) * 1.6) ** 2 + ((Y - 0.5) * 1.6) ** 2)
    save('uranus-ice', img * np.clip(vign, 0.5, 1)[..., None], q=80)


def venus_clouds():
    W, H = 1600, 1200
    X, Y = coords(W, H)
    cx, cz = tile_x(X, W, H, 2.5)
    q = fbm3(cx, Y * 2.5, cz, 4, seed=61)
    r = fbm3(cx * 1.5 + q * 2, Y * 3.5 + q, cz * 1.5 - q * 2, 5, seed=62)
    t = np.clip(r * 1.4 + 0.5, 0, 1)
    img = ramp([(0, '#b97a34'), (0.35, '#d9a45a'), (0.6, '#ecc983'), (0.85, '#f7e5b4'), (1, '#fff4d6')], t)
    save('venus-clouds', img, q=80)


def venus_ground():
    ground_tile('venus-ground', [(0, '#5a3a24'), (0.5, '#8a5a32'), (1, '#b88450')], 71, craters=10, rock_tint='#3a2416')


JOBS = {
    'space-deep': lambda: space('space-deep'),
    'space-warm': lambda: space('space-warm'),
    'space-cold': lambda: space('space-cold'),
    'space-violet': lambda: space('space-violet'),
    'base-dusk': base_dusk,
    'sky-tall': sky_tall,
    'mars-ground': lambda: ground_tile('mars-ground', [(0, '#9c4320'), (0.45, '#c8602e'), (0.75, '#de8a52'), (1, '#f0b07a')], 81, craters=18, ripples=0.04, rock_tint='#5a2412'),
    'mercury-ground': lambda: ground_tile('mercury-ground', [(0, '#5e5852'), (0.5, '#8d867d'), (1, '#b8b0a5')], 91, craters=70),
    'venus-ground': venus_ground,
    'venus-clouds': venus_clouds,
    'jupiter-bands': bands_tile,
    'saturn-rings': rings_tile,
    'uranus-ice': uranus_ice,
    'neptune-deep': neptune_deep,
    'pluto-land': pluto_land,
    'europa-ice': europa_ice,
    'ocean': ocean,
}

if __name__ == '__main__':
    for j in sys.argv[1:] or list(JOBS):
        JOBS[j]()
