/**
 * MAGNUS — "The Iron Silverback". Mountain gorilla, powerhouse / grappler.
 * Design bible: docs/characters/magnus.md
 */
import * as THREE from 'three';
import { both, carve, cone, ell, type Prim } from '../model/sdf';
import type { AccessoryKit } from '../model/kit';
import type { CharacterDef, Keyframe, MoveDef, PoseDelta, V3, VertexInfo, VertexMasks } from '../types';
import { along, dist3, segT, strike } from './common';

const J: Record<string, V3> = {
  hips: [0, 0.87, -0.02],
  spine: [0, 1.04, -0.02],
  chest: [0, 1.27, -0.012],
  neck: [0, 1.535, 0.045],
  head: [0, 1.65, 0.105],
  jaw: [0, 1.66, 0.135],
  clavL: [0.1, 1.5, 0],
  uarmL: [0.36, 1.48, -0.012],
  farmL: [0.6, 1.17, -0.052],
  handL: [0.8, 0.85, 0.018],
  thighL: [0.16, 0.835, -0.012],
  shinL: [0.212, 0.485, 0.036],
  footL: [0.238, 0.12, -0.022],
};

const HAND_DIR: V3 = [0.53, -0.845, 0.08];
const armRot: V3 = [0, 0, 0.56];

const torso: Prim[] = [
  ell('hips', 'hips', [0, 0.885, -0.022], [0.212, 0.14, 0.158], 0.05),
  ell('spine', 'fur', [0, 1.08, -0.002], [0.218, 0.182, 0.17], 0.06),
  ell('spine', 'skin', [0, 1.11, 0.082], [0.142, 0.15, 0.1], 0.04),
  ell('chest', 'fur', [0, 1.355, -0.032], [0.31, 0.228, 0.2], 0.07),
  ell('chest', 'silver', [0, 1.425, -0.112], [0.268, 0.175, 0.14], 0.06),
  ell('spine', 'silver', [0, 1.18, -0.115], [0.172, 0.165, 0.092], 0.05),
  ...both([
    ell('hips', 'hips', [0.092, 0.86, -0.092], [0.112, 0.11, 0.11], 0.05),
    ell('chest', 'skin', [0.128, 1.378, 0.108], [0.148, 0.108, 0.092], 0.024),
    ell('spine', 'skin', [0.056, 1.205, 0.148], [0.064, 0.05, 0.04], 0.02),
    ell('spine', 'skin', [0.053, 1.11, 0.164], [0.058, 0.048, 0.036], 0.02),
    ell('chest', 'fur', [0.205, 1.258, -0.062], [0.116, 0.172, 0.1], 0.05),
    cone('chest', 'silver', [0.02, 1.645, -0.028], [0.31, 1.525, -0.045], 0.12, 0.096, 0.07),
  ]),
  cone('neck', 'fur', [0, 1.47, 0], [0, 1.665, 0.085], 0.148, 0.118, 0.05),
];

const arms = both([
  ell('uarmL', 'shag', [0.382, 1.468, -0.016], [0.164, 0.158, 0.148], 0.05),
  cone('uarmL', 'shag', J.uarmL, J.farmL, 0.128, 0.094, 0.032),
  ell('uarmL', 'shag', along(J.uarmL, J.farmL, 0.46), [0.106, 0.15, 0.108], 0.026, armRot),
  cone('farmL', 'shag', J.farmL, J.handL, 0.108, 0.068, 0.03),
  ell('farmL', 'shag', along(J.farmL, J.handL, 0.42), [0.106, 0.165, 0.106], 0.028, armRot),
  // fists
  ell('handL', 'skin', along(J.handL, [J.handL[0] + HAND_DIR[0], J.handL[1] + HAND_DIR[1], J.handL[2] + HAND_DIR[2]], 0.08), [0.082, 0.092, 0.076], 0.022, armRot),
  cone('handL', 'skin', [0.884, 0.742, -0.048], [0.905, 0.678, -0.05], 0.033, 0.03, 0.01),
  cone('handL', 'skin', [0.89, 0.74, -0.012], [0.913, 0.672, -0.013], 0.034, 0.031, 0.01),
  cone('handL', 'skin', [0.888, 0.74, 0.026], [0.91, 0.673, 0.027], 0.033, 0.03, 0.01),
  cone('handL', 'skin', [0.878, 0.743, 0.06], [0.897, 0.686, 0.064], 0.03, 0.028, 0.01),
  cone('handL', 'skin', [0.905, 0.676, -0.03], [0.862, 0.66, -0.03], 0.029, 0.025, 0.012),
  cone('handL', 'skin', [0.908, 0.672, 0.02], [0.864, 0.657, 0.02], 0.029, 0.025, 0.012),
  cone('handL', 'skin', [0.806, 0.8, 0.075], [0.835, 0.712, 0.1], 0.036, 0.027, 0.018),
]);

const legs = both([
  cone('thighL', 'leg', [0.148, 0.842, -0.012], J.shinL, 0.138, 0.092, 0.04),
  ell('thighL', 'leg', [0.182, 0.7, 0.004], [0.128, 0.15, 0.13], 0.04, [0, 0, 0.14]),
  cone('shinL', 'leg', J.shinL, J.footL, 0.097, 0.07, 0.03),
  cone('footL', 'skin', [0.236, 0.095, -0.066], [0.25, 0.055, 0.1], 0.084, 0.064, 0.025),
  cone('footL', 'skin', [0.226, 0.048, 0.08], [0.212, 0.036, 0.192], 0.035, 0.028, 0.012),
  cone('footL', 'skin', [0.256, 0.048, 0.085], [0.256, 0.034, 0.196], 0.033, 0.027, 0.012),
  cone('footL', 'skin', [0.29, 0.046, 0.075], [0.298, 0.033, 0.17], 0.03, 0.025, 0.012),
  cone('footL', 'skin', [0.196, 0.058, 0.0], [0.14, 0.04, 0.085], 0.04, 0.032, 0.02),
]);

const head: Prim[] = [
  ell('head', 'face', [0, 1.732, 0.082], [0.134, 0.128, 0.132], 0.05),
  ell('head', 'crest', [0, 1.842, 0.026], [0.07, 0.088, 0.098], 0.065),
  ...both([
    cone('head', 'skin', [0.0, 1.756, 0.196], [0.088, 1.748, 0.174], 0.04, 0.034, 0.02),
    ell('head', 'face', [0.092, 1.69, 0.08], [0.062, 0.09, 0.068], 0.032),
    ell('head', 'skin', [0.14, 1.722, 0.04], [0.022, 0.038, 0.028], 0.016),
  ]),
  ell('head', 'skin', [0, 1.705, 0.172], [0.095, 0.1, 0.07], 0.028),
  ell('head', 'skin', [0, 1.655, 0.212], [0.093, 0.06, 0.07], 0.028),
  ell('head', 'skin', [0, 1.696, 0.252], [0.056, 0.03, 0.034], 0.014),
  ...both([
    carve(ell('head', 'skin', [0.022, 1.69, 0.29], [0.015, 0.012, 0.018], 0.008)),
    carve(ell('head', 'skin', [0.042, 1.729, 0.244], [0.027, 0.0165, 0.028], 0.012)),
  ]),
];

