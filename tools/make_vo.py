"""Records every line in tools/vo/lines.json with the Kokoro-82M neural voice model (Apache-2.0).

Each character gets its own voice, pitch and effect. Output: public/audio/vo/<key>.mp3 plus
src/audio/vo-manifest.json (key -> seconds). Lines that already have a clip are skipped, so
re-running after a script change only records what changed.

Usage:
  pip install kokoro-onnx soundfile numpy
  (download kokoro-v1.0.onnx and voices-v1.0.bin from the kokoro-onnx releases)
  python tools/make_vo.py --models <folder with the two model files> [--only cosmo] [--force]
Needs sox and ffmpeg on the PATH.
"""
import argparse
import json
import os
import subprocess
import sys
import tempfile
import time

import numpy as np
import soundfile as sf

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)

# voice: a Kokoro voice name, or a weighted blend of several.
# pitch: cents (100 = one semitone). fx: extra sox effects for the character.
CAST = {
    # Warm, clear storyteller.
    'narrator': dict(voice='af_heart', speed=0.94, pitch=0, fx=[]),
    # Friendly robot copilot: a bright young voice with a light metallic ring.
    'cosmo': dict(voice={'am_puck': 0.7, 'am_echo': 0.3}, speed=1.02, pitch=180,
                  fx=['echo', '0.85', '0.8', '4', '0.22', 'echo', '0.9', '0.9', '7', '0.12']),
    # The player's captain: a kid's voice (two choices in the captain maker).
    'captainA': dict(voice={'af_bella': 0.6, 'af_sky': 0.4}, speed=1.04, pitch=260, fx=[]),
    'captainB': dict(voice={'am_puck': 0.5, 'am_michael': 0.5}, speed=1.04, pitch=330, fx=[]),
    # The Bloops: bubbly sea aliens.
    'zib': dict(voice={'af_nova': 0.6, 'af_sky': 0.4}, speed=1.0, pitch=380,
                fx=['chorus', '0.7', '0.9', '45', '0.35', '0.3', '2.2', '-s', 'tremolo', '7', '18']),
    'pip': dict(voice={'af_sky': 0.6, 'am_puck': 0.4}, speed=1.08, pitch=620,
                fx=['chorus', '0.7', '0.9', '40', '0.35', '0.35', '2.6', '-s', 'tremolo', '8', '20']),
    'bloops': dict(chorus=[('zib', 0), ('pip', 0.03), ('narrator', 0.05)], pitch=420,
                   fx=['chorus', '0.6', '0.9', '55', '0.4', '0.3', '2', '-t', 'tremolo', '6', '25']),
}

TARGET_RMS_DB = -19.0
SR = 24000


def run(cmd):
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode != 0:
        raise RuntimeError(' '.join(cmd) + '\n' + r.stderr)


class Recorder:
    def __init__(self, models):
        from kokoro_onnx import Kokoro
        self.k = Kokoro(os.path.join(models, 'kokoro-v1.0.onnx'), os.path.join(models, 'voices-v1.0.bin'))
        self.styles = {}

    def style(self, voice):
        if isinstance(voice, str):
            return voice
        key = json.dumps(voice, sort_keys=True)
        if key not in self.styles:
            self.styles[key] = sum(self.k.get_voice_style(n) * w for n, w in voice.items())
        return self.styles[key]

    def raw(self, text, voice, speed):
        samples, sr = self.k.create(text, voice=self.style(voice), speed=speed, lang='en-us')
        assert sr == SR
        return samples.astype(np.float32)

    def character(self, who, text, tmp):
        cast = CAST[who]
        if 'chorus' in cast:
            # Several voices together, slightly out of step, like a crowd.
            parts = [self.character(w, text, tmp) for w, _ in cast['chorus']]
            n = max(len(p) for p in parts) + int(SR * 0.08)
            mix = np.zeros(n, np.float32)
            for (w, delay), p in zip(cast['chorus'], parts):
                o = int(delay * SR)
                mix[o:o + len(p)] += p / len(parts)
            return mix
        audio = self.raw(text, cast['voice'], cast['speed'])
        effects = []
        if cast['pitch']:
            effects += ['pitch', str(cast['pitch'])]
        effects += cast['fx']
        if effects:
            a, b = os.path.join(tmp, 'a.wav'), os.path.join(tmp, 'b.wav')
            sf.write(a, audio, SR)
            run(['sox', a, b] + effects)
            audio, _ = sf.read(b, dtype='float32')
            if audio.ndim > 1:
                audio = audio.mean(axis=1)
        return audio


