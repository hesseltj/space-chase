"""Composes the Space Chase score and renders it with an orchestral General MIDI soundfont.

Every cue is written here as notes and chord symbols (see score.py), rendered with FluidSynth,
put in a concert hall with sox, levelled, and cut into a seamless loop.

Usage:
  python tools/music/compose.py [--only title,map] [--soundfont path.sf3] [--keep-midi]
Needs fluidsynth, sox and ffmpeg on the PATH, plus numpy, scipy, soundfile and mido.
Default soundfont: MuseScore General (MIT), /usr/share/sounds/sf3/MuseScore_General_Full.sf3.
Writes public/audio/music/<cue>.mp3 and src/audio/music-manifest.json.
"""
import argparse
import json
import os
import subprocess
import sys
import tempfile

import numpy as np
import soundfile as sf
from scipy.ndimage import minimum_filter1d, uniform_filter1d

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from score import Song, voicing, bass_of, transpose, chord, fifth_above, pitch  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
SR = 44100


# ---------------------------------------------------------------------------------------------
# Writing helpers

PROGS = []  # every progression written, for the harmony checker


def prog(spec, beats=4, start=0):
    """'C | G/B | Am F' -> [(beat, beats, 'C'), ...]; chords inside a bar split it evenly."""
    out, t = [], start
    PROGS.append(out)
    for bar in spec.split('|'):
        cs = bar.split()
        if not cs:
            continue
        d = beats / len(cs)
        for c in cs:
            out.append((t, d, c))
            t += d
    return out


def merged(ch):
    """Joins repeated chords so held parts don't re-strike."""
    out = []
    for t, d, c in ch:
        if out and out[-1][2] == c:
            out[-1] = (out[-1][0], out[-1][1] + d, c)
        else:
            out.append((t, d, c))
    return out


def held(part, ch, low, high, n=4, vel=64, legato=1.0, merge=True):
    prev = None
    for t, d, c in (merged(ch) if merge else ch):
        v = voicing(c, low, high, prev, n)
        prev = v
        part.notes(t, d * legato, v, vel)


def arp(part, ch, low, high, n, pat, step=0.5, vel=60, ring=1.5, accent=8, every=None):
    """Broken chords: pat indexes into an n-note voicing of each chord."""
    prev = None
    every = every or len(pat)
    for t, d, c in merged(ch):
        v = voicing(c, low, high, prev, n)
        prev = v
        k = int(round(d / step))
        for i in range(k):
            p = v[pat[i % len(pat)] % len(v)]
            # Let notes ring, but not far into the next chord.
            dur = min(step * ring, d - i * step + 0.12)
            part.note(t + i * step, dur, p, vel + (accent if i % every == 0 else 0))


def roots(part, ch, octave=2, rhythm=((0, 4),), vel=70, merge=False):
    """Bass notes: rhythm is (offset, beats[, semitones above the bass]) repeated across each chord."""
    span = max(o + d for o, d, *_ in rhythm)
    for t, d, c in (merged(ch) if merge else ch):
        b = bass_of(c, octave)
        k = 0.0
        while k < d - 1e-6:
            for o, du, *iv in rhythm:
                if k + o < d - 1e-6:
                    part.note(t + k + o, min(du, d - k - o), b + (iv[0] if iv else 0), vel)
            k += span


def timp_pitch(sym, low=41, high=55):
    """Timpani note for a chord's bass (kept in the drums' real range)."""
    p = bass_of(sym, 2)
    while p < low:
        p += 12
    while p > high:
        p -= 12
    return p


def roll(part, beat, dur, p, v0, v1, step=0.125):
    k = int(round(dur / step))
    for i in range(k):
        part.note(beat + i * step, step * 1.2, p, int(v0 + (v1 - v0) * i / max(1, k - 1)))


def groove(dr, bar0, nbars, pat, beats=4, vel=(110, 86, 52)):
    """Drum grid: {'kick': 'x...x...'}; X loud, x normal, o soft, . rest."""
    for b in range(nbars):
        for name, s in pat.items():
            step = beats / len(s)
            for i, ch in enumerate(s):
                if ch in 'Xxo':
                    dr.hit((bar0 + b) * beats + i * step, name, vel['Xxo'.index(ch)])


def harmony(spec, start, ch, below=3):
    """A second voice under a melody: for each note, the nearest chord tone at least `below` semitones lower."""
    out, t = [], start
    for tok in spec.split():
        if tok == '|':
            continue
        n, d = tok.split(':')
        if n == 'r':
            out.append(tok)
        else:
            sym = next(c for s0, du, c in ch if s0 <= t + 1e-6 < s0 + du)
            root, ints, bass = chord(sym)
            pcs = {(root + i) % 12 for i in ints}
            p = pitch(n) - below
            while p % 12 not in pcs:
                p -= 1
            out.append(f'{p}:{d}')
        t += float(d.rstrip('+'))
    return ' '.join(out)


def chords_tr(spec, n):
    return ' | '.join(' '.join(transpose(c, n) for c in bar.split()) for bar in spec.split('|'))


# ---------------------------------------------------------------------------------------------
# The main theme (heard on the title screen, the map and the finale).

THEME_A = ('G4:1 C5:1 E5:1.5 D5:.5 | D5:2 G4:1 B4:1 | C5:1 E5:1 A5:1.5 G5:.5 | F5:3 A4:1 | '
           'G4:1 C5:1 E5:1 G5:1 | A5:1.5 G5:.5 F5:1 D5:1 | C5:1 A4:1 F5:1.5 E5:.5 | D5:4')