const jaw: Prim[] = [
  ell('jaw', 'skin', [0, 1.6, 0.186], [0.082, 0.04, 0.08], 0.02),
  ell('jaw', 'skin', [0, 1.592, 0.226], [0.052, 0.032, 0.036], 0.022),
  ell('jaw', 'fur', [0, 1.57, 0.158], [0.07, 0.036, 0.06], 0.03),
];

/* ───────────────────────── Paint ───────────────────────── */
const HEM_Y = 0.6;
const WAIST_Y = 0.985;

function classify({ p, n, tags }: VertexInfo): VertexMasks {
  const t = (k: string) => tags[k] ?? 0;
  const [x, y, z] = p;
  const s = x >= 0 ? 1 : -1;
  const m = (j: V3): V3 => [s * j[0], j[1], j[2]];

  let silver = t('silver');
  if (y > 1.08 && y < 1.56 && n[2] < -0.45 && Math.abs(x) < 0.3) silver = Math.min(1, silver + 0.7);

  const cloth = y < WAIST_Y && y > HEM_Y && Math.abs(x) < 0.43 && t('skin') < 0.5 ? 1 : 0;
  const skin = cloth ? 0 : Math.min(1, t('skin'));

  const eyeD = dist3(p, [s * 0.042, 1.729, 0.232]);
  let dark = 0;
  if (eyeD < 0.033) dark = 0.9;
  if (y < 1.63 && y > 1.6 && z > 0.2 && Math.abs(x) < 0.08) dark = Math.max(dark, 0.6);

  let fur =
    t('fur') + t('shag') * 1.5 + t('crest') * 1.3 + t('silver') * 0.75 + t('leg') * 0.95 + t('face') * 0.55 + t('hips') * 0.8;
  if (cloth || skin > 0.5) fur = 0;
  if (t('face') > 0.3 && z > 0.14) fur *= 0.25;
  const forearmT = segT(p, m(J.farmL), m(J.handL));
  if (Math.abs(x) > 0.55 && forearmT > 0.48 && forearmT < 0.98) fur = 0;
  if (y > 0.93 && y < 1.04 && Math.hypot(x / 0.25, z / 0.21) < 1.25 && Math.abs(x) < 0.3) fur = 0;

  return { belly: 0, cloth, skin, wrap: 0, accent: silver, dark, stripe: 0, fur };
}

const paint = /* glsl */ `
vec3 paintColor(vec3 p, vec4 mA, vec4 mB, out float rough) {
  float n = vnoise(p * vec3(60.0, 34.0, 60.0));
  vec3 col = uPrimary * (0.55 + 0.95 * n);
  float silver = smoothstep(0.3, 0.72, mB.x + (vnoise(p * 17.0) - 0.5) * 0.55);
  col = mix(col, uSilver * (0.55 + 0.75 * vnoise(p * vec3(90.0, 30.0, 90.0))), silver);
  rough = 0.66;

  float skin = smoothstep(0.38, 0.62, mA.z);
  if (skin > 0.0) {
    float wr = vnoise(p * vec3(55.0, 150.0, 55.0));
    float pore = vnoise(p * 210.0);
    vec3 sk = uSkin * (0.72 + 0.38 * wr + 0.2 * pore);
    float ridge = 1.0 - abs(vnoise(p * vec3(48.0, 150.0, 48.0) + vnoise(p * 80.0) * 1.4) * 2.0 - 1.0);
    float face = step(1.6, p.y);
    sk *= 1.0 - smoothstep(0.9, 1.0, ridge) * mix(0.14, 0.24, face);
    sk *= 1.0 + 0.3 * smoothstep(0.05, 0.3, p.z) * face;
    col = mix(col, sk, skin);
    rough = mix(rough, 0.46 + 0.22 * pore, skin);
    vec2 a = vec2(0.17, 1.47), b = vec2(-0.09, 1.16);
    vec2 pa = p.xy - a, ba = b - a;
    float t = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
    float d = length(pa - ba * t) + (vnoise(p * 55.0) - 0.5) * 0.01;
    float scar = (1.0 - smoothstep(0.004 + 0.004 * sin(t * 3.14), 0.009 + 0.004 * sin(t * 3.14), d)) * step(0.09, p.z);
    float stitch = (1.0 - smoothstep(0.002, 0.004, abs(fract(t * 11.0) - 0.5) * 0.05)) * step(d, 0.018) * step(0.09, p.z);
    col = mix(col, uScar, max(scar, stitch * 0.6) * skin);
  }
  col = mix(col, col * 0.25, smoothstep(0.35, 0.65, mB.y));

  float cloth = smoothstep(0.42, 0.58, mA.y);
  if (cloth > 0.0) {
    float fold = vnoise(p * vec3(22.0, 8.0, 22.0));
    vec3 c = uCloth * (0.6 + 0.75 * fold);
    float hem = 1.0 - smoothstep(0.018, 0.022, abs(p.y - uHemY - 0.028));
    float side = smoothstep(0.228, 0.236, abs(p.x)) * (1.0 - smoothstep(0.1, 0.125, abs(p.z)));
    float emblem = 0.0;
    vec2 e = vec2(p.z - 0.015, p.y - 0.73);
    if (abs(p.x) > 0.24) {
      float crown = step(abs(e.x), 0.05) * step(0.0, e.y) * step(e.y, 0.022 + 0.035 * abs(fract(e.x * 28.0) - 0.5) * 2.0);
      emblem = crown;
    }
    c = mix(c, uTrim * (0.8 + 0.3 * fold), max(hem, side));
    c = mix(c, vec3(0.62, 0.38, 0.08), emblem);
    col = mix(col, c, cloth);
    rough = mix(rough, 0.55, cloth);
  }
  return col;
}
`;

