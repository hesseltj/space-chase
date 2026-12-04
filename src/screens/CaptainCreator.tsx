// Make (or change) a captain: name, look, age and voice, with a live preview.
import { useState } from 'react';
import { sfx } from '../audio/sfx';
import { say, setVoiceContext } from '../audio/voice';
import { CaptainArt, HAIR_COLORS, HAIR_STYLES, SKIN_TONES, SUIT_COLORS } from '../art/Captain';
import { CAPTAIN_SAMPLE, LINES } from '../content/lines';
import type { Tier } from '../content/types';
import { createCaptain, DEFAULT_LOOK, updateCaptain, useSave, type CaptainLook, type CaptainVoice } from '../save';
import { Backdrop } from '../ui/Backdrop';
import { TopBar, useSayOnOpen } from '../ui/common';
import { Icon } from '../ui/Icon';

const STEPS = ['name', 'look', 'age', 'voice'] as const;
type Step = (typeof STEPS)[number];
const STEP_LINE: Record<Step, string> = { name: LINES.newCaptain, look: LINES.pickLook, age: LINES.pickAge, voice: LINES.pickVoice };
const AGES: { tier: Tier; label: string; sub: string }[] = [
  { tier: 0, label: '4–5', sub: 'Easy flying' },
  { tier: 1, label: '6–7', sub: 'Medium flying' },
  { tier: 2, label: '8+', sub: 'Expert flying' },
];

function randomLook(): CaptainLook {
  const p = <T,>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)];
  return { skin: p(SKIN_TONES), hair: p(HAIR_STYLES), hairColor: p(HAIR_COLORS), suit: p(SUIT_COLORS) };
}

export function CaptainCreator({ editId, onDone, onBack }: { editId?: string; onDone: (isNew: boolean) => void; onBack: () => void }) {
  const existing = useSave((d) => d.captains.find((c) => c.id === editId));
  const [step, setStep] = useState<Step>('name');
  const [name, setName] = useState(existing?.name ?? '');
  const [look, setLook] = useState<CaptainLook>(existing?.look ?? DEFAULT_LOOK);
  const [tier, setTier] = useState<Tier | null>(existing?.tier ?? null);
  const [voice, setVoice] = useState<CaptainVoice | null>(existing?.voice ?? null);
  const [cheer, setCheer] = useState(0);
  useSayOnOpen(STEP_LINE[step]);

  const i = STEPS.indexOf(step);
  const canNext = step === 'name' ? name.trim().length > 0 : step === 'age' ? tier !== null : step === 'voice' ? voice !== null : true;
  const change = (patch: Partial<CaptainLook>) => { sfx.pop(); setLook((l) => ({ ...l, ...patch })); setCheer((n) => n + 1); };

  function next() {
    if (!canNext) return;
    sfx.select();
    if (i < STEPS.length - 1) { setStep(STEPS[i + 1]); return; }
    if (existing) updateCaptain(existing.id, { name, look, tier: tier ?? 1, voice: voice ?? 'a' });
    else createCaptain(name, look, tier ?? 1, voice ?? 'a');
    void say(LINES.allSet, 'cosmo');
    onDone(!existing);
  }
  function back() {
    sfx.back();
    if (i === 0) onBack();
    else setStep(STEPS[i - 1]);
  }
  function tryVoice(v: CaptainVoice) {
    sfx.tap();
    setVoice(v);
    setVoiceContext(name || 'Captain', v);
    void say(CAPTAIN_SAMPLE, 'captain');
  }

  return (
    <div className="screen creator-screen">
      <Backdrop bg="space-cold" />
      <TopBar title={existing ? `Change Captain ${existing.name}` : 'New captain'} onBack={back}
        right={<span className="step-dots">{STEPS.map((s, k) => <i key={s} className={k <= i ? 'on' : ''} />)}</span>} />
      <div className="creator-body">
        <div className="creator-preview">
          <div className="creator-pad" />
          <div className="creator-hero" key={cheer}>
            <CaptainArt look={look} pose={step === 'voice' || step === 'name' ? 'wave' : 'stand'} mood={cheer ? 'cheer' : 'happy'} helmet={false} />
          </div>
          <div className="creator-nameplate">{name.trim() ? `Captain ${name.trim()}` : 'Captain ?'}</div>
        </div>
        <div className="creator-panel panel" key={step}>
          {step === 'name' && (
            <>
              <h2>What’s your name?</h2>
              <input className="name-input" value={name} maxLength={16} autoFocus placeholder="Type your name" enterKeyHint="next"
                onChange={(e) => setName(e.target.value.replace(/[^\p{L}\p{N} '\-]/gu, ''))} onKeyDown={(e) => { if (e.key === 'Enter') next(); }} />
            </>
          )}
          {step === 'look' && (
            <div className="look-rows">
              <Row label="Skin">{SKIN_TONES.map((c) => <Swatch key={c} color={c} on={look.skin === c} onClick={() => change({ skin: c })} />)}</Row>
              <Row label="Hair">
                {HAIR_STYLES.map((h) => (
                  <button key={h} className={`hair-btn ${look.hair === h ? 'on' : ''}`} aria-label={h} onClick={() => change({ hair: h })}>
                    <CaptainArt look={{ ...look, hair: h }} crop="head" helmet={false} />
                  </button>
                ))}
              </Row>
              <Row label="Hair color">{HAIR_COLORS.map((c) => <Swatch key={c} color={c} on={look.hairColor === c} onClick={() => change({ hairColor: c })} />)}</Row>
              <Row label="Suit">{SUIT_COLORS.map((c) => <Swatch key={c} color={c} on={look.suit === c} onClick={() => change({ suit: c })} />)}</Row>
              <button className="btn small violet" onClick={() => change(randomLook())}><Icon name="sparkle" size={22} />Surprise me</button>
            </div>
          )}
          {step === 'age' && (
            <>
              <h2>How old are you?</h2>
              <div className="choice-row">
                {AGES.map((a) => (
                  <button key={a.tier} className={`choice-card ${tier === a.tier ? 'on' : ''}`} onClick={() => { sfx.select(); setTier(a.tier); }}>
                    <span className="choice-big">{a.label}</span>
                    <span className="choice-sub">{a.sub}</span>
                  </button>
                ))}
              </div>
            </>
          )}
          {step === 'voice' && (
            <>
              <h2>Which voice sounds like you?</h2>
              <div className="choice-row">
                {(['a', 'b'] as const).map((v, k) => (
                  <button key={v} className={`choice-card ${voice === v ? 'on' : ''}`} onClick={() => tryVoice(v)}>
                    <span className="choice-icon"><Icon name="sound" size={44} /></span>
                    <span className="choice-big">Voice {k + 1}</span>
                    <span className="choice-sub">Tap to listen</span>
                  </button>
                ))}
              </div>
            </>
          )}
          <button className={`btn go creator-next ${canNext ? 'pulse' : 'disabled'}`} onClick={next} disabled={!canNext}>
            {i === STEPS.length - 1 ? <>Let’s go! <Icon name="rocket" size={28} /></> : <>Next <Icon name="next" size={28} /></>}
          </button>
        </div>
      </div>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="look-row">
      <span className="look-label">{label}</span>
      <div className="look-opts">{children}</div>
    </div>
  );
}

function Swatch({ color, on, onClick }: { color: string; on: boolean; onClick: () => void }) {
  return <button className={`swatch ${on ? 'on' : ''}`} style={{ ['--c' as string]: color }} onClick={onClick} aria-label={color} />;
}
