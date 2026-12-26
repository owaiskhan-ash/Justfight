/**
 * Core data model of Feral Kings.
 * Everything a fighter is (look, moves, animation, AI) is plain data typed here —
 * see docs/ADDING_A_CHARACTER.md.
 */
import type { Prim } from './model/sdf';
import type { AccessoryKit } from './model/kit';
import type { Rig } from './anim/rig';
import type { Uniforms } from './model/materials';
import type { BufferGeometry, Material, SkinnedMesh } from 'three';

export type V3 = [number, number, number];
export type Ease = 'linear' | 'in' | 'out' | 'inOut' | 'snap' | 'back';

/* ───────────────────────── Animation ───────────────────────── */

export const POSE_KEYS = [
  'root', // world offset of the whole body (metres)
  'rootR', // whole body pitch/yaw/roll (spins, flips, lying down)
  'hips', // hip offset (units of leg length)
  'hipsR',
  'spine',
  'chest',
  'neck',
  'head',
  'handL', // hand target relative to shoulder (units of arm length)
  'handR',
  'elbowL', // elbow pole direction
  'elbowR',
  'footL', // ankle target, root space (units of leg length, y = lift off ground)
  'footR',
  'kneeL',
  'kneeR',
  'footLR',
  'footRR',
  'handLR',
  'handRR',
  'fingersL', // curl, fan, thumb opposition (independent of wrist rotation)
  'fingersR',
  'jaw', // [open 0..1.3, 0, 0]
  'blade', // root-space sword pitch/yaw/roll; local +Z follows the blade
  'grip', // [two-hand IK blend, drawn 0..1, reserved]
] as const;

export type PoseKey = (typeof POSE_KEYS)[number];
export type Pose = Record<PoseKey, V3>;
export type PoseDelta = Partial<Pose>;

export interface Keyframe {
  f: number;
  p: PoseDelta;
  e?: Ease;
}

/* ───────────────────────── Combat ───────────────────────── */

export type Button = 'lp' | 'rp' | 'lk' | 'rk';
export type ButtonCmd = Button | '12' | 'throw' | 'rage';
export type Dir = 'n' | 'f' | 'b' | 'd' | 'u' | 'df' | 'db';
export type HitLevel = 'high' | 'mid' | 'low' | 'throw';
export type Limb = 'handL' | 'handR' | 'footL' | 'footR' | 'head' | 'both' | 'body' | 'weapon';
export type TrailLimb = 'handL' | 'handR' | 'footL' | 'footR' | 'weapon';
export type Weight = 'light' | 'medium' | 'heavy';

/** Held state of every input, relative to the fighter's facing. */
export interface Command {
  f: boolean;
  b: boolean;
  u: boolean;
  d: boolean;
  lp: boolean;
  rp: boolean;
  lk: boolean;
  rk: boolean;
  throw: boolean;
  rage: boolean;
}

export interface MoveDef {
  id: string;
  name: string;
  notation: string;
  input?: { dir: Dir; btn: ButtonCmd };
  level: HitLevel;
  /** frame of first contact, e.g. 12 = "i12" */
  startup: number;
  active: number;
  recovery: number;
  damage: number;
  /** frame advantage for the attacker */
  adv: { block: number; hit: number };
  weight: Weight;
  /** forward reach in metres from the attacker's centre */
  reach: number;
  /** vertical band of the hit volume (metres) */
  height: [number, number];
  limb: Limb;
  launch?: number;
  knockdown?: boolean;
  chKnockdown?: boolean;
  knockback?: number;
  armor?: [number, number];
  /** [fromFrame, toFrame, metres] forward motion */
  advance?: [number, number, number];
  lowCrush?: [number, number];
  highCrush?: [number, number];
  homing?: boolean;
  follow?: Partial<Record<Button, string>>;
  air?: boolean;
  fx?: 'claw' | 'slam' | 'clap' | 'shoulder' | 'spin' | 'sword';
  anim: Keyframe[];
}

export interface VictimKey {
  f: number;
  /** position relative to attacker (x left, y up, z forward) */
  at: V3;
  /** yaw relative to "facing the attacker" */
  yaw?: number;
  pose: 'stagger' | 'held' | 'gut' | 'head' | 'lifted' | 'air' | 'lie';
  e?: Ease;
}

export interface CineShot {
  /** start frame of the shot */
  f: number;
  from: { p: V3; l: V3; fov: number };
  to: { p: V3; l: V3; fov: number };
}

export interface CineScript {
  total: number;
  attacker: Keyframe[];
  victim: VictimKey[];
  hits: { f: number; dmg: number; limb: Limb; big?: boolean; slam?: boolean }[];
  camera?: CineShot[];
  /** victim launch velocity [forward, up] when the script ends */
  release: [number, number];
  /** frames where a big roar / shout should play */
  roars?: number[];
}

/* ───────────────────────── Characters ───────────────────────── */

export interface Palette {
  name: string;
  colors: Record<string, string>;
}

export interface AIProfile {
  aggression: number;
  sidestep: number;
  throwRate: number;
  lowRate: number;
  pressure: string[][];
  pokes: string[];
  punishFast: string;
  punishBig: string;
  juggle: string[];
}

export interface Articulation {
  bones: [string, string][];
  bind: (rig: Rig) => (pose: Pose) => void;
}

interface Sculpt {
  surface?: never;
  voxel: number;
  body: Prim[];
  jaw: Prim[];
  garments?: Prim[];
  paint: string;
  classify: (info: VertexInfo) => VertexMasks;
}

interface AuthoredMesh {
  surface: {
    geometry: (rig: Rig) => BufferGeometry;
    material: (uniforms: Uniforms) => Material;
    ready: Promise<unknown>;
    animate?: (mesh: SkinnedMesh, time: number) => void;
  };
}

export type ModelSpec = (Sculpt | AuthoredMesh) & {
  joints: Record<string, V3>;
  articulation?: Articulation;
  tailBones: number;
  furLength: number;
  furDensity: number;
  jawScale?: number;
  weaponGrip?: { right: V3; left: V3; spacing: number };
  /** colour uniforms used by the paint shader */
  uniforms: string[];
  /** numeric paint uniforms */
  params: Record<string, number>;
  /** rigid details: eyes, teeth, claws, metal, cloth ribbons */
  accessories: (kit: AccessoryKit) => void;
};

export interface VertexInfo {
  p: V3;
  n: V3;
  tags: Partial<Record<string, number>>;
  joints: Record<string, V3>;
}

/** Per-vertex paint masks. */
export interface VertexMasks {
  belly: number;
  cloth: number;
  skin: number;
  wrap: number;
  accent: number;
  dark: number;
  stripe: number;
  fur: number;
}

export interface CharacterDef {
  id: string;
  name: string;
  title: string;
  species: string;
  style: string;
  bio: string;
  winQuote: string;
  accent: string;
  health: number;
  walkF: number;
  walkB: number;
  radius: number;
  height: number;
  stats: { power: number; speed: number; defense: number; range: number };
  voice: 'tiger' | 'gorilla' | 'human';
  introCamera?: CineShot[];
  introCues?: number[];
  model: ModelSpec;
  palettes: Palette[];
  stance: PoseDelta;
  crouch: PoseDelta;
  guard: PoseDelta;
  intro: Keyframe[];
  win: Keyframe[];
  /** bounce amplitude of the idle animation */
  bounce: number;
  moves: MoveDef[];
  throwName: string;
  throwScript: CineScript;
  rageName: string;
  rageMove: MoveDef;
  rageScript: CineScript;
  ai: AIProfile;
}