THEME_B = ('G4:1 C5:1 E5:1.5 D5:.5 | D5:2 G4:1 B4:1 | C5:1 E5:1 A5:1.5 G5:.5 | F5:3 A4:1 | '
           'G4:1 C5:1 E5:1 G5:1 | A5:1.5 G5:.5 F5:1 D5:1 | F5:1.5 E5:.5 D5:1 B4:1 | C5:2 r:2')
THEME_CH_A = 'C | G/B | Am | F | C | F | Dm7 | G'
THEME_CH_B = 'C | G/B | Am | F | C | F | Dm7 G7 | C G'
# Horns' answering line under the melody's second statement.
THEME_COUNTER = ('E4:2 G4:2 | G4:2 D4:2 | E4:2 C4:2 | C4:2 F4:2 | E4:2 G4:2 | A4:2 C5:2 | A4:2 B4:2 | '
                 'G4:2 D4:1 B3:1')


def title():
    s = Song(bpm=112, bars=16, seed=1)
    A, B = prog(THEME_CH_A), prog(THEME_CH_B, start=32)
    ch = A + B
    strings = s.part('strings', 'strings', 96, 58)
    strings.cc(0, 11, 82).swell(24, 8, 82, 100).swell(60, 4, 112, 90)
    held(strings, A, 52, 76, 4, 52)
    held(strings, B, 52, 79, 5, 62)
    violins = s.part('violins', 'strings2', 127, 38)
    violins.cc(0, 11, 100)
    violins.line(32, THEME_B, 92, legato=1.0, octave_shift=1)
    held(violins, A, 72, 86, 1, 44)
    horn = s.part('horn', 'horn', 112, 50)
    horn.line(0, THEME_A, 92, legato=0.98)
    horn.line(32, THEME_COUNTER, 64)
    trumpet = s.part('trumpet', 'trumpet', 112, 76)
    trumpet.line(32, THEME_B, 90, legato=0.96)
    trumpet.notes(62, 0.5, [67, 71], 92).notes(63, 0.9, [67, 71], 100)
    bones = s.part('trombone', 'trombone', 60, 88)
    held(bones, B[:-1], 43, 62, 3, 62)
    bones.notes(62, 0.5, [43, 50, 59], 88).notes(63, 0.9, [43, 50, 59], 96)
    cello = s.part('cello', 'cello', 127, 80)
    for t, d, c in ch:
        b = bass_of(c, 2)
        for i, o in enumerate([0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5][:int(d * 2)]):
            iv = [0, 0, 12, 0, 0, 0, 12, 7][i]
            cello.note(t + o, 0.32, b + iv, 84 if i % 4 == 0 else 66)
    bass = s.part('bass', 'bass', 100, 92)
    roots(bass, ch, 2, ((0, 2), (2, 2)), 74)
    harp = s.part('harp', 'harp', 92, 32)
    arp(harp, A, 48, 84, 5, [0, 1, 2, 3, 4, 3, 2, 1], 0.5, 62, ring=2)
    arp(harp, B, 48, 84, 5, [0, 1, 2, 3, 4, 3, 2, 1], 0.5, 50, ring=2)
    timp = s.part('timpani', 'timpani', 100, 60)
    for t, d, c in A:
        timp.note(t, 1, timp_pitch(c), 70)
    for t, d, c in B[:-2]:
        timp.note(t, 1, timp_pitch(c), 88)
        if d >= 4:
            timp.note(t + 2, 1, timp_pitch(c), 70)
    timp.note(60, 1, timp_pitch('C'), 92)
    timp.note(62, 0.5, timp_pitch('G'), 96).note(63, 1, timp_pitch('G'), 104)
    roll(timp, 30, 2, timp_pitch('G'), 40, 100)
    glock = s.part('glock', 'glock', 110, 70)
    glock.line(32, THEME_B, 58, legato=0.5, octave_shift=1)
    choir = s.part('choir', 'choir', 110, 64)
    choir.cc(0, 11, 100)
    held(choir, B[:-1], 60, 76, 3, 52)
    dr = s.drums(96)
    dr.hit(0, 'crash', 64).hit(32, 'crash', 96).hit(16, 'triangle', 50).hit(48, 'triangle', 56)
    roll(dr, 30, 2, 38, 28, 92)
    return s, dict(reverb=(46, 45, 100, 100, 16, -3), rms=-17, gain=0.72)


def map_():
    s = Song(bpm=84, bars=16, seed=2)
    A = prog(chords_tr(THEME_CH_A, 5))
    B = prog(chords_tr(THEME_CH_B, 5), start=32)
    ch = A + B
    celesta = s.part('celesta', 'celesta', 127, 70)
    celesta.line(0, THEME_A, 90, legato=0.9, tr=5)
    flute = s.part('flute', 'flute', 100, 52)
    flute.line(32, THEME_B, 70, legato=0.96, tr=5)
    clar = s.part('clarinet', 'clarinet', 100, 60)
    clar.line(32, THEME_COUNTER, 58, legato=0.98, tr=5)
    harp = s.part('harp', 'harp', 96, 34)
    arp(harp, ch, 48, 79, 4, [0, 1, 2, 3, 2, 1, 2, 1], 0.5, 56, ring=2.2)
    pad = s.part('strings', 'strings2', 92, 64)
    pad.cc(0, 11, 92)
    held(pad, ch, 53, 74, 3, 48)
    pizz = s.part('pizz', 'pizz', 118, 84)
    for t, d, c in ch:
        b = bass_of(c, 2)
        pizz.note(t, 0.5, b, 70)
        if d >= 4:
            pizz.note(t + 2, 0.5, fifth_above(c, b), 58)
    vibes = s.part('vibes', 'vibes', 104, 80)
    for t, d, c in ch[::2]:
        v = voicing(c, 66, 79)
        vibes.note(t, 3, v[-1], 64)
    dr = s.drums(110)
    for bar in range(0, 16, 4):
        dr.hit(bar * 4, 'triangle', 44)
    return s, dict(reverb=(55, 50, 100, 100, 20, -2), rms=-20, gain=0.66)


