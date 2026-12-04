"""Renders the planet, moon and Sun sprites (public/img/planets/*.webp).

Each body is a lit sphere whose surface color comes from 3D noise sampled on the sphere (no seams),
with bump-mapped craters, clouds, ocean glints, atmosphere rim light, rings with shadows, and a glow.
Run: python3 tools/art/planets.py [ids...]
"""
import json
import math
import os
import sys

import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(__file__))
from noise import fbm3, hexrgb, ramp, ridged3, smoothstep  # noqa: E402

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(ROOT, 'public', 'img', 'planets')
META = os.path.join(ROOT, 'src', 'art', 'planet-sprites.json')
LIGHT = np.array([-0.68, 0.5, 0.5], dtype=np.float32)
LIGHT /= np.linalg.norm(LIGHT)


def rot(axis, a):
    c, s = math.cos(a), math.sin(a)
    if axis == 'x':
        return np.array([[1, 0, 0], [0, c, -s], [0, s, c]], dtype=np.float32)
    if axis == 'y':
        return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]], dtype=np.float32)
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]], dtype=np.float32)


def latlon(p):
    lat = np.arcsin(np.clip(p[:, 1], -1, 1))
    lon = np.arctan2(p[:, 0], p[:, 2])
    return lat, lon


def craters(p, n, seed, rmin=0.04, rmax=0.22, depth=1.0):
    """Height field of n bowl craters with raised rims scattered over the sphere."""
    rng = np.random.default_rng(seed)
    h = np.zeros(len(p), dtype=np.float32)
    for _ in range(n):
        c = rng.normal(size=3)
        c /= np.linalg.norm(c)
        a = rmin + (rmax - rmin) * rng.random() ** 2.2
        d = np.arccos(np.clip(p @ c.astype(np.float32), -1, 1)) / a
        near = d < 1.6
        dd = d[near]
        bowl = np.where(dd < 1, (dd ** 2 - 1) * 0.55, 0)
        rim = np.exp(-((dd - 1) / 0.18) ** 2) * 0.32
        h[near] += (bowl + rim) * a * 6 * depth
    return h


def local(lat, lon, lat0, lon0):
    """Flat coordinates around a point on the sphere (good for spots and shapes)."""
    dlon = (lon - lon0 + np.pi) % (2 * np.pi) - np.pi
    return dlon * np.cos(lat0), lat - lat0


# ---------------------------------------------------------------- bodies

def earth(p):
    x, y, z = p[:, 0], p[:, 1], p[:, 2]
    lat, _ = latlon(p)
    warp = fbm3(x * 2.2 + 9, y * 2.2, z * 2.2, 3, seed=5) * 0.35
    land = fbm3(x * 1.1 + warp, y * 1.1 + 2, z * 1.1 - warp, 6, seed=1)
    sea = 0.05
    lm = smoothstep(sea - 0.012, sea + 0.012, land)
    depth = np.clip((sea - land) * 4.5, 0, 1)
    ocean = ramp([(0, '#46b6f5'), (0.18, '#2585e0'), (0.6, '#1858c2'), (1, '#0f3c94')], depth)
    alt = np.clip((land - sea) * 4, 0, 1)
    green = ramp([(0, '#7fd36a'), (0.25, '#45b357'), (0.6, '#2f8f48'), (0.85, '#7d7f54'), (1, '#c8c2b0')], alt)
    dry = smoothstep(0.1, 0.45, fbm3(x * 3, y * 3, z * 3, 3, seed=8)) * smoothstep(0.75, 0.3, np.abs(np.abs(lat) - 0.42) * 3)
    sand = ramp([(0, '#e8cf8a'), (1, '#c9a35e')], alt)
    landc = green + (sand - green) * dry[:, None]
    col = ocean + (landc - ocean) * lm[:, None]
    ice = smoothstep(1.12, 1.2, np.abs(lat) + fbm3(x * 4, y * 4, z * 4, 3, seed=3) * 0.12)
    col = col + (hexrgb('#f5f9ff') - col) * ice[:, None]
    cw = fbm3(x * 2 + 4, y * 2, z * 2, 3, seed=11)
    cl = fbm3(x * 2.6 + cw, y * 5.2 + cw * 2, z * 2.6 - cw, 5, seed=12)
    clouds = smoothstep(0.16, 0.42, cl) * 0.88
    clouds = np.maximum(clouds, smoothstep(1.0, 1.25, np.abs(lat)) * 0.4)
    return dict(color=col, height=lm * alt * 0.6, spec=(1 - lm) * (1 - ice), clouds=clouds)


