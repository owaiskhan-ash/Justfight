/**
 * Match rules: rounds, hit resolution, throws / Rage Art cinematics and event stream.
 */
import * as THREE from 'three';
import type { CineScript, Command, Limb, MoveDef, Pose, PoseDelta, V3, VictimKey, Weight } from '../types';
import { BASE_POSE, buildTrack, clonePose, lerpPose, sampleTrack, withDelta, type Track } from '../anim/pose';
import { ease, lerp, lerpAngle } from '../core/math';
import { ARENA_RADIUS, Fighter, moveTotal, type FighterHooks } from './fighter';

export type Phase = 'intro' | 'ready' | 'fight' | 'ko' | 'winpose' | 'done';

export interface Controller {
  command(me: Fighter, opp: Fighter, match: Match): Command;
}

export type MatchEvent =
  | { type: 'announce'; text: string; sub?: string; kind: 'round' | 'fight' | 'ko' | 'time' | 'win' | 'move' }
  | { type: 'intro'; fighter: Fighter }
  | { type: 'phase'; phase: Phase }
  | { type: 'whoosh'; fighter: Fighter; heavy: boolean }
  | { type: 'hit'; attacker: Fighter; defender: Fighter; point: THREE.Vector3; damage: number; counter: boolean; weight: Weight; launch: boolean; juggle: boolean; move: MoveDef }
  | { type: 'block'; attacker: Fighter; defender: Fighter; point: THREE.Vector3; weight: Weight }
  | { type: 'armor'; defender: Fighter; point: THREE.Vector3 }
  | { type: 'land'; fighter: Fighter; heavy: boolean }
  | { type: 'step'; fighter: Fighter; heavy: boolean }
  | { type: 'fx'; kind: 'slam' | 'clap'; point: THREE.Vector3; fighter: Fighter }
  | { type: 'rage'; fighter: Fighter }
  | { type: 'roar'; fighter: Fighter }
  | { type: 'cineStart'; attacker: Fighter; rage: boolean; name: string }
  | { type: 'cineHit'; attacker: Fighter; defender: Fighter; point: THREE.Vector3; big: boolean; slam: boolean; damage: number }
  | { type: 'cineEnd' }
  | { type: 'throwBreak'; point: THREE.Vector3 }
  | { type: 'ko'; winner: Fighter; loser: Fighter }
  | { type: 'matchEnd'; winner: Fighter };

export interface Cine {
  attacker: Fighter;
  victim: Fighter;
  script: CineScript;
  t: number;
  rage: boolean;
  name: string;
  origin: THREE.Vector3;
  heading: number;
  track: Track;
  breakClock: number;
}

export interface MatchRules {
  roundsToWin: number;
  roundSeconds: number; // 0 = infinite
  training: boolean;
}

const limbBones: Record<Limb, string[]> = {
  weapon: ['weapon'],
  handL: ['handL'],
  handR: ['handR'],
  footL: ['footL'],
  footR: ['footR'],
  head: ['head'],
  both: ['handL', 'handR'],
  body: ['chest'],
};

export class Match {
  readonly fighters: [Fighter, Fighter];
  readonly controllers: [Controller, Controller];
  readonly rules: MatchRules;
  frame = 0;
  phase: Phase = 'intro';
  phaseT = 0;
  round = 1;
  wins: [number, number] = [0, 0];
  timer = 0;
  hitstop = 0;
  cine: Cine | null = null;
  events: MatchEvent[] = [];
  winner: Fighter | null = null;
  lastHit: { move: MoveDef; advantage: number; damage: number; blocked: boolean } | null = null;
  cameraForward = new THREE.Vector3(0, 0, -1);
  private hooks: FighterHooks;
  private victimPose: Pose = clonePose(BASE_POSE);
  private attackerPose: Pose = clonePose(BASE_POSE);
  private tmpA: Pose = clonePose(BASE_POSE);
  private tmpB: Pose = clonePose(BASE_POSE);
  private trainingIdle = 0;

