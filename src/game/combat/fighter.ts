/**
 * Fighter simulation (60 Hz): input buffering, state machine, physics and pose selection.
 */
import * as THREE from 'three';
import type { ButtonCmd, CharacterDef, Command, Dir, MoveDef, Pose, PoseDelta } from '../types';
import { BASE_POSE, buildTrack, clonePose, copyPose, lerpPose, normalizeSpin, sampleTrack, withDelta, type Track } from '../anim/pose';
import type { FighterModel } from '../model/fighterModel';
import { clamp, lerp, smooth, wrapAngle } from '../core/math';

export type FighterState =
  | 'idle'
  | 'walk'
  | 'crouch'
  | 'dash'
  | 'backdash'
  | 'sidestep'
  | 'jump'
  | 'land'
  | 'attack'
  | 'hit'
  | 'block'
  | 'juggle'
  | 'down'
  | 'getup'
  | 'cine'
  | 'ko'
  | 'intro'
  | 'win';

export type HitReaction = 'high' | 'mid' | 'low';

export interface FighterHooks {
  emit(e: { type: 'whoosh' | 'land' | 'step' | 'fx' | 'roar'; fighter: Fighter; heavy?: boolean; kind?: string }): void;
  cameraForward: THREE.Vector3;
}

interface Buffered {
  btn: ButtonCmd;
  dir: Dir;
  at: number;
  used: boolean;
}

export const EMPTY_COMMAND: Command = {
  f: false, b: false, u: false, d: false,
  lp: false, rp: false, lk: false, rk: false, throw: false, rage: false,
};

const BUFFER = 9;
const GRAVITY = 0.0066;
export const ARENA_RADIUS = 7.6;

export const THROW_MOVE: MoveDef = {
  id: 'throw',
  name: 'Throw',
  notation: '1+3',
  level: 'throw',
  startup: 12,
  active: 3,
  recovery: 26,
  damage: 0,
  adv: { block: 0, hit: 0 },
  weight: 'medium',
  reach: 0.92,
  height: [1, 1.6],
  limb: 'both',
  anim: [
    { f: 0, p: {} },
    { f: 6, p: { handL: [0.3, 0, 0.45], handR: [-0.3, 0, 0.45], chest: [0.05, 0, 0] } },
    { f: 12, p: { handL: [-0.3, 0.02, 1.0], handR: [0.3, 0.02, 1.0], hips: [0, -0.14, 0.16], chest: [0.18, 0, 0] }, e: 'in' },
    { f: 22, p: { handL: [-0.3, -0.1, 0.85], handR: [0.3, -0.1, 0.85], hips: [0, -0.16, 0.14], chest: [0.25, 0, 0] } },
    { f: 40, p: {} },
  ],
};

export const moveTotal = (m: MoveDef) => m.startup + m.active + m.recovery - 1;

export class Fighter {
  readonly def: CharacterDef;
  readonly model: FighterModel;
  readonly index: 0 | 1;

  pos = new THREE.Vector3();
  vel = new THREE.Vector3();
  heading = 0;
  hp: number;
  maxHp: number;
  rage = false;
  rageUsed = false;

  state: FighterState = 'idle';
  t = 0;
  stun = 0;
  move: MoveDef | null = null;
  moveFrame = 0;
  moveStartClock = 0;
  hitDone = false;
  armorUsed = false;
  private followQueued: string | null = null;
  reaction: HitReaction = 'mid';
  private reactSide = 1;
  guardLow = false;
  juggleHits = 0;
  invulnerable = 0;
  comboHits = 0;
  comboDamage = 0;
  private airAttackUsed = false;
  /** training dummy: never auto-guards */
  noGuard = false;
  private walkPhase = 0;
  private walkDir = 1;
  private sideDir = new THREE.Vector3();
  private flash = 0;

  /* input */
  cmd: Command = { ...EMPTY_COMMAND };
  private prev: Command = { ...EMPTY_COMMAND };
  private buffer: Buffered[] = [];
  clock = 0;
  private lastF = -100;
  private lastB = -100;
  private wantDash = 0;
  private uAt = -1;
  private dAt = -1;
  private rollDir = 0;

