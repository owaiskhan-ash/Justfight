import type { Keyframe, MoveDef, PoseDelta, V3 } from '../types';

/** Standard strike timing: wind-up → snap into impact → settle → return to stance. */
export function strikeAnim(
  startup: number,
  active: number,
  recovery: number,
  wind: PoseDelta,
  hit: PoseDelta,
  settle?: PoseDelta,
): Keyframe[] {
  const total = startup + active + recovery - 1;
  return [
    { f: 0, p: {} },
    { f: Math.max(1, Math.round(startup * 0.55)), p: wind, e: 'out' },
    { f: startup, p: hit, e: 'in' },
    { f: Math.min(total - 2, startup + active + 2), p: settle ?? hit, e: 'out' },
    { f: total, p: {}, e: 'inOut' },
  ];
}

type StrikeInput = Omit<MoveDef, 'anim'> & { wind: PoseDelta; hit: PoseDelta; settle?: PoseDelta; keys?: Keyframe[] };

export function strike({ wind, hit, settle, keys, ...m }: StrikeInput): MoveDef {
  return { ...m, anim: keys ?? strikeAnim(m.startup, m.active, m.recovery, wind, hit, settle) };
}

/** Linear interpolation between two joints (for placing accessories). */
export const along = (a: V3, b: V3, t: number): V3 => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

/** Projection parameter of p on segment a→b. */
export function segT(p: V3, a: V3, b: V3) {
  const x = b[0] - a[0];
  const y = b[1] - a[1];
  const z = b[2] - a[2];
  return ((p[0] - a[0]) * x + (p[1] - a[1]) * y + (p[2] - a[2]) * z) / (x * x + y * y + z * z);
}

export const dist3 = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
