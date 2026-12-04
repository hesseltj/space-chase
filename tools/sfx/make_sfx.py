"""Builds Space Chase's sound effects: synthesized textures (whooshes, splashes, bubbles, applause)
layered with real instrument notes from the orchestral soundfont (glockenspiel, harp, celesta...).

Usage: python tools/sfx/make_sfx.py [--only tap,pop] [--soundfont path.sf3]
Needs fluidsynth, sox and ffmpeg, plus numpy, scipy, soundfile and mido.
Writes public/audio/sfx/<name>.mp3.
"""
import argparse
import os
import subprocess
import sys
import tempfile

import numpy as np
import soundfile as sf
from scipy.signal import butter, sosfilt

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.join(ROOT, 'tools', 'music'))
from score import Song, pitch  # noqa: E402

SR = 44100
RNG = np.random.default_rng(7)
TMP = tempfile.mkdtemp()
SOUNDFONT = '/usr/share/sounds/sf3/MuseScore_General_Full.sf3'


# --- building blocks -------------------------------------------------------------------------

def secs(d):
    return np.arange(int(d * SR)) / SR


def silence(d):
    return np.zeros(int(d * SR))


def env(n, attack=0.005, decay=0.2, curve=4.0):
    """Quick attack, exponential-ish decay over the whole length."""
    a = max(1, int(attack * SR))
    e = np.ones(n)
    e[:a] = np.linspace(0, 1, a) ** 1.5
    rest = n - a
    if rest > 0:
        x = np.linspace(0, 1, rest)
        e[a:] = np.exp(-curve * x * (n / SR) / max(decay, 1e-3))
    return e


def fade(y, a=0.002, r=0.01):
    y = y.copy()
    na, nr = int(a * SR), int(r * SR)
    if na:
        y[:na] *= np.linspace(0, 1, na)
    if nr:
        y[-nr:] *= np.linspace(1, 0, nr)
    return y


def sweep(f0, f1, d, shape='exp', wave='sine'):
    """A tone gliding from f0 to f1 Hz."""
    x = np.linspace(0, 1, int(d * SR))
    if shape == 'exp':
        f = f0 * (f1 / f0) ** x
    elif shape == 'fast':
        f = f1 + (f0 - f1) * np.exp(-6 * x)
    else:
        f = f0 + (f1 - f0) * x
    ph = 2 * np.pi * np.cumsum(f) / SR
    if wave == 'sine':
        return np.sin(ph)
    if wave == 'soft':  # a few odd harmonics: rounder than a sine, softer than a square
        return np.sin(ph) + 0.28 * np.sin(3 * ph) + 0.1 * np.sin(5 * ph)
    if wave == 'saw':
        return sum(np.sin(k * ph) / k for k in range(1, 12))
    raise ValueError(wave)


def tone(f, d, wave='sine'):
    return sweep(f, f, d, 'lin', wave)


def noise(d):
    return RNG.standard_normal(int(d * SR))


def bp(y, lo, hi, order=2):
    return sosfilt(butter(order, [lo, hi], 'bandpass', fs=SR, output='sos'), y)


def lp(y, f, order=2):
    return sosfilt(butter(order, f, 'lowpass', fs=SR, output='sos'), y)


def hp(y, f, order=2):
    return sosfilt(butter(order, f, 'highpass', fs=SR, output='sos'), y)


def moving_bp(y, f0, f1, q=2.0, shape='exp', path=None):
    """A band-pass filter whose centre glides (state-variable filter, so it sweeps smoothly)."""
    n = len(y)
    x = np.linspace(0, 1, n)
    f = path(x) if path is not None else (f0 * (f1 / f0) ** x if shape == 'exp' else f0 + (f1 - f0) * x)
    g = 2 * np.sin(np.pi * np.minimum(f, SR / 6) / SR)
    damp = 1 / q
    low = band = 0.0
    out = np.empty(n)
    for i in range(n):
        high = y[i] - low - damp * band
        band += g[i] * high
        low += g[i] * band
        out[i] = band
    return out


