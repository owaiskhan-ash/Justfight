/**
 * Skeleton + pose solver. Bones have identity rest rotation, so a pose is solved in
 * "root space" (bind-pose space) with analytic two-bone IK for arms and legs.
 */
import * as THREE from 'three';
import type { ModelSpec, Pose, V3 } from '../types';

const SIDES = ['L', 'R'] as const;

export class Rig {
  readonly bones: Record<string, THREE.Bone> = {};
  readonly list: THREE.Bone[] = [];
  readonly names: string[] = [];
  readonly bind: Record<string, THREE.Vector3> = {};
  readonly skeleton: THREE.Skeleton;
  readonly root: THREE.Bone;
  readonly legLen: number;
  readonly armLen: number;
  readonly hipHeight: number;
  private armUpper: number;
  private armLower: number;
  private legUpper: number;
  private legLower: number;
  private tailCount: number;
  private weaponGrip: ModelSpec['weaponGrip'];
  private jawScale: number;
  private articulate?: (pose: Pose) => void;
  pose: Pose | null = null;

  constructor({ joints, tailBones, weaponGrip, jawScale = 0.5, articulation }: ModelSpec) {
    this.weaponGrip = weaponGrip;
    this.jawScale = jawScale;
    const parents: [string, string | null][] = [
      ['root', null],
      ['hips', 'root'],
      ['spine', 'hips'],
      ['chest', 'spine'],
      ['neck', 'chest'],
      ['head', 'neck'],
      ['jaw', 'head'],
    ];
    for (const s of SIDES) {
      parents.push(
        [`clav${s}`, 'chest'],
        [`uarm${s}`, `clav${s}`],
        [`farm${s}`, `uarm${s}`],
        [`hand${s}`, `farm${s}`],
        [`thigh${s}`, 'hips'],
        [`shin${s}`, `thigh${s}`],
        [`foot${s}`, `shin${s}`],
      );
    }
    for (let i = 0; i < tailBones; i++) parents.push([`tail${i}`, i === 0 ? 'hips' : `tail${i - 1}`]);
    if (articulation) parents.push(...articulation.bones);
    this.tailCount = tailBones;

    const jointPos = (name: string): THREE.Vector3 => {
      if (name === 'root') return new THREE.Vector3();
      let j = joints[name];
      if (!j && name.endsWith('R')) {
        const l = joints[name.slice(0, -1) + 'L'];
        j = [-l[0], l[1], l[2]];
      }
      if (!j) throw new Error(`Missing joint ${name}`);
      return new THREE.Vector3(j[0], j[1], j[2]);
    };

    for (const [name, parent] of parents) {
      const bone = new THREE.Bone();
      bone.name = name;
      const pos = jointPos(name);
      this.bind[name] = pos;
      bone.position.copy(pos);
      if (parent) {
        bone.position.sub(this.bind[parent]);
        this.bones[parent].add(bone);
      }
      this.bones[name] = bone;
      this.list.push(bone);
      this.names.push(name);
    }
    this.root = this.bones.root;
    this.root.updateMatrixWorld(true);
    this.skeleton = new THREE.Skeleton(this.list);

    this.armUpper = this.bind.uarmL.distanceTo(this.bind.farmL);
    this.armLower = this.bind.farmL.distanceTo(this.bind.handL);
    this.legUpper = this.bind.thighL.distanceTo(this.bind.shinL);
    this.legLower = this.bind.shinL.distanceTo(this.bind.footL);
    this.armLen = this.armUpper + this.armLower;
    this.legLen = this.legUpper + this.legLower;
    this.hipHeight = this.bind.hips.y;
    this.articulate = articulation?.bind(this);
  }

  boneIndex(name: string) {
    const i = this.names.indexOf(name);
    return i < 0 ? 0 : i;
  }

  /* temporaries */
  private e = new THREE.Euler();
  private qa = new THREE.Quaternion();
  private qb = new THREE.Quaternion();
  private qc = new THREE.Quaternion();
  private Qh = new THREE.Quaternion();
  private Qs = new THREE.Quaternion();
  private Qc = new THREE.Quaternion();
  private Ph = new THREE.Vector3();
  private Ps = new THREE.Vector3();
  private Pc = new THREE.Vector3();
  private v1 = new THREE.Vector3();
  private v2 = new THREE.Vector3();
  private S = new THREE.Vector3();
  private T = new THREE.Vector3();
  private M = new THREE.Vector3();
  private E = new THREE.Vector3();
  private N = new THREE.Vector3();
  private dir = new THREE.Vector3();
  private m0 = new THREE.Matrix4();
  private m1 = new THREE.Matrix4();
  private bx = new THREE.Vector3();
  private by = new THREE.Vector3();
  private bz = new THREE.Vector3();