def mars(p):
    x, y, z = p[:, 0], p[:, 1], p[:, 2]
    lat, lon = latlon(p)
    n = fbm3(x * 2 + 1, y * 2, z * 2, 6, seed=21)
    dark = smoothstep(0.02, 0.22, fbm3(x * 1.4, y * 1.4 + 3, z * 1.4, 4, seed=22))
    base = ramp([(0, '#f0a26b'), (0.45, '#d96a35'), (1, '#a8441f')], np.clip(n * 1.6 + 0.5, 0, 1))
    col = base + (hexrgb('#8a3a1c') - base) * (dark * 0.55)[:, None]
    lx, ly = local(lat, lon, -0.14, -0.4)
    valley = np.exp(-((ly + fbm3(x * 6, y * 6, z * 6, 3, seed=25) * 0.05) / 0.055) ** 2) * smoothstep(0.7, 0.3, np.abs(lx)) * (0.6 + 0.4 * fbm3(x * 9, y * 9, z * 9, 2, seed=26))
    col = col + (hexrgb('#7a301a') - col) * (np.clip(valley, 0, 1) * 0.5)[:, None]
    cap = smoothstep(1.15, 1.24, lat + fbm3(x * 5, y * 5, z * 5, 3, seed=23) * 0.08)
    col = col + (hexrgb('#fff4ec') - col) * cap[:, None]
    h = craters(p, 40, 24, 0.03, 0.14, 0.7) + n * 0.4 - valley * 0.5
    return dict(color=col, height=h)


def jupiter(p):
    x, y, z = p[:, 0], p[:, 1], p[:, 2]
    lat, lon = latlon(p)
    w = fbm3(x * 2.2, y * 9, z * 2.2, 4, seed=31)
    w2 = fbm3(x * 6 + w, y * 22, z * 6, 3, seed=32)
    t = y + w * 0.05 + w2 * 0.018
    col = ramp([
        (-1, '#968878'), (-0.78, '#b5987a'), (-0.62, '#ead9be'), (-0.5, '#c79567'), (-0.42, '#f2e3c8'),
        (-0.3, '#b8754a'), (-0.2, '#d9a070'), (-0.12, '#f4e7d0'), (0.06, '#f7eedc'), (0.13, '#c88552'),
        (0.22, '#a9663f'), (0.3, '#efdcbc'), (0.4, '#cf9c6c'), (0.5, '#eddcc0'), (0.64, '#c3a07c'),
        (0.82, '#a99681'), (1, '#8d806f')], t)
    lx, ly = local(lat, lon, -0.39, 0.42)
    e = (lx / 0.3) ** 2 + (ly / 0.12) ** 2
    spot = smoothstep(1.0, 0.55, e)
    swirl = 0.5 + 0.5 * np.sin(np.sqrt(e) * 9 + np.arctan2(ly, lx) * 1.5)
    grs = ramp([(0, '#e8794a'), (1, '#b8401f')], swirl)
    col = col + (grs - col) * spot[:, None]
    halo = np.exp(-((np.sqrt(e) - 1.12) / 0.12) ** 2)
    col = col + (hexrgb('#f7e2c8') - col) * (halo * 0.6)[:, None]
    for la, lo in [(-0.6, -0.4), (-0.62, 0.9), (0.34, 1.6), (-0.6, 2.2)]:
        ox, oy = local(lat, lon, la, lo)
        o = smoothstep(1, 0.4, (ox / 0.09) ** 2 + (oy / 0.045) ** 2)
        col = col + (hexrgb('#fbf5ea') - col) * (o * 0.85)[:, None]
    return dict(color=col)


