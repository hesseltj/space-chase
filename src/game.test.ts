/// <reference types="node" />
import { existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { LEVEL_IDS } from './content/ids';
import { LEVELS } from './content/levels';
import { PLUTO_SIGHTS } from './content/lines';
import { voiceScript } from './content/script';
import { SOUVENIRS } from './content/souvenirs';
import { CHAPTERS, SPEAKER_NAME } from './content/story';
import { voKey, spokenText, type VoiceId } from './audio/voice';
import vo from './audio/vo-manifest.json';
import music from './audio/music-manifest.json';
import { SFX_NAMES } from './audio/sfx';
import { MAX_CAPTAINS, parseSave } from './save';
import { generatePuzzle, slide, solve } from './games/iceSlide';
import { seeded } from './core/random';
import { objKey } from './ui/Obj';

const PUBLIC = fileURLToPath(new URL('../public', import.meta.url));

describe('missions', () => {
  it('has all eleven, in order, from Earth to Europa', () => {
    expect(LEVELS.map((l) => l.id)).toEqual([...LEVEL_IDS]);
    expect(LEVELS).toHaveLength(11);
    expect(LEVELS[0].id).toBe('earth');
    expect(LEVELS.at(-1)!.id).toBe('europa');
    LEVELS.forEach((l, i) => expect(l.n).toBe(i + 1));
  });

  it('gives every mission facts, a card, two quizzes and a real prize', () => {
    for (const l of LEVELS) {
      expect(l.brief.length, l.id).toBeGreaterThan(0);
      // Pluto's photo game teaches with its sight cards instead of pop-up facts.
      expect(l.id === 'pluto' ? Object.keys(PLUTO_SIGHTS).length : l.facts.length, l.id).toBeGreaterThan(0);
      expect(l.card.wow, l.id).toBeTruthy();
      expect(l.card.vsEarth, l.id).toBeGreaterThan(0);
      for (const q of [l.quiz.young, l.quiz.old]) {
        expect(q.options.length, l.id).toBeGreaterThanOrEqual(2);
        expect(q.answer).toBeGreaterThanOrEqual(0);
        expect(q.answer).toBeLessThan(q.options.length);
        expect(new Set(q.options.map((o) => o.text)).size, `${l.id}: ${q.q}`).toBe(q.options.length);
      }
      expect(SOUVENIRS[l.prize], l.id).toBeDefined();
    }
    expect(new Set(LEVELS.map((l) => l.prize)).size).toBe(LEVELS.length);
  });
});

describe('pictures', () => {
  it('has a 3D picture for every souvenir and quiz answer', () => {
    const emoji = [
      ...Object.values(SOUVENIRS).map((s) => s.e),
      ...LEVELS.flatMap((l) => [l.quiz.young, l.quiz.old].flatMap((q) => q.options.map((o) => o.emoji))),
    ];
    const missing = emoji.filter((e) => !existsSync(join(PUBLIC, 'img', 'obj', `${objKey(e)}.webp`)));
    expect(missing).toEqual([]);
  });
});

describe('story', () => {
  it('has a chapter before every mission, each with lines to say', () => {
    expect(CHAPTERS.length).toBeGreaterThanOrEqual(LEVELS.length);
    for (const ch of CHAPTERS) {
      expect(ch.title).toBeTruthy();
      expect(ch.beats.length).toBeGreaterThan(0);
      for (const b of ch.beats) {
        expect(b.text.trim(), ch.title).not.toBe('');
        expect(SPEAKER_NAME[b.who]).toBeDefined();
      }
    }
  });

  it('shows the solar-system map on every trip, in order, ending at the next mission', () => {
    const trips = CHAPTERS.flatMap((ch) => ch.beats.flatMap((b) => (b.route ? [b.route] : [])));
    trips.forEach(([from, to], i) => {
      expect(from).not.toBe(to);
      if (i > 0) expect(from, `trip ${i}`).toBe(trips[i - 1][1]);
    });
    // Chapter i plays before mission i, so its last trip lands on that mission's world.
    for (let i = 1; i < LEVELS.length; i++) {
      const last = CHAPTERS[i].beats.filter((b) => b.route).at(-1);
      expect(last?.route?.[1], CHAPTERS[i].title).toBe(LEVELS[i].id);
    }
  });
});

describe('voices', () => {
  const clips = vo as Record<string, number>;
  const voicesFor = (who: string): VoiceId[] => (who === 'captain' ? ['captainA', 'captainB'] : [who as VoiceId]);

  it('has a recording for every line in the game', () => {
    const missing: string[] = [];
    for (const line of voiceScript()) {
      for (const v of voicesFor(line.who)) {
        const key = voKey(v, line.text);
        if (!clips[key] || !existsSync(join(PUBLIC, 'audio', 'vo', `${key}.mp3`))) missing.push(`${v}: ${line.text}`);
      }
    }
    expect(missing).toEqual([]);
  });

  it('keeps no recordings for lines that are gone', () => {
    const wanted = new Set(voiceScript().flatMap((l) => voicesFor(l.who).map((v) => voKey(v, l.text))));
    expect(Object.keys(clips).filter((k) => !wanted.has(k))).toEqual([]);
  });

  it('reads symbols and names out loud', () => {
    expect(spokenText('It is 465°C at noon')).not.toContain('°');
    expect(spokenText('Ready, {name}?')).not.toContain('{name}');
  });
});

describe('music and sound effects', () => {
  it('has a file for every track, with the loop inside it', () => {
    for (const [id, t] of Object.entries(music)) {
      const f = join(PUBLIC, 'audio', 'music', t.file);
      expect(existsSync(f), id).toBe(true);
      expect(statSync(f).size, id).toBeGreaterThan(20_000);
      if (t.loopEnd) {
        expect(t.loopEnd - t.loopStart, id).toBeGreaterThan(20);
        // Each file holds the loop plus a second after it; the loop end must fall inside the audio.
        const seconds = (statSync(f).size * 8) / 128_000;
        expect(t.loopEnd, id).toBeLessThan(seconds);
      }
      expect(t.gain).toBeGreaterThan(0);
    }
  });

  it('has a file for every sound effect', () => {
    for (const n of SFX_NAMES) expect(existsSync(join(PUBLIC, 'audio', 'sfx', `${n}.mp3`)), n).toBe(true);
  });
});

describe('save data', () => {
  it('starts empty when there is nothing or garbage', () => {
    expect(parseSave(null).captains).toEqual([]);
    expect(parseSave('{not json').captains).toEqual([]);
    expect(parseSave('[]').settings.music).toBeGreaterThan(0);
  });

  it('repairs broken values instead of failing', () => {
    const d = parseSave(JSON.stringify({
      captains: [
        { id: 'a', name: 'A very long captain name indeed', tier: 7, voice: 'x', stars: { earth: 5, sun: 0, nope: 3 }, quizAce: { mars: true, moon: true } },
        { name: 'no id' },
      ],
      currentId: 'ghost',
      settings: { music: 4, sfx: -1, voice: 'loud', motion: 'wild' },
    }));
    expect(d.captains).toHaveLength(1);
    const c = d.captains[0];
    expect(c.name.length).toBeLessThanOrEqual(16);
    expect(c.tier).toBe(1);
    expect(c.voice).toBe('a');
    expect(c.stars).toEqual({ earth: 3 });
    expect(c.quizAce).toEqual({ mars: true });
    expect(d.currentId).toBeNull();
    expect(d.settings).toMatchObject({ music: 1, sfx: 0, motion: 'auto' });
    expect(d.settings.voice).toBeGreaterThan(0);
  });

  it(`keeps at most ${MAX_CAPTAINS} captains`, () => {
    const captains = Array.from({ length: 9 }, (_, i) => ({ id: `c${i}`, name: `C${i}` }));
    expect(parseSave(JSON.stringify({ captains })).captains).toHaveLength(MAX_CAPTAINS);
  });
});

describe('ice slide puzzles', () => {
  it('always makes puzzles that can be solved in the asked number of moves', () => {
    const rng = seeded(42);
    for (let i = 0; i < 40; i++) {
      const p = generatePuzzle(6, 2, 5, rng);
      const path = solve(p, p.start);
      expect(path).not.toBeNull();
      expect(path!.length).toBe(p.best);
      // Following the solution really reaches the portal.
      let at = p.start;
      let out = false;
      for (const dir of path!) {
        const r = slide(p, at, dir);
        at = r.end;
        out = r.exited;
      }
      expect(out || at === p.exit).toBe(true);
    }
  });

  it('stops sliding at rocks and edges', () => {
    const n = 4;
    const rocks = Array(n * n).fill(false);
    rocks[2] = true;
    expect(slide({ n, rocks, exit: 15 }, 0, 'right')).toMatchObject({ end: 1, steps: 1, exited: false });
    expect(slide({ n, rocks, exit: 15 }, 0, 'up').steps).toBe(0);
    expect(slide({ n, rocks, exit: 12 }, 0, 'down')).toMatchObject({ end: 12, exited: true });
  });
});