def story_adventure():
    s = Song(bpm=120, bars=16, seed=3)
    A = prog('D | G | D/F# | A7 | Bm7 | G | Em7 A7 | D')
    B = prog('D | G | D/F# | A7 | Bm7 | G | Em7 A7 | D A7', start=32)
    ch = A + B
    m1 = ('A4:.5 D5:.5 F#5:.5 A5:.5 B5:.5 A5:.5 F#5:1 | G5:.5 F#5:.5 E5:.5 D5:.5 B4:1 r:1 | '
          'A4:.5 D5:.5 F#5:.5 A5:.5 D6:1 A5:1 | C#6:.5 B5:.5 A5:.5 G5:.5 E5:2')
    m2 = ('F#5:.5 D5:.5 B4:.5 D5:.5 F#5:.5 B5:.5 A5:1 | G5:.5 B5:.5 G5:.5 D5:.5 B4:1 D5:1 | '
          'E5:.5 G5:.5 B5:.5 A5:.5 G5:.5 E5:.5 C#5:.5 A4:.5')
    flute = s.part('flute', 'flute', 100, 54)
    flute.line(0, m1 + ' | ' + m2 + ' | D5:1.5 F#5:.5 D5:1 r:1', 78, legato=0.85)
    flute.line(48, m2 + ' | D5:1 r:1 G5:.5 E5:.5 C#5:.5 B4:.5', 76, legato=0.85)
    clar = s.part('clarinet', 'clarinet', 96, 62)
    clar.line(32, m1, 74, legato=0.85, octave_shift=-1)
    oboe = s.part('oboe', 'oboe', 84, 70)
    oboe.line(48, harmony(m2, 48, B), 58, legato=0.85)
    pizz = s.part('pizz', 'pizz', 118, 82)
    prev = None
    for t, d, c in ch:
        b = bass_of(c, 2)
        v = voicing(c, 57, 71, prev, 3)
        prev = v
        f = fifth_above(c, b)
        if f > 50:
            f -= 12
        for o in range(int(d)):
            if o % 2 == 0:
                pizz.note(t + o, 0.5, b if o == 0 else f, 76)
            else:
                pizz.notes(t + o, 0.5, v, 58)
    bassoon = s.part('bassoon', 'bassoon', 92, 74)
    for t, d, c in B:
        tones = voicing(c, bass_of(c, 2), bass_of(c, 2) + 14)
        for o in range(int(d)):
            bassoon.note(t + o, 0.45, tones[[0, 1, 2, 1][o % 4] % len(tones)], 66)
    strings = s.part('strings', 'strings', 88, 64)
    strings.cc(0, 11, 90)
    held(strings, A, 57, 74, 3, 44)
    held(strings, B, 57, 78, 4, 54)
    glock = s.part('glock', 'glock', 105, 76)
    for t, d, c in ch:
        if t % 8 == 0:
            glock.note(t, 1, voicing(c, 84, 96)[0], 68)
    dr = s.drums(120)
    groove(dr, 0, 16, {'shaker': 'xoxoxoxo'}, vel=(72, 58, 44))
    for bar in (0, 8):
        dr.hit(bar * 4 * 2, 'triangle', 60)
    return s, dict(reverb=(38, 50, 80, 100, 10, -4), rms=-20, gain=0.6)


def story_tension():
    s = Song(bpm=96, bars=16, seed=4)
    A = prog('Dm | Dm | Bb | Bb | Gm | Gm | A | A7')
    B = prog('Dm | Dm | Bb | Bb | Gm | Eb | Asus4 | A', start=32)
    ch = A + B
    cello = s.part('cello', 'cello', 127, 78)
    for t, d, c in ch:
        b = bass_of(c, 2)
        if b > 45:
            b -= 12
        for i, iv in enumerate([0, 0, 12, 0, 7, 0, 12, 7]):
            cello.note(t + i * 0.5, 0.3, b + iv, 88 if i in (0, 4) else 64)
    bass = s.part('bass', 'bass', 96, 90)
    roots(bass, ch, 2, ((0, 4),), 78, merge=True)
    trem = s.part('tremolo', 'tremolo', 115, 46)
    for bar in range(0, 16, 2):
        trem.swell(bar * 4, 8, 64, 100, 16)
    held(trem, ch, 60, 79, 4, 60)
    horn = s.part('horn', 'horn', 108, 52)
    horn.line(0, 'D4:4 | F4:2 A4:2 | Bb4:4 | F4:2 D4:2 | D4:4 | Bb3:2 D4:2 | C#4:4 | E4:4', 74, legato=1.0)
    horn.line(32, 'A4:1.5 D5:.5 D5:2 | F5:1.5 E5:.5 D5:1 A4:1 | Bb4:1.5 D5:.5 F5:2 | G5:2 F5:1 D5:1 | '
                  'G5:1.5 Bb5:.5 G5:1 D5:1 | Eb5:1.5 D5:.5 C5:1 Bb4:1 | A4:2 D5:1 E5:1 | C#5:4', 92, legato=0.97,
              octave_shift=-1)
    trumpet = s.part('trumpet', 'trumpet', 88, 74)
    trumpet.line(48, 'G5:1.5 Bb5:.5 G5:1 D5:1 | Eb5:1.5 D5:.5 C5:1 Bb4:1 | A4:2 D5:1 E5:1 | C#5:4', 80)
    bones = s.part('trombone', 'trombone', 60, 86)
    held(bones, B, 41, 60, 3, 64)
    timp = s.part('timpani', 'timpani', 104, 60)
    for t, d, c in ch:
        p = timp_pitch(c)
        timp.note(t, 1, p, 92).note(t + 2.5, 0.5, p, 60).note(t + 3, 1, p, 76)
    roll(timp, 26, 6, timp_pitch('A'), 36, 104)
    dr = s.drums(90)
    groove(dr, 8, 8, {'tomlo': 'X.....x.x.......', 'tommid': '..........o..o..'})
    dr.hit(32, 'crash', 92)
    return s, dict(reverb=(42, 55, 100, 100, 12, -3), rms=-18.5, gain=0.6)