/* ───────────────────────── Accessories ───────────────────────── */
function accessories(kit: AccessoryKit) {
  const iron = kit.metal(kit.colors.uIron ?? '#34363b', 0.42);
  const gold = kit.metal(kit.colors.uGold ?? '#d9a441', 0.3);
  const goldDark = kit.metal('#7c5a1c', 0.45);
  const leather = kit.std('#1d0f08', 0.55);
  const black = kit.std('#050403', 0.3);
  const ivory = kit.std('#e8ddc0', 0.4);
  const eye = kit.glow(kit.colors.uEye ?? new THREE.Color('#ff7a1a'), 0.95);
  const lidMat = kit.std('#161110', 0.6);

  for (const s of [1, -1]) {
    const side = s > 0 ? 'L' : 'R';
    const mir = (v: V3): V3 => [s * v[0], v[1], v[2]];
    kit.attach('head', kit.sphere(0.0098, eye, [1.25, 0.7, 0.8]), [s * 0.041, 1.7285, 0.2245]);
    kit.attach('head', kit.sphere(0.0045, black, [1, 1, 0.6]), [s * 0.0405, 1.728, 0.2323]);
    kit.attach('head', kit.sphere(0.0012, kit.glow('#fff4e0', 1.2)), [s * 0.0385, 1.7305, 0.2352]);
    const lid = kit.mesh(new THREE.CapsuleGeometry(0.0065, 0.034, 3, 8), lidMat);
    lid.rotation.z = Math.PI / 2 + s * 0.22;
    kit.attach('head', lid, [s * 0.042, 1.7385, 0.2335]);
    kit.attach('head', kit.sphere(0.0072, black, [1.2, 0.75, 0.45]), [s * 0.022, 1.69, 0.2765]);
    kit.attach('head', kit.spike(0.0085, 0.029, ivory, [0, -1, 0.1]), [s * 0.034, 1.63, 0.264]);
    kit.attach('jaw', kit.spike(0.007, 0.02, ivory, [0, 1, 0.05]), [s * 0.024, 1.612, 0.258]);

    // iron bracers
    const a = mir(J.farmL);
    const b = mir(J.handL);
    const start = along(a, b, 0.5);
    const end = along(a, b, 0.93);
    const len = dist3(start, end);
    const axis = new THREE.Vector3(end[0] - start[0], end[1] - start[1], end[2] - start[2]).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis);
    const bracer = new THREE.Group();
    const shellMat = iron.clone();
    shellMat.side = THREE.DoubleSide;
    const tube = kit.mesh(new THREE.CylinderGeometry(0.097, 0.128, len, 30, 1, true), shellMat);
    bracer.add(tube);
    for (const [y, r] of [
      [-len / 2, 0.129],
      [len / 2, 0.098],
    ]) {
      const rim = kit.mesh(new THREE.TorusGeometry(r, 0.012, 8, 32), iron);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = y;
      bracer.add(rim);
    }
    for (let i = 0; i < 9; i++) {
      const ang = (i / 9) * Math.PI * 2;
      for (const [y, r] of [
        [-len * 0.24, 0.121],
        [len * 0.22, 0.107],
      ]) {
        const stud = kit.sphere(0.0165, gold, [1, 1, 1]);
        stud.position.set(Math.cos(ang + (y > 0 ? 0.35 : 0)) * r, y, Math.sin(ang + (y > 0 ? 0.35 : 0)) * r);
        bracer.add(stud);
      }
    }
    bracer.quaternion.copy(q);
    kit.attach(`farm${side}`, bracer, along(a, b, 0.715));

    // toe nails
    for (const t of [
      [0.212, 0.052, 0.21],
      [0.256, 0.05, 0.213],
      [0.299, 0.047, 0.188],
    ] as V3[])
      kit.attach(`foot${side}`, kit.sphere(0.014, black, [1, 0.6, 0.9]), mir(t));
  }
  // gold earring
  const ring = kit.mesh(new THREE.TorusGeometry(0.02, 0.0045, 8, 20), gold);
  ring.rotation.y = Math.PI / 2;
  kit.attach('head', ring, [0.158, 1.695, 0.042]);

  // mouth interior
  kit.attach('head', kit.sphere(0.048, kit.std('#2a0608', 0.8), [1, 0.34, 1.4]), [0, 1.632, 0.17]);
  kit.attach('jaw', kit.sphere(0.03, kit.std('#6e2b33', 0.6), [1, 0.32, 1.5]), [0, 1.63, 0.18]);

  // champion belt
  const strap = leather.clone();
  strap.side = THREE.DoubleSide;
  const belt = kit.mesh(new THREE.CylinderGeometry(1, 1.02, 0.092, 48, 1, true), strap);
  belt.scale.set(0.245, 1, 0.21);
  kit.attach('hips', belt, [0, 0.975, -0.004]);
  for (const y of [0.928, 1.022]) {
    const edge = kit.mesh(new THREE.TorusGeometry(1, 0.026, 8, 60), goldDark);
    edge.rotation.x = Math.PI / 2;
    edge.scale.set(0.247, 0.212, 0.3);
    kit.attach('hips', edge, [0, y, -0.004]);
  }
  const plate = kit.mesh(new THREE.CylinderGeometry(0.076, 0.076, 0.022, 36), gold);
  plate.rotation.x = Math.PI / 2;
  plate.scale.set(1.3, 1, 1);
  kit.attach('hips', plate, [0, 0.975, 0.21]);
  const rim = kit.mesh(new THREE.TorusGeometry(0.076, 0.008, 8, 40), goldDark);
  rim.scale.set(1.3, 1, 1);
  kit.attach('hips', rim, [0, 0.975, 0.222]);
  // emblem: a stylised gorilla face
  kit.attach('hips', kit.sphere(0.036, goldDark, [1, 1.1, 0.45]), [0, 0.972, 0.222]);
  kit.attach('hips', kit.sphere(0.022, gold, [1.3, 0.75, 0.55]), [0, 0.958, 0.235]);
  const brow = kit.mesh(new THREE.CapsuleGeometry(0.007, 0.036, 3, 8), gold);
  brow.rotation.z = Math.PI / 2;
  kit.attach('hips', brow, [0, 0.992, 0.238]);
  for (const s of [-1, 1]) {
    kit.attach('hips', kit.sphere(0.0055, black), [s * 0.012, 0.981, 0.24]);
    for (const ang of [0.75, 1.35]) {
      const x = Math.sin(ang * s) * 0.249;
      const z = Math.cos(ang * s) * 0.214 - 0.004;
      const disc = kit.mesh(new THREE.CylinderGeometry(0.031, 0.031, 0.014, 24), gold);
      disc.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(x, 0, z).normalize());
      kit.attach('hips', disc, [x, 0.975, z]);
    }
  }
  kit.ribbon({ bone: 'hips', at: [0, 0.92, 0.215], length: 0.24, width: 0.11, color: kit.colors.uTrim, trim: kit.colors.uGold });
  kit.ribbon({ bone: 'hips', at: [0.02, 0.93, -0.2], length: 0.3, width: 0.14, color: kit.colors.uCloth, trim: kit.colors.uTrim });
}

/* ───────────────────────── Stances & cinematics ───────────────────────── */
const stance: PoseDelta = {
  hips: [0, -0.11, 0],
  hipsR: [0.14, -0.3, 0],
  spine: [0.12, 0, 0],
  chest: [0.1, 0.05, 0],
  neck: [0, 0.05, 0],
  head: [-0.32, 0.2, 0],
  handL: [0.02, -0.42, 0.54],
  handR: [0.16, -0.44, 0.34],
  elbowL: [1, -0.3, -0.45],
  elbowR: [-1, -0.3, -0.45],
  footL: [0.4, 0, 0.27],
  footR: [-0.46, 0, -0.23],
  kneeL: [0.45, 0, 1],
  kneeR: [-0.65, 0, 1],
  footLR: [0, 0.18, 0],
  footRR: [0, -0.62, 0],
};

