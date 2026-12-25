/**
 * RAJA — "The Crimson Fang". Bengal tiger, rushdown / combo fighter.
 * Design bible: docs/characters/raja.md
 */
import { both, carve, cone, ell, type Prim } from '../model/sdf';
import type { AccessoryKit } from '../model/kit';
import * as THREE from 'three';
import type { CharacterDef, MoveDef, PoseDelta, V3, VertexInfo, VertexMasks } from '../types';
import { along, dist3, segT, strike } from './common';

/* ───────────────────────── Skeleton (bind pose, metres) ───────────────────────── */
const J: Record<string, V3> = {
  hips: [0, 0.99, 0],
  spine: [0, 1.13, 0],
  chest: [0, 1.31, 0],
  neck: [0, 1.555, -0.005],
  head: [0, 1.69, 0.025],
  jaw: [0, 1.705, 0.07],
  clavL: [0.07, 1.5, 0],
  uarmL: [0.245, 1.49, -0.005],
  farmL: [0.452, 1.252, -0.032],
  handL: [0.62, 1.025, 0.01],
  thighL: [0.115, 0.95, 0],
  shinL: [0.145, 0.53, 0.016],
  footL: [0.165, 0.11, -0.025],
  tail0: [0, 0.965, -0.11],
  tail1: [0, 0.855, -0.27],
  tail2: [0, 0.775, -0.445],
  tail3: [0, 0.75, -0.63],
  tail4: [0, 0.8, -0.8],
  tail5: [0, 0.915, -0.9],
};
const TAIL_END: V3 = [0, 1.035, -0.915];

/* ───────────────────────── Sculpt ───────────────────────── */
const handDir: V3 = [0.6, -0.8, 0.08];
const armRot: V3 = [0, 0, 0.7];

const torso: Prim[] = [
  ell('hips', 'hips', [0, 0.98, -0.005], [0.162, 0.115, 0.118], 0.04),
  cone('spine', 'fur', [0, 1.02, 0], [0, 1.23, 0.004], 0.122, 0.128, 0.05),
  ell('chest', 'fur', [0, 1.335, -0.012], [0.188, 0.17, 0.132], 0.05),
  ...both([
    ell('hips', 'hips', [0.07, 0.95, -0.048], [0.085, 0.092, 0.085], 0.04),
    ell('spine', 'belly', [0.036, 1.172, 0.108], [0.036, 0.028, 0.022], 0.018),
    ell('spine', 'belly', [0.035, 1.112, 0.108], [0.034, 0.028, 0.022], 0.018),
    ell('spine', 'belly', [0.033, 1.055, 0.103], [0.032, 0.027, 0.022], 0.018),
    ell('chest', 'belly', [0.086, 1.405, 0.068], [0.098, 0.072, 0.064], 0.022),
    ell('chest', 'fur', [0.122, 1.36, -0.052], [0.098, 0.135, 0.075], 0.04),
    cone('chest', 'fur', [0.015, 1.585, -0.035], [0.19, 1.505, -0.028], 0.064, 0.052, 0.05),
  ]),
  cone('neck', 'fur', [0, 1.49, -0.012], [0, 1.685, 0.03], 0.098, 0.09, 0.045),
];

const arms = both([
  ell('uarmL', 'arm', [0.262, 1.478, -0.006], [0.098, 0.092, 0.092], 0.03),
  cone('uarmL', 'arm', J.uarmL, J.farmL, 0.074, 0.055, 0.026),
  ell('uarmL', 'arm', along(J.uarmL, J.farmL, 0.48), [0.064, 0.095, 0.068], 0.022, armRot),
  cone('farmL', 'forearm', J.farmL, J.handL, 0.064, 0.042, 0.022),
  ell('farmL', 'forearm', along(J.farmL, J.handL, 0.28), [0.062, 0.1, 0.06], 0.022, armRot),
  ell('handL', 'paw', along(J.handL, [J.handL[0] + handDir[0], J.handL[1] + handDir[1], J.handL[2] + handDir[2]], 0.055), [0.05, 0.064, 0.05], 0.022, armRot),
  cone('handL', 'paw', [0.672, 0.953, -0.026], [0.706, 0.912, -0.03], 0.021, 0.018, 0.012),
  cone('handL', 'paw', [0.678, 0.955, -0.003], [0.716, 0.91, -0.005], 0.022, 0.018, 0.012),
  cone('handL', 'paw', [0.675, 0.955, 0.022], [0.712, 0.912, 0.022], 0.022, 0.018, 0.012),
  cone('handL', 'paw', [0.667, 0.953, 0.044], [0.698, 0.918, 0.046], 0.019, 0.017, 0.012),
  cone('handL', 'paw', [0.624, 0.992, 0.04], [0.648, 0.95, 0.072], 0.022, 0.017, 0.015),
]);

const legs = both([
  cone('thighL', 'leg', [0.108, 0.95, 0], J.shinL, 0.108, 0.07, 0.035),
  // baggy trousers
  ell('thighL', 'pantsFlare', [0.138, 0.76, 0.002], [0.122, 0.2, 0.118], 0.04, [0, 0, 0.07]),
  ell('thighL', 'pantsFlare', [0.15, 0.6, 0.008], [0.108, 0.105, 0.106], 0.035),
  cone('shinL', 'leg', J.shinL, J.footL, 0.072, 0.046, 0.025),
  ell('shinL', 'leg', [0.15, 0.425, -0.016], [0.064, 0.105, 0.068], 0.025),
  // paws
  cone('footL', 'paw', [0.164, 0.095, -0.038], [0.175, 0.048, 0.095], 0.058, 0.05, 0.022),
  ell('footL', 'paw', [0.133, 0.036, 0.135], [0.026, 0.03, 0.04], 0.012),
  ell('footL', 'paw', [0.162, 0.038, 0.15], [0.026, 0.031, 0.042], 0.012),
  ell('footL', 'paw', [0.193, 0.037, 0.145], [0.026, 0.03, 0.042], 0.012),
  ell('footL', 'paw', [0.22, 0.034, 0.122], [0.024, 0.028, 0.038], 0.012),
]);

const head: Prim[] = [
  ell('head', 'face', [0, 1.768, 0.024], [0.115, 0.108, 0.11], 0.04),
  ...both([
    ell('head', 'face', [0.058, 1.728, 0.07], [0.072, 0.056, 0.062], 0.032),
    ell('head', 'muzzle', [0.03, 1.712, 0.148], [0.042, 0.033, 0.042], 0.016),
    cone('head', 'face', [0.014, 1.8, 0.124], [0.086, 1.804, 0.088], 0.024, 0.019, 0.022),
    // round ears
    ell('head', 'ear', [0.09, 1.868, -0.004], [0.045, 0.05, 0.022], 0.022, [0, 0, -0.45]),
    ell('head', 'earin', [0.091, 1.867, 0.012], [0.027, 0.031, 0.011], 0.004, [0, 0, -0.45]),
    // cheek ruff tufts — the tiger's signature silhouette
    cone('head', 'ruff', [0.082, 1.73, 0.035], [0.182, 1.708, 0.008], 0.04, 0.005, 0.018),
    cone('head', 'ruff', [0.082, 1.705, 0.05], [0.172, 1.652, 0.02], 0.038, 0.004, 0.018),
    cone('head', 'ruff', [0.062, 1.69, 0.062], [0.122, 1.612, 0.044], 0.032, 0.004, 0.018),
    cone('head', 'ruff', [0.085, 1.758, 0.02], [0.17, 1.765, -0.015], 0.03, 0.004, 0.018),
  ]),
  cone('head', 'face', [0, 1.805, 0.105], [0, 1.748, 0.17], 0.033, 0.024, 0.024),
  ell('head', 'muzzle', [0, 1.72, 0.14], [0.04, 0.03, 0.04], 0.018),
  ell('head', 'nose', [0, 1.75, 0.184], [0.026, 0.012, 0.017], 0.006),
  ell('head', 'nose', [0, 1.74, 0.188], [0.012, 0.012, 0.014], 0.006),
  ...both([carve(ell('head', 'face', [0.047, 1.771, 0.14], [0.025, 0.016, 0.026], 0.012, [0, 0, 0.25]))]),
];