def story_mystery():
    s = Song(bpm=72, bars=12, seed=5)
    ch = prog('Amadd9 | Fmaj7 | Dm7 | Esus4 E | Amadd9 | Fmaj7 | Bbmaj7 | Esus4 E | Fmaj7 | Dm7 | Bbmaj7 | Esus4 E')
    celesta = s.part('celesta', 'celesta', 120, 74)
    arp(celesta, ch, 62, 88, 5, [0, 2, 1, 3, 2, 4, 3, 1], 0.5, 50, ring=3)
    vibes = s.part('vibes', 'vibes', 110, 40)
    for t, d, c in merged(ch):
        vibes.note(t + 0.5, 3, voicing(c, 64, 77)[-1], 64)
    pad = s.part('pad', 'pad', 90, 64)
    pad.cc(0, 11, 70)
    for bar in range(0, 12, 4):
        pad.swell(bar * 4, 8, 70, 104).swell(bar * 4 + 8, 8, 104, 70)
    held(pad, ch, 48, 67, 4, 56)
    choir = s.part('choir', 'voice', 100, 54)
    held(choir, ch[5:], 64, 76, 2, 46)
    cello = s.part('cello', 'cello', 88, 84)
    cello.cc(0, 11, 96)
    roots(cello, ch, 2, ((0, 4),), 60, merge=True)
    flute = s.part('flute', 'flute', 104, 56)
    flute.line(16, 'r:1 E5:1.5 B4:.5 C5:1 | A4:4 | r:1 D5:1.5 F5:.5 A5:1 | A5:2 G#5:2 | '
                   'r:1 C5:1 E5:1 G5:1 | F5:3 E5:1 | D5:2 F5:2 | E5:4', 66, legato=1.0)
    dr = s.drums(100)
    dr.hit(0, 'chimes', 52).hit(24, 'chimes', 44).hit(32, 'triangle', 40)
    return s, dict(reverb=(70, 40, 100, 100, 24, -1), rms=-21, gain=0.62)


def story_wonder():
    s = Song(bpm=70, bars=12, seed=6)
    ch = prog('Cmaj7 | D/C | Cmaj7 | D/C | Am7 | Em7 | Fmaj7 | Gsus4 G | Am7 | Fmaj7 | Bbmaj7 | Gsus4 G')
    strings = s.part('strings', 'strings2', 104, 56)
    strings.cc(0, 11, 80)
    strings.swell(0, 16, 80, 98).swell(16, 16, 98, 112).swell(32, 12, 112, 100).swell(44, 4, 100, 80)
    held(strings, ch, 48, 76, 5, 54)
    harp = s.part('harp', 'harp', 92, 32)
    arp(harp, ch, 50, 86, 6, [0, 1, 2, 3, 4, 5, 4, 3, 2, 3, 4, 5, 4, 3, 2, 1], 0.25, 48, ring=3, every=8)
    melody = ('E5:2 G5:1 B5:1 | A5:3 F#5:1 | G5:2 E5:1 B4:1 | F#5:3 r:1 | '
              'C5:1 E5:1 A5:1.5 G5:.5 | G5:2 E5:1 D5:1 | C5:1 F5:1 A5:1 C6:1 | C6:2 B5:2 | '
              'A5:1.5 G5:.5 E5:2 | A5:1 G5:1 E5:1 C5:1 | D5:2 F5:1 A5:1 | G5:4')
    flute = s.part('flute', 'flute', 112, 50)
    flute.line(0, melody, 72, legato=1.0)
    horn = s.part('horn', 'horn', 100, 62)
    horn.line(16, ' | '.join(melody.split(' | ')[4:]), 80, legato=1.0, octave_shift=-1)
    violins = s.part('violins', 'strings', 120, 40)
    violins.cc(0, 11, 96)
    violins.line(32, ' | '.join(melody.split(' | ')[8:]), 72, legato=1.0)
    choir = s.part('choir', 'choir', 100, 66)
    held(choir, ch[5:], 60, 76, 3, 50)
    celesta = s.part('celesta', 'celesta', 112, 80)
    for t, d, c in ch:
        v = voicing(c, 79, 91)
        celesta.note(t + 1.5, 1.8, v[-1], 54).note(t + 3.5, 0.5, v[0], 48)
    bass = s.part('bass', 'bass', 92, 88)
    roots(bass, ch, 2, ((0, 4),), 64, merge=True)
    timp = s.part('timpani', 'timpani', 84, 60)
    roll(timp, 46, 2, timp_pitch('G'), 26, 64)
    dr = s.drums(72)
    for bar in (0, 4, 8):
        dr.hit(bar * 4, 'crash', 44 if bar else 52)
    return s, dict(reverb=(68, 40, 100, 100, 22, -1.5), rms=-19.5, gain=0.62)