  /* animation */
  readonly pose: Pose = clonePose(BASE_POSE);
  private target: Pose = clonePose(BASE_POSE);
  private from: Pose = clonePose(BASE_POSE);
  private tmp: Pose = clonePose(BASE_POSE);
  private blendT = 1;
  private blendDur = 1;
  readonly stancePose: Pose;
  private crouchPose: Pose;
  private guardPose: Pose;
  private crouchGuardPose: Pose;
  private reactPose: Record<HitReaction, PoseDelta>;
  private tracks = new Map<string, Track>();
  private introTrack: Track;
  private winTrack: Track;
  private prevHeading = 0;
  private tailLag = 0;

  constructor(def: CharacterDef, model: FighterModel, index: 0 | 1) {
    this.def = def;
    this.model = model;
    this.index = index;
    this.hp = this.maxHp = def.health;
    this.stancePose = withDelta(BASE_POSE, def.stance);
    this.crouchPose = withDelta(this.stancePose, def.crouch);
    this.guardPose = withDelta(this.stancePose, def.guard);
    this.crouchGuardPose = withDelta(this.crouchPose, {
      handL: def.guard.handL,
      handR: def.guard.handR,
      elbowL: def.guard.elbowL,
      elbowR: def.guard.elbowR,
      handLR: this.guardPose.handLR,
      handRR: this.guardPose.handRR,
      fingersL: this.guardPose.fingersL,
      fingersR: this.guardPose.fingersR,
    });
    this.reactPose = {
      high: { head: [-0.6, 0.35, 0], neck: [-0.35, 0, 0], chest: [-0.34, 0.22, 0], spine: [-0.14, 0, 0], hips: [0, -0.08, -0.14], handL: [0.45, -0.45, 0.05], handR: [-0.45, -0.45, 0.05], jaw: [0.9, 0, 0] },
      mid: { spine: [0.44, 0, 0], chest: [0.3, 0.12, 0], head: [0.28, 0, 0], hips: [0, -0.16, -0.18], handL: [-0.22, -0.72, 0.35], handR: [0.2, -0.6, 0.3], jaw: [0.9, 0, 0] },
      low: { hips: [0, -0.32, -0.08], spine: [0.26, 0, -0.18], head: [0.22, 0, 0.16], handL: [0.6, -0.5, 0.3], handR: [-0.6, -0.5, 0.3], footL: [0.36, 0.06, 0.3], jaw: [0.7, 0, 0] },
    };
    for (const m of [...def.moves, def.rageMove, THROW_MOVE]) this.tracks.set(m.id, buildTrack(this.stancePose, m.anim));
    this.introTrack = buildTrack(this.stancePose, def.intro);
    this.winTrack = buildTrack(this.stancePose, def.win);
    copyPose(this.stancePose, this.pose);
  }

  reset(x: number, z: number, heading: number, keepRage = false) {
    this.pos.set(x, 0, z);
    this.vel.set(0, 0, 0);
    this.heading = this.prevHeading = heading;
    this.hp = this.maxHp;
    this.rage = false;
    if (!keepRage) this.rageUsed = false;
    this.state = 'idle';
    this.t = 0;
    this.move = null;
    this.juggleHits = this.comboHits = this.comboDamage = 0;
    this.invulnerable = 0;
    this.flash = 0;
    this.buffer = [];
    copyPose(this.stancePose, this.pose);
    this.blendT = this.blendDur = 1;
    this.model.resetCloth();
    this.syncModel();
  }

  /* ───────────── input ───────────── */
  readInput(cmd: Command) {
    const p = this.prev;
    const dir = dirOf(cmd);
    let pressed = false;
    for (const btn of ['lp', 'rp', 'lk', 'rk', 'throw', 'rage'] as const) {
      if (cmd[btn] && !p[btn]) {
        this.buffer.push({ btn, dir, at: this.clock, used: false });
        pressed = true;
      }
    }
    if (pressed) this.combineSimultaneous();
    if (cmd.f && !p.f) {
      if (this.clock - this.lastF <= 16) this.wantDash = 1;
      this.lastF = this.clock;
    }
    if (cmd.b && !p.b) {
      if (this.clock - this.lastB <= 16) this.wantDash = -1;
      this.lastB = this.clock;
    }
    if (cmd.u && !p.u) this.uAt = this.clock;
    if (cmd.d && !p.d) this.dAt = this.clock;
    this.prev = { ...cmd };
    this.cmd = cmd;
    if (this.buffer.length > 16) this.buffer.splice(0, this.buffer.length - 16);
  }

