/**
 * Signed-distance primitives used to "sculpt" fighters in code.
 * Each primitive is owned by a bone (for skinning) and carries a paint tag.
 */
import * as THREE from 'three';
import type { V3 } from '../types';

export interface Prim {
  type: 'ell' | 'cone';
  bone: string;
  tag: string;
  /** smooth-blend radius */
  k: number;
  sub?: boolean;
  a: V3; // ellipsoid centre | cone start
  b: V3; // ellipsoid radii  | cone end
  r1: number;
  r2: number;
  rot?: V3;
}

export const ell = (bone: string, tag: string, c: V3, r: V3, k = 0.03, rot?: V3): Prim => ({
  type: 'ell',
  bone,
  tag,
  a: c,
  b: r,
  r1: 0,
  r2: 0,
  k,
  rot,
});

export const cone = (bone: string, tag: string, a: V3, b: V3, r1: number, r2: number, k = 0.03): Prim => ({
  type: 'cone',
  bone,
  tag,
  a,
  b,
  r1,
  r2,
  k,
});

export const carve = (p: Prim): Prim => ({ ...p, sub: true });

/** Returns the given left-side primitives plus their mirrored right-side copies. */
export function both(prims: Prim[]): Prim[] {
  const mirrored = prims.map((p): Prim => {
    const bone = p.bone.endsWith('L') ? p.bone.slice(0, -1) + 'R' : p.bone;
    const a: V3 = [-p.a[0], p.a[1], p.a[2]];
    const b: V3 = p.type === 'cone' ? [-p.b[0], p.b[1], p.b[2]] : p.b;
    const rot: V3 | undefined = p.rot ? [p.rot[0], -p.rot[1], -p.rot[2]] : undefined;
    return { ...p, bone, a, b, rot };
  });
  return [...prims, ...mirrored];
}

export type DistFn = (x: number, y: number, z: number) => number;

export function compilePrim(p: Prim): DistFn {
  if (p.type === 'cone') {
    const [ax, ay, az] = p.a;
    const bax = p.b[0] - ax;
    const bay = p.b[1] - ay;
    const baz = p.b[2] - az;
    const l2 = bax * bax + bay * bay + baz * baz;
    const r1 = p.r1;
    const r2 = p.r2;
    const rr = r1 - r2;
    const a2 = l2 - rr * rr;
    const il2 = 1 / l2;
    const srr = Math.sign(rr) * rr * rr;
    return (x, y, z) => {
      const pax = x - ax;
      const pay = y - ay;
      const paz = z - az;
      const yv = pax * bax + pay * bay + paz * baz;
      const zv = yv - l2;
      const vx = pax * l2 - bax * yv;
      const vy = pay * l2 - bay * yv;
      const vz = paz * l2 - baz * yv;
      const x2 = vx * vx + vy * vy + vz * vz;
      const y2 = yv * yv * l2;
      const z2 = zv * zv * l2;
      const k = srr * x2;
      if (Math.sign(zv) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - r2;
      if (Math.sign(yv) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - r1;
      return (Math.sqrt(x2 * a2 * il2) + yv * rr) * il2 - r1;
    };
  }
  const [cx, cy, cz] = p.a;
  const [rx, ry, rz] = p.b;
  let m: number[] | null = null;
  if (p.rot) {
    const mat = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(p.rot[0], p.rot[1], p.rot[2]));
    m = mat.transpose().elements.slice();
  }
  const irx = 1 / rx;
  const iry = 1 / ry;
  const irz = 1 / rz;
  const minR = Math.min(rx, ry, rz);
  return (x, y, z) => {
    let px = x - cx;
    let py = y - cy;
    let pz = z - cz;
    if (m) {
      const tx = m[0] * px + m[4] * py + m[8] * pz;
      const ty = m[1] * px + m[5] * py + m[9] * pz;
      const tz = m[2] * px + m[6] * py + m[10] * pz;
      px = tx;
      py = ty;
      pz = tz;
    }
    const ex = px * irx;
    const ey = py * iry;
    const ez = pz * irz;
    const k0 = Math.sqrt(ex * ex + ey * ey + ez * ez);
    const fx = ex * irx;
    const fy = ey * iry;
    const fz = ez * irz;
    const k1 = Math.sqrt(fx * fx + fy * fy + fz * fz);
    return k1 < 1e-9 ? -minR : (k0 * (k0 - 1)) / k1;
  };
}

export function primBounds(p: Prim): [V3, V3] {
  if (p.type === 'cone') {
    const r = Math.max(p.r1, p.r2);
    return [
      [Math.min(p.a[0], p.b[0]) - r, Math.min(p.a[1], p.b[1]) - r, Math.min(p.a[2], p.b[2]) - r],
      [Math.max(p.a[0], p.b[0]) + r, Math.max(p.a[1], p.b[1]) + r, Math.max(p.a[2], p.b[2]) + r],
    ];
  }
  const r = Math.max(p.b[0], p.b[1], p.b[2]);
  return [
    [p.a[0] - r, p.a[1] - r, p.a[2] - r],
    [p.a[0] + r, p.a[1] + r, p.a[2] + r],
  ];
}
