"""Draws the app icons: the rocket blasting past Saturn on a deep-space background.

python tools/art/icons.py  ->  public/icons/icon-192.png, icon-512.png, icon-512-maskable.png, apple-touch-icon.png
Uses the painted planet sprites and the Fluent 3D rocket already in public/img.
"""
import os

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
IMG = os.path.join(ROOT, 'public', 'img')
OUT = os.path.join(ROOT, 'public', 'icons')
S = 1024


def background():
    y, x = np.mgrid[0:S, 0:S] / S
    r = np.sqrt((x - 0.62) ** 2 + (y - 0.38) ** 2)
    inner = np.array([62, 46, 148]) / 255
    outer = np.array([6, 10, 34]) / 255
    t = np.clip(r / 0.8, 0, 1)[..., None] ** 0.9
    rgb = inner * (1 - t) + outer * t
    img = Image.fromarray((rgb * 255).astype(np.uint8), 'RGB').convert('RGBA')
    d = ImageDraw.Draw(img)
    rng = np.random.default_rng(3)
    for _ in range(160):
        px, py = rng.uniform(0, S, 2)
        rad = rng.choice([1.2, 1.8, 2.6, 3.6], p=[0.5, 0.3, 0.15, 0.05])
        a = int(rng.uniform(120, 255))
        d.ellipse([px - rad, py - rad, px + rad, py + rad], fill=(255, 255, 255, a))
    return img


def sparkle(img, cx, cy, size, alpha=230):
    layer = Image.new('RGBA', img.size)
    d = ImageDraw.Draw(layer)
    w = size * 0.16
    d.polygon([(cx, cy - size), (cx + w, cy - w), (cx + size, cy), (cx + w, cy + w), (cx, cy + size),
               (cx - w, cy + w), (cx - size, cy), (cx - w, cy - w)], fill=(255, 246, 214, alpha))
    glow = layer.filter(ImageFilter.GaussianBlur(size * 0.25))
    img.alpha_composite(glow)
    img.alpha_composite(layer)


def paste(img, path, size, cx, cy, rotate=0, shadow=True):
    sprite = Image.open(path).convert('RGBA')
    k = size / max(sprite.size)
    sprite = sprite.resize((round(sprite.width * k), round(sprite.height * k)), Image.LANCZOS)
    if rotate:
        sprite = sprite.rotate(rotate, Image.BICUBIC, expand=True)
    x, y = int(cx - sprite.width / 2), int(cy - sprite.height / 2)
    if shadow:
        sh = Image.new('RGBA', img.size)
        alpha = sprite.split()[3].point(lambda v: v * 0.55)
        black = Image.new('RGBA', sprite.size, (8, 4, 30, 255))
        black.putalpha(alpha)
        sh.alpha_composite(black, (x + 18, y + 26))
        img.alpha_composite(sh.filter(ImageFilter.GaussianBlur(22)))
    img.alpha_composite(sprite, (x, y))


def trail(img):
    layer = Image.new('RGBA', img.size)
    d = ImageDraw.Draw(layer)
    for i in range(30):
        t = i / 29
        cx, cy = 120 + 300 * t, 930 - 300 * t
        r = 90 * (0.3 + 0.7 * t)
        a = int(190 * t ** 1.3)
        d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(255, 196 - int(80 * (1 - t)), 120, a))
    img.alpha_composite(layer.filter(ImageFilter.GaussianBlur(28)))


def compose(scale):
    """scale < 1 keeps the art inside the maskable safe zone."""
    art = background()
    paste(art, os.path.join(IMG, 'planets', 'saturn.webp'), 600, 700, 300, shadow=False)
    trail(art)
    paste(art, os.path.join(IMG, 'obj', '1f680.webp'), 600, 500, 540)
    sparkle(art, 840, 780, 56)
    sparkle(art, 200, 250, 40)
    sparkle(art, 880, 150, 28)
    if scale == 1:
        return art
    bg = background()
    small = art.resize((int(S * scale), int(S * scale)), Image.LANCZOS)
    off = (S - small.width) // 2
    bg.alpha_composite(small, (off, off))
    return bg


def rounded(img, radius):
    mask = Image.new('L', img.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, img.width - 1, img.height - 1], radius, fill=255)
    out = img.copy()
    out.putalpha(mask)
    return out


def main():
    os.makedirs(OUT, exist_ok=True)
    full = compose(1)
    mask = compose(0.8)
    rounded(full, int(S * 0.22)).resize((512, 512), Image.LANCZOS).save(os.path.join(OUT, 'icon-512.png'))
    rounded(full, int(S * 0.22)).resize((192, 192), Image.LANCZOS).save(os.path.join(OUT, 'icon-192.png'))
    mask.convert('RGB').resize((512, 512), Image.LANCZOS).save(os.path.join(OUT, 'icon-512-maskable.png'))
    full.convert('RGB').resize((180, 180), Image.LANCZOS).save(os.path.join(OUT, 'apple-touch-icon.png'))


if __name__ == '__main__':
    main()