const tail: Prim[] = [
  cone('tail0', 'tail', [0, 0.975, -0.07], J.tail1, 0.062, 0.05, 0.03),
  cone('tail1', 'tail', J.tail1, J.tail2, 0.05, 0.045, 0.02),
  cone('tail2', 'tail', J.tail2, J.tail3, 0.045, 0.042, 0.02),
  cone('tail3', 'tail', J.tail3, J.tail4, 0.042, 0.042, 0.02),
  cone('tail4', 'tail', J.tail4, J.tail5, 0.042, 0.044, 0.02),
  cone('tail5', 'tail', J.tail5, TAIL_END, 0.046, 0.034, 0.02),
];

const jaw: Prim[] = [
  ell('jaw', 'muzzle', [0, 1.668, 0.116], [0.047, 0.026, 0.06], 0.02),
  ell('jaw', 'muzzle', [0, 1.669, 0.158], [0.03, 0.019, 0.022], 0.015),
  ell('jaw', 'ruff', [0, 1.654, 0.1], [0.045, 0.022, 0.044], 0.024),
];

/* ───────────────────────── Paint ───────────────────────── */
const HEM_Y = 0.5;
const WAIST_Y = 1.045;

function classify({ p, n, tags }: VertexInfo): VertexMasks {
  const t = (k: string) => tags[k] ?? 0;
  const [x, y, z] = p;
  const s = x >= 0 ? 1 : -1;
  const m = (j: V3): V3 => [s * j[0], j[1], j[2]];

  let belly = t('muzzle') + t('belly') + t('ruff') * 0.9 + t('earin');
  const torsoW = t('fur') + t('belly');
  if (torsoW > 0.35 && y > 0.98 && y < 1.66 && n[2] > 0.3 && Math.abs(x) < 0.075 + (y - 1.0) * 0.14) belly += 1;
  const armW = t('forearm') + t('arm');
  if (armW > 0.6 && s * n[0] < -0.35 && n[2] > -0.2) belly += 0.8;
  belly = Math.min(1, belly);

  const tailW = t('tail');
  const cloth = y < WAIST_Y && y > HEM_Y && Math.abs(x) < 0.34 && t('paw') < 0.3 && tailW < 0.45 ? 1 : 0;

  const forearmT = segT(p, m(J.farmL), m(J.handL));
  let wrap = t('forearm') > 0.4 && forearmT > 0.33 ? 1 : 0;
  if (t('paw') > 0.3 && y > 0.5 && forearmT < 1.12) wrap = 1;
  if (y > 0.085 && y < 0.285 && z < 0.075 && Math.abs(x) < 0.3 && t('tail') < 0.2) wrap = 1;

  const eyeD = dist3(p, [s * 0.047, 1.771, 0.13]);
  let dark = t('nose');
  if (eyeD < 0.033) dark = 0.92;
  if (y < 1.693 && y > 1.672 && z > 0.13 && t('muzzle') > 0.3) dark = 0.85;

  let stripe = 1 - t('muzzle') - t('paw') * 0.45 - t('nose') - t('earin');
  stripe -= belly * 0.45;

  let fur =
    t('fur') + t('belly') * 0.9 + t('ruff') * 2.7 + t('muzzle') * 0.22 + t('face') * 0.45 + t('paw') * 0.3 +
    t('tail') * 1.25 + t('leg') * 0.75 + t('arm') * 0.8 + t('forearm') * 0.75 + t('hips') * 0.7 + t('ear') * 0.5 +
    t('earin') * 0.6;
  if (cloth || wrap || dark > 0.5) fur = 0;
  if (eyeD < 0.05) fur *= 0.25;
  if (y > 1.66 && y < 1.77 && z > 0.14) fur *= 0.3;

  return { belly, cloth, skin: 0, wrap, accent: 0, dark: Math.min(1, dark), stripe: Math.max(0, Math.min(1, stripe)), fur };
}

const paint = /* glsl */ `
vec3 paintColor(vec3 p, vec4 mA, vec4 mB, out float rough) {
  vec3 warp = vec3(vnoise(p * 9.0), vnoise(p * 9.0 + 17.3), vnoise(p * 9.0 + 41.7)) - 0.5;
  vec3 q = p + warp * 0.06;
  float belly = smoothstep(0.32, 0.68, mA.x + (vnoise(p * 34.0) - 0.5) * 0.45);
  vec3 col = mix(uPrimary, uBelly, belly);
  col *= 0.8 + 0.4 * vnoise(p * 26.0);
  float bands = 0.0;
  if (p.y > uHeadY) {
    float ax = abs(q.x);
    float fore = sin((q.y - ax * 0.45) * 205.0 + vnoise(q * 30.0) * 2.6);
    float centre = (1.0 - smoothstep(0.006, 0.012, ax)) * step(uHeadY + 0.15, q.y);
    float onFore = smoothstep(uHeadY + 0.135, uHeadY + 0.15, q.y) * (1.0 - smoothstep(0.07, 0.085, ax));
    float cheek = sin((q.y + ax * 0.75) * 135.0 + vnoise(q * 22.0) * 3.5);
    float onCheek = smoothstep(0.066, 0.08, ax);
    float crown = sin(q.z * 120.0 + ax * 60.0) * step(q.z, 0.04);
    bands = max(max(smoothstep(0.45, 0.72, fore) * onFore, smoothstep(0.7, 0.9, cheek) * onCheek), centre * 0.9);
    bands = max(bands, smoothstep(0.6, 0.85, crown) * step(uHeadY + 0.1, q.y));
  } else {
    float s = sin(q.y * 61.0 + vnoise(q * 6.5) * 6.0 + abs(q.x) * 13.0 + q.z * 9.0);
    float th = 0.38 + vnoise(q * 15.0) * 0.55;
    bands = smoothstep(th, th + 0.14, s);
  }
  col = mix(col, uStripe, bands * smoothstep(0.2, 0.55, mB.z));
  // whisker spots on the muzzle pads
  if (p.z > 0.165 && p.y > 1.697 && p.y < 1.728 && abs(p.x) > 0.018 && abs(p.x) < 0.062) {
    vec2 dots = fract(vec2(abs(p.x) * 78.0 + p.y * 18.0, p.y * 96.0)) - 0.5;
    col = mix(col, uStripe, (1.0 - smoothstep(0.15, 0.25, length(dots))) * 0.85);
  }
  col = mix(col, uNose, smoothstep(0.3, 0.6, mB.y) * (p.y > 1.73 && p.z > 0.17 ? 1.0 : 0.0));
  col = mix(col, uStripe, smoothstep(0.5, 0.75, mB.y) * (p.y > 1.73 && p.z > 0.17 ? 0.0 : 1.0));
  rough = 0.7;

  float cloth = smoothstep(0.42, 0.58, mA.y);
  if (cloth > 0.0) {
    float fold = vnoise(p * vec3(26.0, 7.0, 26.0));
    vec3 c = uCloth * (0.62 + 0.7 * fold);
    float hem = 1.0 - smoothstep(0.015, 0.019, abs(p.y - uHemY - 0.03));
    float waist = 1.0 - smoothstep(0.012, 0.016, abs(p.y - uWaistY + 0.018));
    float side = smoothstep(0.175, 0.19, abs(p.x)) * step(p.y, 0.93);
    float flame = sin(p.y * 62.0 + sin(p.z * 52.0 + p.y * 9.0) * 2.6);
    float trim = max(max(hem, waist), side * smoothstep(0.8, 0.9, flame));
    trim = max(trim, (1.0 - smoothstep(0.004, 0.007, abs(p.y - uHemY - 0.07))));
    c = mix(c, uTrim, trim);
    col = mix(col, c, cloth);
    rough = mix(rough, mix(0.82, 0.34, trim), cloth);
  }
  float wrap = smoothstep(0.42, 0.58, mA.w);
  if (wrap > 0.0) {
    float band = fract((p.y * 1.0 + p.x * 0.55 * sign(p.x) + vnoise(p * 34.0) * 0.006) * 46.0);
    vec3 w = uWrap * (0.7 + 0.3 * smoothstep(0.06, 0.22, band)) * (0.85 + 0.3 * vnoise(p * 90.0));
    col = mix(col, w, wrap);
    rough = mix(rough, 0.9, wrap);
  }
  return col;
}
`;