  private euler(v: V3, out: THREE.Quaternion) {
    this.e.set(v[0], v[1], v[2], 'YXZ');
    return out.setFromEuler(this.e);
  }

  private basis(d: THREE.Vector3, p: THREE.Vector3, out: THREE.Matrix4) {
    this.bx.copy(d).normalize();
    this.by.copy(p).addScaledVector(this.bx, -p.dot(this.bx));
    if (this.by.lengthSq() < 1e-8) this.by.set(0, 0, 1).addScaledVector(this.bx, -this.bx.z);
    this.by.normalize();
    this.bz.crossVectors(this.bx, this.by);
    return out.makeBasis(this.bx, this.by, this.bz);
  }

  /** Rotation taking bind frame (d0,p0) onto (d1,p1). */
  private frame(d0: THREE.Vector3, p0: THREE.Vector3, d1: THREE.Vector3, p1: THREE.Vector3, out: THREE.Quaternion) {
    this.basis(d0, p0, this.m0).transpose();
    this.basis(d1, p1, this.m1).multiply(this.m0);
    return out.setFromRotationMatrix(this.m1);
  }

  private armPole = new THREE.Vector3(0, 0, -1);
  private legPole = new THREE.Vector3(0, 0, 1);

  private limb(
    S: THREE.Vector3,
    T: THREE.Vector3,
    a: number,
    b: number,
    pole: V3,
    bindPole: THREE.Vector3,
    upper: string,
    lower: string,
    end: string,
    parentQ: THREE.Quaternion,
    endQ: THREE.Quaternion,
    endIsWorld: boolean,
  ) {
    const dir = this.dir.copy(T).sub(S);
    let d = dir.length();
    if (d < 1e-5) dir.set(0, -1, 0);
    d = Math.min(Math.max(d, Math.abs(a - b) + 0.02), (a + b) * 0.998);
    dir.normalize();
    const N = this.N.set(pole[0], pole[1], pole[2]);
    N.addScaledVector(dir, -N.dot(dir));
    if (N.lengthSq() < 1e-6) {
      if (Math.abs(dir.y) < 0.95) N.set(0, -1, 0).addScaledVector(dir, dir.y);
      else N.set(0, 0, -1).addScaledVector(dir, dir.z);
    }
    N.normalize();
    const cosA = Math.min(1, Math.max(-1, (a * a + d * d - b * b) / (2 * a * d)));
    const sinA = Math.sqrt(1 - cosA * cosA);
    const mid = this.M.copy(S)
      .addScaledVector(dir, a * cosA)
      .addScaledVector(N, a * sinA);
    const endPos = this.E.copy(S).addScaledVector(dir, d);

    const bindU = this.v1.copy(this.bind[lower]).sub(this.bind[upper]);
    const d1 = this.v2.copy(mid).sub(S);
    const U = this.frame(bindU, bindPole, d1, N, this.qa);
    const bindL = this.v1.copy(this.bind[end]).sub(this.bind[lower]);
    const d2 = this.v2.copy(endPos).sub(mid);
    const F = this.frame(bindL, bindPole, d2, N, this.qb);

    this.bones[upper].quaternion.copy(this.qc.copy(parentQ).invert()).multiply(U);
    this.bones[lower].quaternion.copy(this.qc.copy(U).invert()).multiply(F);
    if (endIsWorld) this.bones[end].quaternion.copy(this.qc.copy(F).invert()).multiply(endQ);
    else this.bones[end].quaternion.copy(endQ);
  }

  private tmpEnd = new THREE.Quaternion();
  private bladeQ = new THREE.Quaternion();
  private rightGrip = new THREE.Vector3();
  private support = new THREE.Vector3();