def mix(*items):
    """mix((signal, start_seconds, gain), ...)"""
    end = max(int(s * SR) + len(y) for y, s, g in items)
    out = np.zeros(end)
    for y, s, g in items:
        a = int(s * SR)
        out[a:a + len(y)] += y * g
    return out


def norm(y, peak_db=-1.0):
    return y / (np.max(np.abs(y)) + 1e-9) * 10 ** (peak_db / 20)


_INST = {}


def inst(program, notes, vel=96, length=None):
    """Real instrument notes from the soundfont: notes = [(beat_at_120bpm, beats, pitch), ...]."""
    key = (program, tuple(notes), vel)
    if key in _INST:
        return _INST[key]
    s = Song(bpm=120, bars=8)
    p = s.part('x', program, 127)
    for b, d, n in notes:
        p.note(b, d, pitch(n), vel)
    mid, wav = os.path.join(TMP, 'n.mid'), os.path.join(TMP, 'n.wav')
    s.write(mid, repeats=1)
    subprocess.run(['fluidsynth', '-ni', '-q', '-R', '0', '-C', '0', '-r', str(SR), '-g', '1.0', '-F', wav,
                    SOUNDFONT, mid], check=True, capture_output=True)
    y, _ = sf.read(wav)
    y = y.mean(axis=1)
    loud = np.where(np.abs(y) > 1e-4)[0]
    y = y[loud[0]:] if len(loud) else y
    end = np.where(np.abs(y) > 10 ** (-70 / 20))[0]
    y = y[: end[-1] + 1] if len(end) else y
    if length:
        y = y[: int(length * SR)]
        y = fade(y, 0, min(0.08, length / 3))
    y = norm(y, 0)
    _INST[key] = y
    return y


# --- the sounds ------------------------------------------------------------------------------

def s_tap():
    body = sweep(1500, 780, 0.07, 'fast') * env(int(0.07 * SR), 0.001, 0.03)
    click = hp(noise(0.006), 3000) * env(int(0.006 * SR), 0.0005, 0.002)
    return mix((body, 0, 1), (click, 0, 0.25))


def s_back():
    a = sweep(900, 620, 0.06, 'fast') * env(int(0.06 * SR), 0.001, 0.03)
    b = sweep(640, 430, 0.08, 'fast') * env(int(0.08 * SR), 0.001, 0.04)
    return mix((a, 0, 0.8), (b, 0.055, 1))


def s_select():
    m = inst('marimba', [(0, 0.5, 'G5'), (0.12, 0.8, 'C6')], 100, 0.6)
    g = inst('glock', [(0.12, 0.5, 'C7')], 70, 0.5)
    return mix((m, 0, 1), (g, 0.06, 0.25))


def s_open():
    w = moving_bp(noise(0.35), 500, 3200, q=3) * env(int(0.35 * SR), 0.12, 0.15)
    c = inst('celesta', [(0, 1, 'E6'), (0.1, 1, 'A6')], 90, 0.9)
    return mix((w, 0, 0.5), (c, 0.16, 0.6))


def s_page():
    n = moving_bp(noise(0.16), 1800, 5200, q=1.5) * env(int(0.16 * SR), 0.02, 0.05)
    return n


def s_whoosh():
    d = 0.55
    path = lambda x: 350 * (1 + 6 * np.sin(np.pi * x) ** 2)  # noqa: E731
    n = moving_bp(noise(d), 0, 0, q=2.5, path=path)
    e = np.sin(np.pi * np.linspace(0, 1, int(d * SR))) ** 2
    return n * e


def s_pop():
    body = sweep(260, 1150, 0.03, 'exp')
    tail = sweep(1150, 900, 0.07, 'lin')
    y = np.concatenate([body, tail]) * env(int(0.1 * SR), 0.001, 0.035)
    click = hp(noise(0.004), 2500) * 0.3
    return mix((y, 0, 1), (click, 0, 1))


def s_boop():
    d = 0.18
    y = sweep(560, 430, d, 'fast', 'soft')
    vib = 1 + 0.02 * np.sin(2 * np.pi * 18 * secs(d))
    return lp(y * vib * env(int(d * SR), 0.004, 0.08), 3000)