/* ───────────────────────── Accessories ───────────────────────── */
function accessories(kit: AccessoryKit) {
  const gold = kit.metal(kit.colors.uTrim, 0.3);
  const goldDark = kit.metal('#8a6420', 0.42);
  const ivory = kit.std('#f3ead2', 0.35);
  const black = kit.std('#0b0806', 0.25);
  const eye = kit.glow(kit.colors.uEye ?? new THREE.Color('#ffb000'), 1.5);
  const mouth = kit.std('#3a0a0c', 0.8);

  for (const s of [1, -1]) {
    const side = s > 0 ? 'L' : 'R';
    const eyeBall = kit.sphere(0.0175, eye, [1.15, 0.8, 0.8]);
    kit.attach('head', eyeBall, [s * 0.047, 1.771, 0.119]);
    kit.attach('head', kit.sphere(0.0065, black, [0.9, 1.1, 0.6]), [s * 0.046, 1.771, 0.1345]);
    kit.attach('head', kit.sphere(0.0022, kit.glow('#ffffff', 1.2)), [s * 0.043, 1.775, 0.139]);
    // eyelid / brow shadow
    const lid = kit.mesh(new THREE.CapsuleGeometry(0.0045, 0.034, 3, 8), black);
    lid.rotation.z = Math.PI / 2 + s * 0.32;
    kit.attach('head', lid, [s * 0.048, 1.785, 0.134]);
    kit.attach('head', kit.sphere(0.0036, black, [1.3, 0.8, 0.8]), [s * 0.0135, 1.747, 0.1995]);
    // fangs
    kit.attach('head', kit.spike(0.007, 0.029, ivory, [0, -1, 0.12]), [s * 0.025, 1.694, 0.174]);
    kit.attach('jaw', kit.spike(0.0055, 0.024, ivory, [0, 1, 0.1]), [s * 0.02, 1.68, 0.164]);
    // whiskers
    for (let i = 0; i < 3; i++) {
      const y = 1.722 - i * 0.012;
      const curve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(s * 0.05, y, 0.178),
        new THREE.Vector3(s * 0.11, y + 0.012 - i * 0.008, 0.19),
        new THREE.Vector3(s * 0.165, y - 0.004 - i * 0.018, 0.14),
      );
      const geo = new THREE.TubeGeometry(curve, 12, 0.0009, 3);
      const w = new THREE.Mesh(geo, ivory);
      w.position.copy(kit.rig.bind.head).multiplyScalar(-1);
      kit.rig.bones.head.add(w);
    }
    // claws on fingers and toes
    const tips: V3[] = [
      [0.708, 0.909, -0.031],
      [0.718, 0.906, -0.005],
      [0.714, 0.908, 0.023],
      [0.7, 0.914, 0.047],
      [0.651, 0.945, 0.076],
    ];
    for (const c of tips) kit.attach(`hand${side}`, kit.spike(0.0075, 0.022, black, [s * 0.45, -0.85, 0.05]), [s * c[0], c[1], c[2]]);
    const toes: V3[] = [
      [0.132, 0.03, 0.166],
      [0.162, 0.033, 0.184],
      [0.194, 0.031, 0.18],
      [0.222, 0.028, 0.153],
    ];
    for (const c of toes) kit.attach(`foot${side}`, kit.spike(0.008, 0.028, black, [0, -0.45, 1]), [s * c[0], c[1], c[2]]);

    const mir = (v: V3): V3 => [s * v[0], v[1], v[2]];
    // wrap cuffs + anklets
    kit.band(`farm${side}`, mir(J.farmL), mir(J.handL), 0.34, 0.066, 0.007, gold);
    kit.band(`shin${side}`, mir(J.shinL), mir(J.footL), 0.6, 0.063, 0.011, goldDark);
    kit.band(`shin${side}`, mir(J.shinL), mir(J.footL), 0.6, 0.066, 0.0035, gold);
  }
  // armband on the lead arm
  kit.band('uarmL', J.uarmL, J.farmL, 0.55, 0.069, 0.014, goldDark);
  kit.band('uarmL', J.uarmL, J.farmL, 0.45, 0.075, 0.005, gold);
  kit.band('uarmL', J.uarmL, J.farmL, 0.66, 0.066, 0.005, gold);

  // mouth interior + tongue
  kit.attach('head', kit.sphere(0.034, mouth, [1, 0.35, 1.3]), [0, 1.69, 0.11]);
  kit.attach('jaw', kit.sphere(0.022, kit.std('#a8434a', 0.6), [1, 0.3, 1.6]), [0, 1.687, 0.122]);

  // sash + tiger-head medallion
  const sash = kit.mesh(new THREE.TorusGeometry(0.137, 0.025, 10, 40), kit.std(kit.colors.uCloth.clone().multiplyScalar(0.55), 0.75));
  sash.rotation.x = Math.PI / 2;
  sash.scale.set(1.13, 0.86, 1.25);
  kit.attach('hips', sash, [0, 1.035, -0.004]);
  const cord = kit.mesh(new THREE.TorusGeometry(0.146, 0.006, 6, 48), gold);
  cord.rotation.x = Math.PI / 2;
  cord.scale.set(1.13, 0.86, 1);
  kit.attach('hips', cord, [0, 1.04, -0.004]);
  const medal = kit.mesh(new THREE.CylinderGeometry(0.043, 0.048, 0.022, 24), gold);
  medal.rotation.x = Math.PI / 2;
  kit.attach('hips', medal, [0.025, 1.032, 0.14]);
  const boss = kit.sphere(0.022, goldDark, [1, 0.9, 0.55]);
  kit.attach('hips', boss, [0.025, 1.032, 0.153]);
  for (const s of [-1, 1]) {
    kit.attach('hips', kit.sphere(0.006, black), [0.025 + s * 0.009, 1.038, 0.164]);
    kit.attach('hips', kit.spike(0.008, 0.016, gold, [s * 0.5, 1, 0]), [0.025 + s * 0.017, 1.046, 0.153]);
  }

  kit.ribbon({ bone: 'hips', at: [0.0, 0.99, 0.16], length: 0.42, width: 0.12, color: kit.colors.uCloth, trim: kit.colors.uTrim });
  kit.ribbon({ bone: 'hips', at: [0.085, 1.02, 0.14], length: 0.5, width: 0.05, color: kit.colors.uCloth, trim: kit.colors.uTrim });
  kit.ribbon({ bone: 'hips', at: [-0.12, 1.03, -0.12], length: 0.55, width: 0.075, color: kit.colors.uCloth, trim: kit.colors.uTrim });
}

/* ───────────────────────── Stances & cinematics ───────────────────────── */
const stance: PoseDelta = {
  hips: [0, -0.1, 0],
  hipsR: [0.05, -0.42, 0],
  spine: [0.08, 0.02, 0],
  chest: [0.06, 0.1, 0],
  neck: [0.04, 0.1, 0],
  head: [-0.05, 0.2, 0],
  handL: [-0.12, -0.03, 0.68],
  handR: [0.3, -0.03, 0.42],
  elbowL: [0.7, -1, -0.1],
  elbowR: [-0.6, -1, -0.25],
  footL: [0.18, 0, 0.3],
  footR: [-0.26, 0, -0.28],
  kneeL: [0.25, 0, 1],
  kneeR: [-0.55, 0, 1],
  footLR: [0, 0, 0],
  footRR: [0, -0.7, 0],
  handLR: [0, 0, -0.2],
  handRR: [0, 0, 0.2],
};

const crouch: PoseDelta = {
  hips: [0, -0.43, -0.02],
  hipsR: [0.12, -0.3, 0],
  spine: [0.32, 0, 0],
  chest: [0.14, 0, 0],
  head: [-0.42, 0.2, 0],
  handL: [-0.24, 0.05, 0.42],
  handR: [0.35, 0.04, 0.35],
  footL: [0.28, 0, 0.3],
  footR: [-0.34, 0, -0.22],
  kneeL: [0.55, 0, 1],
  kneeR: [-0.85, 0, 1],
};