const crouch: PoseDelta = {
  hips: [0, -0.42, -0.04],
  hipsR: [0.18, -0.2, 0],
  spine: [0.34, 0, 0],
  chest: [0.15, 0, 0],
  head: [-0.55, 0.16, 0],
  handL: [-0.16, -0.28, 0.46],
  handR: [0.2, -0.3, 0.4],
  footL: [0.52, 0, 0.26],
  footR: [-0.56, 0, -0.2],
  kneeL: [0.8, 0, 1],
  kneeR: [-0.9, 0, 1],
};

const guard: PoseDelta = {
  hips: [0, -0.15, -0.06],
  chest: [0.05, 0.02, 0],
  head: [-0.14, 0.16, 0],
  handL: [-0.36, 0.1, 0.4],
  handR: [0.36, 0.08, 0.36],
  elbowL: [0.3, -1, 0.25],
  elbowR: [-0.3, -1, 0.25],
};

const slamDown: PoseDelta = {
  hips: [0, -0.38, 0.05],
  hipsR: [0.3, 0, 0],
  spine: [0.45, 0, 0],
  chest: [0.2, 0, 0],
  head: [-0.75, 0, 0],
  handL: [0.02, -1.0, 0.42],
  handR: [-0.02, -1.0, 0.42],
  footL: [0.5, 0, 0.15],
  footR: [-0.5, 0, -0.15],
  jaw: [0.6, 0, 0],
};

const chestA: PoseDelta = {
  hips: [0, -0.04, 0],
  hipsR: [0, 0, 0],
  spine: [-0.06, 0, 0],
  chest: [-0.2, 0.1, 0],
  head: [-0.18, -0.08, 0],
  handL: [-0.42, -0.14, 0.27],
  handR: [0.12, -0.26, 0.56],
  elbowL: [1, -0.3, -0.2],
  elbowR: [-1, -0.3, -0.2],
  footL: [0.42, 0, 0.08],
  footR: [-0.42, 0, -0.08],
  footRR: [0, -0.25, 0],
  jaw: [0.5, 0, 0],
};
const chestB: PoseDelta = { ...chestA, chest: [-0.2, -0.1, 0], head: [-0.18, 0.08, 0], handL: [-0.12, -0.26, 0.56], handR: [0.42, -0.14, 0.27] };

const roar: PoseDelta = {
  hips: [0, -0.02, 0.05],
  hipsR: [0, 0, 0],
  spine: [-0.06, 0, 0],
  chest: [-0.26, 0, 0],
  head: [-0.3, 0, 0],
  jaw: [1.35, 0, 0],
  handL: [0.66, -0.36, 0.32],
  handR: [-0.66, -0.36, 0.32],
  elbowL: [0.5, -0.6, -1],
  elbowR: [-0.5, -0.6, -1],
  footL: [0.46, 0, 0.1],
  footR: [-0.46, 0, -0.1],
  footRR: [0, -0.3, 0],
};

function beats(start: number, count: number, step = 7): Keyframe[] {
  return Array.from({ length: count }, (_, i) => ({ f: start + i * step, p: i % 2 ? chestB : chestA, e: 'in' as const }));
}

const intro: Keyframe[] = [
  { f: 0, p: {} },
  { f: 16, p: { handL: [0.1, 0.9, 0.3], handR: [-0.1, 0.9, 0.3], chest: [-0.3, 0, 0], hips: [0, 0, 0], head: [0, 0, 0], jaw: [0.8, 0, 0] }, e: 'out' },
  { f: 28, p: slamDown, e: 'in' },
  { f: 46, p: slamDown },
  ...beats(58, 9),
  { f: 134, p: roar, e: 'back' },
  { f: 162, p: roar },
  { f: 184, p: {}, e: 'inOut' },
];

const win: Keyframe[] = [
  { f: 0, p: {} },
  { f: 20, p: chestA, e: 'out' },
  ...beats(27, 12),
  { f: 130, p: roar, e: 'back' },
  { f: 190, p: roar },
  { f: 230, p: { ...roar, jaw: [0, 0, 0], chest: [-0.1, 0, 0], head: [-0.12, 0, 0], handL: [0.3, -0.85, 0.15], handR: [-0.3, -0.85, 0.15] }, e: 'inOut' },
  { f: 600, p: { ...roar, jaw: [0, 0, 0], chest: [-0.08, 0, 0], head: [-0.12, 0, 0], handL: [0.3, -0.85, 0.15], handR: [-0.3, -0.85, 0.15] } },
];