def game_action():
    s = Song(bpm=138, bars=16, seed=7)
    A = prog('Em | C | G | D | Em | C | Am | B')
    B = prog('C | D | Bm | Em | C | D | Bsus4 | B7', start=32)
    ch = A + B
    mA = ('E5:1.5 B4:.5 E5:1 G5:1 | G5:1.5 F#5:.5 E5:2 | D5:1.5 B4:.5 D5:1 G5:1 | A5:3 F#5:1 | '
          'E5:1.5 B4:.5 E5:1 G5:1 | C6:1.5 B5:.5 A5:1 G5:1 | A5:1.5 G5:.5 E5:1 C5:1 | D#5:2 F#5:2')
    mB = ('G5:2 E5:1 G5:1 | F#5:2 D5:1 A5:1 | B5:2 F#5:1 D5:1 | G5:1.5 F#5:.5 E5:2 | '
          'E5:1 G5:1 C6:1.5 B5:.5 | A5:1.5 F#5:.5 D5:1 F#5:1 | E5:2 F#5:2 | D#5:2 A5:1 F#5:1')
    trumpet = s.part('trumpet', 'trumpet', 120, 74)
    trumpet.line(0, mA, 90, legato=0.92)
    for t, d, c in B:
        v = voicing(c, 64, 76, None, 2)
        trumpet.notes(t, 0.4, v, 86).notes(t + 1.5, 0.4, v, 80)
    horn = s.part('horn', 'horn', 100, 50)
    horn.line(0, mA, 84, legato=0.95, octave_shift=-1)
    horn.line(32, mB, 94, legato=0.97, octave_shift=-1)
    violins = s.part('violins', 'strings2', 127, 36)
    violins.cc(0, 11, 104)
    violins.line(32, mB, 96, legato=1.0)
    strings = s.part('strings', 'strings', 127, 56)
    prev = None
    for t, d, c in ch:
        v = voicing(c, 59, 76, prev, 3)
        prev = v
        for i in range(int(d * 2)):
            strings.note(t + i * 0.5, 0.3, v[[0, 1, 2, 1][i % 4]], 78 if i % 2 == 0 else 62)
    cello = s.part('cello', 'cello', 127, 80)
    for t, d, c in ch:
        b = bass_of(c, 2)
        for i in range(8):
            cello.note(t + i * 0.5, 0.3, b + (12 if i == 6 else 0), 88 if i % 4 == 0 else 70)
    bass = s.part('bass', 'bass', 100, 90)
    roots(bass, ch, 2, ((0, 2), (2, 2)), 80)
    bones = s.part('trombone', 'trombone', 56, 86)
    prev = None
    for t, d, c in A:
        v = voicing(c, 45, 60, prev, 3)
        prev = v
        bones.notes(t, 0.6, v, 84).notes(t + 1.5, 0.5, v, 74)
    held(bones, B, 45, 62, 3, 70)
    timp = s.part('timpani', 'timpani', 100, 62)
    for t, d, c in ch:
        timp.note(t, 1, timp_pitch(c), 92).note(t + 2, 1, timp_pitch(c), 74)
    for bar in (7, 15):
        p = timp_pitch('B')
        for i, o in enumerate([2, 2.5, 3, 3.5]):
            timp.note(bar * 4 + o, 0.5, p, 80 + i * 8)
    glock = s.part('glock', 'glock', 110, 72)
    glock.line(32, mB, 56, legato=0.4)
    dr = s.drums(90)
    beat = {'kick': 'x.....x.x.......', 'snare': '....x.......x...', 'hat': 'x.o.x.o.x.o.x.o.'}
    groove(dr, 0, 7, beat)
    groove(dr, 7, 1, {'kick': 'x.....x.x.......', 'snare': '....x.....oxoxXX', 'hat': 'x.o.x.o.x.o.....'})
    groove(dr, 8, 7, {**beat, 'hat': 'x.x.x.x.x.x.x.x.'})
    groove(dr, 15, 1, {'kick': 'x.....x.x.......', 'snare': '....x...........', 'tomhi': '........x.x.....',
                       'tommid': '............x.x.', 'tomlo': '..............xX'})
    dr.hit(0, 'crash', 100).hit(32, 'crash', 108)
    return s, dict(reverb=(34, 50, 90, 100, 8, -5), rms=-16.5, gain=0.62)


