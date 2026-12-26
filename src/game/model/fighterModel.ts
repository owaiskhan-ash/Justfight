import * as THREE from 'three';
import { Rig } from '../anim/rig';
import type { CharacterDef, V3, VertexMasks } from '../types';
import { meshSDF, type SdfMesh } from './mesher';
import type { Prim } from './sdf';
import { makePaintMaterial, type Uniforms } from './materials';
import { AccessoryKit, type Ribbon } from './kit';

const cache = new Map<string, THREE.BufferGeometry>();

function jointsWithRight(j: Record<string, V3>) {
  const out: Record<string, V3> = { ...j };
  for (const [k, v] of Object.entries(j)) {
    if (k.endsWith('L')) out[k.slice(0, -1) + 'R'] = [-v[0], v[1], v[2]];
  }
  return out;
}

/** Sculpt → mesh → skin → paint masks. Cached per character. */
export function buildCharacterGeometry(def: CharacterDef, rig: Rig): THREE.BufferGeometry {
  const hit = cache.get(def.id);
  if (hit) return hit;
  if (def.model.surface) {
    const geometry = def.model.surface.geometry(rig);
    cache.set(def.id, geometry);
    return geometry;
  }
  const joints = jointsWithRight(def.model.joints);
  const nb = rig.list.length;
  const jawBone = rig.boneIndex('jaw');

  const parts: { mesh: SdfMesh; prims: Prim[]; jaw: boolean }[] = [
    { mesh: meshSDF(def.model.body, def.model.voxel), prims: def.model.body, jaw: false },
    { mesh: meshSDF(def.model.jaw, def.model.voxel * 0.75), prims: def.model.jaw, jaw: true },
  ];
  if (def.model.garments?.length) {
    parts.push({ mesh: meshSDF(def.model.garments, def.model.voxel), prims: def.model.garments, jaw: false });
  }

  const total = parts.reduce((s, p) => s + p.mesh.positions.length / 3, 0);
  const position = new Float32Array(total * 3);
  const normal = new Float32Array(total * 3);
  const weights = new Float32Array(total * nb);
  const maskA = new Float32Array(total * 4);
  const maskB = new Float32Array(total * 4);
  const indices: number[] = [];
  const isJaw = new Uint8Array(total);

  let base = 0;
  for (const part of parts) {
    const { mesh, prims } = part;
    const n = mesh.positions.length / 3;
    position.set(mesh.positions, base * 3);
    normal.set(mesh.normals, base * 3);
    for (const i of mesh.indices) indices.push(i + base);
    for (let v = 0; v < n; v++) {
      const near = mesh.near[v];
      let dmin = 1e9;
      for (let k = 1; k < near.length; k += 2) dmin = Math.min(dmin, near[k]);
      const tags: Record<string, number> = {};
      let tagSum = 0;
      for (let k = 0; k < near.length; k += 2) {
        const prim = prims[near[k]];
        const d = near[k + 1] - dmin;
        const wt = Math.exp(-d / 0.0065);
        tags[prim.tag] = (tags[prim.tag] ?? 0) + wt;
        tagSum += wt;
        const wb = Math.exp(-d / 0.022);
        const bi = part.jaw ? jawBone : rig.boneIndex(prim.bone);
        weights[(base + v) * nb + bi] += wb;
      }
      for (const t in tags) tags[t] /= tagSum || 1;
      const p: V3 = [mesh.positions[v * 3], mesh.positions[v * 3 + 1], mesh.positions[v * 3 + 2]];
      const nn: V3 = [mesh.normals[v * 3], mesh.normals[v * 3 + 1], mesh.normals[v * 3 + 2]];
      const m: VertexMasks = def.model.classify({ p, n: nn, tags, joints });
      maskA.set([m.belly, m.cloth, m.skin, m.wrap], (base + v) * 4);
      maskB.set([m.accent, m.dark, m.stripe, m.fur], (base + v) * 4);
      isJaw[base + v] = part.jaw ? 1 : 0;
    }
    base += n;
  }

  /* ── diffuse skin weights over the surface for smooth joints ── */
  const neighbours: Set<number>[] = Array.from({ length: total }, () => new Set<number>());
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i];
    const b = indices[i + 1];
    const c = indices[i + 2];
    neighbours[a].add(b).add(c);
    neighbours[b].add(a).add(c);
    neighbours[c].add(a).add(b);
  }
  const adj = neighbours.map((s) => Array.from(s));
  const normaliseRows = () => {
    for (let v = 0; v < total; v++) {
      let s = 0;
      for (let b = 0; b < nb; b++) s += weights[v * nb + b];
      if (s > 0) for (let b = 0; b < nb; b++) weights[v * nb + b] /= s;
    }
  };
  normaliseRows();
  const tmp = new Float32Array(total * nb);
  for (let it = 0; it < 4; it++) {
    for (let v = 0; v < total; v++) {
      const nbrs = adj[v];
      for (let b = 0; b < nb; b++) {
        let s = 0;
        for (let k = 0; k < nbrs.length; k++) s += weights[nbrs[k] * nb + b];
        tmp[v * nb + b] = nbrs.length ? weights[v * nb + b] * 0.45 + (s / nbrs.length) * 0.55 : weights[v * nb + b];
      }
    }
    weights.set(tmp);
  }

  /* ── soften fur length so tufts blend, but never onto cloth or skin ── */
  for (let it = 0; it < 2; it++) {
    const fur = new Float32Array(total);
    for (let v = 0; v < total; v++) {
      let s = maskB[v * 4 + 3];
      for (const k of adj[v]) s += maskB[k * 4 + 3];
      fur[v] = s / (adj[v].length + 1);
    }
    for (let v = 0; v < total; v++) {
      const block = Math.max(maskA[v * 4 + 1], maskA[v * 4 + 2], maskA[v * 4 + 3]);
      maskB[v * 4 + 3] = block > 0.5 ? 0 : fur[v];
    }
  }

  const skinIndex = new Uint16Array(total * 4);
  const skinWeight = new Float32Array(total * 4);
  for (let v = 0; v < total; v++) {
    const top: [number, number][] = [];
    for (let b = 0; b < nb; b++) {
      const w = weights[v * nb + b];
      if (w > 0.002) top.push([b, w]);
    }
    top.sort((a, b) => b[1] - a[1]);
    top.length = Math.min(top.length, 4);
    const s = top.reduce((acc, t) => acc + t[1], 0) || 1;
    if (isJaw[v]) {
      skinIndex.set([jawBone, 0, 0, 0], v * 4);
      skinWeight.set([1, 0, 0, 0], v * 4);
      continue;
    }
    for (let k = 0; k < top.length; k++) {
      skinIndex[v * 4 + k] = top[k][0];
      skinWeight[v * 4 + k] = top[k][1] / s;
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndex, 4));
  geo.setAttribute('skinWeight', new THREE.BufferAttribute(skinWeight, 4));
  geo.setAttribute('aMaskA', new THREE.BufferAttribute(maskA, 4));
  geo.setAttribute('aMaskB', new THREE.BufferAttribute(maskB, 4));
  geo.setIndex(indices);
  geo.computeBoundingSphere();
  cache.set(def.id, geo);
  return geo;
}

