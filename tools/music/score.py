"""A tiny scoring toolkit: write parts with note names and chord symbols, export a General MIDI file.

Used by compose.py. Times are in beats; pitches are names like 'C4', 'F#5', 'Bb3' or MIDI numbers.
"""
import random
from itertools import combinations
from math import gcd
import zlib

import mido

NOTE = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}

# General MIDI programs (0-based).
GM = dict(piano=0, celesta=8, glock=9, musicbox=10, vibes=11, marimba=12, strings=48, strings2=49, tremolo=44,
          pizz=45, harp=46, timpani=47, choir=52, voice=53, trumpet=56, trombone=57, tuba=58, horn=60, brass=61,
          oboe=68, bassoon=70, clarinet=71, piccolo=72, flute=73, cello=42, bass=43, violin=40, viola=41,
          pad=89, padhalo=94, bell=14, chimes=14, kalimba=108)

# Drum notes on channel 10.
DR = dict(kick=36, snare=38, rim=37, clap=39, hat=42, hatopen=46, pedal=44, crash=49, ride=51, splash=55, china=52,
          tomlo=45, tommid=47, tomhi=50, shaker=70, tamb=54, triangle=81, triangle_m=80, woodblock=76, chimes=84,
          cymroll=49, bongo=60, conga=63, cabasa=69)

CHORD = {
    '': (0, 4, 7), 'm': (0, 3, 7), '7': (0, 4, 7, 10), 'maj7': (0, 4, 7, 11), 'm7': (0, 3, 7, 10), 'sus4': (0, 5, 7),
    'sus2': (0, 2, 7), 'add9': (0, 4, 7, 14), 'madd9': (0, 3, 7, 14), 'dim': (0, 3, 6), 'aug': (0, 4, 8), '6': (0, 4, 7, 9),
    'm6': (0, 3, 7, 9), '9': (0, 4, 7, 10, 14), 'maj9': (0, 4, 7, 11, 14), '5': (0, 7),
}


def pitch(n):
    if isinstance(n, int):
        return n
    if n.isdigit():
        return int(n)
    name = n[0].upper()
    i = 1
    acc = 0
    while i < len(n) and n[i] in '#b':
        acc += 1 if n[i] == '#' else -1
        i += 1
    octave = int(n[i:])
    return 12 * (octave + 1) + NOTE[name] + acc


def chord(sym):
    """'Am7' -> (root pitch class, intervals, bass pitch class). Slash chords like 'G/B' set the bass."""
    bass = None
    if '/' in sym:
        sym, b = sym.split('/')
        bass = (NOTE[b[0]] + (1 if '#' in b else -1 if 'b' in b[1:] else 0)) % 12
    root = NOTE[sym[0]]
    rest = sym[1:]
    if rest[:1] in ('#', 'b'):
        root += 1 if rest[0] == '#' else -1
        rest = rest[1:]
    root %= 12
    return root, CHORD[rest], root if bass is None else bass


def voicing(sym, low, high, prev=None, n=None):
    """Chord tones between low and high (MIDI). With n, picks an n-note voicing the way an arranger would:
    every chord tone present, no muddy semitone neighbours or low close thirds, root or fifth doubled,
    and as little movement as possible from the previous chord."""
    root, ints, _ = chord(sym)
    pcs = sorted({(root + i) % 12 for i in ints})
    notes = [p for p in range(low, high + 1) if p % 12 in pcs]
    if n is None:
        return notes
    if len(notes) <= n:
        return notes
    key = (sym, low, high, tuple(prev) if prev else None, n)
    if key in _VCACHE:
        return _VCACHE[key]
    third = {(root + i) % 12 for i in ints if i in (3, 4)}
    colour = {(root + i) % 12 for i in ints if i in (10, 11, 14, 2, 9)}
    mid = (low + high) / 2
    best, score = None, 1e9
    for cand in combinations(notes, n):
        used = {p % 12 for p in cand}
        s = 20 * (min(n, len(pcs)) - len(used))
        for a, b in zip(cand, cand[1:]):
            gap = b - a
            if gap == 1:
                s += 12
            if gap > 12:
                s += (gap - 12) * 1.5
            if a < 52 and gap < 5:
                s += 6
            if a >= 60 and gap > 7:
                s += (gap - 7) * 0.8
        if cand[0] % 12 in colour:
            s += 4
        for pc in third | colour:
            if sum(1 for p in cand if p % 12 == pc) > 1:
                s += 5
        if prev and len(prev) == n:
            s += sum(abs(a - b) for a, b in zip(cand, prev)) * 0.8
        else:
            s += abs(sum(cand) / n - mid) * 0.6
        if s < score:
            best, score = list(cand), s
    _VCACHE[key] = best
    return best


_VCACHE = {}


def bass_of(sym, octave=2):
    _, _, b = chord(sym)
    return 12 * (octave + 1) + b


