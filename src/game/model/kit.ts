/** Rigid accessories (eyes, teeth, metal) and simulated cloth ribbons. */
import * as THREE from 'three';
import type { Rig } from '../anim/rig';
import type { V3 } from '../types';

export interface RibbonOpts {
  bone: string;
  at: V3; // bind-space anchor
  length: number;
  width: number;
  color: THREE.Color;
  trim: THREE.Color;
  segments?: number;
}

export class Ribbon {
  readonly mesh: THREE.Mesh;
  private pts: THREE.Vector3[] = [];
  private prev: THREE.Vector3[] = [];
  private bone: THREE.Bone;
  private offset: THREE.Vector3;
  private n: number;
  private seg: number;
  private width: number;
  private initialised = false;
  private side = new THREE.Vector3();
  private a = new THREE.Vector3();
  private v = new THREE.Vector3();

  constructor(rig: Rig, o: RibbonOpts) {
    this.bone = rig.bones[o.bone];
    this.offset = new THREE.Vector3(...o.at).sub(rig.bind[o.bone]);
    this.n = o.segments ?? 7;
    this.seg = o.length / this.n;
    this.width = o.width;
    const verts = (this.n + 1) * 2;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(verts * 3), 3));
    const colors = new Float32Array(verts * 3);
    for (let i = 0; i <= this.n; i++) {
      const c = i >= this.n - 1 ? o.trim : o.color;
      colors.set([c.r, c.g, c.b, c.r, c.g, c.b], i * 6);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const idx: number[] = [];
    for (let i = 0; i < this.n; i++) {
      const k = i * 2;
      idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
    geo.setIndex(idx);
    this.mesh = new THREE.Mesh(
      geo,
      new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.7 }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
    for (let i = 0; i <= this.n; i++) {
      this.pts.push(new THREE.Vector3());
      this.prev.push(new THREE.Vector3());
    }
  }

  reset() {
    this.initialised = false;
  }

  update(dt: number, center: THREE.Vector3, bodyRadius: number, time: number) {
    const anchor = this.a.copy(this.offset).applyMatrix4(this.bone.matrixWorld);
    if (!this.initialised) {
      this.pts.forEach((p, i) => {
        p.copy(anchor).y -= i * this.seg;
        this.prev[i].copy(p);
      });
      this.initialised = true;
    }
    this.pts[0].copy(anchor);
    const g = -9 * Math.min(dt, 1 / 30) ** 2;
    for (let i = 1; i <= this.n; i++) {
      const p = this.pts[i];
      this.v.copy(p).sub(this.prev[i]).multiplyScalar(0.9);
      this.prev[i].copy(p);
      p.add(this.v);
      p.y += g;
      p.x += Math.sin(time * 3 + i) * 0.0009;
      p.z += Math.cos(time * 2.3 + i * 0.7) * 0.0007;
    }
    for (let it = 0; it < 4; it++) {
      for (let i = 1; i <= this.n; i++) {
        const p = this.pts[i];
        const q = this.pts[i - 1];
        this.v.copy(p).sub(q);
        const d = this.v.length() || 1;
        p.copy(q).addScaledVector(this.v, this.seg / d);
        // keep out of the body cylinder
        const dx = p.x - center.x;
        const dz = p.z - center.z;
        const r = Math.hypot(dx, dz);
        if (r < bodyRadius && p.y > center.y) {
          const s = bodyRadius / (r || 1);
          p.x = center.x + dx * s;
          p.z = center.z + dz * s;
        }
        if (p.y < 0.03) p.y = 0.03;
      }
    }
    const pos = this.mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
    this.side.setFromMatrixColumn(this.bone.matrixWorld, 0).normalize();
    for (let i = 0; i <= this.n; i++) {
      const p = this.pts[i];
      const w = this.width * 0.5 * (1 - (i / this.n) * 0.25);
      pos.setXYZ(i * 2, p.x + this.side.x * w, p.y + this.side.y * w, p.z + this.side.z * w);
      pos.setXYZ(i * 2 + 1, p.x - this.side.x * w, p.y - this.side.y * w, p.z - this.side.z * w);
    }
    pos.needsUpdate = true;
    this.mesh.geometry.computeVertexNormals();
  }
}