export class FighterModel {
  readonly group = new THREE.Group();
  /** world-space extras (cloth) – add to the scene next to `group` */
  readonly world = new THREE.Group();
  readonly rig: Rig;
  readonly def: CharacterDef;
  readonly uniforms: {
    uTime: { value: number };
    uRim: { value: THREE.Color };
    uRimStrength: { value: number };
    uFlash: { value: number };
  };
  private shells: THREE.SkinnedMesh[] = [];
  private paintUniforms: Uniforms;
  private geometry: THREE.BufferGeometry;
  private body: THREE.SkinnedMesh;
  private kit: AccessoryKit;
  readonly ribbons: Ribbon[];
  private center = new THREE.Vector3();
  private weaponTip = new THREE.Vector3();

  constructor(def: CharacterDef, palette = 0, shellCount = 12) {
    this.def = def;
    this.rig = new Rig(def.model);
    this.geometry = buildCharacterGeometry(def, this.rig);

    const pal = def.palettes[palette % def.palettes.length];
    const colors: Record<string, THREE.Color> = {};
    for (const [k, v] of Object.entries(pal.colors)) colors[k] = new THREE.Color(v);

    this.uniforms = {
      uTime: { value: 0 },
      uRim: { value: new THREE.Color(def.accent) },
      uRimStrength: { value: 0.1 },
      uFlash: { value: 0 },
    };
    const paintUniforms: Uniforms = {
      ...this.uniforms,
      uFurLen: { value: def.model.furLength },
      uDensity: { value: def.model.furDensity },
    };
    for (const name of def.model.uniforms) paintUniforms[name] = { value: colors[name] ?? new THREE.Color('#ff00ff') };
    for (const [k, v] of Object.entries(def.model.params)) paintUniforms[k] = { value: v };
    this.paintUniforms = paintUniforms;

    this.group.add(this.rig.root);
    this.body = this.makeMesh(null);
    this.body.castShadow = true;
    this.body.receiveShadow = true;
    this.setShells(shellCount);

    this.kit = new AccessoryKit(this.rig, colors, this.uniforms.uTime);
    def.model.accessories(this.kit);
    this.ribbons = this.kit.ribbons;
    for (const r of this.ribbons) this.world.add(r.mesh);
  }