  constructor(fighters: [Fighter, Fighter], controllers: [Controller, Controller], rules: MatchRules) {
    this.fighters = fighters;
    this.controllers = controllers;
    this.rules = rules;
    const self = this;
    this.hooks = {
      cameraForward: this.cameraForward,
      emit(e) {
        if (e.type === 'fx') {
          const f = e.fighter;
          const p = f.forward().multiplyScalar(e.kind === 'slam' ? 0.85 : 0.75).add(f.pos);
          p.y = e.kind === 'slam' ? 0.05 : f.pos.y + 1.35;
          self.events.push({ type: 'fx', kind: e.kind as 'slam' | 'clap', point: p, fighter: f });
        } else if (e.type === 'land') self.events.push({ type: 'land', fighter: e.fighter, heavy: !!e.heavy });
        else if (e.type === 'step') self.events.push({ type: 'step', fighter: e.fighter, heavy: !!e.heavy });
        else if (e.type === 'whoosh') self.events.push({ type: 'whoosh', fighter: e.fighter, heavy: !!e.heavy });
        else self.events.push({ type: 'roar', fighter: e.fighter });
      },
    };
    this.resetPositions();
  }

  private resetPositions() {
    const [a, b] = this.fighters;
    a.reset(-1.45, 0, Math.PI / 2);
    b.reset(1.45, 0, -Math.PI / 2);
  }

  private emit(e: MatchEvent) {
    this.events.push(e);
  }

  private setPhase(p: Phase) {
    this.phase = p;
    this.phaseT = 0;
    this.emit({ type: 'phase', phase: p });
  }

  /** length of each intro cinematic in frames */
  introLength(i: number) {
    return this.fighters[i].def.intro[this.fighters[i].def.intro.length - 1].f + 12;
  }

  skipIntro() {
    if (this.phase !== 'intro') return;
    for (const f of this.fighters) f.setState('idle', 8);
    this.setPhase('ready');
  }

  step() {
    this.frame++;
    this.phaseT++;
    const [a, b] = this.fighters;

    switch (this.phase) {
      case 'intro': {
        const l0 = this.introLength(0);
        const l1 = this.introLength(1);
        if (this.phaseT === 1) {
          a.setState('intro', 1);
          this.emit({ type: 'intro', fighter: a });
        }
        if (this.phaseT === l0) {
          a.setState('idle', 14);
          b.setState('intro', 1);
          this.emit({ type: 'intro', fighter: b });
        }
        for (const [i, f] of this.fighters.entries()) {
          if (f.state !== 'intro') continue;
          const start = i === 0 ? 1 : l0;
          const local = this.phaseT - start;
          const def = f.def;
          if (def.introCues?.includes(local)) this.emit({ type: 'roar', fighter: f });
          if (def.voice === 'tiger' && local === 66) this.emit({ type: 'roar', fighter: f });
          if (def.voice === 'gorilla' && local === 28) this.emit({ type: 'fx', kind: 'slam', point: f.forward().multiplyScalar(0.7).add(f.pos), fighter: f });
          if (def.voice === 'gorilla' && local >= 58 && local <= 114 && (local - 58) % 7 === 0) this.emit({ type: 'step', fighter: f, heavy: true });
          if (def.voice === 'gorilla' && local === 132) this.emit({ type: 'roar', fighter: f });
        }
        if (this.phaseT >= l0 + l1) {
          for (const f of this.fighters) f.setState('idle', 10);
          this.setPhase('ready');
        }
        this.updateAll(false);
        return;
      }
      case 'ready': {
        if (this.phaseT === 1) {
          this.resetPositions();
          this.timer = this.rules.roundSeconds * 60;
          this.hitstop = 0;
          this.cine = null;
          const final = this.wins[0] === this.rules.roundsToWin - 1 && this.wins[1] === this.rules.roundsToWin - 1;
          if (!this.rules.training) this.emit({ type: 'announce', text: final ? 'FINAL ROUND' : `ROUND ${this.round}`, kind: 'round' });
        }
        const go = this.rules.training ? 2 : 75;
        if (this.phaseT === go) {
          if (!this.rules.training) this.emit({ type: 'announce', text: 'FIGHT!', kind: 'fight' });
          this.setPhase('fight');
        }
        this.updateAll(false);
        return;
      }
      case 'fight':
        this.stepFight();
        return;
      case 'ko':
        if (this.cine) this.stepCine();
        else if (this.hitstop > 0) this.hitstop--;
        else this.updateAll(false);
        if (this.phaseT >= 170 && !this.cine) {
          const w = this.winner;
          if (w) {
            w.setState('win', 14);
            this.emit({ type: 'announce', text: `${w.def.name} WINS`, sub: w.hp >= w.maxHp ? 'PERFECT' : undefined, kind: 'win' });
          }
          this.setPhase('winpose');
        }
        return;
      case 'winpose':
        this.updateAll(false);
        if (this.winner?.def.voice === 'human' && this.phaseT === 78) this.emit({ type: 'roar', fighter: this.winner });
        if (this.winner?.def.voice === 'tiger' && this.phaseT === 20) this.emit({ type: 'roar', fighter: this.winner });
        if (this.winner?.def.voice === 'gorilla' && this.phaseT > 24 && this.phaseT < 110 && this.phaseT % 7 === 6) this.emit({ type: 'step', fighter: this.winner, heavy: true });
        if (this.winner?.def.voice === 'gorilla' && this.phaseT === 128) this.emit({ type: 'roar', fighter: this.winner });
        if (this.phaseT >= 210) {
          const [w0, w1] = this.wins;
          if (this.winner && Math.max(w0, w1) >= this.rules.roundsToWin) {
            this.emit({ type: 'matchEnd', winner: this.winner });
            this.setPhase('done');
          } else {
            this.round++;
            this.setPhase('ready');
          }
        }
        return;
      case 'done':
        this.updateAll(false);
        return;
    }
  }