export class AccessoryKit {
  readonly ribbons: Ribbon[] = [];
  readonly glowMaterials: THREE.MeshStandardMaterial[] = [];
  private cache = new Map<string, THREE.Material>();
  readonly rig: Rig;
  readonly colors: Record<string, THREE.Color>;
  weapon: { object: THREE.Object3D; base: V3; tip: V3; sheathed?: THREE.Object3D } | null = null;

  constructor(rig: Rig, colors: Record<string, THREE.Color>, readonly clock: { value: number }) {
    this.rig = rig;
    this.colors = colors;
  }

  std(color: THREE.ColorRepresentation, roughness = 0.6, metalness = 0) {
    const key = `s${new THREE.Color(color).getHexString()}-${roughness}-${metalness}`;
    let m = this.cache.get(key) as THREE.MeshPhysicalMaterial | undefined;
    if (!m) {
      m = new THREE.MeshPhysicalMaterial({
        color,
        roughness,
        metalness,
        clearcoat: metalness > 0.5 ? 0.5 : 0.18,
        clearcoatRoughness: 0.35,
        envMapIntensity: 1.25,
      });
      this.cache.set(key, m);
    }
    return m;
  }

  metal(color: THREE.ColorRepresentation, roughness = 0.32) {
    return this.std(color, roughness, 0.9);
  }

  glow(color: THREE.ColorRepresentation, intensity = 2) {
    const m = new THREE.MeshStandardMaterial({
      color: 0x000000,
      emissive: color,
      emissiveIntensity: intensity,
      roughness: 0.2,
    });
    this.glowMaterials.push(m);
    return m;
  }

  /** Adds a mesh to a bone, positioned in bind space. */
  attach(bone: string, obj: THREE.Object3D, at: V3, parent?: THREE.Object3D) {
    const p = parent ?? this.rig.bones[bone];
    obj.position.set(...at).sub(this.rig.bind[bone]);
    obj.traverse((o) => {
      if (o instanceof THREE.Mesh) o.castShadow = true;
    });
    p.add(obj);
    return obj;
  }

  mesh(geo: THREE.BufferGeometry, mat: THREE.Material) {
    return new THREE.Mesh(geo, mat);
  }

  /** Bind authored cloth geometry to the same skeleton as the sculpted body. */
  skinned(geo: THREE.BufferGeometry, mat: THREE.Material, weights: (p: THREE.Vector3) => [string, number][]) {
    const positions = geo.getAttribute('position');
    const indices = new Uint16Array(positions.count * 4);
    const values = new Float32Array(positions.count * 4);
    const p = new THREE.Vector3();
    for (let i = 0; i < positions.count; i++) {
      p.fromBufferAttribute(positions, i);
      const row = weights(p).slice(0, 4);
      const sum = row.reduce((s, entry) => s + entry[1], 0) || 1;
      row.forEach(([bone, w], j) => {
        indices[i * 4 + j] = this.rig.boneIndex(bone);
        values[i * 4 + j] = w / sum;
      });
    }
    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(indices, 4));
    geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(values, 4));
    return this.bindSkin(geo, mat);
  }

  bindSkin(geo: THREE.BufferGeometry, mat: THREE.Material) {
    const mesh = new THREE.SkinnedMesh(geo, mat);
    mesh.bind(this.rig.skeleton, new THREE.Matrix4());
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.rig.root.parent?.add(mesh);
    return mesh;
  }

  sphere(r: number, mat: THREE.Material, scale: V3 = [1, 1, 1]) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), mat);
    m.scale.set(...scale);
    return m;
  }

  /** Cone pointing from the base toward `dir`. */
  spike(r: number, len: number, mat: THREE.Material, dir: V3) {
    const g = new THREE.ConeGeometry(r, len, 7);
    g.translate(0, len / 2, 0);
    const m = new THREE.Mesh(g, mat);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...dir).normalize());
    return m;
  }

  /** Band around a limb segment between joints a and b (t = fraction along). */
  band(bone: string, a: V3, b: V3, t: number, radius: number, tube: number, mat: THREE.Material) {
    const at: V3 = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    const m = new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 10, 32), mat);
    const axis = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), axis);
    this.attach(bone, m, at);
    return m;
  }

  ribbon(o: RibbonOpts) {
    this.ribbons.push(new Ribbon(this.rig, o));
  }
}