  private makeMesh(shell: number | null) {
    const { model } = this.def;
    const mat = model.surface ? model.surface.material(this.paintUniforms)
      : makePaintMaterial(model.paint, this.paintUniforms, `paint-${this.def.id}`, shell);
    const mesh = new THREE.SkinnedMesh(this.geometry, mat);
    mesh.frustumCulled = false;
    this.group.add(mesh);
    mesh.bind(this.rig.skeleton, new THREE.Matrix4());
    return mesh;
  }

  setShells(count: number) {
    if (this.def.model.furLength <= 0) count = 0;
    for (const s of this.shells) {
      this.group.remove(s);
      (s.material as THREE.Material).dispose();
    }
    this.shells = [];
    for (let i = 0; i < count; i++) {
      const m = this.makeMesh((i + 1) / count);
      m.renderOrder = 1 + i * 0.01;
      this.shells.push(m);
    }
  }

  setVisible(v: boolean) {
    this.group.visible = v;
    this.world.visible = v;
  }

  update(dt: number, time: number) {
    this.uniforms.uTime.value = time;
    this.def.model.surface?.animate?.(this.body, time);
    this.center.set(0, 0, 0).applyMatrix4(this.rig.bones.hips.matrixWorld);
    this.center.y -= 0.5;
    for (const r of this.ribbons) r.update(dt, this.center, this.def.radius * 0.55, time);
    if (this.kit.weapon) {
      const drawn = (this.rig.pose?.grip[1] ?? 1) > 0.5;
      this.kit.weapon.object.visible = drawn;
      if (this.kit.weapon.sheathed) this.kit.weapon.sheathed.visible = !drawn;
    }
  }

  resetCloth() {
    for (const r of this.ribbons) r.reset();
  }

  boneWorld(name: string, out: THREE.Vector3) {
    if (name === 'weapon') return this.weaponPoint(0.65, out);
    return out.setFromMatrixPosition(this.rig.bones[name].matrixWorld);
  }

  // Palm heel when open, knuckle line for a punch. The IK hand bone is at the wrist.
  strikePoint(name: string, out: THREE.Vector3) {
    const side = name.slice(-1);
    const knuckle = this.rig.bones[`middle1${side}`];
    this.boneWorld(name, out);
    if (knuckle && (name === 'handL' || name === 'handR')) {
      const curl = this.rig.pose?.[side === 'L' ? 'fingersL' : 'fingersR'][0] ?? 0;
      out.lerp(this.contact.setFromMatrixPosition(knuckle.matrixWorld), .55+.45*curl);
    }
    return out;
  }
  private contact = new THREE.Vector3();

  weaponPoint(t: number, out: THREE.Vector3) {
    const weapon = this.kit.weapon;
    if (!weapon) return out.setFromMatrixPosition(this.rig.bones.handR.matrixWorld);
    out.set(...weapon.base).lerp(this.weaponTip.set(...weapon.tip), t);
    return out.applyMatrix4(weapon.object.matrixWorld);
  }

  dispose() {
    this.group.removeFromParent();
    this.world.removeFromParent();
    this.group.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        if (o.geometry !== this.geometry) o.geometry.dispose();
        (o.material as THREE.Material).dispose();
      }
    });
    for (const r of this.ribbons) r.mesh.geometry.dispose();
  }
}