/* ───────────────────────── Moves ───────────────────────── */
const moves: MoveDef[] = [
  strike({
    id: 'jab', name: 'Knuckle Jab', notation: '1', input: { dir: 'n', btn: 'lp' }, level: 'high',
    startup: 12, active: 2, recovery: 16, damage: 9, adv: { block: 1, hit: 7 }, weight: 'light',
    reach: 1.18, height: [1.25, 1.78], limb: 'handL', follow: { lp: 'jab2', rp: 'silver' },
    wind: { handL: [0.1, -0.16, 0.36], chest: [0.1, 0.22, 0] },
    hit: { handL: [-0.3, 0.1, 1.08], chest: [0.14, -0.3, 0], hipsR: [0.14, -0.52, 0], hips: [0, -0.11, 0.12], head: [-0.3, 0.46, 0] },
  }),
  strike({
    id: 'jab2', name: 'Double Knuckle', notation: '1,1', level: 'high',
    startup: 14, active: 2, recovery: 18, damage: 10, adv: { block: -4, hit: 5 }, weight: 'medium',
    reach: 1.2, height: [1.25, 1.8], limb: 'handL',
    wind: { handL: [0.22, 0.12, 0.2], chest: [0.06, 0.3, 0] },
    hit: { handL: [-0.34, 0.2, 1.04], chest: [0.1, -0.36, 0], hips: [0, -0.1, 0.16], head: [-0.3, 0.45, 0] },
  }),
  strike({
    id: 'silver', name: 'Silver Cross', notation: '1,2', level: 'high',
    startup: 14, active: 3, recovery: 22, damage: 17, adv: { block: -6, hit: 6 }, weight: 'heavy', chKnockdown: true,
    reach: 1.28, height: [1.2, 1.8], limb: 'handR',
    wind: { handR: [0.1, 0.02, 0.05], chest: [0.1, -0.26, 0] },
    hit: { handR: [0.45, 0.04, 1.05], chest: [0.2, 0.56, 0], hipsR: [0.16, 0.16, 0], hips: [0, -0.13, 0.2], head: [-0.3, -0.45, 0], handL: [0.2, -0.3, 0.3], footRR: [0, -0.2, 0] },
  }),
  strike({
    id: 'hook', name: 'Iron Hook', notation: '2', input: { dir: 'n', btn: 'rp' }, level: 'high',
    startup: 14, active: 3, recovery: 21, damage: 17, adv: { block: -5, hit: 6 }, weight: 'heavy',
    reach: 1.14, height: [1.2, 1.82], limb: 'handR', follow: { rp: 'hook2' },
    wind: { handR: [-0.55, 0.02, 0.14], elbowR: [-1, 0, -0.5], chest: [0.1, -0.42, 0] },
    hit: { handR: [0.76, 0.14, 0.74], elbowR: [-1, 0.35, 0], chest: [0.15, 0.58, 0], hipsR: [0.15, 0.18, 0], hips: [0, -0.13, 0.14], head: [-0.26, -0.4, 0] },
  }),
  strike({
    id: 'hook2', name: 'Twin Hooks', notation: '2,2', level: 'mid',
    startup: 18, active: 3, recovery: 27, damage: 20, adv: { block: -12, hit: 0 }, weight: 'heavy', knockdown: true,
    reach: 1.14, height: [0.75, 1.6], limb: 'handL',
    wind: { handL: [0.62, -0.22, 0.2], elbowL: [1, -0.2, -0.3], chest: [0.16, 0.55, 0], hips: [0, -0.2, 0] },
    hit: { handL: [-0.8, -0.14, 0.72], elbowL: [1, 0.3, 0], chest: [0.2, -0.62, 0], hipsR: [0.14, -0.68, 0], hips: [0, -0.17, 0.14], head: [-0.3, 0.7, 0] },
  }),
  strike({
    id: 'stomp', name: 'Stomp Kick', notation: '3', input: { dir: 'n', btn: 'lk' }, level: 'mid',
    startup: 15, active: 3, recovery: 20, damage: 17, adv: { block: -7, hit: 6 }, weight: 'medium',
    reach: 1.14, height: [0.6, 1.25], limb: 'footL',
    wind: { footL: [0.36, 0.55, 0.24], kneeL: [0.35, 0.4, 1], hips: [0, -0.07, -0.05] },
    hit: { footL: [0.18, 0.88, 1.04], footLR: [-0.8, 0, 0], kneeL: [0.3, 1, 0.3], hips: [0, -0.04, 0.1], hipsR: [-0.22, -0.24, 0], spine: [-0.05, 0, 0], chest: [-0.1, 0, 0], handL: [0.42, -0.4, 0.2], handR: [-0.1, -0.18, 0.36], head: [-0.05, 0.2, 0] },
  }),
  strike({
    id: 'mule', name: 'Mule Kick', notation: '4', input: { dir: 'n', btn: 'rk' }, level: 'mid',
    startup: 18, active: 3, recovery: 24, damage: 22, adv: { block: -9, hit: 8 }, weight: 'heavy', chKnockdown: true,
    reach: 1.2, height: [0.75, 1.45], limb: 'footR',
    wind: { footR: [-0.44, 0.36, -0.38], hipsR: [0.1, 0.22, 0], footLR: [0, 0.6, 0], hips: [0, -0.07, 0] },
    hit: { footR: [0.0, 1.06, 1.0], kneeR: [-1, 0.45, 0.2], hipsR: [-0.18, 0.9, -0.32], spine: [0, -0.2, -0.12], chest: [0, -0.3, -0.1], head: [-0.12, -0.36, 0.22], handR: [-0.5, -0.5, -0.1], handL: [0.1, -0.1, 0.42], footLR: [0, 1.0, 0], hips: [0, -0.02, 0.1], footRR: [0.2, 0.9, 0] },
  }),
  strike({
    id: 'gut', name: 'Gut Hammer', notation: 'df+1', input: { dir: 'df', btn: 'lp' }, level: 'mid',
    startup: 14, active: 3, recovery: 19, damage: 14, adv: { block: -2, hit: 7 }, weight: 'medium',
    reach: 1.18, height: [0.7, 1.35], limb: 'handL',
    wind: { handL: [0.22, -0.42, 0.1], hips: [0, -0.26, 0], chest: [0.2, 0.3, 0] },
    hit: { handL: [-0.3, -0.5, 0.96], chest: [0.4, -0.32, 0], hips: [0, -0.3, 0.18], head: [-0.5, 0.36, 0], elbowL: [1, -0.4, 0] },
  }),
  strike({
    id: 'upper', name: 'Silverback Uppercut', notation: 'df+2', input: { dir: 'df', btn: 'rp' }, level: 'mid',
    startup: 16, active: 3, recovery: 25, damage: 21, adv: { block: -14, hit: 0 }, weight: 'heavy', launch: 0.15,
    reach: 1.14, height: [0.45, 1.95], limb: 'handR', advance: [8, 16, 0.3],
    wind: { hips: [0, -0.42, 0], hipsR: [0.32, -0.56, 0], chest: [0.36, -0.36, 0], handR: [0.02, -0.92, 0.3], head: [-0.58, 0.5, 0], jaw: [0.4, 0, 0] },
    hit: { hips: [0, 0, 0.22], hipsR: [-0.05, 0.22, 0], chest: [-0.26, 0.52, 0], handR: [0.4, 0.5, 0.72], elbowR: [-0.5, -1, 0], head: [-0.05, -0.34, 0], handL: [0.32, -0.42, 0.14], jaw: [1.2, 0, 0] },
    settle: { hips: [0, 0.06, 0.18], chest: [-0.36, 0.4, 0], handR: [0.36, 1.04, 0.24], elbowR: [-1, -0.3, 0], hipsR: [-0.1, 0.25, 0], head: [-0.25, -0.3, 0], handL: [0.3, -0.5, 0.12], jaw: [0.8, 0, 0] },
  }),
  strike({
    id: 'ground', name: 'Ground Knuckle', notation: 'd+1', input: { dir: 'd', btn: 'lp' }, level: 'low',
    startup: 18, active: 3, recovery: 22, damage: 13, adv: { block: -13, hit: 3 }, weight: 'medium',
    reach: 1.14, height: [0, 0.6], limb: 'handL', highCrush: [5, 34],
    wind: { hips: [0, -0.36, 0], spine: [0.42, 0, 0], handL: [0.1, -0.55, 0.2], head: [-0.55, 0.2, 0] },
    hit: { hips: [0, -0.48, 0.14], spine: [0.56, 0, 0], chest: [0.22, -0.36, 0], handL: [-0.24, -0.98, 0.72], head: [-0.65, 0.4, 0], handR: [0.1, -0.5, 0.3] },
  }),
  strike({
    id: 'crusher', name: 'Leg Crusher', notation: 'd+4', input: { dir: 'd', btn: 'rk' }, level: 'low',
    startup: 21, active: 4, recovery: 28, damage: 19, adv: { block: -16, hit: 0 }, weight: 'heavy', knockdown: true,
    reach: 1.22, height: [0, 0.48], limb: 'footR', highCrush: [6, 38], advance: [10, 21, 0.25],
    wind: { hips: [0, -0.32, 0], footR: [-0.66, 0.16, -0.1], hipsR: [0.1, -0.52, 0], spine: [0.3, 0, 0] },
    hit: { hips: [0, -0.44, 0.04], hipsR: [0.1, 0.82, 0], footR: [0.02, 0.06, 1.14], kneeR: [-0.5, 1, 0.2], footRR: [0, 0.6, 0], spine: [0.3, -0.32, 0], handR: [-0.52, -0.62, 0.1], handL: [0.0, -0.52, 0.5], head: [-0.34, -0.42, 0], footL: [0.2, 0, -0.1] },
  }),
  strike({
    id: 'shoulder', name: 'Charging Shoulder', notation: 'f+2', input: { dir: 'f', btn: 'rp' }, level: 'mid',
    startup: 22, active: 6, recovery: 26, damage: 22, adv: { block: -13, hit: 0 }, weight: 'heavy', knockdown: true, knockback: 0.14,
    reach: 0.95, height: [0.6, 1.7], limb: 'body', armor: [8, 23], advance: [10, 27, 1.6], fx: 'shoulder',
    wind: { hips: [0, -0.26, -0.12], spine: [0.32, 0, 0], hipsR: [0.16, -0.2, 0], head: [-0.45, 0.2, 0], jaw: [0.6, 0, 0] },
    hit: { hips: [0, -0.22, 0.26], hipsR: [0.46, -1.0, 0], spine: [0.16, -0.2, 0], chest: [0.1, -0.3, 0], head: [-0.45, 1.25, 0], handL: [-0.6, -0.46, 0.2], handR: [0.3, -0.46, 0.3], footL: [0.36, 0, 0.56], footR: [-0.36, 0, -0.38], jaw: [1, 0, 0] },
  }),
  strike({
    id: 'headbutt', name: 'Skull Crack', notation: 'f+1', input: { dir: 'f', btn: 'lp' }, level: 'high',
    startup: 14, active: 3, recovery: 22, damage: 18, adv: { block: -6, hit: 9 }, weight: 'heavy', chKnockdown: true,
    reach: 0.98, height: [1.2, 1.75], limb: 'head', advance: [6, 14, 0.45],
    wind: { head: [-0.75, 0.22, 0], neck: [-0.36, 0, 0], chest: [-0.32, 0, 0], spine: [-0.1, 0, 0], hips: [0, -0.08, -0.1], handL: [0.4, -0.55, 0.2], handR: [-0.4, -0.55, 0.2] },
    hit: { head: [0.34, 0.2, 0], neck: [0.32, 0, 0], chest: [0.46, 0, 0], spine: [0.32, 0, 0], hips: [0, -0.16, 0.38], footL: [0.36, 0, 0.56], handL: [0.6, -0.55, -0.22], handR: [-0.6, -0.55, -0.22], jaw: [0.7, 0, 0] },
  }),
  strike({
    id: 'hammer', name: 'Hammerfall', notation: 'b+2', input: { dir: 'b', btn: 'rp' }, level: 'mid',
    startup: 25, active: 3, recovery: 26, damage: 32, adv: { block: 2, hit: 0 }, weight: 'heavy', knockdown: true,
    reach: 1.2, height: [0.0, 2.0], limb: 'both', armor: [8, 24], advance: [14, 25, 0.5], fx: 'slam',
    wind: { handL: [-0.34, 1.06, 0.02], handR: [0.34, 1.06, 0.02], elbowL: [1, 0.2, 0.2], elbowR: [-1, 0.2, 0.2], chest: [-0.38, 0, 0], spine: [-0.22, 0, 0], hips: [0, 0.04, -0.06], hipsR: [0, -0.05, 0], head: [0.05, 0, 0], jaw: [1.1, 0, 0] },
    hit: { handL: [-0.3, -0.68, 0.78], handR: [0.3, -0.68, 0.78], chest: [0.56, 0, 0], spine: [0.42, 0, 0], hips: [0, -0.32, 0.16], hipsR: [0.22, -0.05, 0], head: [-0.65, 0, 0], jaw: [0.6, 0, 0], footL: [0.44, 0, 0.38] },
  }),
  strike({
    id: 'clap', name: 'Thunder Clap', notation: '1+2', input: { dir: 'n', btn: '12' }, level: 'mid',
    startup: 20, active: 3, recovery: 24, damage: 21, adv: { block: -6, hit: 6 }, weight: 'heavy', knockback: 0.14, homing: true,
    reach: 1.3, height: [0.9, 1.8], limb: 'both', advance: [10, 20, 0.35], fx: 'clap',
    wind: { handL: [0.78, 0.14, 0.32], handR: [-0.78, 0.14, 0.32], elbowL: [0.6, -0.4, -1], elbowR: [-0.6, -0.4, -1], chest: [-0.28, 0, 0], hipsR: [0, 0, 0], head: [-0.2, 0, 0], jaw: [0.9, 0, 0] },
    hit: { handL: [-0.46, 0.04, 0.88], handR: [0.46, 0.04, 0.88], elbowL: [1, -0.2, 0], elbowR: [-1, -0.2, 0], chest: [0.2, 0, 0], hips: [0, -0.12, 0.22], hipsR: [0.1, 0, 0], head: [-0.3, 0, 0], jaw: [0.4, 0, 0] },
  }),
  strike({
    id: 'backhand', name: 'Backhand Swing', notation: 'b+1', input: { dir: 'b', btn: 'lp' }, level: 'high',
    startup: 18, active: 4, recovery: 22, damage: 22, adv: { block: 1, hit: 8 }, weight: 'heavy', chKnockdown: true, homing: true,
    reach: 1.3, height: [1.2, 1.85], limb: 'handL',
    wind: { handL: [-0.56, 0.1, 0.24], chest: [0.1, 0.62, 0], hipsR: [0.1, 0.25, 0], head: [-0.3, -0.5, 0] },
    hit: { handL: [0.46, 0.16, 0.96], elbowL: [0.2, -1, 0], chest: [0.1, -0.46, 0], hipsR: [0.1, -0.62, 0], hips: [0, -0.11, 0.16], head: [-0.3, 0.6, 0] },
    settle: { handL: [0.92, 0.06, 0.34], chest: [0.1, -0.68, 0], hipsR: [0.1, -0.72, 0], head: [-0.3, 0.85, 0] },
  }),
  strike({
    id: 'stompj', name: 'Double Stomp', notation: 'f+4', input: { dir: 'f', btn: 'rk' }, level: 'mid',
    startup: 24, active: 5, recovery: 24, damage: 26, adv: { block: -8, hit: 0 }, weight: 'heavy', knockdown: true,
    reach: 1.05, height: [0.2, 1.6], limb: 'footL', advance: [11, 27, 1.35], lowCrush: [12, 29], fx: 'slam',
    wind: {}, hit: {},
    keys: [
      { f: 0, p: {} },
      { f: 10, p: { hips: [0, -0.38, 0], handL: [0.42, 0.1, -0.3], handR: [-0.42, 0.1, -0.3], spine: [0.35, 0, 0] }, e: 'out' },
      { f: 17, p: { root: [0, 0.55, 0], hips: [0, 0, 0], footL: [0.3, 0.36, 0.05], footR: [-0.3, 0.36, 0.05], handL: [0.1, 0.92, 0.1], handR: [-0.1, 0.92, 0.1], jaw: [1, 0, 0] }, e: 'out' },
      { f: 24, p: { root: [0, 0.26, 0.06], footL: [0.24, 0.32, 0.72], footR: [-0.24, 0.32, 0.72], hipsR: [-0.48, 0, 0], handL: [0.62, 0.1, -0.3], handR: [-0.62, 0.1, -0.3], head: [0.25, 0, 0], jaw: [0.8, 0, 0] }, e: 'in' },
      { f: 30, p: { hips: [0, -0.34, 0], footL: [0.42, 0, 0.36], footR: [-0.42, 0, 0.02], spine: [0.35, 0, 0], handL: [0.3, -0.85, 0.3], handR: [-0.3, -0.85, 0.3] }, e: 'out' },
      { f: 52, p: {}, e: 'inOut' },
    ],
  }),
  strike({
    id: 'airp', name: 'Falling Hammer', notation: 'jump 1/2', level: 'mid', air: true,
    startup: 11, active: 8, recovery: 14, damage: 19, adv: { block: 0, hit: 9 }, weight: 'heavy', knockdown: true,
    reach: 1.1, height: [0.0, 1.7], limb: 'both',
    wind: { handL: [-0.3, 1.0, 0.05], handR: [0.3, 1.0, 0.05], footL: [0.36, 0.4, 0.05], footR: [-0.36, 0.4, -0.15] },
    hit: { handL: [-0.22, -0.62, 0.72], handR: [0.22, -0.62, 0.72], chest: [0.42, 0, 0], footL: [0.38, 0.36, 0.1], footR: [-0.38, 0.32, -0.22] },
  }),
  strike({
    id: 'airk', name: 'Drop Stomp', notation: 'jump 3/4', level: 'mid', air: true,
    startup: 12, active: 10, recovery: 12, damage: 18, adv: { block: -3, hit: 8 }, weight: 'medium',
    reach: 1.12, height: [0.0, 1.1], limb: 'footL',
    wind: { footL: [0.3, 0.45, 0], footR: [-0.3, 0.45, 0] },
    hit: { footL: [0.26, 0.16, 0.66], footR: [-0.26, 0.16, 0.66], hipsR: [-0.36, 0, 0], handL: [0.5, 0.2, -0.1], handR: [-0.5, 0.2, -0.1] },
  }),
];

