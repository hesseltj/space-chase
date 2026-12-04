// Writes every line the game says to tools/vo/lines.json for tools/make_vo.py to record.
// Usage: npx tsx tools/export-vo-lines.ts
import fs from 'node:fs';
import { voiceScript } from '../src/content/script';
import { spokenText, voKey, type VoiceId } from '../src/audio/voice';

const rows: { voice: VoiceId; key: string; text: string; spoken: string }[] = [];
for (const l of voiceScript()) {
  const voices: VoiceId[] = l.who === 'captain' ? ['captainA', 'captainB'] : [l.who];
  for (const v of voices) rows.push({ voice: v, key: voKey(v, l.text), text: l.text, spoken: spokenText(l.text) });
}
fs.mkdirSync('tools/vo', { recursive: true });
fs.writeFileSync('tools/vo/lines.json', JSON.stringify(rows, null, 1));
console.log(`${rows.length} lines`);