def s_collect():
    g = inst('glock', [(0, 0.5, 'B5'), (0.14, 1, 'E6')], 100, 0.7)
    sh = mix((tone(1975.5, 0.05) * env(int(0.05 * SR), 0.001, 0.02), 0, 1),
             (tone(2637, 0.25) * env(int(0.25 * SR), 0.001, 0.09), 0.07, 1))
    return mix((g, 0, 1), (sh, 0, 0.35))


def s_star():
    g = inst('glock', [(0, 2, 'E6'), (0, 2, 'B6')], 105, 1.2)
    v = inst('vibes', [(0, 2, 'E5'), (0, 2, 'G#5'), (0, 2, 'B5')], 90, 1.2)
    shimmer = sum(tone(f, 1.0) * env(int(1.0 * SR), 0.002, 0.35) * RNG.uniform(0.5, 1)
                  for f in (2637, 3322, 3951, 5274))
    return mix((g, 0, 1), (v, 0, 0.5), (shimmer, 0.02, 0.06))


def s_bump():
    thump = sweep(150, 70, 0.14, 'fast') * env(int(0.14 * SR), 0.002, 0.06)
    d = 0.32
    wob = 1 + 0.18 * np.sin(2 * np.pi * 16 * secs(d)) * np.exp(-secs(d) * 9)
    boing = np.sin(2 * np.pi * np.cumsum(240 * wob) / SR) * env(int(d * SR), 0.003, 0.1)
    return mix((thump, 0, 1), (boing, 0.01, 0.45))


def s_thud():
    d = 0.35
    body = sweep(95, 42, d, 'fast') * env(int(d * SR), 0.002, 0.12)
    dirt = lp(noise(0.12), 600) * env(int(0.12 * SR), 0.001, 0.04)
    return mix((body, 0, 1), (dirt, 0, 0.35))


def s_boost():
    d = 0.7
    roar = moving_bp(noise(d), 300, 2400, q=1.2) * np.linspace(0.2, 1, int(d * SR)) * env(int(d * SR), 0.03, 0.5, 2)
    rise = sweep(180, 720, d, 'exp', 'soft') * env(int(d * SR), 0.05, 0.4, 2)
    return mix((roar, 0, 0.9), (lp(rise, 2500), 0, 0.35))


def s_ping():
    d = 0.9
    p = (tone(1320, d) + 0.25 * tone(2640, d)) * env(int(d * SR), 0.002, 0.3)
    return mix((p, 0, 1), (p, 0.16, 0.3), (p, 0.32, 0.1))


def s_alarm():
    out = []
    for f0, f1 in ((880, 660), (880, 660)):
        a = lp(tone(f0, 0.16, 'soft'), 2600) * env(int(0.16 * SR), 0.01, 0.15, 1)
        b = lp(tone(f1, 0.16, 'soft'), 2600) * env(int(0.16 * SR), 0.01, 0.15, 1)
        out += [fade(a, 0.005, 0.02), fade(b, 0.005, 0.02)]
    return np.concatenate(out)


def s_beep():
    d = 0.16
    y = (tone(880, d) + 0.2 * tone(1760, d)) * env(int(d * SR), 0.003, 0.12, 2)
    return fade(y, 0.003, 0.03)


def s_go():
    d = 0.6
    y = (tone(1318.5, d) + 0.7 * tone(1760, d) + 0.15 * tone(2637, d)) * env(int(d * SR), 0.004, 0.3, 2.5)
    g = inst('glock', [(0, 1, 'E6'), (0, 1, 'A6')], 100, 0.6)
    return mix((fade(y, 0.003, 0.05), 0, 0.8), (g, 0, 0.5))


def s_shutter():
    c1 = hp(noise(0.012), 2000) * env(int(0.012 * SR), 0.0005, 0.004)
    c2 = bp(noise(0.03), 1500, 6000) * env(int(0.03 * SR), 0.001, 0.01)
    whirr = bp(noise(0.12), 800, 2500) * env(int(0.12 * SR), 0.02, 0.05) * 0.2
    return mix((c1, 0, 1), (whirr, 0.01, 1), (c2, 0.075, 0.8))