const guard: PoseDelta = {
  hips: [0, -0.13, -0.05],
  chest: [-0.02, 0.05, 0],
  head: [0.12, 0.2, 0],
  handL: [-0.38, 0.28, 0.34],
  handR: [0.42, 0.28, 0.3],
  elbowL: [0.25, -1, 0.15],
  elbowR: [-0.25, -1, 0.15],
};

const prowl: PoseDelta = {
  hips: [0, -0.55, 0],
  hipsR: [0.15, 0, 0],
  spine: [0.55, 0, 0],
  chest: [0.22, 0, 0],
  head: [-0.8, 0, 0],
  handL: [0.02, -1.0, 0.5],
  handR: [-0.02, -1.0, 0.5],
  footL: [0.34, 0, 0.22],
  footR: [-0.34, 0, -0.32],
  kneeL: [0.7, 0, 1],
  kneeR: [-0.7, 0, 1],
};

const roar: PoseDelta = {
  hips: [0, -0.06, 0.03],
  hipsR: [0, 0, 0],
  spine: [-0.08, 0, 0],
  chest: [-0.24, 0, 0],
  neck: [-0.1, 0, 0],
  head: [-0.25, 0, 0],
  jaw: [1.3, 0, 0],
  handL: [0.68, -0.2, 0.3],
  handR: [-0.68, -0.2, 0.3],
  elbowL: [0.4, -1, -0.6],
  elbowR: [-0.4, -1, -0.6],
  footL: [0.34, 0, 0.1],
  footR: [-0.34, 0, -0.12],
  footRR: [0, -0.3, 0],
};

const intro = [
  { f: 0, p: prowl },
  { f: 45, p: { ...prowl, head: [-0.82, 0.35, 0] as V3, hips: [0, -0.57, -0.04] as V3 }, e: 'inOut' as const },
  { f: 70, p: roar, e: 'back' as const },
  { f: 112, p: { ...roar, head: [-0.32, 0.12, 0] as V3 }, e: 'inOut' as const },
  { f: 140, p: {}, e: 'inOut' as const },
];

const win = [
  { f: 0, p: {} },
  { f: 24, p: roar, e: 'back' as const },
  { f: 80, p: roar },
  {
    f: 120,
    p: {
      hips: [0, -0.02, 0] as V3,
      hipsR: [0, 0.35, 0] as V3,
      spine: [0, 0, 0] as V3,
      chest: [-0.08, 0.05, 0] as V3,
      head: [0.02, -0.28, 0] as V3,
      handL: [-0.55, -0.24, 0.36] as V3,
      handR: [0.55, -0.34, 0.34] as V3,
      elbowL: [1, -0.5, -0.1] as V3,
      elbowR: [-1, -0.5, -0.1] as V3,
      footL: [0.26, 0, 0.05] as V3,
      footR: [-0.26, 0, -0.05] as V3,
      footRR: [0, -0.3, 0] as V3,
    },
    e: 'inOut' as const,
  },
  { f: 600, p: { hipsR: [0, 0.35, 0] as V3, chest: [-0.1, 0.05, 0] as V3, head: [0, -0.3, 0] as V3, handL: [-0.55, -0.22, 0.36] as V3, handR: [0.55, -0.32, 0.34] as V3, elbowL: [1, -0.5, -0.1] as V3, elbowR: [-1, -0.5, -0.1] as V3, footL: [0.26, 0, 0.05] as V3, footR: [-0.26, 0, -0.05] as V3, hips: [0, -0.02, 0] as V3 } },
];

