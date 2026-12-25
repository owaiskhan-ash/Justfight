import * as THREE from 'three';
import { both, carve, cone, ell, type Prim } from '../../model/sdf';
import type { AccessoryKit } from '../../model/kit';
import type { ModelSpec, V3 } from '../../types';
import { along } from '../common';
import { renPaint, woven } from './materials';
import { buildKatana } from './weapon';

const J: Record<string, V3> = {
  hips: [0, 0.995, 0], spine: [0, 1.135, 0], chest: [0, 1.335, 0],
  neck: [0, 1.56, 0], head: [0, 1.68, 0.008], jaw: [0, 1.705, 0.025],
  clavL: [0.065, 1.5, 0], uarmL: [0.224, 1.486, 0],
  farmL: [0.414, 1.255, -0.022], handL: [0.6, 1.025, 0],
  thighL: [0.11, 0.96, 0], shinL: [0.145, 0.535, 0.018], footL: [0.16, 0.105, -0.025],
};

const body: Prim[] = [
  ell('hips', 'trouser', [0, 0.975, 0], [0.155, 0.12, 0.113], 0.028),
  cone('spine', 'tunic', [0, 1.04, 0], [0, 1.31, 0], 0.118, 0.133, 0.04),
  ell('chest', 'tunic', [0, 1.375, -0.006], [0.178, 0.161, 0.111], 0.035),
  cone('neck', 'skin', [0, 1.49, 0], [0, 1.66, 0.012], 0.054, 0.052, 0.024),
  ...both([
    cone('chest', 'tunic', [0.02, 1.535, -0.01], [0.197, 1.48, -0.012], 0.055, 0.063, 0.03),
    ell('uarmL', 'tunic', [0.237, 1.474, -0.005], [0.072, 0.08, 0.07], 0.028),
    cone('uarmL', 'skin', J.uarmL, J.farmL, 0.052, 0.039, 0.022),
    ell('uarmL', 'skin', along(J.uarmL, J.farmL, 0.43), [0.05, 0.084, 0.049], 0.02, [0, 0, 0.7]),
    cone('farmL', 'skin', J.farmL, J.handL, 0.046, 0.031, 0.018),
    ell('farmL', 'wrap', along(J.farmL, J.handL, 0.66), [0.039, 0.085, 0.039], 0.01, [0, 0, 0.68]),
    ell('handL', 'skin', [0.626, 0.979, 0], [0.037, 0.054, 0.035], 0.014, [0, 0, 0.45]),
    ...[0, 1, 2, 3].map((i) => ell('handL', 'skin', [0.654, 0.945, -0.03 + i * 0.019], [0.018, 0.024, 0.011], 0.007)),
    cone('handL', 'skin', [0.605, 0.999, 0.032], [0.626, 0.965, 0.041], 0.016, 0.013, 0.01),
    cone('thighL', 'trouser', J.thighL, J.shinL, 0.078, 0.057, 0.025),
    cone('shinL', 'trouser', J.shinL, J.footL, 0.056, 0.032, 0.02),
    cone('shinL', 'wrap', [0.153, 0.245, 0], J.footL, 0.045, 0.037, 0.016),
    cone('footL', 'tabi', [0.16, 0.085, -0.035], [0.165, 0.047, 0.089], 0.043, 0.044, 0.016),
    ell('footL', 'tabi', [0.145, 0.043, 0.126], [0.026, 0.025, 0.044], 0.011),
    ell('footL', 'tabi', [0.182, 0.043, 0.113], [0.025, 0.024, 0.04], 0.008),
  ]),
  // Human cranium, facial planes and orbital cavities are sculpted independently of hair.
  ell('head', 'skin', [0, 1.775, -0.002], [0.087, 0.109, 0.084], 0.024),
  ell('head', 'skin', [0, 1.713, 0.023], [0.066, 0.067, 0.063], 0.026),
  ...both([
    ell('head', 'skin', [0.048, 1.733, 0.045], [0.023, 0.031, 0.029], 0.021),
    cone('head', 'skin', [0.012, 1.788, 0.077], [0.066, 1.782, 0.057], 0.016, 0.012, 0.012),
    ell('head', 'skin', [0.085, 1.735, -0.002], [0.017, 0.029, 0.019], 0.012),
    carve(ell('head', 'skin', [0.036, 1.768, 0.083], [0.021, 0.0105, 0.017], 0.008)),
  ]),
  cone('head', 'skin', [0, 1.785, 0.077], [0, 1.737, 0.102], 0.011, 0.014, 0.012),
  ell('head', 'skin', [0, 1.737, 0.104], [0.013, 0.011, 0.014], 0.01),
  ell('head', 'skin', [0, 1.706, 0.076], [0.035, 0.018, 0.022], 0.012),
];