  private updateAll(control: boolean) {
    const [a, b] = this.fighters;
    for (const [i, f] of this.fighters.entries()) {
      const opp = i === 0 ? b : a;
      f.readInput(control ? this.controllers[i].command(f, opp, this) : NONE);
      if (f.state !== 'cine') f.update(opp, this.hooks);
    }
    this.separate();
    this.animateAll();
  }

  private animateAll() {
    const t = this.frame / 60;
    for (const f of this.fighters) f.animate(t);
  }

  private stepFight() {
    const [a, b] = this.fighters;
    const cmds = [this.controllers[0].command(a, b, this), this.controllers[1].command(b, a, this)];
    a.readInput(cmds[0]);
    b.readInput(cmds[1]);

    if (this.cine) {
      this.stepCine();
      return;
    }
    if (this.hitstop > 0) {
      this.hitstop--;
      return;
    }
    a.update(b, this.hooks);
    b.update(a, this.hooks);
    this.separate();
    this.animateAll();
    this.resolveHits();
    this.checkRage();

    if (this.rules.training) this.trainingUpkeep();
    else if (this.rules.roundSeconds > 0) {
      this.timer--;
      if (this.timer <= 0) this.timeUp();
    }
    if (!this.cine) this.checkKO();
  }

  private trainingUpkeep() {
    const [a, b] = this.fighters;
    if (a.free && b.free) this.trainingIdle++;
    else this.trainingIdle = 0;
    if (this.trainingIdle > 45 || a.hp <= 1 || b.hp <= 1) {
      for (const f of this.fighters) {
        f.hp = f.maxHp;
        f.rage = false;
        f.rageUsed = false;
      }
    }
  }

  private separate() {
    const [a, b] = this.fighters;
    if (this.cine) return;
    if (Math.abs(a.pos.y - b.pos.y) > 0.9) return;
    if (a.state === 'down' || b.state === 'down' || a.state === 'ko' || b.state === 'ko') return;
    const dx = b.pos.x - a.pos.x;
    const dz = b.pos.z - a.pos.z;
    let d = Math.hypot(dx, dz);
    const min = a.def.radius + b.def.radius + 0.02;
    if (d >= min) return;
    const nx = d > 1e-4 ? dx / d : 1;
    const nz = d > 1e-4 ? dz / d : 0;
    d = (min - d) / 2;
    a.pos.x -= nx * d;
    a.pos.z -= nz * d;
    b.pos.x += nx * d;
    b.pos.z += nz * d;
    for (const f of this.fighters) {
      const r = Math.hypot(f.pos.x, f.pos.z);
      if (r > ARENA_RADIUS) {
        f.pos.x *= ARENA_RADIUS / r;
        f.pos.z *= ARENA_RADIUS / r;
      }
      f.syncModel();
    }
  }