  private combineSimultaneous() {
    const recent = this.buffer.filter((e) => !e.used && this.clock - e.at <= 3);
    const find = (b: ButtonCmd) => recent.find((e) => e.btn === b);
    const merge = (a: ButtonCmd, b: ButtonCmd, into: ButtonCmd) => {
      const x = find(a);
      const y = find(b);
      if (!x || !y) return false;
      x.used = y.used = true;
      this.buffer.push({ btn: into, dir: y.dir !== 'n' ? y.dir : x.dir, at: this.clock, used: false });
      return true;
    };
    merge('lp', 'rp', '12') || merge('lp', 'lk', 'throw') || merge('rp', 'rk', 'throw');
  }

  private takeBuffered(): Buffered | null {
    for (let i = this.buffer.length - 1; i >= 0; i--) {
      const e = this.buffer[i];
      if (!e.used && this.clock - e.at <= BUFFER) {
        for (let k = 0; k <= i; k++) this.buffer[k].used = true;
        return e;
      }
    }
    return null;
  }

  /** used for throw breaks */
  pressedSince(clock: number) {
    return this.buffer.some((e) => e.at >= clock && (e.btn === 'lp' || e.btn === 'rp' || e.btn === 'throw' || e.btn === '12'));
  }

  /* ───────────── queries ───────────── */
  get airborne() {
    return this.pos.y > 0.05 || this.state === 'juggle' || this.state === 'jump';
  }
  get crouching() {
    if (this.state === 'crouch') return true;
    if (this.state === 'block') return this.guardLow;
    if (this.state === 'attack' && this.move?.highCrush) {
      const [a, b] = this.move.highCrush;
      return this.moveFrame >= a && this.moveFrame <= b;
    }
    if (this.state === 'hit') return this.guardLow;
    return false;
  }
  get lowCrushing() {
    if (this.state === 'jump') return this.pos.y > 0.15;
    if (this.state === 'attack' && this.move?.lowCrush) {
      const [a, b] = this.move.lowCrush;
      return this.moveFrame >= a && this.moveFrame <= b;
    }
    return false;
  }
  canGuard(level: 'high' | 'mid' | 'low') {
    const freeStates: FighterState[] = ['idle', 'walk', 'block', 'crouch', 'land'];
    const free = freeStates.includes(this.state) || (this.state === 'sidestep' && this.t > 12);
    if (!free || this.noGuard) return false;
    if (level === 'low') return this.cmd.d;
    if (this.cmd.d) return false;
    return !this.cmd.f || this.state === 'block';
  }
  get vulnerable() {
    return this.invulnerable <= 0 && this.state !== 'down' && this.state !== 'getup' && this.state !== 'ko' && this.state !== 'cine';
  }
  get free() {
    return this.state === 'idle' || this.state === 'walk' || this.state === 'crouch';
  }
  get rageReady() {
    return this.rage && !this.rageUsed;
  }
  forward(out = new THREE.Vector3()) {
    return out.set(Math.sin(this.heading), 0, Math.cos(this.heading));
  }

  /* ───────────── state changes ───────────── */
  setState(state: FighterState, blend = 6) {
    normalizeSpin(this.pose);
    copyPose(this.pose, this.from);
    this.blendT = 0;
    this.blendDur = Math.max(1, blend);
    this.state = state;
    this.t = 0;
  }

  startMove(move: MoveDef, blend = 3) {
    this.move = move;
    this.moveFrame = 0;
    this.hitDone = false;
    this.armorUsed = false;
    this.followQueued = null;
    this.moveStartClock = this.clock;
    this.setState('attack', blend);
    this.vel.x *= 0.2;
    this.vel.z *= 0.2;
    if (move.id === 'rage') this.rageUsed = true;
  }

  enterHit(stun: number, level: HitReaction, push: THREE.Vector3) {
    this.reaction = level;
    this.reactSide = Math.random() < 0.5 ? 1 : -1;
    this.guardLow = this.crouching;
    this.stun = Math.max(8, Math.round(stun));
    this.move = null;
    this.setState('hit', 3);
    this.vel.copy(push);
    this.flash = 1;
  }

  enterBlock(stun: number, low: boolean, push: THREE.Vector3) {
    this.guardLow = low;
    this.stun = Math.max(6, Math.round(stun));
    this.move = null;
    this.setState('block', 3);
    this.vel.copy(push);
  }