const jaw: Prim[] = [
  ell('jaw', 'skin', [0, 1.674, 0.027], [0.056, 0.036, 0.057], 0.022),
  ell('jaw', 'skin', [0, 1.654, 0.05], [0.029, 0.018, 0.022], 0.017),
];

function tube(kit: AccessoryKit, bone: string, points: V3[], r: number, material: THREE.Material) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const mesh = kit.mesh(new THREE.TubeGeometry(curve, 18, r, 6, false), material);
  mesh.position.copy(kit.rig.bind[bone]).negate();
  mesh.castShadow = true;
  kit.rig.bones[bone].add(mesh);
  return mesh;
}

function hakama(kit: AccessoryKit, s: number, material: THREE.Material) {
  const radial = 40;
  const rows = 18;
  const pos: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  for (let j = 0; j <= rows; j++) {
    const t = j / rows;
    const y = 0.24 + t * 0.78;
    const cx = s * (0.16 - t * 0.052);
    const width = 0.103 + Math.sin(t * Math.PI) * 0.044 + t * 0.012;
    for (let i = 0; i <= radial; i++) {
      const a = (i / radial) * Math.PI * 2;
      const pleat = 1 + Math.cos(a * 10 + s * 0.4) * (0.055 + (1 - t) * 0.018);
      pos.push(cx + Math.cos(a) * width * pleat, y, Math.sin(a) * width * 0.84 * pleat);
      uv.push(i / radial, t * 2.5);
      if (j < rows && i < radial) {
        const k = j * (radial + 1) + i;
        index.push(k, k + radial + 1, k + 1, k + 1, k + radial + 1, k + radial + 2);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  const side = s > 0 ? 'L' : 'R';
  kit.skinned(geo, material, (p) => {
    const thigh = THREE.MathUtils.smoothstep(p.y, 0.45, 0.69);
    const hip = THREE.MathUtils.smoothstep(p.y, 0.92, 1.03);
    return [[`thigh${side}`, thigh * (1 - hip)], [`shin${side}`, (1 - thigh) * (1 - hip)], ['hips', hip]];
  });
}

function accessories(kit: AccessoryKit) {
  const c = kit.colors;
  const hair = kit.std(c.uHair, 0.37);
  const ivory = woven(c.uIvory);
  const cloth = woven(c.uCloth, 0.85, c.uGold);
  const red = woven(c.uSash, 0.74);
  const gold = kit.metal(c.uGold);
  const dark = kit.std('#21171b', 0.62);
  const skin = kit.std(c.uSkin, 0.55);

  // Swept-back scalp with a higher front hairline and a lower nape.
  const cap = new THREE.SphereGeometry(1, 40, 24);
  const cp = cap.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < cp.count; i++) {
    const x = cp.getX(i), y = cp.getY(i), z = cp.getZ(i);
    const theta = Math.acos(THREE.MathUtils.clamp(y, -1, 1));
    const phi = Math.atan2(z, x);
    const front = Math.max(0, Math.sin(phi));
    const limit = 1.97 - front * 0.63;
    const a = theta / Math.PI * limit;
    cp.setXYZ(i, Math.cos(phi) * Math.sin(a) * 0.091, 1.785 + Math.cos(a) * 0.111, Math.sin(phi) * Math.sin(a) * 0.088 - 0.01);
  }
  cap.computeVertexNormals();
  const scalp = kit.mesh(cap, hair);
  scalp.position.copy(kit.rig.bind.head).negate();
  kit.rig.bones.head.add(scalp);
  kit.attach('head', kit.sphere(0.037, hair, [0.92, 1.3, 0.85]), [0, 1.908, -0.055]);
  const tie = kit.mesh(new THREE.TorusGeometry(0.026, 0.005, 7, 24), red);
  tie.rotation.x = Math.PI / 2;
  kit.attach('head', tie, [0, 1.898, -0.057]);
  for (let i = 0; i < 9; i++) {
    const x = (i - 4) * 0.015;
    tube(kit, 'head', [[x, 1.825 - Math.abs(x) * 0.18, 0.062], [x * 0.8, 1.881, 0.008], [x * 0.35, 1.897, -0.047]], 0.0012, kit.std('#252833', 0.4));
  }

  // Tailored over-vest: a continuous cloth surface, not a hard threshold painted onto skin.
  const vestPos: number[] = [], vestUV: number[] = [], vestIdx: number[] = [];
  const cols = 32, rows = 14;
  const widthAt = (t: number) => 0.149 + Math.sin(t * Math.PI * 0.82) * 0.04;
  for (let j = 0; j <= rows; j++) {
    const t = j / rows;
    const y = 1.07 + t * 0.459;
    const rx = widthAt(t), rz = 0.119 + Math.sin(t * Math.PI) * 0.012;
    for (let i = 0; i <= cols; i++) {
      const a = 0.54 + (i / cols) * (Math.PI * 2 - 1.08);
      const fold = Math.sin(a * 7 + t * 0.8) * 0.0025;
      vestPos.push(Math.sin(a) * (rx + fold), y, Math.cos(a) * (rz + fold));
      vestUV.push(i / cols * 2.3, t);
      if (j < rows && i < cols) {
        const k = j * (cols + 1) + i;
        vestIdx.push(k, k + 1, k + cols + 1, k + 1, k + cols + 2, k + cols + 1);
      }
    }
  }
  const vestGeo = new THREE.BufferGeometry();
  vestGeo.setAttribute('position', new THREE.Float32BufferAttribute(vestPos, 3));
  vestGeo.setAttribute('uv', new THREE.Float32BufferAttribute(vestUV, 2));
  vestGeo.setIndex(vestIdx);
  vestGeo.computeVertexNormals();
  const torsoWeights = (p: THREE.Vector3): [string, number][] => {
    const w = THREE.MathUtils.smoothstep(p.y, 1.15, 1.38);
    return [['spine', 1 - w], ['chest', w]];
  };
  kit.skinned(vestGeo, cloth, torsoWeights);
  for (const s of [-1, 1]) {
    const piping: THREE.Vector3[] = [];
    for (let i = 0; i <= 20; i++) {
      const t = i / 20;
      piping.push(new THREE.Vector3(s * Math.sin(0.54) * widthAt(t), 1.07 + t * 0.459, Math.cos(0.54) * (0.119 + Math.sin(t * Math.PI) * 0.012) + 0.001));
    }
    kit.skinned(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(piping), 24, 0.0022, 5, false), kit.std(c.uGold.clone().multiplyScalar(0.7), 0.7), torsoWeights);
    const strapGeo = new THREE.PlaneGeometry(0.075, 0.237, 4, 10);
    const p = strapGeo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const z = p.getY(i);
      p.setXYZ(i, s * 0.128 + p.getX(i), 1.529 + Math.sin((z / 0.237 + 0.5) * Math.PI) * 0.026, z);
    }
    strapGeo.computeVertexNormals();
    kit.skinned(strapGeo, cloth, () => [['chest', 1]]);
  }

  for (const s of [-1, 1]) {
    const side = s > 0 ? 'L' : 'R';
    const mirror = (v: V3): V3 => [v[0] * s, v[1], v[2]];
    // Human eyes: ivory sclera, brown iris, black pupil, small physically bright catchlight.
    kit.attach('head', kit.sphere(0.0118, kit.std('#bcb7ab', 0.35), [1.24, 0.43, 0.73]), [s * 0.036, 1.767, 0.078]);
    kit.attach('head', kit.sphere(0.0045, kit.std('#4f321b', 0.3), [1, 0.83, 0.4]), [s * 0.035, 1.767, 0.0865]);
    kit.attach('head', kit.sphere(0.0023, dark, [1, 0.9, 0.4]), [s * 0.0347, 1.767, 0.088]);
    kit.attach('head', kit.sphere(0.0008, kit.glow('#e4f6ff', 0.8)), [s * 0.033, 1.769, 0.089]);
    tube(kit, 'head', [[s * 0.018, 1.77, 0.085], [s * 0.036, 1.772, 0.085], [s * 0.052, 1.769, 0.076]], 0.0028, skin);
    tube(kit, 'head', [[s * 0.017, 1.781, 0.085], [s * 0.037, 1.786, 0.083], [s * 0.06, 1.789, 0.067]], 0.0043, hair);
    kit.attach('head', kit.sphere(0.0048, kit.std(c.uSkin.clone().multiplyScalar(0.7), 0.7), [0.8, 2.7, 1]), [s * 0.094, 1.735, 0.007]);
    kit.attach('head', kit.sphere(0.0023, dark, [1.5, 0.7, 0.8]), [s * 0.009, 1.73, 0.117]);

    // Short, loose sleeves with an open dark cuff.
    const a = mirror(J.uarmL), b = mirror(J.farmL);
    const length = new THREE.Vector3(...a).distanceTo(new THREE.Vector3(...b)) * 0.75;
    const sleeveGeo = new THREE.CylinderGeometry(0.075, 0.093, length, 16, 6, true);
    const sp = sleeveGeo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < sp.count; i++) {
      const h = sp.getY(i) / length + 0.5;
      sp.setZ(i, sp.getZ(i) * 0.92);
      sp.setY(i, sp.getY(i) + Math.sin(Math.atan2(sp.getZ(i), sp.getX(i)) * 3) * 0.007 * (1 - h));
    }
    sleeveGeo.computeVertexNormals();
    const sleeve = kit.mesh(sleeveGeo, ivory);
    sleeve.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...a).sub(new THREE.Vector3(...b)).normalize());
    kit.attach(`uarm${side}`, sleeve, along(a, b, 0.36));
    kit.band(`uarm${side}`, a, b, 0.73, 0.094, 0.004, kit.std(c.uCloth, 0.85));
    kit.band(`farm${side}`, mirror(J.farmL), mirror(J.handL), 0.37, 0.046, 0.005, kit.std(c.uSash, 0.8));
    hakama(kit, s, cloth);

    // Woven waraji sole with crossing straps above split-toe tabi.
    const sole = kit.sphere(0.07, kit.std('#856238', 0.92), [0.72, 0.15, 1.58]);
    kit.attach(`foot${side}`, sole, [s * 0.163, 0.018, 0.045]);
    for (let k = 0; k < 10; k++) {
      tube(kit, `foot${side}`, [[s * 0.122, 0.019, -0.035 + k * 0.018], [s * 0.163, 0.013, -0.035 + k * 0.018], [s * 0.204, 0.019, -0.035 + k * 0.018]], 0.0022, kit.std('#be9b62', 0.85));
    }
    tube(kit, `foot${side}`, [[s * 0.117, 0.03, -0.005], [s * 0.163, 0.086, 0.046], [s * 0.174, 0.055, 0.122]], 0.006, red);
    tube(kit, `foot${side}`, [[s * 0.204, 0.03, -0.005], [s * 0.163, 0.086, 0.046]], 0.006, red);
  }
  tube(kit, 'head', [[-0.022, 1.693, 0.092], [0, 1.695, 0.101], [0.022, 1.693, 0.092]], 0.0014, kit.std('#71483c', 0.75));

  // Left-over-right wrap collars, weighted through chest/spine rather than rigidly floating.
  for (const s of [-1, 1]) {
    const geo = new THREE.PlaneGeometry(0.035, 0.43, 1, 12);
    const p = geo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const t = (p.getY(i) + 0.215) / 0.43;
      p.setXYZ(i, p.getX(i) + s * (0.11 - t * 0.17), 1.09 + t * 0.43, 0.134 + Math.sin(t * Math.PI) * 0.014 + (s > 0 ? 0.003 : 0));
    }
    geo.computeVertexNormals();
    kit.skinned(geo, ivory, (v) => {
      const w = THREE.MathUtils.smoothstep(v.y, 1.15, 1.4);
      return [['spine', 1 - w], ['chest', w]];
    });
  }
  const obi = kit.mesh(new THREE.CylinderGeometry(0.159, 0.16, 0.102, 32, 2, true), red);
  obi.scale.z = 0.86;
  kit.attach('hips', obi, [0, 1.035, 0]);
  const rope = kit.mesh(new THREE.TorusGeometry(0.162, 0.004, 6, 40), gold);
  rope.rotation.x = Math.PI / 2;
  rope.scale.y = 0.86;
  kit.attach('hips', rope, [0, 1.04, 0]);
  kit.attach('hips', kit.sphere(0.026, red, [1.35, 0.65, 0.7]), [-0.045, 1.035, 0.13]);
  kit.ribbon({ bone: 'hips', at: [-0.052, 1.018, 0.135], length: 0.44, width: 0.062, color: c.uSash, trim: c.uGold });
  kit.ribbon({ bone: 'hips', at: [-0.008, 1.018, 0.135], length: 0.32, width: 0.052, color: c.uSash, trim: c.uGold });
  kit.ribbon({ bone: 'hips', at: [0.1, 1.035, -0.09], length: 0.36, width: 0.075, color: c.uCloth, trim: c.uGold });
  const crest = kit.mesh(new THREE.TorusGeometry(0.021, 0.0024, 5, 24), gold);
  kit.attach('chest', crest, [0.116, 1.409, 0.108]);
  kit.attach('chest', kit.sphere(0.01, gold, [1, 1, 0.25]), [0.116, 1.409, 0.109]);
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    const ray = kit.mesh(new THREE.BoxGeometry(0.006, 0.0016, 0.001), gold);
    ray.rotation.z = a;
    kit.attach('chest', ray, [0.116 + Math.cos(a) * 0.027, 1.409 + Math.sin(a) * 0.027, 0.109]);
  }
  buildKatana(kit);
}