  /* ───────────── hit detection ───────────── */
  private contacts(att: Fighter, def: Fighter): boolean {
    const m = att.move;
    if (att.state !== 'attack' || !m || att.hitDone) return false;
    if (att.moveFrame < m.startup || att.moveFrame >= m.startup + m.active) return false;
    if (!def.vulnerable) return false;
    if (m.level === 'high' && def.crouching) return false;
    if (m.level === 'low' && def.lowCrushing) return false;
    if (m.level === 'throw') {
      const grounded = !def.airborne && !def.crouching && def.state !== 'hit' && def.state !== 'block';
      if (!grounded) return false;
    }
    const fx = Math.sin(att.heading);
    const fz = Math.cos(att.heading);
    const rx = def.pos.x - att.pos.x;
    const rz = def.pos.z - att.pos.z;
    const ahead = rx * fx + rz * fz;
    const lateral = Math.abs(rx * fz - rz * fx);
    const R = def.def.radius;
    if (ahead < -0.3 || ahead - R > m.reach) return false;
    if (lateral > (m.homing ? 0.75 : 0.26) + R * 0.6) return false;
    const y0 = att.pos.y + m.height[0];
    const y1 = att.pos.y + m.height[1];
    const air = def.state === 'juggle';
    const d0 = def.pos.y + (air ? 0.1 : 0);
    const d1 = def.pos.y + (def.crouching ? 1.22 : air ? 1.35 : def.state === 'jump' ? 1.7 : def.def.height);
    return y1 >= d0 && y0 <= d1;
  }

  private contactPoint(att: Fighter, def: Fighter, limb: Limb, out = new THREE.Vector3()) {
    const bones = limbBones[limb];
    out.set(0, 0, 0);
    const v = new THREE.Vector3();
    for (const b of bones) out.add(att.model.strikePoint(b, v));
    out.divideScalar(bones.length);
    const toDef = new THREE.Vector3(def.pos.x - out.x, 0, def.pos.z - out.z);
    const d = toDef.length();
    if (d > def.def.radius) out.addScaledVector(toDef.normalize(), Math.min(0.35, d - def.def.radius * 0.8));
    out.y = Math.max(0.08, Math.min(out.y, def.pos.y + 1.95));
    return out;
  }

  private resolveHits() {
    const [a, b] = this.fighters;
    const hitAB = this.contacts(a, b);
    const hitBA = this.contacts(b, a);
    const moveA = a.move;
    const moveB = b.move;
    const frameA = a.moveFrame;
    const frameB = b.moveFrame;
    if (hitAB && moveA) this.applyHit(a, b, moveA, frameA);
    if (hitBA && moveB) {
      if (hitAB) {
        // trade: b's move was interrupted by a's hit but still lands
        b.move = moveB;
        this.applyHit(b, a, moveB, frameB);
      } else this.applyHit(b, a, moveB, frameB);
    }
  }