def game_explore():
    s = Song(bpm=108, bars=16, seed=8)
    A = prog('F | C/E | Dm7 | Bb | F | C/E | Bb | C')
    B = prog('Dm7 | Am7 | Bb | F/A | Gm7 | C | F | Csus4 C', start=32)
    ch = A + B
    mA = ('C5:.5 F5:.5 A5:1.5 G5:.5 F5:1 | E5:.5 G5:.5 C6:1.5 Bb5:.5 G5:1 | F5:1.5 E5:.5 D5:1 A4:1 | '
          'Bb4:.5 C5:.5 D5:1 F5:2 | C5:.5 F5:.5 A5:1.5 G5:.5 F5:1 | E5:.5 G5:.5 C6:1.5 Bb5:.5 G5:1 | '
          'F5:1 D5:1 Bb5:1.5 A5:.5 | G5:3 r:1')
    mB = ('D5:.5 F5:.5 A5:1.5 C6:.5 A5:1 | G5:1.5 E5:.5 C5:2 | D5:.5 F5:.5 Bb5:1.5 A5:.5 F5:1 | '
          'C6:1.5 A5:.5 F5:2 | Bb5:1 G5:1 D5:1 F5:1 | E5:1.5 F5:.5 G5:2 | F5:1 A5:1 C6:1 A5:1 | F5:2 E5:2')
    oboe = s.part('oboe', 'oboe', 96, 56)
    oboe.line(0, mA, 76, legato=0.88)
    flute = s.part('flute', 'flute', 100, 50)
    flute.line(32, mB, 78, legato=0.88)
    clar = s.part('clarinet', 'clarinet', 84, 70)
    held(clar, B, 55, 69, 2, 54)
    marimba = s.part('marimba', 'marimba', 100, 40)
    arp(marimba, ch, 60, 79, 4, [0, 2, 3, 1, 2, 3, 1, 2], 0.5, 64, ring=1.2, accent=10, every=4)
    pizz = s.part('pizz', 'pizz', 100, 84)
    for t, d, c in ch:
        b = bass_of(c, 2)
        for o, p, v in ((0, b, 82), (1.5, b, 64), (2, fifth_above(c, b), 72), (3, b + 12, 60))[: 4 if d >= 4 else 2]:
            pizz.note(t + o, 0.5, p, v)
    bassoon = s.part('bassoon', 'bassoon', 84, 76)
    roots(bassoon, B, 2, ((0, 0.45), (2, 0.45, 12)), 62)
    strings = s.part('strings', 'strings', 104, 64)
    strings.cc(0, 11, 88)
    held(strings, B, 53, 72, 3, 46)
    glock = s.part('glock', 'glock', 110, 74)
    for t, d, c in ch:
        if t % 16 == 0:
            glock.note(t, 1, voicing(c, 84, 96)[-1], 70)
    dr = s.drums(105)
    groove(dr, 0, 16, {'shaker': 'xoxoxoxoxoxoxoxo', 'kick': 'o.......o.......'}, vel=(70, 52, 36))
    groove(dr, 8, 8, {'bongo': '......o...o..o..', 'conga': '...o.......o....'}, vel=(70, 58, 46))
    dr.hit(0, 'triangle', 52).hit(32, 'triangle', 58)
    return s, dict(reverb=(36, 50, 85, 100, 8, -4), rms=-18, gain=0.62)


def game_ocean():
    s = Song(bpm=76, bars=24, beats=3, seed=9)
    ch = prog('Ebmaj7 | Ebmaj7 | Abmaj7 | Abmaj7 | Cm7 | Cm7 | Bbsus4 | Bb | '
              'Ebmaj7 | Gm7 | Abmaj7 | Fm7 | Cm7 | Abmaj7 | Bbsus4 | Bb | '
              'Abmaj7 | Gm7 | Fm7 | Ebmaj7/G | Abmaj7 | Abm6 | Bbsus4 | Bb', beats=3)
    harp = s.part('harp', 'harp', 96, 36)
    arp(harp, ch, 46, 79, 4, [0, 1, 2, 3, 2, 1], 0.5, 56, ring=3)
    vibes = s.part('vibes', 'vibes', 100, 82)
    for t, d, c in ch:
        vibes.note(t, 2.8, voicing(c, 64, 77)[-1], 60)
    pad = s.part('pad', 'pad', 92, 60)
    pad.cc(0, 11, 80)
    for bar in range(0, 24, 4):
        pad.swell(bar * 3, 6, 80, 104).swell(bar * 3 + 6, 6, 104, 80)
    held(pad, ch, 53, 70, 4, 54)
    choir = s.part('choir', 'voice', 100, 68)
    held(choir, ch[8:], 63, 75, 2, 44)
    flute = s.part('flute', 'flute', 110, 54)
    flute.line(24, 'Bb4:1 Eb5:1 G5:1 | F5:2 D5:1 | Eb5:1 G5:1 C6:1 | Ab5:2 F5:1 | G5:1.5 F5:.5 Eb5:1 | '
                   'C5:2 Eb5:1 | Eb5:3 | D5:3 | C5:1 Eb5:1 Ab5:1 | Bb5:2 G5:1 | Ab5:1.5 G5:.5 F5:1 | G5:3 | '
                   'C6:1.5 Bb5:.5 Ab5:1 | Cb6:2 Ab5:1 | Eb5:3 | D5:2 r:1', 66, legato=1.0)
    celesta = s.part('celesta', 'celesta', 112, 30)
    for t, d, c in ch[:8]:
        v = voicing(c, 79, 96)
        celesta.note(t + 1.5, 1.5, v[1 % len(v)], 56).note(t + 2.5, 1.5, v[-1], 50)
    cello = s.part('cello', 'cello', 86, 86)
    cello.cc(0, 11, 92)
    roots(cello, ch, 2, ((0, 3),), 56, merge=True)
    dr = s.drums(105)
    for bar in range(0, 24, 4):
        dr.hit(bar * 3, 'chimes', 40)
    return s, dict(reverb=(78, 35, 100, 100, 28, -1), rms=-20.5, gain=0.64)