def saturn(p):
    x, y, z = p[:, 0], p[:, 1], p[:, 2]
    w = fbm3(x * 2, y * 8, z * 2, 3, seed=41)
    t = y + w * 0.03
    col = ramp([
        (-1, '#b7a27a'), (-0.7, '#d8c08c'), (-0.45, '#efdcad'), (-0.3, '#e1c27f'), (-0.15, '#f4e6c0'),
        (0.05, '#f6e8c4'), (0.16, '#dcb86e'), (0.28, '#efd9a4'), (0.42, '#d6b277'), (0.6, '#ead7a8'),
        (0.85, '#c6b08a'), (1, '#a9a08a')], t)
    return dict(color=col)


def saturn_rings(rho):
    """Opacity and color for Saturn's rings at radius rho (in planet radii)."""
    a = np.zeros_like(rho)
    a = np.where((rho > 1.24) & (rho < 1.52), 0.28, a)  # C ring
    a = np.where((rho > 1.52) & (rho < 1.95), 0.92, a)  # B ring
    a = np.where((rho > 1.95) & (rho < 2.03), 0.08, a)  # Cassini division
    a = np.where((rho > 2.03) & (rho < 2.27), 0.68, a)  # A ring
    a = np.where((rho > 2.2) & (rho < 2.215), 0.2, a)   # Encke gap
    fine = 0.85 + 0.15 * np.sin(rho * 160) * np.sin(rho * 37)
    a = a * fine
    col = ramp([(1.24, '#b8a582'), (1.55, '#efdcb4'), (1.8, '#e2c58f'), (1.95, '#cbb184'), (2.05, '#d9c39a'), (2.27, '#c4ad85')], rho)
    return a, col


def uranus(p):
    x, y, z = p[:, 0], p[:, 1], p[:, 2]
    t = y + fbm3(x * 2, y * 6, z * 2, 3, seed=51) * 0.02
    col = ramp([(-1, '#9fe4ea'), (-0.4, '#b7eef1'), (0, '#a9e9ef'), (0.35, '#98dfe8'), (0.7, '#86d3df'), (1, '#c2f3f5')], t)
    return dict(color=col)


def uranus_rings(rho):
    a = np.zeros_like(rho)
    for r0, wd, op in [(1.64, 0.008, 0.28), (1.72, 0.008, 0.25), (1.84, 0.012, 0.32), (2.0, 0.02, 0.5)]:
        a = np.maximum(a, np.where(np.abs(rho - r0) < wd, op, 0))
    return a, np.broadcast_to(hexrgb('#d8f4f7'), rho.shape + (3,)).copy()


def neptune(p):
    x, y, z = p[:, 0], p[:, 1], p[:, 2]
    lat, lon = latlon(p)
    w = fbm3(x * 2, y * 7, z * 2, 4, seed=61)
    t = y + w * 0.04
    col = ramp([(-1, '#1f3fae'), (-0.6, '#2f5fd8'), (-0.35, '#3d74ec'), (-0.15, '#2a56cf'), (0.1, '#3a6fe8'), (0.4, '#2c5bd6'), (0.7, '#3a72ea'), (1, '#2447b8')], t)
    lx, ly = local(lat, lon, -0.36, 0.25)
    spot = smoothstep(1, 0.5, (lx / 0.2) ** 2 + (ly / 0.1) ** 2)
    col = col + (hexrgb('#16257a') - col) * spot[:, None]
    streak = smoothstep(0.25, 0.5, fbm3(x * 3, y * 14, z * 3, 4, seed=62)) * smoothstep(0.4, 0.1, np.abs(np.abs(lat) - 0.5))
    cx_, cy_ = local(lat, lon, -0.27, 0.42)
    comp = smoothstep(1, 0.3, (cx_ / 0.13) ** 2 + (cy_ / 0.03) ** 2)
    whites = np.clip(streak * 0.8 + comp, 0, 1)
    col = col + (hexrgb('#eaf4ff') - col) * whites[:, None]
    return dict(color=col)


