// "Who is flying today?" Up to four captains share one device.
import { useState } from 'react';
import { sfx } from '../audio/sfx';
import { CaptainArt } from '../art/Captain';
import { LINES } from '../content/lines';
import { deleteCaptain, MAX_CAPTAINS, missionsDone, selectCaptain, totalStars, useSave } from '../save';
import { Backdrop } from '../ui/Backdrop';
import { TopBar, useSayOnOpen } from '../ui/common';
import { Icon } from '../ui/Icon';
import { StarShape } from '../ui/Stars';

export function CaptainSelect({ onPick, onNew, onEdit, onBack }: { onPick: () => void; onNew: () => void; onEdit: (id: string) => void; onBack: () => void }) {
  const captains = useSave((d) => d.captains);
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState<string | null>(null);
  useSayOnOpen(captains.length ? LINES.whoIsPlaying : LINES.newCaptain);
  const doomed = captains.find((c) => c.id === confirm);
  return (
    <div className="screen scroll captains-screen">
      <Backdrop bg="space-deep" />
      <TopBar title={captains.length ? 'Who is flying today?' : 'Welcome, new captain!'} onBack={onBack}
        right={captains.length ? (
          <button className={`btn small ${editing ? 'go' : 'ghost'}`} onClick={() => { sfx.tap(); setEditing(!editing); }}>
            <Icon name={editing ? 'check' : 'edit'} size={22} />{editing ? 'Done' : 'Edit'}
          </button>
        ) : undefined} />
      <div className="captain-grid">
        {captains.map((c, i) => (
          <div key={c.id} className="captain-card panel" style={{ animationDelay: `${i * 0.07}s` }}>
            <button className="captain-card-main" onClick={() => { if (editing) return; sfx.select(); selectCaptain(c.id); onPick(); }} disabled={editing}>
              <span className="captain-port" style={{ ['--suit' as string]: c.look.suit }}>
                <CaptainArt look={c.look} crop="bust" helmet={false} />
              </span>
              <span className="captain-name">{c.name}</span>
              <span className="captain-stats">
                <span className="chip"><StarShape size={22} />{totalStars(c)}</span>
                <span className="chip"><Icon name="flag" size={18} />{missionsDone(c)}/11</span>
              </span>
            </button>
            {editing && (
              <div className="captain-edit">
                <button className="btn small blue" onClick={() => { sfx.tap(); onEdit(c.id); }}><Icon name="edit" size={20} />Change</button>
                <button className="btn small" onClick={() => { sfx.tap(); setConfirm(c.id); }} aria-label={`Remove ${c.name}`}><Icon name="trash" size={20} /></button>
              </div>
            )}
          </div>
        ))}
        {captains.length < MAX_CAPTAINS && !editing && (
          <button className="captain-card new" onClick={() => { sfx.select(); onNew(); }} style={{ animationDelay: `${captains.length * 0.07}s` }}>
            <span className="captain-plus"><Icon name="plus" size={56} /></span>
            <span className="captain-name">New captain</span>
          </button>
        )}
      </div>
      {doomed && (
        <div className="sheet-backdrop" onClick={() => setConfirm(null)}>
          <div className="sheet panel" onClick={(e) => e.stopPropagation()}>
            <span className="captain-port small"><CaptainArt look={doomed.look} crop="bust" mood="sad" helmet={false} /></span>
            <h2>Remove Captain {doomed.name}?</h2>
            <p className="muted">All of {doomed.name}’s stars and souvenirs will be gone.</p>
            <button className="btn" onClick={() => { sfx.back(); deleteCaptain(doomed.id); setConfirm(null); }}><Icon name="trash" size={24} />Remove</button>
            <button className="btn ghost" onClick={() => { sfx.tap(); setConfirm(null); }}>Keep</button>
          </div>
        </div>
      )}
    </div>
  );
}
