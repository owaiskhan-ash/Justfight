/**
 * Block-culled surface-nets mesher for SDF bodies.
 * Produces a watertight mesh whose vertices are Newton-projected onto the surface,
 * with gradient normals and the list of nearby primitives per vertex.
 */
import { compilePrim, primBounds, type DistFn, type Prim } from './sdf';

export interface SdfMesh {
  positions: Float32Array;
  normals: Float32Array;
  indices: number[];
  /** per vertex: [primIndex, distance, primIndex, distance, ...] */
  near: number[][];
}

const BLOCK = 8;

export function meshSDF(prims: Prim[], voxel: number): SdfMesh {
  // Subtractions must be applied after all additions.
  const order = prims.map((_, i) => i).sort((a, b) => Number(!!prims[a].sub) - Number(!!prims[b].sub));
  const fns: DistFn[] = prims.map(compilePrim);

  const min = [1e9, 1e9, 1e9];
  const max = [-1e9, -1e9, -1e9];
  for (const p of prims) {
    if (p.sub) continue;
    const [a, b] = primBounds(p);
    for (let i = 0; i < 3; i++) {
      min[i] = Math.min(min[i], a[i] - p.k - voxel * 2);
      max[i] = Math.max(max[i], b[i] + p.k + voxel * 2);
    }
  }
  const nx = Math.ceil((max[0] - min[0]) / voxel) + 1;
  const ny = Math.ceil((max[1] - min[1]) / voxel) + 1;
  const nz = Math.ceil((max[2] - min[2]) / voxel) + 1;
  const values = new Float32Array(nx * ny * nz).fill(1);

  const bx = Math.ceil(nx / BLOCK);
  const by = Math.ceil(ny / BLOCK);
  const bz = Math.ceil(nz / BLOCK);
  const lists: (number[] | null)[] = new Array(bx * by * bz).fill(null);
  const half = (BLOCK * voxel) / 2;
  const radius = half * Math.sqrt(3) + voxel * 2;

  const evalList = (list: number[], x: number, y: number, z: number) => {
    let d = 1;
    for (let n = 0; n < list.length; n++) {
      const i = list[n];
      const p = prims[i];
      const k = p.k;
      let di = fns[i](x, y, z);
      if (p.sub) {
        // smooth max(d, -di)
        di = -di;
        const h = Math.max(k - Math.abs(d - di), 0) / k;
        d = Math.max(d, di) + h * h * k * 0.25;
      } else {
        const h = Math.max(k - Math.abs(d - di), 0) / k;
        d = Math.min(d, di) - h * h * k * 0.25;
      }
    }
    return d;
  };

  for (let k = 0; k < bz; k++)
    for (let j = 0; j < by; j++)
      for (let i = 0; i < bx; i++) {
        const cx = min[0] + (i * BLOCK + BLOCK / 2) * voxel;
        const cy = min[1] + (j * BLOCK + BLOCK / 2) * voxel;
        const cz = min[2] + (k * BLOCK + BLOCK / 2) * voxel;
        const list: number[] = [];
        let inside = false;
        let touchesSub = false;
        for (const idx of order) {
          const p = prims[idx];
          const d = fns[idx](cx, cy, cz);
          if (d < radius + p.k) {
            list.push(idx);
            if (p.sub) touchesSub = true;
            else if (d < -(radius + p.k)) inside = true;
          }
        }
        const li = i + bx * (j + by * k);
        lists[li] = list;
        const empty = list.length === 0;
        const full = inside && !touchesSub;
        for (let z = k * BLOCK; z < Math.min(nz, (k + 1) * BLOCK); z++)
          for (let y = j * BLOCK; y < Math.min(ny, (j + 1) * BLOCK); y++)
            for (let x = i * BLOCK; x < Math.min(nx, (i + 1) * BLOCK); x++) {
              const o = x + nx * (y + ny * z);
              if (empty) values[o] = 1;
              else if (full) values[o] = -1;
              else values[o] = evalList(list, min[0] + x * voxel, min[1] + y * voxel, min[2] + z * voxel);
            }
      }

  const listAt = (x: number, y: number, z: number) => {
    const i = Math.min(bx - 1, Math.max(0, Math.floor((x - min[0]) / voxel / BLOCK)));
    const j = Math.min(by - 1, Math.max(0, Math.floor((y - min[1]) / voxel / BLOCK)));
    const k = Math.min(bz - 1, Math.max(0, Math.floor((z - min[2]) / voxel / BLOCK)));
    return lists[i + bx * (j + by * k)] as number[];
  };

  /* ── surface nets ── */
  const cx = nx - 1;
  const cy = ny - 1;
  const cz = nz - 1;
  const cellVert = new Int32Array(cx * cy * cz).fill(-1);
  const verts: number[] = [];
  const cv = new Float32Array(8);
  const EDGES = [
    [0, 1], [2, 3], [4, 5], [6, 7],
    [0, 2], [1, 3], [4, 6], [5, 7],
    [0, 4], [1, 5], [2, 6], [3, 7],
  ];
  for (let k = 0; k < cz; k++)
    for (let j = 0; j < cy; j++)
      for (let i = 0; i < cx; i++) {
        let mask = 0;
        for (let c = 0; c < 8; c++) {
          const v = values[i + (c & 1) + nx * (j + ((c >> 1) & 1) + ny * (k + ((c >> 2) & 1)))];
          cv[c] = v;
          if (v < 0) mask |= 1 << c;
        }
        if (mask === 0 || mask === 255) continue;
        let sx = 0;
        let sy = 0;
        let sz = 0;
        let cnt = 0;
        for (let e = 0; e < 12; e++) {
          const a = EDGES[e][0];
          const b = EDGES[e][1];
          if (((mask >> a) & 1) === ((mask >> b) & 1)) continue;
          const t = cv[a] / (cv[a] - cv[b]);
          sx += (a & 1) + ((b & 1) - (a & 1)) * t;
          sy += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t;
          sz += ((a >> 2) & 1) + (((b >> 2) & 1) - ((a >> 2) & 1)) * t;
          cnt++;
        }
        cellVert[i + cx * (j + cy * k)] = verts.length / 3;
        verts.push(min[0] + (i + sx / cnt) * voxel, min[1] + (j + sy / cnt) * voxel, min[2] + (k + sz / cnt) * voxel);
      }

  /* ── projection + normals ── */
  const count = verts.length / 3;
  const positions = new Float32Array(count * 3);
  const normals = new Float32Array(count * 3);
  const near: number[][] = new Array(count);
  const e = voxel * 0.4;
  for (let v = 0; v < count; v++) {
    let x = verts[v * 3];
    let y = verts[v * 3 + 1];
    let z = verts[v * 3 + 2];
    const list = listAt(x, y, z);
    let gx = 0;
    let gy = 1;
    let gz = 0;
    for (let it = 0; it < 3; it++) {
      const d = evalList(list, x, y, z);
      gx = evalList(list, x + e, y, z) - evalList(list, x - e, y, z);
      gy = evalList(list, x, y + e, z) - evalList(list, x, y - e, z);
      gz = evalList(list, x, y, z + e) - evalList(list, x, y, z - e);
      const gl = Math.hypot(gx, gy, gz) || 1;
      gx /= gl;
      gy /= gl;
      gz /= gl;
      if (it < 2) {
        const step = Math.max(-voxel * 0.7, Math.min(voxel * 0.7, d));
        x -= gx * step;
        y -= gy * step;
        z -= gz * step;
      }
    }
    positions.set([x, y, z], v * 3);
    normals.set([gx, gy, gz], v * 3);
    const nl: number[] = [];
    for (const idx of list) {
      if (prims[idx].sub) continue;
      const d = fns[idx](x, y, z);
      if (d < 0.12) nl.push(idx, d);
    }
    near[v] = nl;
  }

  /* ── faces ── */
  const indices: number[] = [];
  const cell = (i: number, j: number, k: number) => cellVert[i + cx * (j + cy * k)];
  const dist2 = (a: number, b: number) => {
    const dx = positions[a * 3] - positions[b * 3];
    const dy = positions[a * 3 + 1] - positions[b * 3 + 1];
    const dz = positions[a * 3 + 2] - positions[b * 3 + 2];
    return dx * dx + dy * dy + dz * dz;
  };
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) {
      const t = b;
      b = d;
      d = t;
    }
    if (dist2(a, c) < dist2(b, d)) indices.push(a, b, c, a, c, d);
    else indices.push(a, b, d, b, c, d);
  };
  for (let k = 0; k < nz; k++)
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        const here = values[i + nx * (j + ny * k)] < 0;
        if (i < nx - 1 && j > 0 && k > 0 && j < cy && k < cz) {
          const next = values[i + 1 + nx * (j + ny * k)] < 0;
          if (here !== next) quad(cell(i, j - 1, k - 1), cell(i, j, k - 1), cell(i, j, k), cell(i, j - 1, k), !here);
        }
        if (j < ny - 1 && i > 0 && k > 0 && i < cx && k < cz) {
          const next = values[i + nx * (j + 1 + ny * k)] < 0;
          if (here !== next) quad(cell(i - 1, j, k - 1), cell(i, j, k - 1), cell(i, j, k), cell(i - 1, j, k), here);
        }
        if (k < nz - 1 && i > 0 && j > 0 && i < cx && j < cy) {
          const next = values[i + nx * (j + ny * (k + 1))] < 0;
          if (here !== next) quad(cell(i - 1, j - 1, k), cell(i, j - 1, k), cell(i, j, k), cell(i - 1, j, k), !here);
        }
      }

  return { positions, normals, indices, near };
}