def finish(audio):
    """Trim silence, even out the loudness, soften peaks, add short fades."""
    env = np.convolve(np.abs(audio), np.ones(240) / 240, mode='same')
    loud = np.where(env > 10 ** (-48 / 20))[0]
    if len(loud):
        a = max(0, loud[0] - int(0.03 * SR))
        b = min(len(audio), loud[-1] + int(0.12 * SR))
        audio = audio[a:b]
    active = audio[env[: len(audio)] > 10 ** (-40 / 20)] if len(audio) else audio
    rms = np.sqrt(np.mean(active ** 2)) if len(active) else 1e-4
    audio = audio * (10 ** (TARGET_RMS_DB / 20) / max(rms, 1e-5))
    audio = np.tanh(audio * 1.1) / np.tanh(1.1) * 0.93
    f = int(0.008 * SR)
    if len(audio) > 2 * f:
        audio[:f] *= np.linspace(0, 1, f)
        audio[-f:] *= np.linspace(1, 0, f)
    return np.concatenate([np.zeros(int(0.02 * SR), np.float32), audio.astype(np.float32)])


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--models', required=True)
    ap.add_argument('--lines', default=os.path.join(HERE, 'vo', 'lines.json'))
    ap.add_argument('--out', default=os.path.join(ROOT, 'public', 'audio', 'vo'))
    ap.add_argument('--manifest', default=os.path.join(ROOT, 'src', 'audio', 'vo-manifest.json'))
    ap.add_argument('--only', help='record just this voice')
    ap.add_argument('--force', action='store_true', help='re-record lines that already have a clip')
    args = ap.parse_args()

    rows = json.load(open(args.lines))
    os.makedirs(args.out, exist_ok=True)
    manifest = json.load(open(args.manifest)) if os.path.exists(args.manifest) else {}
    rec = Recorder(args.models)
    wanted = {r['key'] for r in rows}
    t0 = time.time()
    done = 0
    with tempfile.TemporaryDirectory() as tmp:
        for i, r in enumerate(rows):
            if args.only and r['voice'] != args.only:
                continue
            mp3 = os.path.join(args.out, r['key'] + '.mp3')
            if os.path.exists(mp3) and r['key'] in manifest and not args.force:
                continue
            audio = finish(rec.character(r['voice'], r['spoken'], tmp))
            wav = os.path.join(tmp, 'out.wav')
            sf.write(wav, audio, SR)
            run(['ffmpeg', '-y', '-loglevel', 'error', '-i', wav, '-ac', '1', '-ar', str(SR),
                 '-codec:a', 'libmp3lame', '-b:a', '56k', mp3])
            manifest[r['key']] = round(len(audio) / SR, 2)
            done += 1
            if done % 10 == 0:
                json.dump(dict(sorted(manifest.items())), open(args.manifest, 'w'), indent=0)
                print(f'{i + 1}/{len(rows)}  {time.time() - t0:.0f}s', flush=True)
    # Forget clips for lines that no longer exist.
    for key in list(manifest):
        if key not in wanted:
            del manifest[key]
            p = os.path.join(args.out, key + '.mp3')
            if os.path.exists(p):
                os.remove(p)
    json.dump(dict(sorted(manifest.items())), open(args.manifest, 'w'), indent=0)
    print(f'recorded {done} lines in {time.time() - t0:.0f}s; {len(manifest)} in the manifest')


if __name__ == '__main__':
    sys.exit(main())
