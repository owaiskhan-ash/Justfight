/**
 * CPU opponent. Produces the same relative `Command` a human does, so it obeys every rule.
 * Personality comes from each character's `ai` profile; difficulty changes reaction and accuracy.
 */
import type { Button, ButtonCmd, Command } from '../types';
import { pick, rand } from '../core/math';
import { EMPTY_COMMAND, type Fighter } from './fighter';
import type { Controller, Match } from './match';

export type Difficulty = 'easy' | 'normal' | 'hard';
export type DummyMode = 'stand' | 'crouch' | 'block' | 'random' | 'cpu';

const LEVELS: Record<Difficulty, { react: number; block: number; punish: number; juggle: number; aggro: number; brk: number }> = {
  easy: { react: 24, block: 0.22, punish: 0.15, juggle: 0.3, aggro: 0.55, brk: 0.1 },
  normal: { react: 14, block: 0.6, punish: 0.5, juggle: 0.7, aggro: 0.85, brk: 0.35 },
  hard: { react: 9, block: 0.8, punish: 0.85, juggle: 0.95, aggro: 1.2, brk: 0.65 },
};

interface Step {
  frames: number;
  hold?: Partial<Command>;
  press?: ButtonCmd;
}

function parse(cmd: string): { hold: Partial<Command>; press: ButtonCmd } {
  const [dir, btn] = cmd.includes('+') ? cmd.split('+') : ['n', cmd];
  const hold: Partial<Command> = {};
  if (dir.includes('f')) hold.f = true;
  if (dir.includes('b')) hold.b = true;
  if (dir.includes('d')) hold.d = true;
  return { hold, press: btn as ButtonCmd };
}

export class AIController implements Controller {
  difficulty: Difficulty;
  private queue: Step[] = [];
  private stepT = 0;
  private seenMove = -1;
  private juggleIdx = -1;
  private nextThink = 0;
  private broke = false;

  constructor(difficulty: Difficulty = 'normal') {
    this.difficulty = difficulty;
  }

  private push(cmd: string, gap = 7) {
    const { hold, press } = parse(cmd);
    this.queue.push({ frames: 1, hold, press });
    this.queue.push({ frames: gap, hold });
  }

  private hold(hold: Partial<Command>, frames: number) {
    this.queue.push({ frames, hold });
  }

  private clear() {
    this.queue = [];
    this.stepT = 0;
  }

  command(me: Fighter, opp: Fighter, match: Match): Command {
    const L = LEVELS[this.difficulty];
    const profile = me.def.ai;
    const dist = Math.hypot(opp.pos.x - me.pos.x, opp.pos.z - me.pos.z);

    // throw break attempts
    if (match.cine && match.cine.victim === me && !match.cine.rage) {
      if (match.cine.t === 6) this.broke = Math.random() < L.brk;
      if (this.broke && match.cine.t === 10) return { ...EMPTY_COMMAND, lp: true };
      return EMPTY_COMMAND;
    }
    if (match.phase !== 'fight' || match.cine) {
      this.clear();
      return EMPTY_COMMAND;
    }

    // react to incoming attacks
    const om = opp.move;
    if (opp.state === 'attack' && om && opp.moveStartClock !== this.seenMove && opp.moveFrame >= Math.min(L.react, om.startup - 2)) {
      this.seenMove = opp.moveStartClock;
      const inRange = dist < om.reach + me.def.radius + 0.5;
      if (inRange && me.free && Math.random() < L.block) {
        this.clear();
        const dur = Math.max(6, om.startup + om.active - opp.moveFrame + 6);
        if (om.level === 'throw') this.hold({ d: true }, dur);
        else if (Math.random() < profile.sidestep && !om.homing && om.startup - opp.moveFrame > 7) {
          this.hold({ u: true }, 3);
          this.hold({}, 14);
        } else if (om.level === 'low') this.hold({ d: true, b: true }, dur);
        else if (om.level === 'high' && Math.random() < 0.3) {
          this.hold({ d: true }, dur);
          if (Math.random() < L.punish) this.push('df+rp', 10);
        } else this.hold({ b: true }, dur);
      }
    }

    // juggle follow-ups
    if (opp.state === 'juggle' && opp.hp > 0) {
      if (this.juggleIdx < 0 && Math.random() < L.juggle) {
        this.juggleIdx = 0;
        this.clear();
      }
      if (this.juggleIdx >= 0 && !this.queue.length && me.free) {
        if (dist > 1.45) this.hold({ f: true }, 3);
        else if (opp.pos.y < 1.05 && this.juggleIdx < profile.juggle.length) {
          this.push(profile.juggle[this.juggleIdx++], 2);
        }
      }
    } else this.juggleIdx = -1;

    if (!this.queue.length && me.free && match.frame >= this.nextThink) this.think(me, opp, dist, L, match);

    const step = this.queue[0];
    if (!step) return EMPTY_COMMAND;
    const out: Command = { ...EMPTY_COMMAND, ...step.hold };
    if (step.press) {
      if (step.press === '12') out.lp = out.rp = true;
      else if (step.press === 'throw') out.throw = true;
      else if (step.press === 'rage') out.rage = true;
      else out[step.press as Button] = true;
    }
    if (++this.stepT >= step.frames) {
      this.queue.shift();
      this.stepT = 0;
    }
    return out;
  }