def venus(p):
    x, y, z = p[:, 0], p[:, 1], p[:, 2]
    q = fbm3(x * 1.6, y * 1.6, z * 1.6, 4, seed=71)
    r = fbm3(x * 2 + q * 2.2, y * 3 + q, z * 2 - q * 2.2, 5, seed=72)
    t = np.clip(r * 1.4 + 0.5 + y * 0.1, 0, 1)
    col = ramp([(0, '#c48b42'), (0.35, '#deb066'), (0.6, '#efd394'), (0.85, '#f8e9bd'), (1, '#fff6da')], t)
    return dict(color=col, height=t * 0.15)


def mercury(p):
    x, y, z = p[:, 0], p[:, 1], p[:, 2]
    n = fbm3(x * 2.5, y * 2.5, z * 2.5, 5, seed=81)
    col = ramp([(0, '#7d766e'), (0.5, '#a39b91'), (1, '#c9c2b8')], np.clip(n * 1.4 + 0.5, 0, 1))
    h = craters(p, 110, 82, 0.025, 0.2, 1.0)
    col = col * (1 + np.clip(h, -0.4, 0.4)[:, None] * 0.25)
    return dict(color=col, height=h + n * 0.3)


def moon(p):
    x, y, z = p[:, 0], p[:, 1], p[:, 2]
    n = fbm3(x * 2, y * 2, z * 2, 5, seed=91)
    maria = smoothstep(0.05, 0.2, fbm3(x * 1.2 + 2, y * 1.2, z * 1.2, 4, seed=92))
    col = ramp([(0, '#a9a9a9'), (1, '#e6e6e6')], np.clip(n + 0.6, 0, 1))
    col = col + (hexrgb('#7c7f86') - col) * (maria * 0.75)[:, None]
    h = craters(p, 70, 93, 0.025, 0.16, 0.9)
    return dict(color=col, height=h + n * 0.2)


def pluto(p):
    x, y, z = p[:, 0], p[:, 1], p[:, 2]
    lat, lon = latlon(p)
    n = fbm3(x * 2.2, y * 2.2, z * 2.2, 5, seed=101)
    col = ramp([(0, '#a8714a'), (0.45, '#cfa27a'), (1, '#ead1b1')], np.clip(n * 1.5 + 0.55, 0, 1))
    # The dark band along the equator (Cthulhu region), on the left of the heart.
    lx, ly = local(lat, lon, -0.05, -0.75)
    band = smoothstep(1.0, 0.5, (lx / 0.7) ** 2 + ((ly + fbm3(x * 4, y * 4, z * 4, 3, seed=103) * 0.12) / 0.2) ** 2 + n * 0.9)
    col = col + (hexrgb('#5e2f22') - col) * (band * 0.85)[:, None]
    # The heart (Tombaugh Regio), facing us.
    hx, hy = local(lat, lon, 0.1, 0.32)
    X = hx / 0.43
    Y = -hy / 0.43 * 1.05 + 0.15
    heart = (X ** 2 + Y ** 2 - 1) ** 3 - X ** 2 * (-Y) ** 3
    inside = smoothstep(0.08, -0.12, heart + n * 0.15)
    col = col + (hexrgb('#fbf4e8') - col) * inside[:, None]
    lobe = inside * smoothstep(0.05, -0.25, X)
    col = col + (hexrgb('#f1f5fb') - col) * (lobe * 0.5)[:, None]
    h = craters(p, 25, 102, 0.03, 0.1, 0.5) * (1 - inside)
    return dict(color=col, height=h)


def charon(p):
    x, y, z = p[:, 0], p[:, 1], p[:, 2]
    lat, _ = latlon(p)
    n = fbm3(x * 2.2, y * 2.2, z * 2.2, 5, seed=111)
    col = ramp([(0, '#8f8a86'), (1, '#d2cdc8')], np.clip(n * 1.4 + 0.55, 0, 1))
    cap = smoothstep(0.85, 1.15, lat + n * 0.2)
    col = col + (hexrgb('#7a3a2a') - col) * (cap * 0.85)[:, None]
    h = craters(p, 40, 112, 0.03, 0.14, 0.8)
    return dict(color=col, height=h)


