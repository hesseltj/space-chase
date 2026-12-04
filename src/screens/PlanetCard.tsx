// A collectible planet card: the planet, its numbers, a size comparison with Earth and a "wow" fact.
import { Planet } from '../art/Planet';
import type { LevelInfo } from '../content/levels';
import { Icon, type IconName } from '../ui/Icon';

const ROWS: { key: 'kind' | 'distance' | 'size' | 'day' | 'year' | 'moons' | 'temp'; label: string; icon: IconName }[] = [
  { key: 'kind', label: 'What it is', icon: 'info' },
  { key: 'distance', label: 'How far', icon: 'rocket' },
  { key: 'size', label: 'How big', icon: 'drag' },
  { key: 'day', label: 'One day', icon: 'sparkle' },
  { key: 'year', label: 'One year', icon: 'replay' },
  { key: 'moons', label: 'Moons', icon: 'star' },
  { key: 'temp', label: 'Temperature', icon: 'snow' },
];

export function PlanetCardView({ l, fresh }: { l: LevelInfo; fresh?: boolean }) {
  const c = l.card;
  // Size picture: Earth next to this world (capped so the Sun still fits).
  const big = Math.min(c.vsEarth, 11);
  const earthPx = c.vsEarth >= 1 ? Math.max(8, 64 / big) : 40;
  const thisPx = c.vsEarth >= 1 ? 64 : Math.max(10, 40 * c.vsEarth);
  return (
    <div className={`planet-card ${fresh ? 'fresh' : ''}`} style={{ ['--accent' as string]: l.color }}>
      <div className="pc-head">
        <span className="pc-n">#{l.n}</span>
        <h2>{l.name}</h2>
      </div>
      <div className="pc-art">
        <span className="pc-rays" />
        <Planet id={l.id} spin />
      </div>
      <p className="pc-wow"><Icon name="sparkle" size={22} />{c.wow}</p>
      <dl className="pc-rows">
        {ROWS.map((r) => (
          <div key={r.key}>
            <dt><Icon name={r.icon} size={18} />{r.label}</dt>
            <dd>{c[r.key]}</dd>
          </div>
        ))}
      </dl>
      {l.id !== 'earth' && (
        <div className="pc-compare" aria-label={`Size compared with Earth`}>
          <span className="pc-cmp"><span style={{ width: thisPx, height: thisPx }}><Planet id={l.id} /></span><small>{l.name}</small></span>
          <span className="pc-cmp"><span style={{ width: earthPx, height: earthPx }}><Planet id="earth" /></span><small>Earth</small></span>
          {c.vsEarth > 11 && <small className="pc-note">(The Sun is really even bigger!)</small>}
        </div>
      )}
    </div>
  );
}