class Part:
    def __init__(self, song, name, program, channel, vol=100, pan=64, drums=False):
        self.song, self.name, self.program, self.channel = song, name, program, channel
        self.vol, self.pan, self.drums = vol, pan, drums
        self.events = []  # (beat, kind, data)
        self.human = 0.012 if not drums else 0.006

    def note(self, beat, dur, p, vel=80):
        if p is None:
            return self
        self.events.append((beat, 'n', (pitch(p), dur, vel)))
        return self

    def notes(self, beat, dur, ps, vel=80, strum=0.0):
        for i, p in enumerate(ps):
            self.note(beat + i * strum, dur - i * strum, p, vel)
        return self

    def cc(self, beat, ctrl, val):
        self.events.append((beat, 'c', (ctrl, int(max(0, min(127, val))))))
        return self

    def swell(self, beat, dur, a, b, steps=12, ctrl=11):
        for i in range(steps + 1):
            self.cc(beat + dur * i / steps, ctrl, a + (b - a) * i / steps)
        return self

    def line(self, beat, spec, vel=84, legato=0.95, octave_shift=0, tr=0):
        """A melody: 'E5:1 D5:.5 C5:.5 r:1 G4:2' (note:beats, r = rest, + after duration = accent, | ignored)."""
        t = beat
        for tok in spec.split():
            if tok == '|':
                continue
            n, d = tok.split(':')
            accent = d.endswith('+')
            d = float(d.rstrip('+'))
            if n != 'r':
                v = vel + (14 if accent else 0)
                self.note(t, d * legato, pitch(n) + 12 * octave_shift + tr, v)
            t += d
        return t

    def hit(self, beat, drum, vel=90, dur=0.25):
        return self.note(beat, dur, DR[drum] if isinstance(drum, str) else drum, vel)


class Song:
    def __init__(self, bpm, bars, beats=4, seed=1):
        self.bars, self.beats = bars, beats
        # FluidSynth starts notes on 64-sample blocks and counts time in whole milliseconds. When a loop
        # lasts a multiple of 640 ms (28224 samples at 44.1 kHz) every repeat renders bit-for-bit the
        # same, so the seam is perfect. Nudge the tempo (by about 1%) to get there.
        step = 640000 // gcd(self.length, 640000)
        self.tempo_us = max(step, round(60e6 / bpm / step) * step)
        self.bpm = 60e6 / self.tempo_us
        self.parts = []
        self.rng = random.Random(seed)
        self._ch = 0

    @property
    def length(self):
        return self.bars * self.beats

    def seconds(self):
        return self.length * self.tempo_us / 1e6

    def part(self, name, program, vol=100, pan=64):
        ch = self._ch
        self._ch += 1
        if self._ch == 9:
            self._ch = 10
        p = Part(self, name, GM[program] if isinstance(program, str) else program, ch, vol, pan)
        self.parts.append(p)
        return p

    def drums(self, vol=100, pan=64):
        p = Part(self, 'drums', 0, 9, vol, pan, drums=True)
        self.parts.append(p)
        return p

    def write(self, path, repeats=1, tail_beats=0):
        tpb = 480
        mid = mido.MidiFile(type=1, ticks_per_beat=tpb)
        meta = mido.MidiTrack()
        meta.append(mido.MetaMessage('set_tempo', tempo=self.tempo_us, time=0))
        meta.append(mido.MetaMessage('time_signature', numerator=self.beats, denominator=4, time=0))
        mid.tracks.append(meta)
        total = self.length * repeats + tail_beats
        for p in self.parts:
            tr = mido.MidiTrack()
            ev = []
            ev.append((0, 0, mido.Message('program_change', channel=p.channel, program=p.program)))
            ev.append((0, 0, mido.Message('control_change', channel=p.channel, control=7, value=p.vol)))
            ev.append((0, 0, mido.Message('control_change', channel=p.channel, control=10, value=p.pan)))
            ev.append((0, 0, mido.Message('control_change', channel=p.channel, control=11, value=110)))
            ev.append((0, 0, mido.Message('control_change', channel=p.channel, control=91, value=0)))
            ev.append((0, 0, mido.Message('control_change', channel=p.channel, control=93, value=0)))
            for r in range(repeats):
                # Same humanizing on every repeat, so the loop renders identically each time round.
                rng = random.Random(zlib.crc32(p.name.encode()))
                off = r * self.length
                for beat, kind, data in p.events:
                    b = beat + off
                    if kind == 'n':
                        pt, dur, vel = data
                        j = rng.uniform(-p.human, p.human) * self.bpm / 60 if beat > 0 else 0
                        on = max(0, round((b + j) * tpb))
                        offt = max(on + 1, round((b + j + dur) * tpb))
                        v = int(max(1, min(127, vel + rng.randint(-5, 5))))
                        ev.append((on, 2, mido.Message('note_on', channel=p.channel, note=pt, velocity=v)))
                        ev.append((offt, 1, mido.Message('note_off', channel=p.channel, note=pt, velocity=0)))
                    else:
                        ctrl, val = data
                        ev.append((round(b * tpb), 0, mido.Message('control_change', channel=p.channel, control=ctrl, value=val)))
            ev.sort(key=lambda e: (e[0], e[1]))
            last = 0
            for t, _, m in ev:
                tr.append(m.copy(time=t - last))
                last = t
            tr.append(mido.MetaMessage('end_of_track', time=max(0, total * tpb - last)))
            mid.tracks.append(tr)
        mid.save(path)


NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B']


def transpose(sym, n):
    """Moves a chord symbol by n semitones ('G/B' + 2 -> 'A/Db')."""
    def one(s):
        root = NOTE[s[0]]
        rest = s[1:]
        if rest[:1] in ('#', 'b'):
            root += 1 if rest[0] == '#' else -1
            rest = rest[1:]
        return NAMES[(root + n) % 12] + rest
    if '/' in sym:
        a, b = sym.split('/')
        return one(a) + '/' + one(b)
    return one(sym)


def fifth_above(sym, bass):
    """The chord's fifth (from its root), placed just above the given bass note."""
    root, ints, _ = chord(sym)
    f = (root + (7 if 7 in ints else 6 if 6 in ints else 8)) % 12
    p = bass + 1
    while p % 12 != f:
        p += 1
    return p