/* ───────────────────────── Moves ───────────────────────── */
const moves: MoveDef[] = [
  strike({
    id: 'jab', name: 'Claw Jab', notation: '1', input: { dir: 'n', btn: 'lp' }, level: 'high',
    startup: 10, active: 2, recovery: 14, damage: 7, adv: { block: 1, hit: 8 }, weight: 'light',
    reach: 1.05, height: [1.35, 1.82], limb: 'handL', follow: { lp: 'jab2', rp: 'onetwo' },
    wind: { handL: [-0.1, 0.14, 0.45], chest: [0.06, 0.24, 0] },
    hit: { handL: [-0.3, 0.1, 1.08], chest: [0.1, -0.26, 0], hipsR: [0.08, -0.56, 0], hips: [0, -0.1, 0.1], head: [-0.05, 0.45, 0] },
  }),
  strike({
    id: 'jab2', name: 'Twin Claw', notation: '1,1', level: 'high',
    startup: 12, active: 2, recovery: 16, damage: 8, adv: { block: -3, hit: 6 }, weight: 'light',
    reach: 1.12, height: [1.3, 1.82], limb: 'handL', follow: { rp: 'rip', lp: 'rip' }, fx: 'claw',
    wind: { handL: [0.45, 0.36, 0.34], chest: [0.05, 0.34, 0], elbowL: [1, -0.2, -0.3] },
    hit: { handL: [-0.55, 0.04, 0.86], chest: [0.12, -0.32, 0], elbowL: [1, -0.1, 0], hips: [0, -0.1, 0.14], handLR: [0, 0, -0.8], head: [-0.05, 0.4, 0] },
  }),
  strike({
    id: 'rip', name: 'Ripping Claws', notation: '1,1,2', level: 'mid',
    startup: 18, active: 3, recovery: 26, damage: 15, adv: { block: -9, hit: 4 }, weight: 'heavy', knockdown: true,
    reach: 1.2, height: [0.7, 1.75], limb: 'both', advance: [8, 18, 0.35], fx: 'claw',
    wind: { handL: [0.3, 0.95, 0.05], handR: [-0.3, 0.95, 0.05], elbowL: [1, 0.2, -0.3], elbowR: [-1, 0.2, -0.3], chest: [-0.28, 0, 0], hipsR: [-0.02, -0.1, 0], jaw: [0.9, 0, 0] },
    hit: { handL: [-0.22, -0.4, 0.95], handR: [0.22, -0.4, 0.95], chest: [0.42, 0, 0], spine: [0.28, 0, 0], hipsR: [0.18, -0.12, 0], hips: [0, -0.2, 0.22], head: [-0.45, 0.1, 0], jaw: [0.5, 0, 0], footL: [0.2, 0, 0.45] },
  }),
  strike({
    id: 'onetwo', name: 'Fang Cross', notation: '1,2', level: 'high',
    startup: 11, active: 2, recovery: 19, damage: 11, adv: { block: -2, hit: 6 }, weight: 'medium',
    reach: 1.18, height: [1.35, 1.82], limb: 'handR', follow: { lk: 'shin' },
    wind: { handR: [0.2, 0.14, 0.22], chest: [0.05, -0.12, 0] },
    hit: { handR: [0.42, 0.08, 1.08], chest: [0.12, 0.45, 0], hipsR: [0.1, 0.08, 0], hips: [0, -0.11, 0.15], head: [-0.05, -0.45, 0], handL: [0.08, 0.12, 0.3], footRR: [0, -0.2, 0] },
  }),
  strike({
    id: 'cross', name: 'Cross Fang', notation: '2', input: { dir: 'n', btn: 'rp' }, level: 'high',
    startup: 11, active: 2, recovery: 18, damage: 11, adv: { block: -2, hit: 6 }, weight: 'medium',
    reach: 1.18, height: [1.35, 1.82], limb: 'handR', follow: { lp: 'hook' },
    wind: { handR: [0.1, 0.12, 0.12], chest: [0.05, -0.16, 0], hipsR: [0.06, -0.55, 0] },
    hit: { handR: [0.42, 0.08, 1.08], chest: [0.12, 0.45, 0], hipsR: [0.1, 0.1, 0], hips: [0, -0.11, 0.16], head: [-0.05, -0.45, 0], handL: [0.08, 0.14, 0.3], footRR: [0, -0.15, 0] },
  }),
  strike({
    id: 'hook', name: 'Crimson Hook', notation: '2,1', level: 'high',
    startup: 14, active: 3, recovery: 22, damage: 15, adv: { block: -7, hit: 5 }, weight: 'heavy', chKnockdown: true,
    reach: 1.08, height: [1.3, 1.85], limb: 'handL', fx: 'claw',
    wind: { handL: [0.62, 0.05, 0.22], elbowL: [1, 0, -0.4], chest: [0.05, 0.42, 0] },
    hit: { handL: [-0.72, 0.16, 0.68], elbowL: [1, 0.35, -0.1], chest: [0.08, -0.52, 0], hipsR: [0.06, -0.75, 0], hips: [0, -0.12, 0.12], head: [-0.05, 0.75, 0] },
  }),
  strike({
    id: 'shin', name: 'Shin Lash', notation: '3', input: { dir: 'n', btn: 'lk' }, level: 'mid',
    startup: 14, active: 3, recovery: 18, damage: 14, adv: { block: -6, hit: 5 }, weight: 'medium',
    reach: 1.22, height: [0.75, 1.3], limb: 'footL', follow: { rk: 'double' },
    wind: { footL: [0.14, 0.55, 0.24], kneeL: [0.1, 0.4, 1], hips: [0, -0.07, -0.02], chest: [-0.05, 0.1, 0], footLR: [0.4, 0, 0] },
    hit: { footL: [0.06, 0.86, 1.0], kneeL: [0.1, 1, 0.4], footLR: [-0.5, 0, 0], hips: [0, -0.02, 0.1], hipsR: [-0.16, -0.22, 0], chest: [-0.12, 0.05, 0], handL: [0.12, -0.25, 0.32], handR: [0.4, 0.14, 0.28], head: [0.08, 0.15, 0] },
  }),
  strike({
    id: 'double', name: 'Twin Lash', notation: '3,4', level: 'high',
    startup: 15, active: 3, recovery: 24, damage: 18, adv: { block: -8, hit: 6 }, weight: 'heavy', chKnockdown: true,
    reach: 1.25, height: [1.35, 1.95], limb: 'footR',
    wind: { footR: [-0.5, 0.55, -0.05], kneeR: [-1, 0.6, 0.3], hipsR: [0, 0.3, -0.15], handR: [-0.2, -0.2, 0.2] },
    hit: { footR: [0.1, 1.58, 0.86], kneeR: [-1, 0.7, 0.1], hipsR: [-0.12, 1.05, -0.45], hips: [0.02, -0.02, 0.08], spine: [-0.1, -0.2, -0.18], chest: [-0.05, -0.34, -0.14], head: [0.1, -0.35, 0.3], handR: [-0.45, -0.5, -0.2], handL: [0.1, 0.18, 0.4], footRR: [0.3, 1.0, 0], footLR: [0, 0.7, 0] },
  }),
  strike({
    id: 'round', name: 'Tiger Roundhouse', notation: '4', input: { dir: 'n', btn: 'rk' }, level: 'high',
    startup: 15, active: 3, recovery: 23, damage: 22, adv: { block: -8, hit: 10 }, weight: 'heavy', chKnockdown: true,
    reach: 1.28, height: [1.3, 1.98], limb: 'footR',
    wind: { footR: [-0.52, 0.5, -0.1], kneeR: [-1, 0.6, 0.2], hipsR: [0, 0.3, -0.12], hips: [0, -0.04, 0.05], chest: [0, -0.15, 0], handR: [-0.2, -0.2, 0.2], footLR: [0, 0.5, 0] },
    hit: { footR: [0.12, 1.6, 0.86], kneeR: [-1, 0.7, 0], hipsR: [-0.12, 1.1, -0.48], hips: [0.02, -0.01, 0.1], spine: [-0.1, -0.2, -0.2], chest: [-0.05, -0.36, -0.15], head: [0.1, -0.38, 0.32], handR: [-0.5, -0.52, -0.2], handL: [0.1, 0.2, 0.4], footRR: [0.3, 1.1, 0], footLR: [0, 1.0, 0] },
    settle: { footR: [0.62, 1.1, 0.45], kneeR: [-0.6, 0.8, 0.2], hipsR: [-0.05, 1.5, -0.35], chest: [0, -0.45, -0.1], head: [0.05, -0.7, 0.2], handR: [-0.5, -0.5, -0.2], handL: [0.1, 0.1, 0.35], footLR: [0, 1.3, 0] },
  }),
  strike({
    id: 'gut', name: 'Gut Claw', notation: 'df+1', input: { dir: 'df', btn: 'lp' }, level: 'mid',
    startup: 13, active: 2, recovery: 17, damage: 12, adv: { block: -1, hit: 8 }, weight: 'medium',
    reach: 1.14, height: [0.85, 1.35], limb: 'handL', fx: 'claw',
    wind: { handL: [0.12, -0.32, 0.2], hips: [0, -0.24, 0], chest: [0.15, 0.2, 0] },
    hit: { handL: [-0.3, -0.45, 1.02], chest: [0.3, -0.28, 0], spine: [0.16, 0, 0], hips: [0, -0.26, 0.16], head: [-0.3, 0.4, 0] },
  }),
  strike({
    id: 'rising', name: 'Rising Fang', notation: 'df+2', input: { dir: 'df', btn: 'rp' }, level: 'mid',
    startup: 15, active: 3, recovery: 24, damage: 16, adv: { block: -13, hit: 0 }, weight: 'heavy', launch: 0.155,
    reach: 1.14, height: [0.5, 1.95], limb: 'handR', advance: [8, 15, 0.3], fx: 'claw',
    wind: { hips: [0, -0.4, 0], hipsR: [0.2, -0.62, 0], chest: [0.3, -0.32, 0], handR: [0.1, -0.85, 0.25], handL: [-0.1, 0.1, 0.45], head: [-0.38, 0.55, 0], jaw: [0.3, 0, 0] },
    hit: { hips: [0, -0.02, 0.2], hipsR: [-0.05, 0.16, 0], chest: [-0.2, 0.46, 0], handR: [0.36, 0.52, 0.78], elbowR: [-0.4, -1, 0], head: [0, -0.32, 0], handL: [0.3, -0.3, 0.2], jaw: [1, 0, 0] },
    settle: { hips: [0, 0.04, 0.16], hipsR: [-0.1, 0.2, 0], chest: [-0.3, 0.38, 0], handR: [0.3, 1.02, 0.34], elbowR: [-1, -0.3, 0], head: [-0.2, -0.3, 0], handL: [0.3, -0.35, 0.2], jaw: [0.6, 0, 0] },
  }),
  strike({
    id: 'lowjab', name: 'Belly Poke', notation: 'd+1', input: { dir: 'd', btn: 'lp' }, level: 'mid',
    startup: 10, active: 2, recovery: 15, damage: 6, adv: { block: -4, hit: 5 }, weight: 'light',
    reach: 1.02, height: [0.55, 1.1], limb: 'handL', highCrush: [3, 20],
    wind: { hips: [0, -0.38, 0], spine: [0.3, 0, 0], handL: [-0.05, -0.2, 0.4] },
    hit: { hips: [0, -0.4, 0.12], spine: [0.34, 0, 0], chest: [0.12, -0.32, 0], handL: [-0.36, -0.38, 0.98], head: [-0.45, 0.42, 0], footL: [0.28, 0, 0.36], footR: [-0.34, 0, -0.24] },
  }),
  strike({
    id: 'paw', name: 'Paw Sweep', notation: 'd+3', input: { dir: 'd', btn: 'lk' }, level: 'low',
    startup: 16, active: 2, recovery: 23, damage: 10, adv: { block: -12, hit: 2 }, weight: 'medium',
    reach: 1.22, height: [0, 0.42], limb: 'footL', highCrush: [6, 30],
    wind: { hips: [0, -0.34, -0.05], footL: [0.36, 0.14, 0.22], handL: [0.3, -0.4, 0.3], spine: [0.25, 0, 0] },
    hit: { hips: [0, -0.42, 0.02], hipsR: [0.1, -0.15, 0.05], footL: [0.02, 0.02, 1.08], kneeL: [0.6, 1, 0], footLR: [0.3, 0, 0], spine: [0.36, 0, 0], head: [-0.4, 0.2, 0], handL: [0.25, -0.55, 0.3], handR: [-0.3, -0.7, 0.2], footR: [-0.34, 0, -0.18] },
  }),
  strike({
    id: 'tail', name: 'Tail Sweep', notation: 'd+4', input: { dir: 'd', btn: 'rk' }, level: 'low',
    startup: 22, active: 4, recovery: 27, damage: 20, adv: { block: -22, hit: 0 }, weight: 'heavy', knockdown: true,
    reach: 1.3, height: [0, 0.45], limb: 'footR', highCrush: [6, 40], fx: 'spin',
    wind: {}, hit: {},
    keys: [
      { f: 0, p: {} },
      { f: 11, p: { hips: [0, -0.46, 0], spine: [0.45, 0, 0], rootR: [0, -0.9, 0], handL: [0.2, -0.95, 0.42], handR: [-0.2, -0.95, 0.42], footR: [-0.55, 0, -0.2], head: [-0.4, 0.3, 0] }, e: 'out' },
      { f: 22, p: { hips: [0, -0.5, 0], rootR: [0, 1.25, 0], footR: [-1.08, 0.02, 0.18], kneeR: [-0.3, 1, 0.2], handL: [0.1, -1.0, 0.45], handR: [-0.6, -0.72, 0.1], spine: [0.36, 0, 0.14], head: [-0.32, -0.3, 0], footL: [0.06, 0, 0.02] }, e: 'in' },
      { f: 27, p: { hips: [0, -0.48, 0], rootR: [0, 2.9, 0], footR: [-1.02, 0.04, 0.1], kneeR: [-0.3, 1, 0.2], handL: [0.3, -0.9, 0.3], handR: [-0.6, -0.6, 0], spine: [0.3, 0, 0.1], footL: [0.06, 0, 0.02] }, e: 'linear' },
      { f: 40, p: { hips: [0, -0.42, 0], rootR: [0, 5.6, 0], footR: [-0.6, 0, -0.1], spine: [0.25, 0, 0], footL: [0.15, 0, 0.1] }, e: 'out' },
      { f: 52, p: { rootR: [0, Math.PI * 2, 0] }, e: 'inOut' },
    ],
  }),
  strike({
    id: 'pounce', name: 'Pounce', notation: 'f+2', input: { dir: 'f', btn: 'rp' }, level: 'mid',
    startup: 19, active: 4, recovery: 24, damage: 22, adv: { block: -11, hit: 0 }, weight: 'heavy', knockdown: true,
    reach: 1.14, height: [0.75, 1.75], limb: 'both', advance: [9, 22, 1.25], lowCrush: [10, 22], fx: 'claw',
    wind: { hips: [0, -0.4, -0.1], spine: [0.46, 0, 0], handL: [0.12, -0.5, 0.2], handR: [-0.12, -0.5, 0.2], head: [-0.48, 0.2, 0], footL: [0.2, 0, 0.2], footR: [-0.22, 0, -0.28] },
    hit: { root: [0, 0.24, 0], rootR: [0.34, 0, 0], hips: [0, 0.0, 0.1], hipsR: [0.2, -0.08, 0], spine: [0.18, 0, 0], handL: [-0.22, 0.16, 1.02], handR: [0.22, 0.16, 1.02], head: [-0.55, 0.1, 0], footL: [0.18, 0.28, -0.34], footR: [-0.2, 0.48, -0.72], jaw: [1.1, 0, 0], handLR: [0, 0, -0.5], handRR: [0, 0, 0.5] },
    settle: { root: [0, 0.05, 0], rootR: [0.24, 0, 0], handL: [-0.34, -0.32, 0.86], handR: [0.34, -0.32, 0.86], hips: [0, -0.24, 0.04], footL: [0.22, 0, 0.26], footR: [-0.26, 0, -0.2], head: [-0.4, 0.1, 0], jaw: [0.6, 0, 0] },
  }),
  strike({
    id: 'knee', name: 'Flying Knee', notation: 'f+4', input: { dir: 'f', btn: 'rk' }, level: 'mid',
    startup: 19, active: 5, recovery: 25, damage: 25, adv: { block: -9, hit: 0 }, weight: 'heavy', knockdown: true,
    reach: 0.92, height: [0.8, 1.85], limb: 'footR', advance: [9, 24, 1.35], lowCrush: [10, 26],
    wind: { hips: [0, -0.28, 0], footR: [-0.2, 0, -0.22], handL: [0.1, 0.45, 0.5], handR: [-0.1, 0.45, 0.5] },
    hit: { root: [0, 0.44, 0], hips: [0, 0, 0.14], hipsR: [-0.24, 0.22, 0], footR: [-0.08, 0.52, 0.12], kneeR: [-0.1, 0.4, 1], footL: [0.22, 0.14, -0.48], kneeL: [0.2, 0, 1], handL: [0.34, 0.14, 0.2], handR: [-0.22, 0.22, 0.56], chest: [-0.16, 0.1, 0], footRR: [0.9, 0, 0], jaw: [0.9, 0, 0] },
  }),
  strike({
    id: 'palm', name: 'Twin Fang Palm', notation: '1+2', input: { dir: 'n', btn: '12' }, level: 'mid',
    startup: 17, active: 3, recovery: 25, damage: 23, adv: { block: -9, hit: 4 }, weight: 'heavy', knockdown: true, knockback: 0.13,
    reach: 1.18, height: [0.95, 1.55], limb: 'both', advance: [8, 17, 0.4],
    wind: { handL: [0.08, -0.16, 0.08], handR: [-0.08, -0.16, 0.08], hips: [0, -0.22, -0.08], chest: [0.1, 0, 0], hipsR: [0.05, -0.22, 0] },
    hit: { handL: [-0.3, -0.06, 1.08], handR: [0.3, -0.06, 1.08], hips: [0, -0.2, 0.22], hipsR: [0.1, -0.04, 0], chest: [0.16, 0, 0], head: [-0.18, 0.04, 0], footL: [0.22, 0, 0.44], handLR: [-0.8, 0, 0], handRR: [-0.8, 0, 0], jaw: [0.8, 0, 0] },
  }),
  strike({
    id: 'flip', name: 'Crescent Somersault', notation: 'b+4', input: { dir: 'b', btn: 'rk' }, level: 'mid',
    startup: 16, active: 5, recovery: 32, damage: 25, adv: { block: -18, hit: 0 }, weight: 'heavy', launch: 0.14,
    reach: 1.18, height: [0.3, 2.2], limb: 'footR', lowCrush: [12, 36], advance: [14, 40, -0.55],
    wind: {}, hit: {},
    keys: [
      { f: 0, p: {} },
      { f: 9, p: { hips: [0, -0.38, 0], spine: [0.32, 0, 0], handL: [0.3, -0.7, -0.2], handR: [-0.3, -0.7, -0.2] }, e: 'out' },
      { f: 17, p: { root: [0, 0.32, 0.14], rootR: [-1.25, 0, 0], footR: [-0.1, 0.72, 0.76], footL: [0.16, 0.24, 0.42], handL: [0.4, 0.3, -0.1], handR: [-0.4, 0.3, -0.1], footRR: [0.5, 0, 0], head: [0.2, 0, 0], jaw: [0.8, 0, 0] }, e: 'in' },
      { f: 26, p: { root: [0, 0.62, -0.05], rootR: [-3.3, 0, 0], footR: [-0.16, 0.42, 0.46], footL: [0.16, 0.38, 0.42], handL: [0.4, 0.2, 0.1], handR: [-0.4, 0.2, 0.1] }, e: 'linear' },
      { f: 37, p: { root: [0, 0.12, -0.1], rootR: [-5.7, 0, 0], hips: [0, -0.18, 0] }, e: 'linear' },
      { f: 45, p: { rootR: [-Math.PI * 2, 0, 0], hips: [0, -0.34, 0], handL: [0.1, -0.5, 0.4], handR: [-0.1, -0.5, 0.4] }, e: 'out' },
      { f: 52, p: { rootR: [-Math.PI * 2, 0, 0] }, e: 'inOut' },
    ],
  }),
  strike({
    id: 'spinfist', name: 'Tail-Wind Backfist', notation: 'b+2', input: { dir: 'b', btn: 'rp' }, level: 'high',
    startup: 19, active: 3, recovery: 22, damage: 21, adv: { block: 3, hit: 10 }, weight: 'heavy', chKnockdown: true, homing: true,
    reach: 1.22, height: [1.3, 1.85], limb: 'handR', advance: [8, 19, 0.5], fx: 'spin',
    wind: {}, hit: {},
    keys: [
      { f: 0, p: {} },
      { f: 10, p: { rootR: [0, -2.3, 0], handR: [0.3, -0.05, 0.3], handL: [-0.1, 0, 0.3] }, e: 'in' },
      { f: 19, p: { rootR: [0, -4.55, 0], handR: [-1.06, 0.14, 0.12], elbowR: [-0.3, -1, -0.3], handL: [0.1, -0.1, 0.25], hips: [0, -0.1, 0.1], head: [0, -0.5, 0] }, e: 'linear' },
      { f: 24, p: { rootR: [0, -5.3, 0], handR: [-0.9, 0.05, 0.4], handL: [0, 0, 0.3] }, e: 'out' },
      { f: 43, p: { rootR: [0, -Math.PI * 2, 0] }, e: 'inOut' },
    ],
  }),
  strike({
    id: 'airp', name: 'Sky Claw', notation: 'jump 1/2', level: 'mid', air: true,
    startup: 9, active: 8, recovery: 14, damage: 14, adv: { block: 0, hit: 9 }, weight: 'medium',
    reach: 1.05, height: [0.25, 1.75], limb: 'handR', fx: 'claw',
    wind: { handR: [-0.3, 0.9, 0.1], footL: [0.18, 0.4, 0.1], footR: [-0.22, 0.45, -0.2] },
    hit: { handR: [0.24, -0.45, 0.95], handL: [0.3, 0.2, 0.3], footL: [0.18, 0.36, 0.14], footR: [-0.22, 0.42, -0.22], chest: [0.32, 0.3, 0] },
  }),
  strike({
    id: 'airk', name: 'Diving Paw', notation: 'jump 3/4', level: 'mid', air: true,
    startup: 10, active: 10, recovery: 12, damage: 17, adv: { block: -3, hit: 8 }, weight: 'medium', knockdown: true,
    reach: 1.2, height: [0.1, 1.25], limb: 'footR',
    wind: { footR: [-0.2, 0.55, 0], footL: [0.16, 0.45, 0] },
    hit: { footR: [-0.04, 0.3, 1.02], footL: [0.18, 0.46, -0.06], hipsR: [-0.32, 0.3, 0], handL: [0.6, 0, 0.1], handR: [-0.6, -0.1, -0.1] },
  }),
];