  private applyHit(att: Fighter, def: Fighter, m: MoveDef, moveFrame: number) {
    att.hitDone = true;
    const point = this.contactPoint(att, def, m.limb);
    const fwd = att.forward();
    const remaining = Math.max(0, moveTotal(m) - moveFrame);

    if (m.level === 'throw') {
      this.startCine(att, def, att.def.throwScript, false, att.def.throwName);
      return;
    }

    const level = m.level;
    if (def.canGuard(level)) {
      const low = level === 'low';
      const push = fwd.clone().multiplyScalar(m.weight === 'heavy' ? 0.06 : m.weight === 'medium' ? 0.045 : 0.032);
      def.enterBlock(remaining + m.adv.block, low, push);
      def.heading = Math.atan2(att.pos.x - def.pos.x, att.pos.z - def.pos.z);
      att.vel.addScaledVector(fwd, -0.012);
      this.hitstop = m.weight === 'heavy' ? 8 : m.weight === 'medium' ? 6 : 4;
      this.lastHit = { move: m, advantage: m.adv.block, damage: 0, blocked: true };
      this.emit({ type: 'block', attacker: att, defender: def, point, weight: m.weight });
      return;
    }

    // armor (power crush): absorb highs and mids
    const dm = def.move;
    if (
      def.state === 'attack' && dm?.armor && !def.armorUsed && level !== 'low' &&
      def.moveFrame >= dm.armor[0] && def.moveFrame <= dm.armor[1]
    ) {
      def.armorUsed = dm.id !== 'rage';
      def.hp -= Math.round(m.damage * 0.7);
      def.hurtFlash(0.8);
      this.hitstop = 7;
      this.emit({ type: 'armor', defender: def, point });
      return;
    }

    const counter = def.state === 'attack' && !!def.move && def.moveFrame <= def.move.startup + def.move.active;
    const juggled = def.state === 'juggle';
    const airborne = def.airborne;
    if (juggled) def.juggleHits++;
    const scales = [1, 0.8, 0.7, 0.6, 0.5, 0.42, 0.36, 0.32];
    const scale = juggled ? scales[Math.min(def.juggleHits, scales.length - 1)] : 1;
    const damage = Math.max(1, Math.round(m.damage * scale * (counter ? 1.25 : 1) * (att.rage ? 1.1 : 1)));
    def.hp -= damage;
    def.comboHits++;
    def.comboDamage += damage;
    def.heading = Math.atan2(att.pos.x - def.pos.x, att.pos.z - def.pos.z);

    const kb = m.knockback ?? (m.weight === 'heavy' ? 0.07 : m.weight === 'medium' ? 0.048 : 0.032);
    let launched = false;
    const lethal = def.hp <= 0;
    if (m.launch && def.juggleHits < 3) {
      def.launch(m.launch * (airborne ? 0.75 : 1), fwd.clone().multiplyScalar(0.012));
      if (!airborne) def.juggleHits = 0;
      launched = true;
    } else if (juggled) {
      def.launch(m.knockdown ? 0.06 : Math.max(0.045, 0.085 - def.juggleHits * 0.007), fwd.clone().multiplyScalar(m.knockdown ? 0.07 : 0.02));
    } else if (airborne || lethal || m.knockdown || (counter && m.chKnockdown)) {
      def.launch(lethal ? 0.11 : 0.072, fwd.clone().multiplyScalar(lethal ? 0.075 : Math.max(0.045, kb * 0.8)));
      launched = !airborne;
    } else {
      const stun = remaining + m.adv.hit + (counter ? 7 : 0);
      const lvl = level === 'low' ? 'low' : point.y - def.pos.y > 1.3 ? 'high' : 'mid';
      def.enterHit(stun, lvl, fwd.clone().multiplyScalar(kb));
    }
    this.hitstop = (m.weight === 'heavy' ? 11 : m.weight === 'medium' ? 8 : 5) + (counter ? 3 : 0);
    this.lastHit = { move: m, advantage: m.launch || m.knockdown ? 99 : m.adv.hit, damage, blocked: false };
    this.emit({ type: 'hit', attacker: att, defender: def, point, damage, counter, weight: m.weight, launch: launched, juggle: juggled, move: m });

    if (m.id === 'rage' && !lethal) this.startCine(att, def, att.def.rageScript, true, att.def.rageName);
  }

  private checkRage() {
    for (const f of this.fighters) {
      if (!f.rage && f.hp > 0 && f.hp <= f.maxHp * 0.27) {
        f.rage = true;
        this.emit({ type: 'rage', fighter: f });
      }
    }
  }

  private checkKO() {
    const [a, b] = this.fighters;
    if (this.rules.training) return;
    const dead = [a.hp <= 0, b.hp <= 0];
    if (!dead[0] && !dead[1]) return;
    a.hp = Math.max(0, a.hp);
    b.hp = Math.max(0, b.hp);
    let winner: Fighter | null = null;
    if (dead[0] && !dead[1]) winner = b;
    else if (dead[1] && !dead[0]) winner = a;
    if (winner) this.wins[winner.index]++;
    this.winner = winner;
    const loser = winner === a ? b : a;
    for (const f of this.fighters) {
      if (f.hp <= 0 && f.state !== 'juggle' && f.state !== 'ko' && f.state !== 'down') f.launch(0.11, f.forward().multiplyScalar(-0.06));
    }
    this.emit({ type: 'announce', text: winner ? 'K.O.' : 'DOUBLE K.O.', kind: 'ko' });
    if (winner) this.emit({ type: 'ko', winner, loser });
    this.setPhase('ko');
  }