def s_bloop():
    d = 0.16
    y = sweep(320, 980, d, 'exp') * env(int(d * SR), 0.004, 0.09)
    return mix((y, 0, 1), (y * 0.3, 0.05, 1))


def s_shell():
    c = inst('celesta', [(0, 1, 'C6'), (0.18, 1.5, 'G6')], 100, 1.0)
    v = inst('vibes', [(0.18, 1.5, 'C6')], 80, 1.0)
    return mix((c, 0, 1), (v, 0.09, 0.4), (s_bubbles() * 0.25, 0.05, 1))


def s_drill():
    d = 0.5
    t = secs(d)
    buzz = sweep(85, 105, d, 'lin', 'saw') * (0.6 + 0.4 * np.sin(2 * np.pi * 32 * t))
    grit = bp(noise(d), 1500, 5000) * (0.5 + 0.5 * np.sin(2 * np.pi * 32 * t + 1))
    y = lp(buzz, 1800) + 0.25 * grit
    return fade(y * env(int(d * SR), 0.02, 0.6, 1.5), 0.01, 0.06)


def s_crack():
    out = silence(0.45)
    for i, (at, g) in enumerate(((0, 1), (0.05, 0.6), (0.09, 0.8), (0.17, 0.4), (0.25, 0.25))):
        d = 0.05 + 0.03 * RNG.random()
        f = RNG.uniform(1800, 3800)
        b = bp(noise(d), f * 0.7, f * 1.3, 2) * env(int(d * SR), 0.0005, 0.012)
        a = int(at * SR)
        out[a:a + len(b)] += b * g
    low = sweep(160, 70, 0.2, 'fast') * env(int(0.2 * SR), 0.001, 0.06)
    return mix((out, 0, 1), (low, 0, 0.35))


def s_splash():
    d = 0.75
    body = moving_bp(noise(d), 2600, 500, q=0.9) * env(int(d * SR), 0.004, 0.25, 3)
    drops = silence(0.8)
    for _ in range(9):
        at = RNG.uniform(0.08, 0.55)
        f0 = RNG.uniform(900, 2200)
        b = sweep(f0, f0 * 1.8, 0.05, 'exp') * env(int(0.05 * SR), 0.002, 0.02)
        a = int(at * SR)
        drops[a:a + len(b)] += b * RNG.uniform(0.2, 0.5)
    return mix((body, 0, 1), (drops, 0, 0.35))


def s_bubbles():
    out = silence(0.65)
    for i in range(8):
        at = i * 0.07 + RNG.uniform(0, 0.03)
        f0 = RNG.uniform(380, 900)
        d = RNG.uniform(0.05, 0.09)
        b = sweep(f0, f0 * 2.1, d, 'exp') * env(int(d * SR), 0.003, d / 2)
        a = int(at * SR)
        out[a:a + len(b)] += b * RNG.uniform(0.5, 1)
    return out


def s_sparkle():
    out = silence(0.9)
    scale = [2093, 2349, 2637, 3136, 3520, 4186, 4699, 5274]
    for i in range(10):
        at = i * 0.045 + RNG.uniform(0, 0.015)
        f = scale[(i * 3 + int(RNG.integers(0, 3))) % len(scale)]
        d = 0.35
        b = (tone(f, d) + 0.15 * tone(f * 2.01, d)) * env(int(d * SR), 0.001, 0.08)
        a = int(at * SR)
        out[a:a + len(b)] += b * (1 - i / 14)
    g = inst('glock', [(0, 1, 'C7'), (0.1, 1, 'G7')], 70, 0.7)
    return mix((out, 0, 0.7), (g, 0, 0.4))


def s_chime():
    return inst('chimes', [(0, 3, 'E6')], 90, 1.6)


def s_correct():
    v = inst('vibes', [(0, 0.8, 'E5'), (0.28, 1.6, 'A5'), (0.28, 1.6, 'C#6')], 110, 1.1)
    g = inst('glock', [(0, 0.5, 'E6'), (0.28, 1, 'A6')], 90, 0.9)
    return mix((v, 0, 1), (g, 0, 0.45))