def europa(p):
    x, y, z = p[:, 0], p[:, 1], p[:, 2]
    n = fbm3(x * 2, y * 2, z * 2, 5, seed=121)
    col = ramp([(0, '#cfae86'), (0.5, '#eadbc3'), (1, '#f8f1e4')], np.clip(n * 1.3 + 0.6, 0, 1))
    l1 = ridged3(x * 1.6, y * 1.6, z * 1.6, 3, seed=122)
    l2 = ridged3(x * 3.4 + 1, y * 3.4, z * 3.4, 3, seed=123)
    lines = np.clip(smoothstep(0.62, 0.92, l1) * 0.9 + smoothstep(0.66, 0.95, l2) * 0.55, 0, 1)
    col = col + (hexrgb('#9a4b2c') - col) * (lines * 0.8)[:, None]
    blot = smoothstep(0.15, 0.35, fbm3(x * 3 + 5, y * 3, z * 3, 4, seed=124))
    col = col + (hexrgb('#b7825a') - col) * (blot * 0.35)[:, None]
    return dict(color=col, height=-lines * 0.25)


def sun_surface(p):
    x, y, z = p[:, 0], p[:, 1], p[:, 2]
    g = fbm3(x * 14, y * 14, z * 14, 3, seed=131)
    big = fbm3(x * 3, y * 3, z * 3, 3, seed=132)
    return g, big


# ---------------------------------------------------------------- renderer