def finale():
    s = Song(bpm=104, bars=16, seed=10)
    A = prog(chords_tr(THEME_CH_A, 2))
    B = prog(chords_tr(THEME_CH_B, 2), start=32)
    ch = A + B
    violins = s.part('violins', 'strings2', 127, 38)
    violins.cc(0, 11, 100)
    violins.line(0, THEME_A, 96, legato=1.0, tr=2, octave_shift=1)
    violins.line(32, THEME_B, 96, legato=1.0, tr=2, octave_shift=1)
    flute = s.part('flute', 'flute', 88, 52)
    flute.line(0, THEME_A, 64, legato=0.95, tr=2, octave_shift=1)
    strings = s.part('strings', 'strings', 104, 58)
    strings.cc(0, 11, 92)
    held(strings, ch, 50, 76, 4, 56)
    horn = s.part('horn', 'horn', 100, 50)
    horn.line(0, THEME_COUNTER.replace('A4:2 B4:2', 'A4:2 F4:2'), 62, tr=2)
    horn.line(32, THEME_B, 96, legato=0.98, tr=2, octave_shift=-1)
    trumpet = s.part('trumpet', 'trumpet', 104, 76)
    trumpet.line(32, THEME_B, 94, legato=0.96, tr=2)
    trumpet.notes(62, 0.5, [69, 73], 92).notes(63, 0.9, [69, 73], 100)
    bones = s.part('trombone', 'trombone', 58, 88)
    held(bones, B[:-1], 45, 64, 3, 70)
    bones.notes(62, 0.5, [45, 52, 61], 90).notes(63, 0.9, [45, 52, 61], 98)
    cello = s.part('cello', 'cello', 127, 80)
    for t, d, c in ch:
        b = bass_of(c, 2)
        for i in range(int(d * 2)):
            cello.note(t + i * 0.5, 0.32, b + [0, 0, 12, 0, 0, 0, 12, 7][i], 84 if i % 4 == 0 else 66)
    bass = s.part('bass', 'bass', 100, 92)
    roots(bass, ch, 2, ((0, 2), (2, 2)), 78)
    harp = s.part('harp', 'harp', 88, 32)
    arp(harp, A, 50, 86, 5, [0, 1, 2, 3, 4, 3, 2, 1], 0.5, 58, ring=2)
    choir = s.part('choir', 'choir', 92, 64)
    choir.cc(0, 11, 104)
    held(choir, B[:-1], 62, 78, 3, 58)
    bells = s.part('bells', 'chimes', 100, 70)
    for t, d, c in B[:-2]:
        if t % 8 == 0:
            bells.note(t, min(3, d), voicing(c, 74, 86)[-1], 58)
    timp = s.part('timpani', 'timpani', 104, 60)
    for t, d, c in ch[:-2]:
        timp.note(t, 1, timp_pitch(c), 90).note(t + 2, 1, timp_pitch(c), 70)
    timp.note(60, 1, timp_pitch('D'), 96).note(62, 0.5, timp_pitch('A'), 96).note(63, 1, timp_pitch('A'), 106)
    roll(timp, 30, 2, timp_pitch('A'), 46, 104)
    dr = s.drums(92)
    march = {'snare': 'x..o..o.x.o.o.o.'}
    groove(dr, 0, 7, march, vel=(70, 52, 34))
    groove(dr, 8, 7, march, vel=(84, 62, 42))
    roll(dr, 30, 2, 38, 34, 96)
    dr.hit(0, 'crash', 84).hit(32, 'crash', 108).hit(48, 'crash', 84)
    return s, dict(reverb=(48, 45, 100, 100, 16, -3), rms=-16.5, gain=0.7)


def cue_win():
    s = Song(bpm=120, bars=3, seed=11)
    trumpet = s.part('trumpet', 'trumpet', 127, 72)
    trumpet.line(0, 'G4:.333 G4:.333 G4:.334 C5:.5 E5:.5 G5:.5 C6:3', 96, legato=0.9)
    horn = s.part('horn', 'horn', 112, 52)
    horn.line(0, 'E4:.333 E4:.333 E4:.334 G4:.5 C5:.5 E5:.5 G5:3', 88, legato=0.9)
    bones = s.part('trombone', 'trombone', 70, 86)
    bones.notes(0, 0.3, [43, 55], 80).notes(1 / 3, 0.3, [43, 55], 80).notes(2 / 3, 0.3, [43, 55], 84)
    bones.notes(2.5, 3, [36, 48, 55, 64], 100)
    strings = s.part('strings', 'strings', 108, 56)
    strings.line(1, 'C5:.25 D5:.25 E5:.25 F5:.25 G5:.25 A5:.25', 80, legato=1.0)
    strings.notes(2.5, 3, [60, 67, 72, 76, 79, 84], 96)
    harp = s.part('harp', 'harp', 92, 34)
    scale = [60, 62, 64, 65, 67, 69, 71, 72, 74, 76, 77, 79, 81, 83, 84]
    for i, p in enumerate(scale):
        harp.note(1 + i * 0.1, 0.5, p, 60 + i * 2)
    glock = s.part('glock', 'glock', 120, 76)
    glock.line(2.5, 'C6:.25 E6:.25 G6:.25 C7:2', 80, legato=1.0)
    timp = s.part('timpani', 'timpani', 108, 60)
    roll(timp, 0, 2.5, 43, 46, 100)
    timp.note(2.5, 2, 48, 118)
    dr = s.drums(96)
    dr.hit(2.5, 'crash', 110).hit(2.5, 'triangle', 70)
    return s, dict(reverb=(46, 45, 100, 100, 14, -3), rms=-15, gain=0.8, loop=False)


CUES = {
    'title': title, 'map': map_, 'story_adventure': story_adventure, 'story_tension': story_tension,
    'story_mystery': story_mystery, 'story_wonder': story_wonder, 'game_action': game_action,
    'game_explore': game_explore, 'game_ocean': game_ocean, 'finale': finale, 'cue_win': cue_win,
}