  private think(me: Fighter, opp: Fighter, dist: number, L: (typeof LEVELS)[Difficulty], match: Match) {
    const p = me.def.ai;
    const aggro = p.aggression * L.aggro;
    // attack range adapts to the fighter's longest grounded strike (sword vs bare hands)
    const maxReach = Math.max(...me.def.moves.filter((m) => !m.air).map((m) => m.reach));
    const closeRange = Math.min(1.8, Math.max(1.35, maxReach + me.def.radius + 0.12));
    this.nextThink = match.frame + Math.round(rand(2, 16) / Math.max(0.5, L.aggro));
    const vulnerableOpp =
      (opp.state === 'attack' && !!opp.move && opp.moveFrame > opp.move.startup + opp.move.active) || opp.state === 'land';

    if (me.rageReady && opp.vulnerable && dist < 2.1 && opp.state !== 'juggle' && (vulnerableOpp || Math.random() < 0.05 * L.aggro)) {
      this.push('rage', 30);
      return;
    }

    if (opp.state === 'down' || opp.state === 'getup') {
      if (dist < 1.4) this.hold({ b: true }, 12);
      else if (dist > 2) this.hold({ f: true }, 14);
      else this.hold({}, 8);
      return;
    }

    if (vulnerableOpp && Math.random() < L.punish && opp.move) {
      const left = opp.move.startup + opp.move.active + opp.move.recovery - opp.moveFrame;
      if (dist < 1.55) {
        this.push(left > 17 ? p.punishBig : p.punishFast, 6);
        if (left <= 17) this.push(p.punishFast, 8);
        return;
      }
    }

    if (dist > 2.9) {
      if (Math.random() < 0.3) {
        this.hold({ f: true }, 2);
        this.hold({}, 2);
        this.hold({ f: true }, 16);
      } else this.hold({ f: true }, Math.round(rand(14, 30)));
      return;
    }

    if (dist > closeRange) {
      const r = Math.random();
      if (r < 0.45 * aggro) {
        const long = me.def.moves.filter((m) => !m.air && m.advance && m.advance[2] > 0.6 && m.input);
        if (long.length && Math.random() < 0.55) {
          const m = pick(long);
          const c = m.input!;
          this.push(`${c.dir}+${c.btn}`, 10);
        } else this.hold({ f: true }, 14);
      } else if (r < 0.7) this.hold({ f: true }, Math.round(rand(6, 18)));
      else if (r < 0.78) {
        // jump-in attack
        this.hold({ u: true, f: true }, 14);
        this.hold({ f: true }, 4);
        this.push(Math.random() < 0.5 ? 'n+rk' : 'n+rp', 22);
      } else if (r < 0.87) {
        this.hold({ u: true }, 3);
        this.hold({}, 16);
      } else this.hold({ b: true }, Math.round(rand(8, 18)));
      return;
    }

    // close range
    const r = Math.random();
    if (r < aggro) {
      const q = Math.random();
      if (q < p.throwRate) this.push('throw', 20);
      else if (q < p.throwRate + p.lowRate) {
        const lows = me.def.moves.filter((m) => m.level === 'low' && m.input);
        const m = pick(lows);
        this.push(`${m.input!.dir}+${m.input!.btn}`, 16);
      } else if (q < 0.72) for (const c of pick(p.pressure)) this.push(c, 7);
      else this.push(pick(p.pokes), 10);
    } else if (r < aggro + 0.12) this.hold({ b: true }, Math.round(rand(14, 30)));
    else if (r < aggro + 0.18) {
      this.hold(Math.random() < 0.5 ? { u: true } : { d: true }, 3);
      this.hold({}, 16);
    } else if (r < aggro + 0.21) this.hold({ d: true, b: true }, Math.round(rand(12, 24)));
    else this.hold({}, Math.round(rand(6, 20)));
  }
}

export class DummyController implements Controller {
  mode: DummyMode = 'stand';
  private ai = new AIController('normal');

  command(me: Fighter, opp: Fighter, match: Match): Command {
    me.noGuard = this.mode === 'stand';
    switch (this.mode) {
      case 'crouch':
        return { ...EMPTY_COMMAND, d: true };
      case 'block':
        return { ...EMPTY_COMMAND, b: true };
      case 'random': {
        const m = opp.move;
        const low = opp.state === 'attack' && m?.level === 'low';
        return { ...EMPTY_COMMAND, b: opp.state === 'attack', d: low && Math.floor(opp.moveStartClock / 7) % 2 === 0 };
      }
      case 'cpu':
        return this.ai.command(me, opp, match);
      default:
        return EMPTY_COMMAND;
    }
  }
}