def s_wrong():
    out = []
    for f0, f1, d in ((392, 370, 0.17), (311, 262, 0.3)):
        y = lp(sweep(f0, f1, d, 'lin', 'soft'), 1400) * env(int(d * SR), 0.006, d * 0.7, 2)
        out.append(fade(y, 0.004, 0.04))
    return np.concatenate([out[0], silence(0.04), out[1]])


def s_unlock():
    notes = ['C5', 'D5', 'E5', 'G5', 'A5', 'C6', 'D6', 'E6', 'G6']
    harp = inst('harp', [(i * 0.09, 1.5, n) for i, n in enumerate(notes)], 96, 1.6)
    g = inst('glock', [(0, 2, 'C7'), (0, 2, 'G6')], 96, 1.1)
    return mix((harp, 0, 1), (g, 0.42, 0.55), (s_sparkle(), 0.45, 0.25))


def s_card():
    w = s_whoosh()[: int(0.4 * SR)]
    c = inst('celesta', [(0, 2, 'C6'), (0, 2, 'E6'), (0, 2, 'G6')], 90, 1.2)
    v = inst('vibes', [(0, 2, 'C5'), (0, 2, 'G5')], 80, 1.2)
    return mix((w, 0, 0.45), (c, 0.18, 0.8), (v, 0.18, 0.4))


def applause(d, density=900):
    """Many short, slightly different claps: sounds like a happy crowd."""
    out = silence(d + 0.1)
    n = int(density * d)
    for _ in range(n):
        at = RNG.uniform(0, d)
        cd = RNG.uniform(0.008, 0.02)
        f = RNG.uniform(900, 2600)
        c = bp(noise(cd), f * 0.6, min(f * 1.8, 9000), 1) * np.exp(-np.linspace(0, 6, int(cd * SR)))
        a = int(at * SR)
        out[a:a + len(c)] += c * RNG.uniform(0.3, 1)
    shape = np.minimum(1, np.linspace(0, 6, len(out))) * np.exp(-np.linspace(0, 1, len(out)) * 1.6)
    return out * shape


def s_cheer():
    fan = inst('trumpet', [(0, 0.3, 'C5'), (0.3, 0.3, 'E5'), (0.6, 1.2, 'G5')], 100, 1.1)
    fan2 = inst('horn', [(0, 0.3, 'G4'), (0.3, 0.3, 'C5'), (0.6, 1.2, 'E5')], 96, 1.1)
    return mix((applause(1.6), 0, 1), (fan, 0, 0.5), (fan2, 0, 0.35), (s_sparkle(), 0.3, 0.3))


def s_levelup():
    notes = ['C5', 'E5', 'G5', 'C6', 'E6', 'G6', 'C7']
    g = inst('glock', [(i * 0.12, 1, n) for i, n in enumerate(notes)], 96, 1.4)
    h = inst('harp', [(i * 0.12, 1.5, n) for i, n in enumerate(notes)], 90, 1.4)
    v = inst('vibes', [(0.84, 2, 'C5'), (0.84, 2, 'E5'), (0.84, 2, 'G5')], 96, 1.0)
    return mix((g, 0, 0.6), (h, 0, 0.8), (v, 0.42, 0.6))


def s_wind():
    d = 1.4
    x = np.linspace(0, 1, int(d * SR))
    path = lambda x: 500 + 900 * np.sin(np.pi * x) ** 2 + 200 * np.sin(2 * np.pi * 3 * x)  # noqa: E731
    w = moving_bp(noise(d), 0, 0, q=3, path=path)
    return w * np.sin(np.pi * x) ** 1.5


def s_hop():
    d = 0.16
    y = sweep(300, 760, d, 'exp', 'soft') * env(int(d * SR), 0.004, 0.08)
    return lp(y, 3500)