# ---------------------------------------------------------------------------------------------
# Rendering

def run(cmd):
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode != 0:
        raise RuntimeError(' '.join(cmd) + '\n' + r.stderr[-2000:])


def limiter(y, threshold=0.89, look=0.004, release=0.06):
    """Look-ahead peak limiter: never lets a sample pass the threshold, eases back over `release`."""
    peak = np.max(np.abs(y), axis=1)
    need = np.minimum(1.0, threshold / np.maximum(peak, 1e-9))
    w = max(1, int(look * SR))
    g = minimum_filter1d(need, size=2 * w + 1, mode='nearest')
    g = uniform_filter1d(g, size=w, mode='nearest')
    r = int(release * SR)
    g = np.minimum(g, minimum_filter1d(g, size=r, origin=-(r // 2) + 1, mode='nearest'))
    g = uniform_filter1d(g, size=r // 4, mode='nearest')
    g = np.minimum(g, need)  # a hard guarantee, in case smoothing lifted a sample
    return y * g[:, None]


def render(name, make, soundfont, tmp, keep_midi=None):
    song, opt = make()
    loop = opt.get('loop', True)
    mid = os.path.join(tmp, name + '.mid')
    repeats = 3 if loop else 1
    song.write(mid, repeats=repeats, tail_beats=song.beats * 4)
    if keep_midi:
        song.write(os.path.join(keep_midi, name + '.mid'), repeats=1, tail_beats=0)
    raw, wet = os.path.join(tmp, name + '-raw.wav'), os.path.join(tmp, name + '-wet.wav')
    run(['fluidsynth', '-ni', '-q', '-R', '0', '-C', '0', '-r', str(SR), '-g', '0.6',
         '-o', 'synth.polyphony=512', '-F', raw, soundfont, mid])
    rv = [str(v) for v in opt['reverb']]
    run(['sox', raw, wet, 'highpass', '28', 'reverb', *rv, 'equalizer', '3200', '1.2q', '1.2',
         'treble', '1.5', '8000'])
    y, sr = sf.read(wet, dtype='float64')
    assert sr == SR and y.ndim == 2
    L = int(round(song.seconds() * SR))
    if loop:
        body = y[L:2 * L]
    else:
        body = y
    active = body[np.max(np.abs(body), axis=1) > 10 ** (-50 / 20)]
    rms = np.sqrt(np.mean(active ** 2))
    y = y * (10 ** (opt['rms'] / 20) / rms)
    y = limiter(y)
    if loop:
        seg = y[L:2 * L].copy()
        # Blend the last moments into what really precedes the loop start, so the seam is exact.
        k = int(0.06 * SR)
        diff = y[2 * L - k:2 * L] - y[L - k:L]
        opt['seam'] = 20 * np.log10(np.sqrt(np.mean(diff ** 2)) / (np.sqrt(np.mean(y[L - k:L] ** 2)) + 1e-9) + 1e-9)
        w = np.linspace(0, 1, k)[:, None]
        seg[-k:] = seg[-k:] * (1 - w) + y[L - k:L] * w
        pre, post = int(0.5 * SR), int(1.0 * SR)
        out = np.concatenate([seg[-pre:], seg, seg[:post]])
        info = dict(file=name + '.mp3', loopStart=0.5, loopEnd=round(0.5 + L / SR, 4), gain=opt['gain'])
    else:
        loud = np.where(np.max(np.abs(y), axis=1) > 10 ** (-60 / 20))[0]
        out = y[: loud[-1] + int(0.05 * SR)] if len(loud) else y
        f = int(0.3 * SR)
        out[-f:] *= np.linspace(1, 0, f)[:, None]
        info = dict(file=name + '.mp3', loopStart=0, loopEnd=0, gain=opt['gain'])
    wav = os.path.join(tmp, name + '.wav')
    sf.write(wav, out.astype(np.float32), SR, subtype='FLOAT')
    mp3 = os.path.join(ROOT, 'public', 'audio', 'music', name + '.mp3')
    run(['ffmpeg', '-y', '-loglevel', 'error', '-i', wav, '-codec:a', 'libmp3lame', '-b:a', '128k', mp3])
    peak = 20 * np.log10(np.max(np.abs(out)) + 1e-9)
    seam = f"  repeat match {opt['seam']:6.1f} dB" if loop else ''
    print(f'{name:16s} {len(out) / SR:6.1f}s  loop {L / SR if loop else 0:5.1f}s  peak {peak:5.1f} dB{seam}', flush=True)
    return info


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--only', help='comma-separated cue names')
    ap.add_argument('--soundfont', default='/usr/share/sounds/sf3/MuseScore_General_Full.sf3')
    ap.add_argument('--keep-midi', help='also save one pass of each cue as MIDI in this folder')
    args = ap.parse_args()
    names = args.only.split(',') if args.only else list(CUES)
    os.makedirs(os.path.join(ROOT, 'public', 'audio', 'music'), exist_ok=True)
    man_path = os.path.join(ROOT, 'src', 'audio', 'music-manifest.json')
    manifest = json.load(open(man_path)) if os.path.exists(man_path) else {}
    with tempfile.TemporaryDirectory() as tmp:
        for n in names:
            manifest[n] = render(n, CUES[n], args.soundfont, tmp, args.keep_midi)
    manifest = {k: manifest[k] for k in CUES if k in manifest}
    with open(man_path, 'w') as f:
        f.write('{\n' + ',\n'.join(f'  "{k}": {json.dumps(v)}' for k, v in manifest.items()) + '\n}\n')


if __name__ == '__main__':
    main()