/* ───────────────────────── Throw & Rage Art ───────────────────────── */
const grab: PoseDelta = { handL: [-0.36, 0.05, 0.96], handR: [0.36, 0.05, 0.96], hips: [0, -0.14, 0.14], hipsR: [0.05, -0.1, 0], chest: [0.12, 0, 0], head: [-0.2, 0.05, 0] };
const kneeUp: PoseDelta = { handL: [-0.4, 0.0, 0.66], handR: [0.4, 0.0, 0.66], footR: [-0.1, 0.62, 0.3], kneeR: [-0.05, 0.6, 1], hipsR: [-0.18, -0.05, 0], hips: [0, -0.02, 0.14], chest: [0.05, 0, 0], footRR: [0.8, 0, 0], jaw: [0.6, 0, 0] };

const rageCam = [
  { f: 0, from: { p: [1.55, 1.75, 1.15] as V3, l: [0, 1.6, 0.08] as V3, fov: 34 }, to: { p: [0.9, 1.74, 0.62] as V3, l: [0, 1.66, 0.08] as V3, fov: 33 } },
  { f: 48, from: { p: [3.4, 1.35, 0.1] as V3, l: [0, 1.15, 0.7] as V3, fov: 42 }, to: { p: [2.7, 1.0, 2.0] as V3, l: [0, 1.15, 0.7] as V3, fov: 42 } },
  { f: 118, from: { p: [-1.6, 0.45, 2.9] as V3, l: [0, 1.3, 0.4] as V3, fov: 50 }, to: { p: [-2.4, 0.7, 2.4] as V3, l: [0, 1.6, 0.8] as V3, fov: 50 } },
  { f: 158, from: { p: [4.2, 1.7, 0.6] as V3, l: [0, 0.95, 1.2] as V3, fov: 44 }, to: { p: [3.4, 1.0, 2.6] as V3, l: [0, 0.9, 1.3] as V3, fov: 40 } },
];