/* ───────────────────────── Throw & Rage Art ───────────────────────── */
const grab: PoseDelta = { handL: [-0.3, 0.0, 0.92], handR: [0.3, 0.0, 0.92], hips: [0, -0.2, 0.16], hipsR: [0.18, -0.05, 0], chest: [0.16, 0, 0], head: [-0.35, 0.02, 0], jaw: [0.6, 0, 0] };
const overhead: PoseDelta = { handL: [-0.18, 1.02, 0.14], handR: [0.18, 1.02, 0.14], elbowL: [1, 0, 0.2], elbowR: [-1, 0, 0.2], hips: [0, 0.0, 0], hipsR: [0, 0, 0], spine: [-0.1, 0, 0], chest: [-0.22, 0, 0], head: [-0.2, 0, 0], jaw: [1.3, 0, 0], footL: [0.46, 0, 0.1], footR: [-0.46, 0, -0.1] };
const slam: PoseDelta = { handL: [-0.28, -0.72, 0.8], handR: [0.28, -0.72, 0.8], chest: [0.6, 0, 0], spine: [0.42, 0, 0], hips: [0, -0.36, 0.18], head: [-0.6, 0, 0], footL: [0.46, 0, 0.3], footR: [-0.46, 0, -0.18], jaw: [1, 0, 0] };
const punchDown: PoseDelta = { ...slam, handR: [0.3, -0.98, 0.74], handL: [0.4, -0.3, 0.2], chest: [0.5, 0.4, 0] };
const raiseFist: PoseDelta = { ...slam, handR: [-0.2, 0.55, 0.15], handL: [0.3, -0.6, 0.4], chest: [0.15, -0.35, 0] };

