import * as THREE from 'three';
import type { V3 } from '../../types';

export const tau = 2 * Math.PI;
export const step = THREE.MathUtils.smoothstep;
export type Surface = (u: number, v: number) => V3;

/** A curved pattern piece. Closed pieces split UVs, but share seam normals. */
export function panel(cols: number, rows: number, point: Surface, closed = false, flip = false) {
  const p: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  const stride = cols + 1;
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= cols; i++) {
      const u = i / cols,
        v = j / rows;
      p.push(...point(u, v));
      uv.push(u, v);
      if (i === cols || j === rows) continue;
      const k = j * stride + i;
      if (flip) indices.push(k, k + stride, k + 1, k + 1, k + stride, k + stride + 1);
      else indices.push(k, k + 1, k + stride, k + 1, k + stride + 1, k + stride);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  if (closed) {
    const n = geo.getAttribute('normal');
    const normal = new THREE.Vector3(),
      other = new THREE.Vector3();
    for (let j = 0; j <= rows; j++) {
      const a = j * stride,
        b = a + cols;
      normal.fromBufferAttribute(n, a).add(other.fromBufferAttribute(n, b)).normalize();
      n.setXYZ(a, normal.x, normal.y, normal.z);
      n.setXYZ(b, normal.x, normal.y, normal.z);
    }
  }
  return geo;
}

export function line(path: (t: number) => V3, radius: number, segments = 40) {
  const pts = Array.from({ length: segments + 1 }, (_, i) => new THREE.Vector3(...path(i / segments)));
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), segments, radius, 6);
}

/** Smoothly interpolate a sequence of measured cross sections, keyed by height. */
export function profile(rows: number[][], y: number, column: number) {
  let i = 0;
  while (i < rows.length - 2 && rows[i + 1][0] < y) i++;
  const a = rows[Math.max(0, i - 1)],
    b = rows[i],
    c = rows[i + 1],
    d = rows[Math.min(rows.length - 1, i + 2)];
  const span = c[0] - b[0];
  const t = THREE.MathUtils.clamp((y - b[0]) / span, 0, 1);
  const u = 1 - t;
  return (
    b[column] * u * u * (1 + 2 * t) +
    c[column] * t * t * (1 + 2 * u) +
    span *
      t *
      u *
      ((u * (c[column] - a[column])) / (c[0] - a[0]) - (t * (d[column] - b[column])) / (d[0] - b[0]))
  );
}