  private timeUp() {
    const [a, b] = this.fighters;
    const ra = a.hp / a.maxHp;
    const rb = b.hp / b.maxHp;
    this.winner = Math.abs(ra - rb) < 0.001 ? null : ra > rb ? a : b;
    if (this.winner) this.wins[this.winner.index]++;
    for (const f of this.fighters) f.setState('idle', 10);
    this.emit({ type: 'announce', text: 'TIME UP', kind: 'time' });
    this.setPhase('ko');
  }

  /* ───────────── throws & Rage Arts ───────────── */
  private startCine(att: Fighter, victim: Fighter, script: CineScript, rage: boolean, name: string) {
    const heading = Math.atan2(victim.pos.x - att.pos.x, victim.pos.z - att.pos.z);
    att.heading = heading;
    att.setState('cine', 1);
    victim.setState('cine', 1);
    victim.move = null;
    att.move = null;
    att.vel.set(0, 0, 0);
    victim.vel.set(0, 0, 0);
    victim.pos.y = 0;
    att.pos.y = 0;
    // make sure there is room for the choreography inside the arena
    const origin = att.pos.clone();
    const tip = origin.clone().add(new THREE.Vector3(Math.sin(heading), 0, Math.cos(heading)).multiplyScalar(2));
    const over = Math.hypot(tip.x, tip.z) - ARENA_RADIUS;
    if (over > 0) origin.addScaledVector(new THREE.Vector3(Math.sin(heading), 0, Math.cos(heading)), -over);
    this.cine = {
      attacker: att,
      victim,
      script,
      t: 0,
      rage,
      name,
      origin,
      heading,
      track: buildTrack(att.stancePose, script.attacker),
      breakClock: victim.clock,
    };
    this.hitstop = 0;
    this.emit({ type: 'cineStart', attacker: att, rage, name });
  }

  private victimPoseFor(v: Fighter, key: VictimKey, out: Pose) {
    const base = v.stancePose;
    let delta: PoseDelta;
    switch (key.pose) {
      case 'stagger':
        delta = { chest: [-0.15, 0, 0], head: [-0.2, 0.1, 0], hips: [0, -0.1, -0.02], hipsR: [0, 0, 0], handL: [0.3, -0.75, 0.2], handR: [-0.3, -0.75, 0.2], jaw: [0.6, 0, 0] };
        break;
      case 'held':
        delta = { chest: [0.18, 0, 0], head: [0.15, 0, 0], handL: [-0.2, -0.35, 0.6], handR: [0.2, -0.35, 0.6], hipsR: [0, 0, 0], hips: [0, -0.12, 0], jaw: [0.6, 0, 0] };
        break;
      case 'gut':
        delta = { spine: [0.52, 0, 0], chest: [0.36, 0, 0], head: [0.3, 0, 0], hips: [0, -0.16, -0.12], handL: [-0.25, -0.7, 0.3], handR: [0.25, -0.7, 0.3], hipsR: [0, 0, 0], jaw: [1, 0, 0] };
        break;
      case 'head':
        delta = { head: [-0.72, 0.4, 0], neck: [-0.3, 0, 0], chest: [-0.36, 0.24, 0], hips: [0, -0.06, -0.08], handL: [0.6, -0.3, -0.1], handR: [-0.6, -0.3, -0.1], hipsR: [0, 0, 0], jaw: [1, 0, 0] };
        break;
      case 'lifted':
        delta = { rootR: [-1.42, 0, 0], hips: [0, 0, 0], hipsR: [0, 0, 0], spine: [-0.15, 0, 0], head: [-0.3, 0, 0], handL: [0.7, 0.15, 0], handR: [-0.7, 0.15, 0], footL: [0.18, 0.2, 0.3], footR: [-0.2, 0.34, 0.2], jaw: [1, 0, 0] };
        break;
      case 'air':
        delta = { rootR: [-0.95, 0, 0], hips: [0, 0, 0], hipsR: [0, 0, 0], chest: [-0.25, 0, 0], head: [-0.45, 0, 0], handL: [0.65, 0.5, -0.15], handR: [-0.65, 0.5, -0.15], footL: [0.22, 0.45, 0.42], footR: [-0.26, 0.28, 0.14], jaw: [1.1, 0, 0] };
        break;
      case 'lie':
        return v.lyingPose(out);
    }
    return Object.assign(out, withDelta(base, delta));
  }