def render(name, fn=None, size=640, extent=(1.16, 1.16), ss=2, spin=0.0, tilt_x=0.12, tilt_z=0.0,
           atmo=None, atmo_strength=0.7, halo=0.0, bump=0.0, ambient=0.13, wrap=0.3, night=None,
           rings=None, ring_tilt=(0.0, 0.0), ring_extent=None, sun=False):
    ex, ey = extent
    H = size * ss
    W = int(round(size * ex / ey)) * ss
    xs = np.linspace(-ex, ex, W, dtype=np.float32)
    ys = np.linspace(ey, -ey, H, dtype=np.float32)
    X, Y = np.meshgrid(xs, ys)
    R2 = X * X + Y * Y
    inside = R2 < 1
    Z = np.sqrt(np.clip(1 - R2, 0, 1))
    rgb = np.zeros((H, W, 3), dtype=np.float32)
    alpha = np.zeros((H, W), dtype=np.float32)

    M = rot('y', -spin) @ rot('x', -tilt_x) @ rot('z', -tilt_z)
    nv = np.stack([X[inside], Y[inside], Z[inside]], axis=1)
    p = nv @ M.T

    if sun:
        g, big = sun_surface(p)
        mu = Z[inside]
        limb = 0.45 + 0.55 * mu ** 0.55
        base = ramp([(0, '#ff7417'), (0.45, '#ffa62b'), (0.75, '#ffd65c'), (1, '#fff7d6')], np.clip(limb * 0.95 + g * 0.12 + big * 0.08, 0, 1))
        rgb[inside] = base
        alpha[inside] = 1
        r = np.sqrt(R2)
        ang = np.arctan2(Y, X)
        streak = fbm3(np.cos(ang) * 3, np.sin(ang) * 3, r * 0.6, 4, seed=133)
        out = ~inside
        rr = r[out]
        glow = np.exp(-(rr - 1) / (0.16 + 0.08 * (streak[out] + 0.5))) * 0.95
        glow2 = np.exp(-(rr - 1) / 0.45) * 0.45
        ga = np.clip(glow + glow2, 0, 1) * smoothstep(extent[0] * 0.98, extent[0] * 0.7, rr)
        gcol = ramp([(0, '#ff8a1f'), (0.5, '#ffb43f'), (1, '#fff1b8')], np.clip(glow * 1.2, 0, 1))
        rgb[out] = gcol
        alpha[out] = ga
        return finish(name, rgb, alpha, ss, extent)

    s = fn(p)
    col = np.clip(s['color'], 0, 1)
    # Bump-mapped normals from the height field.
    n_img = np.zeros((H, W, 3), dtype=np.float32)
    n_img[inside] = nv
    if bump and 'height' in s:
        himg = np.zeros((H, W), dtype=np.float32)
        himg[inside] = s['height']
        gy, gx = np.gradient(himg)
        k = bump * W / 400
        n_img[..., 0] -= gx * k
        n_img[..., 1] += gy * k
        n_img /= np.linalg.norm(n_img, axis=2, keepdims=True) + 1e-6
    nb = n_img[inside]
    d = nb @ LIGHT
    lit = np.clip((d + wrap) / (1 + wrap), 0, 1)
    lit_s = np.clip((nv @ LIGHT + 0.12) / 1.12, 0, 1)
    shade = ambient + (1 - ambient) * lit ** 0.95
    night_tint = hexrgb(night or '#2a3a7a')
    col = col * shade[:, None] + night_tint * (1 - lit_s)[:, None] * 0.08
    if 'clouds' in s:
        ca = s['clouds'][:, None]
        cshade = (0.3 + 0.75 * lit_s ** 0.9)[:, None]
        col = col * (1 - ca * 0.9) + hexrgb('#ffffff') * cshade * ca * 0.9
    if 'spec' in s:
        Hh = LIGHT + np.array([0, 0, 1], dtype=np.float32)
        Hh /= np.linalg.norm(Hh)
        sp = np.clip(nv @ Hh, 0, 1) ** 60 * s['spec'] * (1 - s.get('clouds', 0))
        col = col + sp[:, None] * 0.55
    if atmo:
        ac = hexrgb(atmo)
        rim = (1 - Z[inside]) ** 2.2 * atmo_strength * (0.25 + 0.75 * lit_s)
        col = col + ac * rim[:, None]
    # Cool rim light on the shadow side so the planet stands out against dark space.
    lxy = np.array([LIGHT[0], LIGHT[1]], dtype=np.float32)
    lxy /= np.linalg.norm(lxy)
    rr_ = np.sqrt(R2[inside]) + 1e-6
    back = np.clip(-(X[inside] * lxy[0] + Y[inside] * lxy[1]) / rr_, 0, 1)
    col = col + hexrgb('#7fb2ff') * ((1 - Z[inside]) ** 3.5 * back * 0.35)[:, None]
    rgb[inside] = np.clip(col, 0, 1)
    alpha[inside] = 1

    if halo and atmo:
        r = np.sqrt(R2)
        out = (~inside) & (r < 1 + halo * 4)
        rr = r[out]
        dirl = (X[out] * LIGHT[0] + Y[out] * LIGHT[1]) / rr
        ga = np.exp(-(rr - 1) / halo) * (0.35 + 0.65 * np.clip(dirl * 0.8 + 0.4, 0, 1)) * 0.75
        rgb[out] = hexrgb(atmo)
        alpha[out] = np.clip(ga, 0, 1)

    if rings:
        nr = rot('z', ring_tilt[1]) @ rot('x', ring_tilt[0]) @ np.array([0, 1, 0], dtype=np.float32)
        # Ring plane hit for each pixel (orthographic view down -z).
        Zr = -(nr[0] * X + nr[1] * Y) / nr[2]
        P = np.stack([X, Y, Zr], axis=-1)
        rho = np.linalg.norm(P, axis=-1)
        ra, rc = rings(rho)
        # Shadow of the planet on the rings.
        b = P @ LIGHT
        disc = b * b - (rho * rho - 1)
        shadowed = (disc > 0) & (-b + np.sqrt(np.clip(disc, 0, None)) > 0) & (-b - np.sqrt(np.clip(disc, 0, None)) > -1e9)
        shadowed &= (-b > 0) | (rho < 1)
        ring_lit = np.where(shadowed, 0.25, 1.0)
        tilt_face = abs(nr @ LIGHT)
        rcol = rc * (0.45 + 0.55 * tilt_face) * ring_lit[..., None]
        front = Zr > Z  # ring in front of the sphere surface (or outside it)
        front |= ~inside
        draw = (ra > 0.01) & front
        a = ra[draw]
        rgb[draw] = rcol[draw] * a[:, None] + rgb[draw] * alpha[draw][:, None] * (1 - a[:, None])
        rgb[draw] /= np.clip(a + alpha[draw] * (1 - a), 1e-4, None)[:, None]
        alpha[draw] = a + alpha[draw] * (1 - a)
        # Shadow of the rings on the planet.
        sN = np.stack([X[inside], Y[inside], Z[inside]], axis=1)
        denom = nr @ LIGHT
        if abs(denom) > 1e-3:
            t = -(sN @ nr) / denom
            hit = sN + t[:, None] * LIGHT
            hr = np.linalg.norm(hit, axis=1)
            sa, _ = rings(hr)
            shadow = np.where(t > 0, sa * 0.6, 0)
            behind = ~draw[inside]
            vals = rgb[inside]
            vals[behind] *= (1 - shadow[behind])[:, None]
            rgb[inside] = vals
    return finish(name, rgb, alpha, ss, extent)


