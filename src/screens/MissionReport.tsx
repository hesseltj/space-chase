// After a mission: the stars, the planet card (first time), a bonus question and (first time) a souvenir.
import { useEffect, useState } from 'react';
import { sfx } from '../audio/sfx';
import { say, stopVoice } from '../audio/voice';
import { Cosmo } from '../art/Characters';
import { LEVEL_BY_ID, LEVELS, type QuizQ } from '../content/levels';
import { LINES } from '../content/lines';
import { SOUVENIRS } from '../content/souvenirs';
import { setQuizAce, type Captain, type MissionResult } from '../save';
import { Backdrop } from '../ui/Backdrop';
import { Confetti } from '../ui/Confetti';
import { SayButton } from '../ui/common';
import { Icon } from '../ui/Icon';
import { Obj } from '../ui/Obj';
import { StarShape } from '../ui/Stars';
import { PlanetCardView } from './PlanetCard';

type Step = 'stars' | 'card' | 'quiz' | 'prize';

export function MissionReport({ captain, result, onNext, onAgain, onMap }: {
  captain: Captain; result: MissionResult; onNext: () => void; onAgain: () => void; onMap: () => void;
}) {
  const level = LEVEL_BY_ID[result.level];
  const quiz: QuizQ = captain.tier === 2 ? level.quiz.old : level.quiz.young;
  const [order] = useState(() => quiz.options.map((_, k) => k).sort(() => Math.random() - 0.5));
  const steps: Step[] = result.firstClear ? ['stars', 'card', 'quiz', 'prize'] : ['stars', 'quiz'];
  const [step, setStep] = useState<Step>('stars');
  const [picked, setPicked] = useState<number[]>([]);
  const solved = picked.includes(quiz.answer);
  const firstTry = picked[0] === quiz.answer;
  const souvenir = SOUVENIRS[level.prize];
  const isLast = level.n === LEVELS.length;
  const quizLines = [LINES.bonusQ, quiz.q, ...order.map((k) => quiz.options[k].text)];

  useEffect(() => {
    if (step === 'stars') {
      [0, 1, 2].filter((k) => k < result.stars).forEach((k) => setTimeout(() => sfx.star(k), 450 + k * 330));
      if (result.newBest) setTimeout(() => void say(LINES.newBest, 'cosmo'), 1500);
    }
    if (step === 'card') { sfx.card(); void say([LINES.newCard, level.card.wow]); }
    if (step === 'quiz') { sfx.open(); void say(quizLines); }
    if (step === 'prize') { sfx.levelUp(); void say([LINES.souvenir, souvenir.line]); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);
  useEffect(() => () => stopVoice(), []);

  function pick(k: number) {
    if (solved || picked.includes(k)) return;
    setPicked((p) => [...p, k]);
    if (k === quiz.answer) {
      sfx.correct();
      if (picked.length === 0) { setQuizAce(captain.id, level.id); setTimeout(() => sfx.sparkle(), 200); }
      void say([{ text: picked.length === 0 ? LINES.quizRight : LINES.quizRightAfter, who: 'cosmo' }, quiz.why]);
    } else {
      sfx.wrong();
      void say(LINES.quizWrong, 'cosmo');
    }
  }

  const idx = steps.indexOf(step);
  const last = idx === steps.length - 1;
  const canGoOn = step !== 'quiz' || solved;
  const goOn = () => { sfx.tap(); stopVoice(); setStep(steps[idx + 1]); };
  return (
    <div className="screen report-screen" style={{ ['--accent' as string]: level.color }}>
      <Backdrop bg="space-violet" />
      {step === 'stars' && <Confetti count={result.stars * 28} />}
      {step === 'quiz' && firstTry && <Confetti count={50} key="q" />}
      {step === 'prize' && <Confetti count={70} key="p" />}
      <div className="report-steps">{steps.map((s, k) => <i key={s} className={k <= idx ? 'on' : ''} />)}</div>

      <div className="report-main">
        {step === 'stars' && (
          <div className="report-card panel" key="stars">
            <span className="report-cosmo bob"><Cosmo mood="cheer" /></span>
            <h1>{result.firstClear ? `${level.name} explored!` : 'Mission complete!'}</h1>
            <div className="report-stars">
              {[0, 1, 2].map((k) => <span key={k} className={k < result.stars ? 'on' : ''} style={{ animationDelay: `${0.35 + k * 0.33}s` }}><StarShape on={k < result.stars} size="100%" /></span>)}
            </div>
            {result.newBest && <span className="report-badge"><Icon name="trophy" size={22} />New best!</span>}
            {!result.newBest && result.bestBefore > result.stars && <span className="report-best">Your best is {result.bestBefore} stars</span>}
          </div>
        )}

        {step === 'card' && (
          <div className="report-cardwrap" key="card">
            <span className="report-tag"><Icon name="sparkle" size={22} />New planet card!</span>
            <PlanetCardView l={level} fresh />
          </div>
        )}

        {step === 'quiz' && (
          <div className="report-card quiz panel" key="quiz">
            <span className="report-tag"><Icon name="question" size={22} />Bonus question</span>
            <h2>{quiz.q}</h2>
            <div className="quiz-opts">
              {order.map((k, n) => {
                const o = quiz.options[k];
                const state = picked.includes(k) ? (k === quiz.answer ? 'right' : 'wrong') : '';
                return (
                  <button key={k} className={`quiz-opt ${state}`} style={{ animationDelay: `${0.15 + n * 0.1}s` }} onClick={() => pick(k)} disabled={solved && k !== quiz.answer}>
                    <span className="quiz-pic"><Obj e={o.emoji} /></span>
                    <span className="quiz-text">{o.text}</span>
                    {state && <span className="quiz-mark"><Icon name={state === 'right' ? 'check' : 'close'} size={26} /></span>}
                  </button>
                );
              })}
            </div>
            {solved ? <p className="quiz-why"><Icon name="bulb" size={24} />{quiz.why}</p> : <div className="quiz-say"><SayButton lines={quizLines} /></div>}
          </div>
        )}

        {step === 'prize' && (
          <div className="report-card prize panel" key="prize">
            <span className="report-tag"><Icon name="shelf" size={22} />A souvenir for your shelf!</span>
            <div className="prize-art"><span className="prize-rays" /><Obj e={souvenir.e} className="prize-obj" /></div>
            <h2>{souvenir.name}</h2>
            <p className="muted">{souvenir.line}</p>
          </div>
        )}
      </div>

      <div className="report-actions">
        {!last && <button className={`btn go ${canGoOn ? 'pulse' : 'disabled'}`} disabled={!canGoOn} onClick={goOn}>Next<Icon name="next" size={28} /></button>}
        {last && (
          <>
            <button className="btn ghost small" onClick={() => { sfx.tap(); onAgain(); }}><Icon name="replay" size={22} />Play again</button>
            {result.firstClear
              ? <button className="btn go pulse" disabled={!canGoOn} onClick={() => { sfx.select(); onNext(); }}>{isLast ? 'The ending' : 'Next chapter'}<Icon name={isLast ? 'film' : 'book'} size={26} /></button>
              : <button className="btn blue" disabled={!canGoOn} onClick={() => { sfx.tap(); onMap(); }}><Icon name="map" size={26} />Map</button>}
          </>
        )}
      </div>
    </div>
  );
}