  private stepCine() {
    const c = this.cine as Cine;
    const { attacker: att, victim, script } = c;
    c.t++;

    // throw break
    if (!c.rage && c.t <= 16 && victim.pressedSince(c.breakClock + 1)) {
      this.cine = null;
      const mid = att.pos.clone().add(victim.pos).multiplyScalar(0.5);
      mid.y = 1.3;
      att.enterHit(20, 'high', att.forward().multiplyScalar(-0.06));
      victim.enterHit(20, 'high', att.forward().multiplyScalar(0.06));
      this.emit({ type: 'throwBreak', point: mid });
      return;
    }
    // input clocks keep running during cinematics
    att.clock++;
    victim.clock++;

    const fwd = new THREE.Vector3(Math.sin(c.heading), 0, Math.cos(c.heading));
    const left = new THREE.Vector3(fwd.z, 0, -fwd.x);

    sampleTrack(c.track, c.t, this.attackerPose);
    att.pos.copy(c.origin);
    att.heading = c.heading;
    att.setExternalPose(this.attackerPose);

    const keys = script.victim;
    let i = keys.findIndex((k) => k.f >= c.t);
    if (i < 0) i = keys.length - 1;
    const b = keys[i];
    const a = keys[Math.max(0, i - 1)];
    const t = b.f === a.f ? 1 : ease(b.e, (c.t - a.f) / (b.f - a.f));
    const at: V3 = [lerp(a.at[0], b.at[0], t), lerp(a.at[1], b.at[1], t), lerp(a.at[2], b.at[2], t)];
    victim.pos.copy(c.origin).addScaledVector(left, at[0]).addScaledVector(fwd, at[2]);
    victim.pos.y = at[1];
    victim.heading = c.heading + Math.PI + lerpAngle(a.yaw ?? 0, b.yaw ?? 0, t);
    this.victimPoseFor(victim, a, this.tmpA);
    this.victimPoseFor(victim, b, this.tmpB);
    lerpPose(this.tmpA, this.tmpB, t, this.victimPose);
    victim.setExternalPose(this.victimPose);

    this.animateAll();

    if (script.roars?.includes(c.t)) this.emit({ type: 'roar', fighter: att });
    for (const h of script.hits) {
      if (h.f !== c.t) continue;
      const bonus = c.rage ? 1 + (1 - att.hp / att.maxHp) * 0.25 : 1;
      const damage = Math.round(h.dmg * bonus);
      victim.hp -= damage;
      victim.comboHits++;
      victim.comboDamage += damage;
      victim.hurtFlash(1);
      const point = this.contactPoint(att, victim, h.limb);
      if (h.slam) point.y = Math.max(0.1, victim.pos.y + 0.25);
      this.emit({ type: 'cineHit', attacker: att, defender: victim, point, big: !!h.big, slam: !!h.slam, damage });
    }

    if (c.t >= script.total) {
      this.cine = null;
      this.emit({ type: 'cineEnd' });
      att.setState('idle', 10);
      const [vz, vy] = script.release;
      if (vy > 0) victim.launch(vy, fwd.clone().multiplyScalar(vz));
      else {
        victim.pos.y = 0;
        victim.vel.copy(fwd).multiplyScalar(vz);
        victim.setState(victim.hp <= 0 ? 'ko' : 'down', 8);
      }
      this.checkKO();
    }
  }
}

const NONE: Command = {
  f: false, b: false, u: false, d: false,
  lp: false, rp: false, lk: false, rk: false, throw: false, rage: false,
};