  launch(vy: number, push: THREE.Vector3) {
    this.move = null;
    if (this.state !== 'juggle') this.setState('juggle', 5);
    else this.t = 6;
    this.vel.set(push.x, vy, push.z);
    this.pos.y = Math.max(this.pos.y, 0.02);
    this.flash = 1;
  }

  hurtFlash(v = 1) {
    this.flash = v;
  }

  /* ───────────── simulation ───────────── */
  update(opp: Fighter, hooks: FighterHooks) {
    this.clock++;
    this.t++;
    if (this.invulnerable > 0) this.invulnerable--;

    switch (this.state) {
      case 'idle':
      case 'walk':
      case 'crouch':
        if (!this.tryAction()) this.movement(opp, hooks);
        break;
      case 'dash':
      case 'backdash': {
        const dir = this.state === 'dash' ? 1 : -1;
        const dur = this.state === 'dash' ? 16 : 22;
        const dist = this.state === 'dash' ? 0.95 : 0.9;
        const k = this.t / dur;
        const step = (dist / dur) * (1.6 - k * 1.2);
        this.forward(this.vel).multiplyScalar(step * dir);
        if (this.t >= 8 && this.tryAction()) break;
        if (this.t >= dur) this.setState('idle', 8);
        break;
      }
      case 'sidestep': {
        const k = this.t / 22;
        this.vel.copy(this.sideDir).multiplyScalar(0.078 * Math.max(0, 1 - k) * (k < 0.15 ? 0.5 : 1));
        if (this.t >= 9 && this.tryAction()) break;
        if (this.t >= 22) this.setState('idle', 8);
        break;
      }
      case 'jump': {
        this.vel.y -= GRAVITY;
        if (!this.airAttackUsed) {
          const e = this.takeBuffered();
          if (e) {
            const kind = e.btn === 'lk' || e.btn === 'rk' ? 'airk' : 'airp';
            const m = this.def.moves.find((x) => x.id === kind);
            if (m) {
              this.airAttackUsed = true;
              this.startMove(m, 3);
              break;
            }
          }
        }
        if (this.pos.y <= 0 && this.vel.y < 0) this.land(hooks);
        break;
      }
      case 'land':
        this.vel.set(0, 0, 0);
        if (this.t >= 5) this.setState('idle', 6);
        break;
      case 'attack':
        this.updateAttack(hooks);
        break;
      case 'hit':
      case 'block':
        this.vel.x *= 0.84;
        this.vel.z *= 0.84;
        if (this.t >= this.stun) {
          this.setState(this.cmd.d ? 'crouch' : 'idle', 6);
          this.comboHits = this.comboDamage = 0;
          this.juggleHits = 0;
        }
        break;
      case 'juggle':
        this.vel.y -= GRAVITY + this.juggleHits * 0.00045;
        if (this.pos.y <= 0 && this.vel.y < 0) {
          this.pos.y = 0;
          this.vel.set(this.vel.x * 0.6, 0, this.vel.z * 0.6);
          this.setState(this.hp <= 0 ? 'ko' : 'down', 4);
          hooks.emit({ type: 'land', fighter: this, heavy: true });
        }
        break;
      case 'down': {
        this.vel.x *= 0.85;
        this.vel.z *= 0.85;
        const wake = this.cmd.u || this.cmd.d || this.cmd.b || this.cmd.f;
        if (this.t >= 46 || (this.t >= 22 && wake)) {
          this.rollDir = this.cmd.u ? 1 : this.cmd.d ? -1 : 0;
          this.setState('getup', 2);
          this.comboHits = this.comboDamage = 0;
          this.juggleHits = 0;
        }
        break;
      }
      case 'getup':
        if (this.rollDir !== 0 && this.t < 18) {
          this.sideways(hooks, this.rollDir).multiplyScalar(0.035);
          this.vel.copy(this.sideDir);
        } else this.vel.set(0, 0, 0);
        if (this.t >= 27) {
          this.invulnerable = 4;
          this.setState('idle', 4);
        }
        break;
      case 'ko':
        this.vel.x *= 0.85;
        this.vel.z *= 0.85;
        break;
      default:
        // intro / win poses
        this.vel.set(0, 0, 0);
        this.pos.y = 0;
    }

    this.pos.add(this.vel);
    if (this.pos.y < 0) this.pos.y = 0;
    const r = Math.hypot(this.pos.x, this.pos.z);
    if (r > ARENA_RADIUS) {
      this.pos.x *= ARENA_RADIUS / r;
      this.pos.z *= ARENA_RADIUS / r;
    }
    this.faceOpponent(opp);
  }

