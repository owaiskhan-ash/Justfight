/**
 * Headless combat simulator: CPU vs CPU matches with no rendering.
 * Usage: npx tsx scripts/sim.ts [matches] [difficulty] [fighter1|all] [fighter2]
 * Reports balance, move usage and catches broken states (NaN, out of arena, stuck rounds).
 */
import { ROSTER } from '../src/game/characters/roster';
import { AIController, type Difficulty } from '../src/game/combat/ai';
import { ARENA_RADIUS, Fighter } from '../src/game/combat/fighter';
import { Match } from '../src/game/combat/match';
import { FighterModel } from '../src/game/model/fighterModel';

const N = Number(process.argv[2] ?? 10);
const difficulty = (process.argv[3] ?? 'normal') as Difficulty;
const selected = process.argv[4];
const pairs: [number, number][] = [];
if (selected === 'all') {
  for (let a = 0; a < ROSTER.length; a++) for (let b = a + 1; b < ROSTER.length; b++) pairs.push([a, b]);
} else if (selected) {
  const a = ROSTER.findIndex((c) => c.id === selected);
  const b = ROSTER.findIndex((c) => c.id === (process.argv[5] ?? 'raja'));
  if (a < 0 || b < 0 || a === b) throw new Error('Choose two distinct valid fighter IDs, or use all.');
  pairs.push([a, b]);
} else pairs.push([0, 1]);
const models = ROSTER.map((d) => new FighterModel(d, 0, 0));
const count: Record<string, number> = {};
const moveHits: Record<string, number> = {};
const moveUses: Record<string, number> = {};
const bump = (o: Record<string, number>, k: string, v = 1) => (o[k] = (o[k] ?? 0) + v);
let problems = 0;
let frames = 0;
let rounds = 0;
const wins: Record<string, number> = {};
const matchups: Record<string, Record<string, number>> = {};
let maxCombo = 0;

for (let n = 0; n < N; n++) {
  const pair = pairs[n % pairs.length];
  const swap = Math.floor(n / pairs.length) % 2 === 1;
  const order = swap ? [pair[1], pair[0]] : pair;
  const matchup = `${ROSTER[pair[0]].id} vs ${ROSTER[pair[1]].id}`;
  matchups[matchup] ??= {};
  const fighters = order.map((i, slot) => new Fighter(ROSTER[i], models[i], slot as 0 | 1)) as [Fighter, Fighter];
  const match = new Match(fighters, [new AIController(difficulty), new AIController(difficulty)], {
    roundsToWin: 2,
    roundSeconds: 60,
    training: false,
  });
  match.skipIntro();
  let f = 0;
  const last = ['', ''];
  while (match.phase !== 'done' && f < 60 * 60 * 6) {
    match.step();
    f++;
    for (const [i, p] of fighters.entries()) {
      const key = p.state === 'attack' && p.move ? `${p.def.id}:${p.move.id}:${p.moveStartClock}` : '';
      if (key && key !== last[i]) bump(moveUses, `${p.def.id}:${p.move!.id}`);
      last[i] = key;
      maxCombo = Math.max(maxCombo, p.comboHits);
      const r = Math.hypot(p.pos.x, p.pos.z);
      if (!Number.isFinite(p.pos.x + p.pos.y + p.pos.z + p.heading) || r > ARENA_RADIUS + 3.5 || p.pos.y > 4) {
        if (problems++ < 5) console.log('BAD STATE', p.def.id, p.state, p.move?.id, p.pos.toArray(), p.heading);
      }
    }
    for (const e of match.events.splice(0)) {
      bump(count, e.type);
      if (e.type === 'hit') {
        bump(moveHits, `${e.attacker.def.id}:${e.move.id}`);
        if (e.counter) bump(count, 'counter');
        if (e.launch) bump(count, 'launch');
      }
      if (e.type === 'cineStart') bump(count, e.rage ? 'rageArt' : 'throwLanded');
      if (e.type === 'announce' && e.kind === 'time') bump(count, 'timeUp');
      if (e.type === 'ko') rounds++;
      if (e.type === 'matchEnd') {
        bump(wins, e.winner.def.id);
        bump(matchups[matchup], e.winner.def.id);
      }
    }
  }
  frames += f;
  if (match.phase !== 'done') {
    problems++;
    console.log('MATCH DID NOT FINISH', n, match.phase, fighters.map((p) => `${p.state} ${p.hp}`));
  }
}

console.log(`\n${N} matches (${difficulty}) — wins:`, wins);
console.log('matchups:', matchups);
console.log('avg seconds per match', (frames / N / 60).toFixed(1), '· KO rounds', rounds, '· max combo', maxCombo, '· problems', problems);
console.log('events', count);
const table = Object.keys(moveUses)
  .sort()
  .map((k) => ({ move: k, used: moveUses[k], hit: moveHits[k] ?? 0, rate: `${Math.round(((moveHits[k] ?? 0) / moveUses[k]) * 100)}%` }));
console.table(table);
const usedFighters = new Set(pairs.flat());
const unused = ROSTER.filter((_, i) => usedFighters.has(i)).flatMap((d) => d.moves.map((m) => `${d.id}:${m.id}`)).filter((k) => !moveUses[k]);
console.log('never used:', unused.join(', ') || 'none');
if (problems) process.exitCode = 1;