def s_slide():
    d = 0.4
    shh = moving_bp(noise(d), 4200, 2200, q=1.4) * env(int(d * SR), 0.02, 0.25, 2)
    whistle = sweep(980, 520, d, 'exp') * env(int(d * SR), 0.02, 0.2, 2)
    return mix((shh, 0, 1), (whistle, 0, 0.12))


def s_zap():
    d = 0.22
    y = sweep(2200, 260, d, 'exp', 'soft')
    ring = np.sin(2 * np.pi * 75 * secs(d))
    return lp(y * (0.7 + 0.3 * ring), 5000) * env(int(d * SR), 0.002, 0.09)


# name: (maker, level dB, reverb amount 0-100)
SOUNDS = {
    'tap': (s_tap, -8, 0), 'back': (s_back, -8, 0), 'select': (s_select, -4, 15), 'open': (s_open, -5, 20),
    'page': (s_page, -9, 10), 'whoosh': (s_whoosh, -5, 20), 'pop': (s_pop, -5, 10), 'boop': (s_boop, -6, 10),
    'collect': (s_collect, -4, 20), 'star': (s_star, -3, 35), 'bump': (s_bump, -4, 10), 'thud': (s_thud, -3, 10),
    'boost': (s_boost, -4, 15), 'ping': (s_ping, -6, 30), 'alarm': (s_alarm, -8, 15), 'beep': (s_beep, -6, 10),
    'go': (s_go, -4, 25), 'shutter': (s_shutter, -4, 10), 'bloop': (s_bloop, -5, 25), 'shell': (s_shell, -4, 30),
    'drill': (s_drill, -8, 10), 'crack': (s_crack, -4, 20), 'splash': (s_splash, -4, 25),
    'bubbles': (s_bubbles, -6, 25), 'sparkle': (s_sparkle, -6, 35), 'chime': (s_chime, -5, 30),
    'correct': (s_correct, -3, 25), 'wrong': (s_wrong, -6, 15), 'unlock': (s_unlock, -3, 35),
    'card': (s_card, -4, 30), 'cheer': (s_cheer, -3, 25), 'levelup': (s_levelup, -3, 35),
    'wind': (s_wind, -8, 20), 'hop': (s_hop, -6, 10), 'slide': (s_slide, -7, 15), 'zap': (s_zap, -6, 20),
}


def finish(name, y, level, verb):
    y = fade(norm(y, 0), 0.0015, 0.015)
    y = np.concatenate([y, silence(0.25 if verb else 0.02)])
    wav, wet = os.path.join(TMP, 'a.wav'), os.path.join(TMP, 'b.wav')
    sf.write(wav, y.astype(np.float32), SR, subtype='FLOAT')
    fx = ['highpass', '60']
    if verb:
        fx += ['reverb', str(verb), '50', '40', '100', '0', str(-10 + verb / 10)]
    subprocess.run(['sox', wav, wet] + fx + ['channels', '1'], check=True, capture_output=True)
    y, _ = sf.read(wet)
    if y.ndim > 1:
        y = y.mean(axis=1)
    loud = np.where(np.abs(y) > 10 ** (-62 / 20))[0]
    y = y[: loud[-1] + int(0.02 * SR)] if len(loud) else y
    y = fade(norm(y, level), 0.001, 0.02)
    sf.write(wav, y.astype(np.float32), SR, subtype='FLOAT')
    mp3 = os.path.join(ROOT, 'public', 'audio', 'sfx', name + '.mp3')
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', wav, '-ac', '1', '-codec:a', 'libmp3lame',
                    '-b:a', '96k', mp3], check=True)
    return len(y) / SR


def main():
    global SOUNDFONT
    ap = argparse.ArgumentParser()
    ap.add_argument('--only')
    ap.add_argument('--soundfont', default=SOUNDFONT)
    args = ap.parse_args()
    SOUNDFONT = args.soundfont
    os.makedirs(os.path.join(ROOT, 'public', 'audio', 'sfx'), exist_ok=True)
    for name in (args.only.split(',') if args.only else SOUNDS):
        make, level, verb = SOUNDS[name]
        d = finish(name, make(), level, verb)
        print(f'{name:10s} {d:4.2f}s', flush=True)


if __name__ == '__main__':
    main()