  apply(pose: Pose) {
    this.pose = pose;
    const b = this.bones;
    const bind = this.bind;

    // whole body: rotate around the hip pivot
    this.euler(pose.rootR, b.root.quaternion);
    const pivot = this.v1.set(0, this.hipHeight, 0);
    const rotated = this.v2.copy(pivot).applyQuaternion(b.root.quaternion);
    b.root.position.set(pose.root[0], pose.root[1], pose.root[2]).add(pivot).sub(rotated);

    this.euler(pose.hipsR, this.Qh);
    b.hips.quaternion.copy(this.Qh);
    this.Ph.copy(bind.hips);
    this.Ph.x += pose.hips[0] * this.legLen;
    this.Ph.y += pose.hips[1] * this.legLen;
    this.Ph.z += pose.hips[2] * this.legLen;
    b.hips.position.copy(this.Ph);

    this.euler(pose.spine, b.spine.quaternion);
    this.euler(pose.chest, b.chest.quaternion);
    this.euler(pose.neck, b.neck.quaternion);
    this.euler(pose.head, b.head.quaternion);
    b.jaw.quaternion.setFromEuler(this.e.set(pose.jaw[0] * this.jawScale, 0, 0));

    this.Qs.copy(this.Qh).multiply(b.spine.quaternion);
    this.Ps.copy(bind.spine).sub(bind.hips).applyQuaternion(this.Qh).add(this.Ph);
    this.Qc.copy(this.Qs).multiply(b.chest.quaternion);
    this.Pc.copy(bind.chest).sub(bind.spine).applyQuaternion(this.Qs).add(this.Ps);

    this.euler(pose.blade, this.bladeQ);
    for (const s of this.weaponGrip ? (['R', 'L'] as const) : SIDES) {
      const L = s === 'L';
      // shoulder world position
      const clav = this.S.copy(bind[`clav${s}`]).sub(bind.chest).applyQuaternion(this.Qc).add(this.Pc);
      const shoulder = this.v1.copy(bind[`uarm${s}`]).sub(bind[`clav${s}`]).applyQuaternion(this.Qc).add(clav);
      this.S.copy(shoulder);
      const h = L ? pose.handL : pose.handR;
      this.T.set(h[0], h[1], h[2]).multiplyScalar(this.armLen).add(this.S);
      this.euler(L ? pose.handLR : pose.handRR, this.tmpEnd);
      if (this.weaponGrip) {
        if (L && pose.grip[0] > 0) {
          this.support.set(0, 0, -this.weaponGrip.spacing).applyQuaternion(this.bladeQ).add(this.rightGrip);
          this.support.sub(this.v1.set(...this.weaponGrip.left).applyQuaternion(this.bladeQ));
          this.T.lerp(this.support, Math.min(1, Math.max(0, pose.grip[0])));
        }
        if (!L || pose.grip[0] > 0.5) this.tmpEnd.copy(this.bladeQ);
      }
      this.limb(
        this.S,
        this.T,
        this.armUpper,
        this.armLower,
        L ? pose.elbowL : pose.elbowR,
        this.armPole,
        `uarm${s}`,
        `farm${s}`,
        `hand${s}`,
        this.Qc,
        this.tmpEnd,
        !!this.weaponGrip && (!L || pose.grip[0] > 0.5),
      );
      if (!L && this.weaponGrip) {
        this.rightGrip.copy(this.E).add(this.v1.set(...this.weaponGrip.right).applyQuaternion(this.bladeQ));
      }
    }

    for (const s of SIDES) {
      const L = s === 'L';
      this.S.copy(bind[`thigh${s}`]).sub(bind.hips).applyQuaternion(this.Qh).add(this.Ph);
      const f = L ? pose.footL : pose.footR;
      this.T.set(f[0] * this.legLen, bind[`foot${s}`].y + f[1] * this.legLen, f[2] * this.legLen);
      this.euler(L ? pose.footLR : pose.footRR, this.tmpEnd);
      this.limb(
        this.S,
        this.T,
        this.legUpper,
        this.legLower,
        L ? pose.kneeL : pose.kneeR,
        this.legPole,
        `thigh${s}`,
        `shin${s}`,
        `foot${s}`,
        this.Qh,
        this.tmpEnd,
        true,
      );
    }
    this.articulate?.(pose);
  }

  /** Procedural tail sway (secondary motion). */
  swayTail(time: number, lag: number, lift: number) {
    for (let i = 0; i < this.tailCount; i++) {
      const k = i / Math.max(1, this.tailCount - 1);
      const bone = this.bones[`tail${i}`];
      const yaw = Math.sin(time * 2.1 - i * 0.75) * (0.12 + 0.18 * k) + lag * (0.18 + k * 0.2);
      const pitch = Math.sin(time * 1.4 - i * 0.6) * 0.07 + lift * (i < 2 ? 0.25 : 0.05);
      bone.quaternion.setFromEuler(this.e.set(pitch, yaw, 0, 'YXZ'));
    }
  }
}
