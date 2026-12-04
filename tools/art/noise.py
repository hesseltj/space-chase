"""Vectorized 3D gradient noise (Perlin "improved noise") and helpers for the art scripts."""
import numpy as np

_rng = np.random.default_rng(7)
_P = np.tile(_rng.permutation(256), 2)
_GRAD = np.array([
    [1, 1, 0], [-1, 1, 0], [1, -1, 0], [-1, -1, 0], [1, 0, 1], [-1, 0, 1], [1, 0, -1], [-1, 0, -1],
    [0, 1, 1], [0, -1, 1], [0, 1, -1], [0, -1, -1], [1, 1, 0], [-1, 1, 0], [0, -1, 1], [0, -1, -1],
], dtype=np.float32)


def _fade(t):
    return t * t * t * (t * (t * 6 - 15) + 10)


def perlin3(x, y, z, seed=0):
    """Gradient noise in about [-1, 1] for arrays x, y, z of the same shape."""
    x = np.asarray(x, dtype=np.float32) + seed * 17.13
    y = np.asarray(y, dtype=np.float32) + seed * 31.71
    z = np.asarray(z, dtype=np.float32) + seed * 7.37
    xi = np.floor(x).astype(np.int64)
    yi = np.floor(y).astype(np.int64)
    zi = np.floor(z).astype(np.int64)
    xf, yf, zf = x - xi, y - yi, z - zi
    xi &= 255
    yi &= 255
    zi &= 255
    u, v, w = _fade(xf), _fade(yf), _fade(zf)

    def g(ix, iy, iz, dx, dy, dz):
        h = _P[_P[_P[ix] + iy] + iz] & 15
        gr = _GRAD[h]
        return gr[..., 0] * dx + gr[..., 1] * dy + gr[..., 2] * dz

    n000 = g(xi, yi, zi, xf, yf, zf)
    n100 = g(xi + 1, yi, zi, xf - 1, yf, zf)
    n010 = g(xi, yi + 1, zi, xf, yf - 1, zf)
    n110 = g(xi + 1, yi + 1, zi, xf - 1, yf - 1, zf)
    n001 = g(xi, yi, zi + 1, xf, yf, zf - 1)
    n101 = g(xi + 1, yi, zi + 1, xf - 1, yf, zf - 1)
    n011 = g(xi, yi + 1, zi + 1, xf, yf - 1, zf - 1)
    n111 = g(xi + 1, yi + 1, zi + 1, xf - 1, yf - 1, zf - 1)
    x00 = n000 + u * (n100 - n000)
    x10 = n010 + u * (n110 - n010)
    x01 = n001 + u * (n101 - n001)
    x11 = n011 + u * (n111 - n011)
    y0 = x00 + v * (x10 - x00)
    y1 = x01 + v * (x11 - x01)
    return (y0 + w * (y1 - y0)) * 1.1


def fbm3(x, y, z, octaves=5, lac=2.0, gain=0.5, seed=0):
    total = np.zeros(np.shape(x), dtype=np.float32)
    amp, freq, norm = 1.0, 1.0, 0.0
    for o in range(octaves):
        total += amp * perlin3(x * freq, y * freq, z * freq, seed + o * 13)
        norm += amp
        amp *= gain
        freq *= lac
    return total / norm


def ridged3(x, y, z, octaves=4, seed=0):
    """Sharp ridges (thin lines where noise crosses zero)."""
    total = np.zeros(np.shape(x), dtype=np.float32)
    amp, freq, norm = 1.0, 1.0, 0.0
    for o in range(octaves):
        n = 1 - np.abs(perlin3(x * freq, y * freq, z * freq, seed + o * 29))
        total += amp * n ** 4
        norm += amp
        amp *= 0.5
        freq *= 2.1
    return total / norm


def fbm2(x, y, octaves=5, seed=0, lac=2.0, gain=0.5):
    return fbm3(x, y, np.full(np.shape(x), 0.5 + seed * 0.37, dtype=np.float32), octaves, lac, gain, seed)


def smoothstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)


def hexrgb(h):
    h = h.lstrip('#')
    return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)], dtype=np.float32)


def ramp(stops, t):
    """Color ramp: stops = [(pos, '#rrggbb'), ...]; t array -> (..., 3)."""
    t = np.asarray(t, dtype=np.float32)
    pos = np.array([s[0] for s in stops], dtype=np.float32)
    cols = np.stack([hexrgb(s[1]) for s in stops])
    out = np.empty(t.shape + (3,), dtype=np.float32)
    for c in range(3):
        out[..., c] = np.interp(t, pos, cols[:, c])
    return out


def mix(a, b, t):
    t = np.asarray(t, dtype=np.float32)[..., None] if np.ndim(t) else t
    return a + (b - a) * t