export const REN_MODEL: ModelSpec = {
  // Human jaw weights blend into a continuous facial surface instead of leaving a muzzle seam.
  joints: J, voxel: 0.0098, body: [...body, ...jaw],
  jaw: [ell('jaw', 'skin', [0, 1.687, 0.052], [0.016, 0.004, 0.011], 0.006)],
  tailBones: 0, furLength: 0, furDensity: 0,
  jawScale: 0.2,
  weaponGrip: { right: [-0.028, -0.05, 0.008], left: [0.028, -0.05, 0.008], spacing: 0.135 },
  paint: renPaint, uniforms: ['uSkin', 'uIvory', 'uCloth', 'uWrap', 'uHair'], params: {},
  classify: ({ p, tags }) => {
    const [x, y, z] = p;
    const tunic = tags.tunic ?? 0;
    const under = tags.trouser ?? 0;
    const opening = y > 1.455 && z > 0.05 && Math.abs(x) < (y - 1.44) * 0.43;
    return {
      belly: 0, cloth: opening ? 0 : tunic, skin: (tags.skin ?? 0) + (opening ? tunic : 0),
      wrap: tags.wrap ?? 0, accent: under, dark: tags.tabi ?? 0, stripe: 0, fur: 0,
    };
  },
  accessories,
};