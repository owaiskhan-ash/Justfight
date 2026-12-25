/** Camera work: dynamic fight camera, orbits, cinematic shots, shake and impact kicks. */
import * as THREE from 'three';
import type { CineShot, V3 } from '../types';
import { clamp, damp, ease, lerp, lerpAngle } from '../core/math';

export class CameraDirector {
  readonly camera = new THREE.PerspectiveCamera(38, 16 / 9, 0.05, 400);
  private pos = new THREE.Vector3(0, 1.5, 6);
  private look = new THREE.Vector3(0, 1.05, 0);
  private fov = 38;
  private azimuth = 0;
  private dist = 5.5;
  private trauma = 0;
  private kick = new THREE.Vector3();
  private punch = 0;
  private time = 0;
  shakeScale = 1;
  /** screen right / forward on the ground plane (used for input mapping & sidesteps) */
  readonly right = new THREE.Vector3(1, 0, 0);
  readonly forward = new THREE.Vector3(0, 0, -1);

  get aspectBoost() {
    const a = this.camera.aspect;
    return a < 1.35 ? clamp(1.35 / a, 1, 2.1) : 1;
  }

  shake(amount: number, dir?: THREE.Vector3) {
    this.trauma = Math.min(1, this.trauma + amount * this.shakeScale);
    if (dir) this.kick.addScaledVector(dir, amount * 0.18 * this.shakeScale);
  }

  zoomPunch(deg: number) {
    this.punch = Math.max(this.punch, deg * this.shakeScale);
  }

  private commit(dt: number, pos: THREE.Vector3, look: THREE.Vector3, fov: number, lambda: number) {
    const k = lambda <= 0 ? 1 : damp(lambda, dt);
    this.pos.lerp(pos, k);
    this.look.lerp(look, k);
    this.fov = lerp(this.fov, fov, k);
  }

  /** side-on view that frames both fighters */
  fight(a: THREE.Vector3, b: THREE.Vector3, dt: number, snap = false) {
    const mid = new THREE.Vector3((a.x + b.x) / 2, 0, (a.z + b.z) / 2);
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const sep = Math.hypot(dx, dz);
    if (sep > 0.2) {
      let want = Math.atan2(-dz, dx);
      // stay on the side we're already on
      if (Math.cos(want - this.azimuth) < 0) want += Math.PI;
      this.azimuth = snap ? want : lerpAngle(this.azimuth, want, damp(4.5, dt));
    }
    const wantDist = clamp(2.55 + sep * 0.93, 3.7, 7.6) * this.aspectBoost;
    this.dist = snap ? wantDist : lerp(this.dist, wantDist, damp(4, dt));
    const air = Math.max(a.y, b.y);
    const dirx = Math.sin(this.azimuth);
    const dirz = Math.cos(this.azimuth);
    const p = new THREE.Vector3(mid.x + dirx * this.dist, 1.2 + sep * 0.06 + air * 0.3, mid.z + dirz * this.dist);
    const l = new THREE.Vector3(mid.x, 1.08 + air * 0.42, mid.z);
    this.commit(dt, p, l, 37, snap ? 0 : 9);
    this.updateBasis();
  }

  orbit(center: THREE.Vector3, radius: number, height: number, angle: number, lookY: number, fov: number, dt: number, lambda = 3) {
    const r = radius * this.aspectBoost;
    const p = new THREE.Vector3(center.x + Math.sin(angle) * r, height, center.z + Math.cos(angle) * r);
    const l = new THREE.Vector3(center.x, lookY, center.z);
    this.commit(dt, p, l, fov, lambda);
    this.azimuth = angle;
    this.updateBasis();
  }

  /** shot defined in a fighter's local frame (x left, y up, z forward) */
  local(origin: THREE.Vector3, heading: number, p: V3, l: V3, fov: number, dt: number, lambda = 0) {
    const toWorld = (v: V3) => {
      const s = Math.sin(heading);
      const c = Math.cos(heading);
      return new THREE.Vector3(origin.x + c * v[0] + s * v[2], origin.y + v[1], origin.z - s * v[0] + c * v[2]);
    };
    const wp = toWorld(p);
    const wl = toWorld(l);
    if (this.camera.aspect < 1.2) wp.sub(wl).multiplyScalar(this.aspectBoost * 0.85).add(wl);
    this.commit(dt, wp, wl, fov, lambda);
  }

  shot(origin: THREE.Vector3, heading: number, shots: CineShot[], frame: number, total: number, dt: number) {
    let i = 0;
    while (i + 1 < shots.length && shots[i + 1].f <= frame) i++;
    const s = shots[i];
    const end = i + 1 < shots.length ? shots[i + 1].f : total;
    const t = ease('inOut', (frame - s.f) / Math.max(1, end - s.f));
    const mix = (a: V3, b: V3): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
    this.local(origin, heading, mix(s.from.p, s.to.p), mix(s.from.l, s.to.l), lerp(s.from.fov, s.to.fov, t), dt, 0);
  }

  private updateBasis() {
    this.right.set(Math.cos(this.azimuth), 0, -Math.sin(this.azimuth));
    this.forward.set(-Math.sin(this.azimuth), 0, -Math.cos(this.azimuth));
  }

  /** apply to the real camera (call once per rendered frame) */
  update(dt: number) {
    this.time += dt;
    this.trauma = Math.max(0, this.trauma - dt * 2.4);
    this.kick.multiplyScalar(Math.exp(-dt * 12));
    this.punch *= Math.exp(-dt * 6);
    const s = this.trauma * this.trauma;
    const t = this.time * 38;
    const cam = this.camera;
    cam.position.copy(this.pos).add(this.kick);
    cam.position.x += (Math.sin(t * 1.13) + Math.sin(t * 2.31)) * 0.045 * s;
    cam.position.y += (Math.sin(t * 1.71) + Math.cos(t * 2.87)) * 0.038 * s;
    // never go under the floor
    cam.position.y = Math.max(0.15, cam.position.y);
    cam.lookAt(this.look);
    cam.rotation.z += Math.sin(t * 0.9) * 0.018 * s;
    const fov = this.fov - this.punch;
    if (Math.abs(cam.fov - fov) > 0.01) {
      cam.fov = fov;
      cam.updateProjectionMatrix();
    }
  }
}