  private sideways(hooks: FighterHooks, dir: number) {
    const fwd = this.forward(new THREE.Vector3());
    this.sideDir.set(fwd.z, 0, -fwd.x);
    if (this.sideDir.dot(hooks.cameraForward) * dir < 0) this.sideDir.negate();
    return this.sideDir;
  }

  private faceOpponent(opp: Fighter) {
    let rate = 0;
    switch (this.state) {
      case 'idle':
      case 'walk':
      case 'crouch':
      case 'block':
      case 'land':
      case 'dash':
      case 'backdash':
      case 'sidestep':
        rate = 0.28;
        break;
      case 'attack':
        if (this.move && this.moveFrame < this.move.startup - 3) rate = this.move.homing ? 0.3 : 0.03;
        break;
    }
    if (rate <= 0) return;
    const want = Math.atan2(opp.pos.x - this.pos.x, opp.pos.z - this.pos.z);
    const d = wrapAngle(want - this.heading);
    this.heading += clamp(d, -rate, rate);
  }

  private movement(opp: Fighter, hooks: FighterHooks) {
    const dash = this.wantDash;
    this.wantDash = 0;
    if (dash > 0 && this.cmd.f) {
      this.setState('dash', 5);
      hooks.emit({ type: 'step', fighter: this, heavy: true });
      return;
    }
    if (dash < 0 && this.cmd.b) {
      this.setState('backdash', 5);
      this.invulnerable = 0;
      hooks.emit({ type: 'step', fighter: this, heavy: true });
      return;
    }
    // up: tap = sidestep into background, hold = jump
    if (this.uAt >= 0) {
      if (!this.cmd.u && this.clock - this.uAt <= 10) {
        this.uAt = -1;
        this.startSidestep(hooks, 1);
        return;
      }
      if (this.cmd.u && this.clock - this.uAt > 8) {
        this.uAt = -1;
        const fwd = this.forward(new THREE.Vector3());
        const h = this.cmd.f ? this.def.walkF * 1.45 : this.cmd.b ? -this.def.walkB * 1.45 : 0;
        this.setState('jump', 4);
        this.airAttackUsed = false;
        this.vel.set(fwd.x * h, 0.12, fwd.z * h);
        this.pos.y = 0.001;
        hooks.emit({ type: 'step', fighter: this, heavy: true });
        return;
      }
      if (!this.cmd.u) this.uAt = -1;
    }
    // down: instant crouch, quick release = sidestep to foreground
    if (this.dAt >= 0 && !this.cmd.d) {
      const tap = this.clock - this.dAt <= 9;
      this.dAt = -1;
      if (tap) {
        this.startSidestep(hooks, -1);
        return;
      }
    }
    if (this.cmd.d) {
      this.vel.set(0, 0, 0);
      if (this.state !== 'crouch') this.setState('crouch', 6);
      return;
    }
    if (this.state === 'crouch') this.setState('idle', 8);
    const move = this.cmd.f ? 1 : this.cmd.b ? -1 : 0;
    if (move !== 0) {
      const dist = Math.hypot(opp.pos.x - this.pos.x, opp.pos.z - this.pos.z);
      this.forward(this.vel).multiplyScalar(move > 0 ? this.def.walkF : -this.def.walkB);
      if (move > 0 && dist < this.def.radius + opp.def.radius + 0.06) this.vel.multiplyScalar(0.5);
      this.walkDir = move;
      if (this.state !== 'walk') this.setState('walk', 8);
    } else {
      this.vel.set(0, 0, 0);
      if (this.state === 'walk') this.setState('idle', 9);
    }
  }

  private startSidestep(hooks: FighterHooks, dir: number) {
    this.sideways(hooks, dir);
    this.setState('sidestep', 5);
    hooks.emit({ type: 'step', fighter: this });
  }