def finish(name, rgb, alpha, ss, extent):
    H, W = alpha.shape
    pre = rgb * alpha[..., None]
    pre = pre.reshape(H // ss, ss, W // ss, ss, 3).mean(axis=(1, 3))
    a = alpha.reshape(H // ss, ss, W // ss, ss).mean(axis=(1, 3))
    col = pre / np.clip(a[..., None], 1e-4, None)
    img = np.dstack([np.clip(col, 0, 1) ** (1 / 1.0), a])
    im = Image.fromarray((img * 255 + 0.5).astype(np.uint8), 'RGBA')
    os.makedirs(OUT, exist_ok=True)
    path = os.path.join(OUT, f'{name}.webp')
    im.save(path, 'WEBP', quality=86, method=6, alpha_quality=90)
    print(f'{name}: {im.size} {os.path.getsize(path) // 1024} KB')
    return {'w': extent[0], 'h': extent[1]}


BODIES = {
    'sun': lambda: render('sun', sun=True, extent=(1.75, 1.75), size=640),
    'mercury': lambda: render('mercury', mercury, bump=0.9, spin=0.4),
    'venus': lambda: render('venus', venus, atmo='#fff0c4', atmo_strength=0.6, halo=0.05, bump=0.4, spin=0.3),
    'earth': lambda: render('earth', earth, atmo='#7cc4ff', atmo_strength=0.9, halo=0.05, bump=0.6, spin=0.9, tilt_x=0.35),
    'moon': lambda: render('moon', moon, bump=0.8, spin=0.2),
    'mars': lambda: render('mars', mars, atmo='#ffb08a', atmo_strength=0.35, halo=0.025, bump=0.7, spin=0.35, tilt_x=0.25),
    'jupiter': lambda: render('jupiter', jupiter, atmo='#ffe6c2', atmo_strength=0.35, halo=0.03, tilt_x=0.05),
    'saturn': lambda: render('saturn', saturn, atmo='#fff1cf', atmo_strength=0.3, halo=0.02, tilt_x=0.42,
                             rings=saturn_rings, ring_tilt=(0.42, -0.32), tilt_z=-0.32, extent=(2.35, 1.22), size=520),
    'uranus': lambda: render('uranus', uranus, atmo='#e6ffff', atmo_strength=0.55, halo=0.04, tilt_z=-1.45, tilt_x=0.3,
                             rings=uranus_rings, ring_tilt=(0.3, -1.45), extent=(1.35, 2.1), size=640),
    'neptune': lambda: render('neptune', neptune, atmo='#8fb8ff', atmo_strength=0.6, halo=0.04, tilt_x=0.3),
    'pluto': lambda: render('pluto', pluto, bump=0.5, tilt_x=0.0),
    'charon': lambda: render('charon', charon, bump=0.7),
    'europa': lambda: render('europa', europa, bump=0.5, atmo='#f4f0ff', atmo_strength=0.15, spin=0.5),
}

if __name__ == '__main__':
    want = sys.argv[1:] or list(BODIES)
    meta = json.load(open(META)) if os.path.exists(META) else {}
    for b in want:
        meta[b] = BODIES[b]()
    with open(META, 'w') as f:
        json.dump(meta, f, indent=2, sort_keys=True)
        f.write('\n')