export const RAJA: CharacterDef = {
  id: 'raja',
  name: 'RAJA',
  title: 'The Crimson Fang',
  species: 'Bengal Tiger',
  style: 'Tiger Claw · Muay Thai',
  bio: 'Guardian of a river temple that poachers burned. Raja enters the Blood Moon Tournament to wish his forest back. Fast, precise, relentless.',
  winQuote: 'The jungle does not forgive.',
  accent: '#ff8a2a',
  health: 170,
  walkF: 0.03,
  walkB: 0.025,
  radius: 0.34,
  height: 1.9,
  stats: { power: 6, speed: 9, defense: 5, range: 7 },
  voice: 'tiger',
  bounce: 1,
  model: {
    joints: J,
    voxel: 0.0135,
    body: [...torso, ...arms, ...legs, ...head, ...tail],
    jaw,
    tailBones: 6,
    furLength: 0.02,
    furDensity: 235,
    paint,
    uniforms: ['uPrimary', 'uStripe', 'uBelly', 'uNose', 'uCloth', 'uTrim', 'uWrap'],
    params: { uHeadY: 1.655, uHemY: HEM_Y, uWaistY: WAIST_Y },
    classify,
    accessories,
  },
  palettes: [
    {
      name: 'Crimson',
      colors: { uPrimary: '#d8661a', uStripe: '#140b07', uBelly: '#efe7da', uNose: '#96525a', uCloth: '#86101c', uTrim: '#d9a441', uWrap: '#d6c39c', uEye: '#ffac12' },
    },
    {
      name: 'White Ghost',
      colors: { uPrimary: '#c9ced6', uStripe: '#1b1d24', uBelly: '#f4f6fa', uNose: '#b07a88', uCloth: '#152a5c', uTrim: '#c7d3e8', uWrap: '#2a2f3a', uEye: '#53c8ff' },
    },
  ],
  stance,
  crouch,
  guard,
  intro,
  win,
  moves,
  throwName: 'Jaws of the Jungle',
  throwScript: {
    total: 96,
    attacker: [
      { f: 0, p: {} },
      { f: 9, p: grab, e: 'in' },
      { f: 17, p: kneeUp, e: 'in' },
      { f: 26, p: grab, e: 'out' },
      { f: 36, p: kneeUp, e: 'in' },
      { f: 45, p: { ...grab, hips: [0, -0.2, 0] }, e: 'out' },
      { f: 56, p: { handL: [-0.25, 0.75, 0.42], handR: [0.25, 0.75, 0.42], chest: [-0.3, 0, 0], hips: [0, 0, 0], footL: [0.3, 0, 0.2], footR: [-0.3, 0, -0.2], jaw: [1, 0, 0] }, e: 'inOut' },
      { f: 66, p: { handL: [-0.25, -0.75, 0.75], handR: [0.25, -0.75, 0.75], chest: [0.55, 0, 0], spine: [0.35, 0, 0], hips: [0, -0.35, 0.2], head: [-0.4, 0, 0] }, e: 'in' },
      { f: 80, p: { hips: [0, -0.2, 0], head: [-0.3, 0.2, 0] }, e: 'inOut' },
      { f: 96, p: {}, e: 'inOut' },
    ],
    victim: [
      { f: 0, at: [0, 0, 0.95], pose: 'stagger' },
      { f: 9, at: [0, 0, 0.86], pose: 'held' },
      { f: 17, at: [0, 0.06, 0.8], pose: 'gut', e: 'snap' },
      { f: 28, at: [0, 0, 0.86], pose: 'held' },
      { f: 36, at: [0, 0.08, 0.8], pose: 'gut', e: 'snap' },
      { f: 46, at: [0, 0, 0.84], pose: 'held' },
      { f: 56, at: [0, 0.55, 0.8], pose: 'lifted' },
      { f: 68, at: [0, 0, 1.15], pose: 'lie', e: 'in' },
      { f: 96, at: [0, 0, 1.25], pose: 'lie' },
    ],
    hits: [
      { f: 17, dmg: 9, limb: 'footR' },
      { f: 36, dmg: 9, limb: 'footR' },
      { f: 68, dmg: 17, limb: 'both', big: true, slam: true },
    ],
    release: [0.02, 0],
    roars: [52],
  },
  rageName: "Emperor's Tempest",
  rageMove: strike({
    id: 'rage', name: "Emperor's Tempest", notation: 'df+1+2', level: 'mid',
    startup: 20, active: 4, recovery: 40, damage: 0, adv: { block: -18, hit: 0 }, weight: 'heavy',
    reach: 1.45, height: [0.4, 2], limb: 'both', armor: [1, 23], advance: [9, 23, 1.8], homing: true, fx: 'claw',
    wind: { hips: [0, -0.42, -0.05], spine: [0.46, 0, 0], head: [-0.5, 0.2, 0], handL: [0.6, -0.35, -0.1], handR: [-0.6, -0.35, -0.1], jaw: [1.2, 0, 0] },
    hit: { hips: [0, -0.18, 0.2], spine: [0.3, 0, 0], handL: [-0.25, 0.05, 1.04], handR: [0.25, 0.05, 1.04], head: [-0.35, 0.05, 0], footL: [0.22, 0, 0.45], jaw: [1, 0, 0] },
  }),
  rageScript: {
    total: 212,
    attacker: [
      { f: 0, p: { hips: [0, -0.3, 0], handL: [0.05, -0.35, 0.35], handR: [-0.05, -0.35, 0.35], head: [-0.25, 0, 0], jaw: [0.3, 0, 0] } },
      { f: 26, p: roar, e: 'back' },
      { f: 46, p: { ...roar, hips: [0, -0.1, 0] } },
      { f: 55, p: { handR: [0.7, -0.05, 0.92], chest: [0.12, 0.55, 0], hips: [0, -0.22, 0.18], handL: [0.4, 0.3, 0.1], jaw: [0.8, 0, 0] }, e: 'in' },
      { f: 66, p: { handL: [-0.7, -0.05, 0.92], chest: [0.12, -0.55, 0], hips: [0, -0.22, 0.2], handR: [-0.4, 0.3, 0.1], jaw: [0.8, 0, 0] }, e: 'in' },
      { f: 77, p: { handR: [0.34, 0.75, 0.66], chest: [-0.24, 0.45, 0], hips: [0, 0, 0.22], handL: [0.3, -0.2, 0.2] }, e: 'in' },
      { f: 84, p: { rootR: [0, 1.6, 0], footR: [-0.6, 0.6, 0], kneeR: [-1, 0.5, 0] }, e: 'linear' },
      { f: 93, p: { rootR: [0, 4.7, 0], footR: [-1.0, 1.25, 0.1], kneeR: [-0.2, 0.6, -1], hipsR: [0, 0, -0.45], chest: [0, 0, -0.2] }, e: 'linear' },
      { f: 101, p: { rootR: [0, Math.PI * 2, 0], hips: [0, -0.3, 0], handL: [0.05, -0.2, 0.1], handR: [-0.05, -0.2, 0.1] }, e: 'out' },
      { f: 109, p: { rootR: [0, Math.PI * 2, 0], handL: [-0.3, -0.05, 1.08], handR: [0.3, -0.05, 1.08], hips: [0, -0.22, 0.26], chest: [0.15, 0, 0], jaw: [1, 0, 0] }, e: 'in' },
      { f: 130, p: { rootR: [0, Math.PI * 2, 0], hips: [0, -0.5, 0], spine: [0.55, 0, 0], head: [-0.7, 0, 0], handL: [0.4, -0.8, -0.1], handR: [-0.4, -0.8, -0.1] }, e: 'inOut' },
      { f: 148, p: { root: [0, 1.35, 0.25], rootR: [0.15, Math.PI * 2, 0], handL: [0.55, 0.92, -0.15], handR: [-0.55, 0.92, -0.15], footL: [0.2, 0.42, -0.25], footR: [-0.22, 0.32, 0.3], jaw: [1.3, 0, 0], chest: [-0.35, 0, 0] }, e: 'out' },
      { f: 162, p: { root: [0, 0.5, 0.8], rootR: [0.75, Math.PI * 2, 0], handL: [-0.62, -0.55, 0.92], handR: [0.62, -0.55, 0.92], footL: [0.2, 0.4, -0.4], footR: [-0.2, 0.5, -0.5], jaw: [1.3, 0, 0], head: [-0.6, 0, 0] }, e: 'in' },
      { f: 172, p: { root: [0, 0, 0.85], rootR: [0, Math.PI * 2, 0], hips: [0, -0.5, 0], spine: [0.4, 0, 0], handL: [0.55, -0.95, 0.35], handR: [-0.55, -0.95, 0.35], head: [0.1, 0, 0] }, e: 'out' },
      { f: 196, p: { root: [0, 0, 0.85], rootR: [0, Math.PI * 2, 0], hips: [0, -0.15, 0], head: [0, 0.3, 0] }, e: 'inOut' },
      { f: 212, p: { rootR: [0, Math.PI * 2, 0] }, e: 'inOut' },
    ],
    victim: [
      { f: 0, at: [0, 0, 1.05], pose: 'stagger' },
      { f: 46, at: [0, 0, 1.05], pose: 'stagger' },
      { f: 56, at: [0, 0, 1.1], pose: 'head', e: 'snap' },
      { f: 67, at: [0, 0, 1.12], pose: 'gut', e: 'snap' },
      { f: 78, at: [0, 0.15, 1.12], pose: 'head', e: 'snap' },
      { f: 92, at: [0, 0.2, 1.15], pose: 'gut', e: 'snap' },
      { f: 110, at: [0, 0.6, 1.3], pose: 'air', e: 'snap' },
      { f: 135, at: [0, 1.0, 1.3], pose: 'air' },
      { f: 162, at: [0, 0.75, 1.35], pose: 'air' },
      { f: 176, at: [0, 0, 1.75], pose: 'lie', e: 'in' },
      { f: 212, at: [0, 0, 1.9], pose: 'lie' },
    ],
    hits: [
      { f: 55, dmg: 6, limb: 'handR' },
      { f: 66, dmg: 6, limb: 'handL' },
      { f: 77, dmg: 7, limb: 'handR' },
      { f: 91, dmg: 7, limb: 'footR' },
      { f: 109, dmg: 9, limb: 'both', big: true },
      { f: 163, dmg: 24, limb: 'both', big: true, slam: true },
    ],
    camera: rageCam,
    release: [0.02, 0],
    roars: [20, 145],
  },
  ai: {
    aggression: 0.72,
    sidestep: 0.22,
    throwRate: 0.1,
    lowRate: 0.2,
    pressure: [['n+lp', 'n+lp', 'n+rp'], ['n+lp', 'n+rp', 'n+lk'], ['n+lk', 'n+rk'], ['df+lp'], ['f+rk'], ['d+lk'], ['n+rp', 'n+lp'], ['f+rp'], ['n+rk'], ['n+12'], ['b+rp'], ['b+rk']],
    pokes: ['n+lp', 'df+lp', 'n+lk', 'd+lk', 'n+rp', 'd+lp', 'n+rk'],
    punishFast: 'n+lp',
    punishBig: 'df+rp',
    juggle: ['n+lp', 'n+lp', 'n+rp', 'n+lp', 'n+rp', 'f+rk'],
  },
};