  /** Resolve a buffered button into a move. */
  private resolve(e: Buffered): MoveDef | null {
    if (e.btn === 'rage' || (e.btn === '12' && e.dir === 'df')) {
      if (this.rageReady) return this.def.rageMove;
      if (e.btn === 'rage') return null;
    }
    if (e.btn === 'throw') return THROW_MOVE;
    const crouched = this.state === 'crouch';
    const dir: Dir = crouched && e.dir === 'n' ? 'd' : e.dir;
    const fallback: Record<Dir, Dir[]> = {
      n: ['n'],
      f: ['f', 'n'],
      b: ['b', 'n'],
      d: ['d', 'n'],
      u: ['n'],
      df: ['df', 'd', 'n'],
      db: ['db', 'd', 'b', 'n'],
    };
    for (const d of fallback[dir]) {
      const m = this.def.moves.find((x) => !x.air && x.input?.dir === d && x.input.btn === e.btn);
      if (m) return m;
    }
    return null;
  }

  private tryAction() {
    const e = this.takeBuffered();
    if (!e) return false;
    const m = this.resolve(e);
    if (!m) return false;
    this.dAt = this.uAt = -1;
    this.startMove(m);
    return true;
  }

  private updateAttack(hooks: FighterHooks) {
    const m = this.move as MoveDef;
    this.moveFrame++;
    const total = moveTotal(m);

    // late second button → upgrade to 1+2 / throw
    if (this.moveFrame <= 3 && m.input && (m.input.btn === 'lp' || m.input.btn === 'rp' || m.input.btn === 'lk' || m.input.btn === 'rk')) {
      const combo = this.buffer.find((b) => !b.used && (b.btn === '12' || b.btn === 'throw') && this.clock - b.at <= 2);
      if (combo) {
        combo.used = true;
        const next = this.resolve(combo);
        if (next) {
          this.startMove(next, 2);
          return;
        }
      }
    }
    // string follow-ups
    if (m.follow) {
      for (const b of this.buffer) {
        if (b.used || b.at <= this.moveStartClock || this.moveFrame > m.startup + m.active + 9) continue;
        const id = m.follow[b.btn as 'lp'];
        if (id) {
          this.followQueued = id;
          b.used = true;
          break;
        }
      }
      if (this.followQueued && this.moveFrame >= m.startup + m.active + 1) {
        const next = this.def.moves.find((x) => x.id === this.followQueued);
        if (next) {
          this.startMove(next, 4);
          return;
        }
      }
    }

    if (m.advance) {
      const [a, b, dist] = m.advance;
      if (this.moveFrame > a && this.moveFrame <= b) {
        const f = this.forward(new THREE.Vector3()).multiplyScalar(dist / (b - a));
        this.vel.x = f.x;
        this.vel.z = f.z;
      } else if (!m.air) {
        this.vel.x *= 0.5;
        this.vel.z *= 0.5;
      }
    } else if (!m.air) {
      this.vel.x *= 0.7;
      this.vel.z *= 0.7;
    }

    if (this.moveFrame === Math.max(1, m.startup - 5)) hooks.emit({ type: 'whoosh', fighter: this, heavy: m.weight === 'heavy' });
    if (this.moveFrame === m.startup && (m.fx === 'slam' || m.fx === 'clap')) hooks.emit({ type: 'fx', fighter: this, kind: m.fx });
    if (this.moveFrame === 1 && m.id === 'rage') hooks.emit({ type: 'roar', fighter: this });

    if (m.air) {
      this.vel.y -= GRAVITY;
      if (this.pos.y <= 0 && this.vel.y < 0) {
        this.land(hooks);
        return;
      }
    }

    if (this.moveFrame >= total) {
      this.move = null;
      if (m.air && this.pos.y > 0) {
        this.setState('jump', 6);
        return;
      }
      this.setState(this.cmd.d ? 'crouch' : 'idle', 7);
    }
  }

  private land(hooks: FighterHooks) {
    this.pos.y = 0;
    this.vel.set(0, 0, 0);
    this.move = null;
    this.setState('land', 4);
    hooks.emit({ type: 'land', fighter: this });
  }

  /* ───────────── animation ───────────── */
  moveTrack(id: string) {
    return this.tracks.get(id) as Track;
  }

  /** Set a pose directly (used by throws / Rage Arts). */
  setExternalPose(p: Pose) {
    copyPose(p, this.target);
  }

