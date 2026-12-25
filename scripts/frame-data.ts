/**
 * Auto-generates docs/FRAME_DATA.md directly from the live character roster.
 * Run with: npx tsx scripts/frame-data.ts
 */
import fs from 'node:fs';
import path from 'node:path';
import { ROSTER } from '../src/game/characters/roster';
import { moveTotal } from '../src/game/combat/fighter';
import type { MoveDef } from '../src/game/types';

function signed(n: number) {
  return n > 0 ? `+${n}` : String(n);
}

function notes(m: MoveDef) {
  const tags: string[] = [];
  if (m.launch) tags.push('Launch');
  if (m.knockdown) tags.push('Knockdown');
  if (m.chKnockdown) tags.push('CH Knockdown');
  if (m.armor) tags.push(`Armor f${m.armor[0]}–${m.armor[1]}`);
  if (m.homing) tags.push('Homing');
  if (m.highCrush) tags.push(`High-crush f${m.highCrush[0]}–${m.highCrush[1]}`);
  if (m.lowCrush) tags.push(`Low-crush f${m.lowCrush[0]}–${m.lowCrush[1]}`);
  if (m.air) tags.push('Airborne');
  if (m.fx) tags.push(`FX:${m.fx}`);
  return tags.join(', ') || '—';
}

const lines: string[] = [
  '# Frame Data — Feral Kings',
  '',
  '> Auto-generated from `src/game/characters/` by `npx tsx scripts/frame-data.ts`.',
  '> Simulation runs at **60 fps**. Startup `i10` = first active frame on frame 10.',
  '> Moves at **−10 or worse on block** are punishable by jabs; **−15 or worse** are launch-punishable.',
  '',
];

for (const c of ROSTER) {
  const throwDmg = c.throwScript.hits.reduce((s, h) => s + h.dmg, 0);
  const rageDmg = c.rageScript.hits.reduce((s, h) => s + h.dmg, 0);
  lines.push(
    `## ${c.name} — ${c.title}`,
    '',
    `- **Species**: ${c.species} · **Style**: ${c.style}`,
    `- **Health**: ${c.health} · **Walk F/B**: ${c.walkF} / ${c.walkB} m/f · **Radius**: ${c.radius} m`,
    '',
    '| Move | Input | Level | Dmg | Startup | Active | Recov | Total | On Block | On Hit | Reach (m) | Notes |',
    '| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |',
  );
  for (const m of c.moves) {
    lines.push(
      `| ${m.name} | \`${m.notation}\` | ${m.level} | ${m.damage} | i${m.startup} | ${m.active} | ${m.recovery} | ${moveTotal(m)} | ${signed(m.adv.block)} | ${m.launch || m.knockdown ? 'KND' : signed(m.adv.hit)} | ${m.reach.toFixed(2)} | ${notes(m)} |`,
    );
  }
  lines.push(
    `| ${c.throwName} | \`1+3\` | throw | ${throwDmg} | i12 | 3 | 26 | 40 | — | KND | 0.92 | Break with 1 or 2 (14f window) |`,
    `| ★ ${c.rageName} | \`df+1+2\` (Rage) | mid | ${rageDmg}+ | i${c.rageMove.startup} | ${c.rageMove.active} | ${c.rageMove.recovery} | ${moveTotal(c.rageMove)} | ${signed(c.rageMove.adv.block)} | Cine | ${c.rageMove.reach.toFixed(2)} | ${notes(c.rageMove)} |`,
    '',
  );
}

const outPath = path.resolve(process.cwd(), 'docs/FRAME_DATA.md');
fs.writeFileSync(outPath, lines.join('\n'), 'utf8');
console.log(`Wrote ${outPath} (${ROSTER.length} fighters)`);
