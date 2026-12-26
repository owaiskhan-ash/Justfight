import { POSE_KEYS, type Keyframe, type Pose, type PoseDelta, type V3 } from '../types';
import { ease, wrapAngle } from '../core/math';

export const BASE_POSE: Pose = {
  root: [0, 0, 0],
  rootR: [0, 0, 0],
  hips: [0, 0, 0],
  hipsR: [0, 0, 0],
  spine: [0, 0, 0],
  chest: [0, 0, 0],
  neck: [0, 0, 0],
  head: [0, 0, 0],
  handL: [0.1, -0.95, 0.05],
  handR: [-0.1, -0.95, 0.05],
  elbowL: [0.5, -0.4, -1],
  elbowR: [-0.5, -0.4, -1],
  footL: [0.2, 0, 0],
  footR: [-0.2, 0, 0],
  kneeL: [0.15, 0, 1],
  kneeR: [-0.15, 0, 1],
  footLR: [0, 0.12, 0],
  footRR: [0, -0.12, 0],
  handLR: [0, 0, 0],
  handRR: [0, 0, 0],
  fingersL: [0.2, 0.15, 0.25],
  fingersR: [0.2, 0.15, 0.25],
  jaw: [0, 0, 0],
  blade: [0, 0, 0],
  grip: [0, 1, 0],
};

export function clonePose(p: Pose): Pose {
  const out = {} as Pose;
  for (const k of POSE_KEYS) out[k] = [p[k][0], p[k][1], p[k][2]];
  return out;
}

export function copyPose(src: Pose, out: Pose) {
  for (const k of POSE_KEYS) {
    const a = src[k];
    const b = out[k];
    b[0] = a[0];
    b[1] = a[1];
    b[2] = a[2];
  }
  return out;
}

export function withDelta(base: Pose, ...deltas: (PoseDelta | undefined)[]): Pose {
  const out = clonePose(base);
  for (const d of deltas) {
    if (!d) continue;
    for (const k of Object.keys(d) as (keyof PoseDelta)[]) {
      const v = d[k] as V3;
      out[k] = [v[0], v[1], v[2]];
    }
  }
  return out;
}

export function lerpPose(a: Pose, b: Pose, t: number, out: Pose) {
  for (const k of POSE_KEYS) {
    const x = a[k];
    const y = b[k];
    const o = out[k];
    o[0] = x[0] + (y[0] - x[0]) * t;
    o[1] = x[1] + (y[1] - x[1]) * t;
    o[2] = x[2] + (y[2] - x[2]) * t;
  }
  return out;
}

/** Wrap whole-body rotations so blending never "unwinds" a spin or flip. */
export function normalizeSpin(p: Pose) {
  p.rootR[0] = wrapAngle(p.rootR[0]);
  p.rootR[1] = wrapAngle(p.rootR[1]);
  p.rootR[2] = wrapAngle(p.rootR[2]);
}

/** Pre-resolved keyframe track: every key is a complete pose. */
export interface Track {
  keys: { f: number; pose: Pose; e?: Keyframe['e'] }[];
  length: number;
}

export function buildTrack(base: Pose, frames: Keyframe[]): Track {
  const keys = frames.map((k) => ({ f: k.f, e: k.e, pose: withDelta(base, k.p) }));
  return { keys, length: keys[keys.length - 1].f };
}

export function sampleTrack(track: Track, frame: number, out: Pose) {
  const keys = track.keys;
  if (frame <= keys[0].f) return copyPose(keys[0].pose, out);
  for (let i = 1; i < keys.length; i++) {
    const b = keys[i];
    if (frame <= b.f) {
      const a = keys[i - 1];
      const t = (frame - a.f) / Math.max(1e-6, b.f - a.f);
      return lerpPose(a.pose, b.pose, ease(b.e, t), out);
    }
  }
  return copyPose(keys[keys.length - 1].pose, out);
}