  /** Compute the pose for this simulation frame and apply it to the skeleton. */
  animate(time: number) {
    const P = this.target;
    const bounce = this.def.bounce;
    switch (this.state) {
      case 'idle': {
        copyPose(this.stancePose, P);
        const s = Math.sin(time * (bounce > 0.8 ? 7.2 : 2.6) + this.index);
        const br = Math.sin(time * 2.2 + this.index * 2);
        P.hips[1] += s * 0.012 * bounce + br * 0.006;
        P.chest[0] += br * 0.025;
        P.head[0] -= br * 0.012;
        P.handL[1] += br * 0.018 + s * 0.012 * bounce;
        P.handR[1] += br * 0.014;
        if (this.def.model.articulation) {
          P.fingersL[0] += br * .025;
          P.fingersR[0] -= s * .034;
        }
        break;
      }
      case 'walk': {
        copyPose(this.stancePose, P);
        this.walkPhase += this.walkDir * 0.19 * (this.def.walkF / 0.03);
        const s = Math.sin(this.walkPhase);
        const c = Math.cos(this.walkPhase);
        P.footL[2] += s * 0.15;
        P.footL[1] += Math.max(0, c) * 0.11;
        P.footR[2] -= s * 0.15;
        P.footR[1] += Math.max(0, -c) * 0.11;
        P.hips[1] -= Math.abs(s) * 0.025;
        P.chest[1] += s * 0.06;
        P.handL[2] -= s * 0.04;
        P.handR[2] += s * 0.04;
        break;
      }
      case 'crouch':
        copyPose(this.crouchPose, P);
        P.chest[0] += Math.sin(time * 2.5) * 0.02;
        break;
      case 'dash':
      case 'backdash': {
        copyPose(this.stancePose, P);
        const dir = this.state === 'dash' ? 1 : -1;
        const k = Math.sin((this.t / (this.state === 'dash' ? 16 : 22)) * Math.PI);
        P.chest[0] += 0.22 * dir * k;
        P.hips[1] -= 0.08 * k;
        P.hips[2] += 0.08 * dir * k;
        P.footL[2] += 0.22 * dir * k;
        P.footR[2] -= 0.12 * dir * k;
        P.footL[1] += 0.12 * k;
        break;
      }
      case 'sidestep': {
        copyPose(this.stancePose, P);
        const k = Math.sin(Math.min(1, this.t / 20) * Math.PI);
        P.hips[1] -= 0.1 * k;
        P.chest[0] += 0.14 * k;
        P.footL[1] += 0.14 * k;
        P.footR[1] += 0.06 * k;
        break;
      }
      case 'jump': {
        copyPose(this.stancePose, P);
        const up = clamp(this.vel.y / 0.12, -1, 1);
        P.hips[1] += 0.05;
        P.footL = [0.2, 0.3 + up * 0.14, 0.26];
        P.footR = [-0.22, 0.4 + up * 0.12, -0.18];
        P.chest[0] += 0.14 - up * 0.2;
        P.handL[1] += 0.18;
        P.handR[1] += 0.14;
        break;
      }
      case 'land':
        lerpPose(this.stancePose, this.crouchPose, 0.55, P);
        break;
      case 'attack': {
        const track = this.tracks.get((this.move as MoveDef).id) as Track;
        sampleTrack(track, this.moveFrame, P);
        break;
      }
      case 'hit': {
        const base = this.guardLow ? this.crouchPose : this.stancePose;
        const k = this.t / this.stun;
        const s = k < 0.2 ? smooth(k / 0.2) * 0.15 + 0.85 : 1 - smooth((k - 0.2) / 0.8);
        const delta = this.reactPose[this.reaction];
        const rp = withDelta(base, delta);
        rp.head[1] *= this.reactSide;
        rp.chest[1] *= this.reactSide;
        lerpPose(base, rp, clamp(s, 0, 1), P);
        break;
      }
      case 'block': {
        copyPose(this.guardLow ? this.crouchGuardPose : this.guardPose, P);
        const k = Math.max(0, 1 - this.t / 10);
        P.hips[2] -= 0.08 * k;
        P.chest[0] -= 0.12 * k;
        P.handL[2] -= 0.08 * k;
        P.handR[2] -= 0.08 * k;
        break;
      }
      case 'juggle': {
        copyPose(this.stancePose, P);
        const k = Math.min(1, this.t / 18);
        P.rootR = [lerp(-0.35, -1.42, k), 0, Math.sin(this.t * 0.11) * 0.12];
        P.hips = [0, 0, 0];
        P.hipsR = [0, 0, 0];
        P.head = [-0.35, 0, 0];
        P.chest = [-0.22 + Math.sin(this.t * 0.3) * 0.06, 0, 0];
        P.spine = [-0.08, 0, 0];
        P.handL = [0.62, 0.45 + Math.sin(this.t * 0.25) * 0.15, -0.1];
        P.handR = [-0.62, 0.4 + Math.cos(this.t * 0.22) * 0.15, -0.1];
        P.footL = [0.22, 0.42 + Math.sin(this.t * 0.2) * 0.1, 0.42];
        P.footR = [-0.26, 0.26, 0.14];
        P.jaw = [0.9, 0, 0];
        break;
      }
      case 'down':
      case 'ko':
        this.lyingPose(P);
        if (this.state === 'down') P.chest[0] += Math.sin(this.t * 0.2) * 0.03;
        break;
      case 'getup': {
        this.lyingPose(this.tmp);
        if (this.t < 14) lerpPose(this.tmp, this.crouchPose, smooth(this.t / 14), P);
        else lerpPose(this.crouchPose, this.stancePose, smooth(clamp((this.t - 14) / 13, 0, 1)), P);
        break;
      }
      case 'intro':
        sampleTrack(this.introTrack, this.t, P);
        break;
      case 'win':
        sampleTrack(this.winTrack, this.t, P);
        break;
      case 'cine':
        break;
    }

    if (this.blendT < this.blendDur) {
      this.blendT++;
      lerpPose(this.from, P, smooth(this.blendT / this.blendDur), this.pose);
    } else copyPose(P, this.pose);

    this.apply(time);
  }