const rageCam = [
  { f: 0, from: { p: [2.5, 0.65, 0.95] as V3, l: [0, 1.45, 0.15] as V3, fov: 42 }, to: { p: [1.7, 1.1, 0.55] as V3, l: [0, 1.6, 0.1] as V3, fov: 36 } },
  { f: 48, from: { p: [3.6, 1.3, 0.3] as V3, l: [0, 1.1, 0.9] as V3, fov: 44 }, to: { p: [3.0, 0.8, 1.8] as V3, l: [0, 1.4, 0.8] as V3, fov: 44 } },
  { f: 112, from: { p: [-2.2, 0.35, 2.7] as V3, l: [0, 1.8, 0.6] as V3, fov: 54 }, to: { p: [-2.8, 1.6, 2.2] as V3, l: [0, 2.0, 0.6] as V3, fov: 52 } },
  { f: 158, from: { p: [4.3, 2.3, 2.6] as V3, l: [0, 0.8, 0.9] as V3, fov: 46 }, to: { p: [3.0, 0.9, 2.4] as V3, l: [0, 0.6, 1.1] as V3, fov: 42 } },
];

export const MAGNUS: CharacterDef = {
  id: 'magnus',
  name: 'MAGNUS',
  title: 'The Iron Silverback',
  species: 'Mountain Gorilla',
  style: 'Pit Boxing · Primal Wrestling',
  bio: 'A retired champion of the Virunga volcano pits, woken by the Blood Moon. He fights so his troop will never have to. Slow to anger, impossible to stop.',
  winQuote: 'Strength is what you protect.',
  accent: '#4fb8ff',
  health: 184,
  walkF: 0.024,
  walkB: 0.019,
  radius: 0.42,
  height: 1.9,
  stats: { power: 10, speed: 5, defense: 8, range: 6 },
  voice: 'gorilla',
  bounce: 0.55,
  model: {
    joints: J,
    voxel: 0.0148,
    body: [...torso, ...arms, ...legs, ...head],
    jaw,
    tailBones: 0,
    furLength: 0.034,
    furDensity: 190,
    paint,
    uniforms: ['uPrimary', 'uSilver', 'uSkin', 'uScar', 'uCloth', 'uTrim'],
    params: { uHemY: HEM_Y, uWaistY: WAIST_Y },
    classify,
    accessories,
  },
  palettes: [
    {
      name: 'Iron',
      colors: { uPrimary: '#2c2930', uSilver: '#9aa2ac', uSkin: '#5a4a43', uScar: '#a9736b', uCloth: '#1d2330', uTrim: '#8d1b22', uIron: '#2e3036', uGold: '#d9a441', uEye: '#ff7a1a' },
    },
    {
      name: 'Ember',
      colors: { uPrimary: '#3a1c10', uSilver: '#c9a27a', uSkin: '#453029', uScar: '#d79a86', uCloth: '#0f2b2a', uTrim: '#c0852a', uIron: '#6b5a46', uGold: '#e8c872', uEye: '#53ffc0' },
    },
  ],
  stance,
  crouch,
  guard,
  intro,
  win,
  moves,
  throwName: 'Bone Crusher',
  throwScript: {
    total: 118,
    attacker: [
      { f: 0, p: {} },
      { f: 10, p: grab, e: 'in' },
      { f: 20, p: { ...grab, hips: [0, -0.34, 0.1] }, e: 'out' },
      { f: 36, p: overhead, e: 'back' },
      { f: 55, p: overhead },
      { f: 66, p: slam, e: 'in' },
      { f: 76, p: raiseFist, e: 'out' },
      { f: 86, p: punchDown, e: 'in' },
      { f: 98, p: punchDown },
      { f: 118, p: {}, e: 'inOut' },
    ],
    victim: [
      { f: 0, at: [0, 0, 1.0], pose: 'stagger' },
      { f: 10, at: [0, 0, 0.95], pose: 'held' },
      { f: 20, at: [0, 0.1, 0.85], pose: 'held' },
      { f: 36, at: [0, 1.62, 0.3], yaw: Math.PI / 2, pose: 'lifted' },
      { f: 55, at: [0, 1.66, 0.25], yaw: Math.PI / 2, pose: 'lifted' },
      { f: 66, at: [0, 0, 1.15], pose: 'lie', e: 'in' },
      { f: 118, at: [0, 0, 1.15], pose: 'lie' },
    ],
    hits: [
      { f: 66, dmg: 30, limb: 'both', big: true, slam: true },
      { f: 86, dmg: 11, limb: 'handR', big: true },
    ],
    release: [0.015, 0],
    roars: [38],
  },
  rageName: 'Mountain Breaker',
  rageMove: strike({
    id: 'rage', name: 'Mountain Breaker', notation: 'df+1+2', level: 'mid',
    startup: 22, active: 6, recovery: 40, damage: 0, adv: { block: -18, hit: 0 }, weight: 'heavy',
    reach: 1.1, height: [0.4, 2], limb: 'body', armor: [1, 27], advance: [10, 27, 1.9], fx: 'shoulder',
    wind: { ...chestA, hips: [0, -0.2, -0.1], jaw: [1.3, 0, 0] },
    hit: { hips: [0, -0.24, 0.26], hipsR: [0.45, -0.7, 0], head: [-0.45, 0.8, 0], handL: [-0.55, -0.35, 0.45], handR: [0.35, -0.2, 0.75], footL: [0.36, 0, 0.56], footR: [-0.36, 0, -0.38], jaw: [1.2, 0, 0] },
  }),
  rageScript: {
    total: 222,
    attacker: [
      { f: 0, p: chestA },
      ...beats(6, 6, 6),
      { f: 46, p: roar, e: 'back' },
      { f: 56, p: { hips: [0, -0.3, 0.1], hipsR: [0.45, -0.8, 0], head: [-0.45, 0.9, 0], handL: [-0.6, -0.45, 0.2], handR: [0.3, -0.45, 0.3], jaw: [1, 0, 0] }, e: 'in' },
      { f: 68, p: grab, e: 'out' },
      { f: 86, p: overhead, e: 'back' },
      { f: 104, p: { ...overhead, hips: [0, -0.35, 0] } },
      { f: 114, p: { ...overhead, handL: [-0.2, 0.9, 0.5], handR: [0.2, 0.9, 0.5], hips: [0, 0.05, 0.05] }, e: 'in' },
      { f: 128, p: { hips: [0, -0.46, 0], spine: [0.4, 0, 0], handL: [0.3, -0.7, -0.2], handR: [-0.3, -0.7, -0.2], head: [-0.7, 0, 0] }, e: 'inOut' },
      { f: 146, p: { root: [0, 1.45, 0.35], handL: [-0.28, 1.05, 0.0], handR: [0.28, 1.05, 0.0], chest: [-0.4, 0, 0], footL: [0.4, 0.45, -0.1], footR: [-0.4, 0.4, 0.1], jaw: [1.35, 0, 0], elbowL: [1, 0.2, 0], elbowR: [-1, 0.2, 0] }, e: 'out' },
      { f: 162, p: { ...slam, root: [0, 0, 0.7] }, e: 'in' },
      { f: 190, p: { ...slam, root: [0, 0, 0.7], jaw: [0.2, 0, 0] } },
      { f: 206, p: { ...roar, root: [0, 0, 0.5] }, e: 'inOut' },
      { f: 222, p: {}, e: 'inOut' },
    ],
    victim: [
      { f: 0, at: [0, 0, 1.15], pose: 'stagger' },
      { f: 46, at: [0, 0, 1.15], pose: 'stagger' },
      { f: 56, at: [0, 0.25, 1.05], pose: 'gut', e: 'snap' },
      { f: 68, at: [0, 0, 0.95], pose: 'held' },
      { f: 86, at: [0, 1.62, 0.3], yaw: Math.PI / 2, pose: 'lifted' },
      { f: 104, at: [0, 1.5, 0.28], yaw: Math.PI / 2, pose: 'lifted' },
      { f: 122, at: [0, 2.7, 1.0], yaw: 0, pose: 'air', e: 'out' },
      { f: 146, at: [0, 1.9, 1.35], pose: 'air' },
      { f: 162, at: [0, 0, 1.55], pose: 'lie', e: 'in' },
      { f: 222, at: [0, 0, 1.6], pose: 'lie' },
    ],
    hits: [
      { f: 56, dmg: 12, limb: 'body', big: true },
      { f: 162, dmg: 48, limb: 'both', big: true, slam: true },
    ],
    camera: rageCam,
    release: [0.012, 0],
    roars: [30, 140],
  },
  ai: {
    aggression: 0.55,
    sidestep: 0.08,
    throwRate: 0.2,
    lowRate: 0.16,
    pressure: [['n+lp', 'n+rp'], ['n+lp', 'n+lp'], ['n+rp', 'n+rp'], ['df+lp'], ['f+rp'], ['b+rp'], ['n+12'], ['b+lp'], ['f+lp'], ['n+rk'], ['n+lk']],
    pokes: ['n+lp', 'df+lp', 'n+lk', 'd+lp', 'n+rp', 'n+rk'],
    punishFast: 'n+lp',
    punishBig: 'df+rp',
    juggle: ['n+lp', 'n+lp', 'n+lp', 'n+rp', 'f+rp'],
  },
};