  lyingPose(out: Pose) {
    copyPose(this.stancePose, out);
    const hipH = this.model.rig.hipHeight;
    out.root = [0, -hipH + 0.2, 0];
    out.rootR = [-Math.PI / 2, 0, 0];
    out.hips = [0, 0, 0];
    out.hipsR = [0, 0, 0];
    out.spine = [0, 0, 0];
    out.chest = [0, 0, 0];
    out.neck = [0, 0, 0];
    out.head = [0.1, 0.35, 0];
    out.handL = [0.7, -0.6, 0];
    out.handR = [-0.7, -0.55, 0];
    out.footL = [0.2, 0.02, 0.04];
    out.footR = [-0.3, 0.12, 0.14];
    out.jaw = [0.5, 0, 0];
    return out;
  }

  private apply(time: number) {
    const rig = this.model.rig;
    rig.apply(this.pose);
    const turn = wrapAngle(this.heading - this.prevHeading);
    this.prevHeading = this.heading;
    this.tailLag += (turn * 4 - this.tailLag) * 0.1;
    rig.swayTail(time + this.index * 3, this.tailLag, this.state === 'attack' ? 0.4 : 0);
    this.syncModel();

    const u = this.model.uniforms;
    this.flash = Math.max(0, this.flash - 0.18);
    u.uFlash.value = this.flash * 0.16;
    if (this.rage) {
      u.uRim.value.setRGB(1.0, 0.08, 0.02);
      u.uRimStrength.value = 0.75 + Math.sin(time * 8) * 0.25;
    } else {
      u.uRim.value.set(this.def.accent);
      u.uRimStrength.value = this.state === 'attack' && this.move?.armor && this.moveFrame >= this.move.armor[0] && this.moveFrame <= this.move.armor[1] ? 0.9 : 0.07;
    }
  }

  /** show a recorded pose (KO replay) without touching the simulation state */
  showSnapshot(pose: Pose) {
    copyPose(pose, this.pose);
    this.model.rig.apply(this.pose);
    this.syncModel();
  }

  syncModel() {
    const g = this.model.group;
    g.position.copy(this.pos);
    g.rotation.y = this.heading;
    g.updateMatrixWorld(true);
  }
}

export function dirOf(c: Command): Dir {
  if (c.d && c.f) return 'df';
  if (c.d && c.b) return 'db';
  if (c.d) return 'd';
  if (c.u) return 'u';
  if (c.f) return 'f';
  if (c.b) return 'b';
  return 'n';
}
