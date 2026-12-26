import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { AccessoryKit } from '../../model/kit';
import type { V3 } from '../../types';
import { woven } from './materials';
import { line, panel, profile, step, tau, type Surface } from './tailor';

const { cos, sin, PI, abs, pow } = Math;
const ink = '#111720';
type Weights = (p: THREE.Vector3) => [string, number][];

// Height, half-width, sternum, back. The gi opens at its *edge* rather
// than cutting an aperture into a closed body or painting on the skin.
const jacket = [
  [1.01, 0.149, 0.126, -0.113],
  [1.105, 0.151, 0.13, -0.119],
  [1.15, 0.176, 0.149, -0.12],
  [1.26, 0.184, 0.155, -0.123],
  [1.34, 0.217, 0.171, -0.13],
  [1.404, 0.234, 0.177, -0.137],
  [1.455, 0.238, 0.155, -0.136],
  [1.499, 0.229, 0.131, -0.126],
  [1.532, 0.232, 0.107, -0.107],
  [1.563, 0.206, 0.097, -0.092],
  [1.587, 0.134, 0.085, -0.079],
  [1.601, 0.09, 0.079, -0.066],
];

function opening(y: number) {
  return Math.min(0.078, (y - 1.353) * 0.43);
}

function cut(a: number, y: number, layer = 0): V3 {
  const radius = profile(jacket, y, 1),
    front = profile(jacket, y, 2),
    back = profile(jacket, y, 3);
  const x = sin(a),
    z = cos(a);
  const lower = 1 - step(y, 1.12, 1.39);
  const pull = a * 11 + (y - 1.09) * 14 + 1.2 * sin(a * 4 - y * 4);
  const creases = 0.65 * sin(pull) + 0.25 * sin(2 * pull + 0.45) + 0.15 * sin(a * 26 - y * 18);
  const wrinkles = sin(57 * y + 7 * abs(x) + sin(a * 5)) * 0.65 + 0.35 * sin(y * 92 + 13 * abs(x));
  const slack = 0.003 + lower * 0.007;
  const fold =
    layer + (creases * slack + 0.006 * wrinkles * abs(x)) * step(y, 1.06, 1.14) * (1 - step(y, 1.5, 1.595));
  return [
    x * (radius + fold),
    y,
    (front + back) * 0.5 + Math.sign(z) * pow(abs(z), 0.73) * ((front - back) * 0.5 + fold),
  ];
}

function frontAt(x: number, y: number, layer: number): V3 {
  const a = Math.asin(THREE.MathUtils.clamp(x / profile(jacket, y, 1), -0.995, 0.995));
  const p = cut(a, y);
  p[2] += layer;
  return p;
}

const jacketWeights: Weights = (p) => {
  const hips = 1 - step(p.y, 1.105, 1.225);
  const chest = step(p.y, 1.205, 1.325);
  return [
    ['hips', hips],
    ['spine', 1 - hips - chest],
    ['chest', chest],
  ];
};

function gi(kit: AccessoryKit) {
  const { uCloth, uIvory, uGold } = kit.colors;
  const cotton = woven(uCloth, 0.94, uGold.clone().multiplyScalar(0.3));
  const lapel = woven(uCloth.clone().multiplyScalar(0.58), 0.79);
  const light = woven(uIvory);
  const seam = woven(uCloth.clone().multiplyScalar(1.38));
  const metal = kit.metal(uGold, 0.44);
  const shape: Surface = (u, v) => {
    const y = 1.031 + v * 0.57;
    const gap = Math.asin(Math.max(0, opening(y)) / profile(jacket, y, 1));
    const a = gap + u * (tau - 2 * gap);
    return cut(a, y);
  };
  kit.skinned(panel(108, 64, shape), cotton, jacketWeights);
  // Facing behind the open V, closing the seam down to the obi.
  kit.skinned(
    panel(14, 14, (u, v) => frontAt((u - 0.5) * 0.11, 1.21 + 0.148 * v, -0.002)),
    lapel,
    jacketWeights,
  );
  // Fold the back of the collar in towards the nape; the inner binding is visible from above.
  kit.skinned(
    panel(64, 8, (u, v) => {
      const [x, y, z] = shape(u, 1);
      return [x * (1 - 0.27 * v), y + 0.002 * sin(v * PI) - v * v * 0.022, z * (1 - 0.32 * v)];
    }),
    lapel,
    jacketWeights,
  );

  for (const s of [-1, 1]) {
    // Right under left. All the layers sample the very same folds and weight function.
    const collar = (u: number, v: number, bias = 0): V3 => {
      const y0 = s === 1 ? 1.055 : 1.29;
      const y = y0 + v * (1.601 - y0);
      const w = 1 - step(y, 1.51, 1.601) * 0.87;
      let x = s * (opening(y) + (0.066 * u - 0.012) * w);
      if (s < 0) x = Math.min(x, opening(y) + 0.048 - 0.005 * u);
      const lift = (s === 1 ? 0.011 : 0.004) + 0.003 * sin(u * PI) + 0.0007 * sin(PI * u * 10);
      const at = frontAt(x, y, (bias + lift) * (1 - step(y, 1.56, 1.595) * 0.97));
      at[2] -= step(y, 1.583, 1.601) * 0.009;
      return at;
    };
    const edgeStart = s === 1 ? 0.545 : 0;
    kit.skinned(
      panel(20, 72, (u, v) => collar(0.22 + 0.78 * u, v), false, s < 0),
      lapel,
      jacketWeights,
    );
    kit.skinned(
      panel(6, 44, (u, v) => collar(0.22 * u, edgeStart + (1 - edgeStart) * v), false, s < 0),
      light,
      jacketWeights,
    );
    for (const [a, r, m] of [
      [0.23, 0.0025, seam],
      [0.86, 0.001, metal],
      [1, 0.002, seam],
    ] as const) {
      kit.skinned(
        line((v) => collar(a, v, 0.0006), r, 80),
        m,
        jacketWeights,
      );
    }
  }

  // Sun and eight leaves, inlaid on the curved breast panel rather than a floating disc.
  const emblem = (a: number, r: number, h: number) => frontAt(0.135 + cos(a) * r, 1.402 + sin(a) * r, h);
  const insignia: THREE.BufferGeometry[] = [];
  for (const r of [0.011, 0.032, 0.036]) insignia.push(line((t) => emblem(t * tau, r, 0.003), 0.00115));
  for (let i = 0; i < 8; i++) {
    insignia.push(
      panel(
        7,
        8,
        (u, v) => emblem((i * PI) / 4 + (u - 0.5) * 0.53 * pow(sin(PI * v), 0.6), 0.014 + v * 0.016, 0.003),
        false,
        true,
      ),
    );
  }
  kit.skinned(mergeGeometries(insignia), metal, jacketWeights);
}

function obi(kit: AccessoryKit) {
  const { uSash, uGold } = kit.colors;
  const red = woven(uSash, 0.72);
  const dark = woven(uSash.clone().multiplyScalar(0.42));
  const bright = kit.metal(uGold, 0.45);
  const belt: Surface = (u, v) => {
    const a = u * tau;
    const folds = 0.0035 * sin(v * 26 + 2 * sin(a * 2)) + 0.0015 * cos(v * 62 + sin(a * 6));
    const r = folds + (v - 0.55) ** 2 * 0.014 - 0.014 * step(v, 0.55, 0.99);
    return [
      (r + 0.181) * sin(a),
      0.981 + v * 0.131 - 0.009 * cos(a) + 0.006 * sin(a * 2),
      0.003 + (0.159 + r) * cos(a),
    ];
  };
  const bind: Weights = () => [['hips', 1]];
  kit.skinned(panel(84, 40, belt, true), red, bind);
  kit.skinned(
    panel(
      84,
      4,
      (u, v) => {
        const [x, y, z] = belt(u, 1);
        return [x * (1 - 0.18 * v), y + 0.004 * sin(PI * v), z * (1 - 0.24 * v)];
      },
      true,
    ),
    dark,
    bind,
  );
  for (const y of [0.018, 0.98])
    kit.skinned(
      line((u) => belt(u, y), 0.004, 64),
      dark,
      bind,
    );
  for (const s of [-1, 1]) {
    kit.skinned(
      line(
        (u) => {
          const a = tau * u,
            b = 74 * a;
          const [x, y, z] = belt(u, 0.48 + 0.068 * sin(a + 0.25) + s * 0.014 * sin(b));
          return [x * 1.044, y + s * 0.001 * cos(b), z * 1.053];
        },
        0.003,
        360,
      ),
      bright,
      bind,
    );
  }
  for (const s of [1, -1]) {
    const tail: Surface = (u, v) => {
      const x = -0.064 - (s === 1 ? 0.128 : 0.019) * v + 0.018 * sin(6 * v) * v;
      const w = (0.047 + 0.012 * s) * (1 - 0.15 * v);
      const z = 0.153 + v * (s > 0 ? -0.055 : 0.023) + 0.022 * sin(PI * v) + 0.006 * sin(u * 10 + 3 * v);
      return [x + w * (u - 0.5), 1.048 - (0.26 + 0.063 * s) * v + 0.022 * (u - 0.5) * v, z];
    };
    const tailWeights: Weights = (p) => {
      const f = 1 - step(p.y, 0.84, 1.025);
      return [
        ['hips', 1 - f],
        ['thighR', f],
      ];
    };
    kit.skinned(panel(12, 24, tail, false, true), red, tailWeights);
    for (const t of [0.89, 0.93])
      kit.skinned(
        line((u) => tail(u, t), 0.0014, 10),
        bright,
        tailWeights,
      );
    const knot = panel(
      32,
      14,
      (u, v) => {
        const r = 0.029 + 0.003 * sin(17 * v) + 0.002 * sin(4 * tau * u - 5 * v) - 0.007 * (2 * v - 1) ** 2;
        return [r * 1.16 * sin(tau * u), (v - 0.5) * 0.084, r * cos(tau * u)];
      },
      true,
    );
    const loop = kit.mesh(knot, s > 0 ? red : dark);
    loop.rotation.z = s * 0.79;
    kit.attach('hips', loop, [-0.066, 1.047, 0.161 + s * 0.007]);
  }
}

const trousers = [
  // Hem to tucked waist: leg centre, forward offset and breadth.
  [0.22, 0.194, 0.012, 0.107],
  [0.3, 0.19, 0.016, 0.115],
  [0.49, 0.168, 0.023, 0.126],
  [0.57, 0.156, 0.027, 0.14],
  [0.72, 0.134, 0.011, 0.141],
  [0.86, 0.121, -0.009, 0.134],
  [0.95, 0.105, -0.006, 0.123],
  [0.996, 0.078, 0, 0.097],
  [1.049, 0.064, 0, 0.084],
];

function hakama(kit: AccessoryKit, s: number, side: string) {
  const { uCloth, uGold } = kit.colors;
  const cloth = woven(uCloth.clone().multiplyScalar(0.68), 0.88, uGold);
  const leg: Surface = (u, v) => {
    const a = u * tau,
      h = 0.22 + v * 0.829;
    const gather = step(h, 0.84, 1.025);
    const sweep = 0.29 * sin(3 * a + h * 5) - 0.9 * s * h + 0.5 * sin(a * 7 + s * h * 6);
    const wave = 13 * a + sweep;
    const pleat = 0.7 * cos(wave) + 0.24 * cos(wave * 2 + 0.7) + 0.16 * sin(19 * a + 0.8 * h);
    const fold = sin(66 * h + 3 * sin(a * 2) + s * a) * 0.0045 * (1 - step(abs(h - 0.54), 0, 0.31));
    const r = profile(trousers, h, 3) + (0.018 * pleat + fold) * (1 - 0.78 * gather);
    const y = h + (1 - v) ** 5 * (0.012 * cos(3 * a + s) + 0.005 * cos(wave));
    return [
      s * profile(trousers, h, 1) + sin(a) * r,
      y,
      profile(trousers, h, 2) + cos(a) * r * (0.97 + 0.52 * gather) * (1 - 0.3 * gather * abs(sin(a))),
    ];
  };
  const bind: Weights = (p) => {
    const thigh = step(p.y, 0.43, 0.68),
      hip = step(p.y, 0.831, 1.017);
    return [
      [`thigh${side}`, thigh * (1 - hip)],
      [`shin${side}`, 1 - thigh],
      ['hips', hip],
    ];
  };
  kit.skinned(panel(96, 56, leg, true), cloth, bind);
  kit.skinned(
    line((u) => leg(u, 0.004), 0.003, 96),
    kit.std(ink, 0.8),
    bind,
  );
  kit.skinned(
    panel(
      96,
      4,
      (u, v) => {
        const [x, y, z] = leg(u, 0);
        return [
          x * (1 - v) + (0.193 * s + sin(u * tau) * 0.047) * v,
          y + 0.025 * v,
          z * (1 - v) + cos(u * tau) * v * 0.052,
        ];
      },
      true,
      true,
    ),
    kit.std(ink, 0.95),
    bind,
  );
}

function gauntlets(kit: AccessoryKit, side: string) {
  const { uSash, uWrap, uGold } = kit.colors;
  const start = kit.rig.bind[`farm${side}`],
    end = kit.rig.bind[`hand${side}`];
  const axis = end.clone().sub(start);
  const radial = new THREE.Vector3(0, 0, 1).cross(axis).normalize();
  const other = radial.clone().cross(axis).normalize();
  const sizes = [
    [0.27, 0.055],
    [0.42, 0.05],
    [0.57, 0.039],
    [0.69, 0.034],
    [0.83, 0.031],
    [0.97, 0.032],
  ];
  const point = (a: number, t: number, extra: number): V3 => {
    const r = profile(sizes, t, 1) + extra;
    return start
      .clone()
      .addScaledVector(axis, t)
      .addScaledVector(radial, sin(a) * r)
      .addScaledVector(other, cos(a) * r)
      .toArray();
  };
  const bind: Weights = () => [[`twist${side}`, 1]];
  const tape = woven(uWrap.clone().multiplyScalar(0.82), 0.95);
  kit.skinned(
    panel(36, 12, (u, v) => point(u * tau, 0.31 + 0.642 * v, 0), true),
    tape,
    bind,
  );
  // Hand-wound linen. Fold the cut edges in so they don't float above the skin.
  const layers: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 9; i++)
    layers.push(
      panel(
        40,
        9,
        (u, v) => {
          const a = u * tau;
          const t = 0.301 + i * 0.072 + 0.09 * v + 0.023 * sin(a + i * 0.89);
          const edge = i === 0 ? (1 - v) ** 6 : i === 8 ? v ** 6 : 0;
          return point(a, t, 0.0007 + (1 - v) * 0.0038 + 0.0007 * cos(8 * v + a * 2) - 0.004 * edge);
        },
        true,
      ),
    );
  layers.push(
    panel(
      40,
      6,
      (u, v) => point(u * tau, 0.967 + 0.023 * sin(tau * u + 8 * 0.89) - 0.02 * v, -0.002 - 0.014 * v),
      true,
      true,
    ),
  );
  kit.skinned(mergeGeometries(layers), tape, bind);
  const cord = woven(uSash, 0.73);
  for (const [t, w, mat] of [
    [0.415, 0.107, kit.std(ink, 0.53)],
    [0.768, 0.135, cord],
  ] as const) {
    kit.skinned(
      panel(
        48,
        16,
        (u, v) =>
          point(
            u * tau,
            t + v * w + 0.021 * cos(u * tau + 2 * t),
            0.0067 + 0.00073 * sin(11 * v + 5 * sin(u * tau)),
          ),
        true,
      ),
      mat,
      bind,
    );
    for (const k of [0.04, 0.96])
      kit.skinned(
        line((u) => point(u * tau, t + k * w + 0.021 * cos(u * tau + 2 * t), 0.0067), 0.00175),
        kit.metal(uGold, 0.5),
        bind,
      );
  }
}

function sleeve(kit: AccessoryKit, s: number, side: string) {
  const { uCloth, uGold, uSash } = kit.colors;
  const bone = `uarm${side}`;
  const center = kit.rig.bind[bone];
  const axis = kit.rig.bind[`farm${side}`].clone().sub(center).normalize();
  const outward = new THREE.Vector3(-s * axis.y, s * axis.x, 0).normalize();
  const cloth = woven(uCloth, 0.83, uGold);
  const silk = woven(uSash, 0.71);
  const edge = kit.metal(uGold, 0.42);
  const attach = (g: THREE.BufferGeometry, mat: THREE.Material) =>
    kit.attach(bone, kit.mesh(g, mat), [0, 0, 0]);
  // Keep the rounded sleeve cap centred on the actual shoulder pivot.
  const section = [
    [-0.105, 0.001],
    [-0.08, 0.062],
    [-0.048, 0.087],
    [-0.016, 0.098],
    [0.017, 0.098],
    [0.07, 0.089],
    [0.105, 0.094],
    [0.128, 0.088],
  ];
  const at = (a: number, t: number, height = 0): V3 => {
    const drape = step(t, -0.04, 0.1);
    const folds =
      drape * (0.003 * sin(a * 7 + t * 17) + 0.0017 * sin(a * 15 - t * 12) + 0.002 * sin(t * 97 + sin(a * 3))) +
      0.003 * sin(8 * a - 21 * t) * step(t, -0.1, -0.04);
    const radius = profile(section, t, 1) + folds + height;
    const z = sin(a) * radius;
    const position = center
      .clone()
      .addScaledVector(axis, t)
      .addScaledVector(outward, cos(a) * radius);
    position.z += z;
    return position.toArray();
  };
  attach(
    panel(68, 32, (u, v) => at(tau * u, 0.128 - 0.233 * v), true, s > 0),
    cloth,
  );
  attach(
    panel(68, 6, (u, v) => at(tau * u, 0.128 - 0.034 * v, -v * 0.042), true),
    woven(uCloth.clone().multiplyScalar(0.28)),
  );
  attach(
    panel(68, 7, (u, v) => at(tau * u, 0.103 + 0.025 * v, 0.002), true),
    silk,
  );
  for (const t of [0.103, 0.127])
    attach(
      line((u) => at(tau * u, t, 0.002), 0.0018, 66),
      edge,
    );

  if (side === 'L') {
    // Laced, lacquered shoulder lames with brass rims on the lead arm only.
    const plates: THREE.BufferGeometry[] = [],
      studs: THREE.BufferGeometry[] = [];
    const cords: THREE.BufferGeometry[] = [],
      rims: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 3; i++) {
      const t = -0.058 + i * 0.049;
      const plate = (u: number, v: number, offset = 0) => {
        const a = (u - 0.5) * (2.96 - 0.28 * i);
        const f = 0.011 * cos(2 * a);
        const coordinate = t + 0.051 * v + f;
        return at(a, coordinate, 0.002 + 0.006 * v + 0.001 * i + offset - 0.003 * (1 - step(v, 0, 0.26)));
      };
      plates.push(panel(38, 9, plate));
      rims.push(line((u) => plate(u, 0.99), 0.0028));
      rims.push(line((u) => plate(u, 0.9, 0.0005), 0.00095));
      for (const u of [0.045, 0.955]) {
        rims.push(line((v) => plate(u, v), 0.0016, 16));
        for (const h of [0.2, 0.7])
          studs.push(new THREE.SphereGeometry(0.0043, 9, 6).translate(...plate(u, h)));
      }
      for (const k of [0.14, 0.24, 0.393, 0.607, 0.76, 0.86]) {
        for (const d of [-1, 1]) {
          cords.push(
            line((v) => plate(k + d * 0.027 * cos(PI * v), 0.13 + 0.65 * v, 0.002 * sin(PI * v)), 0.0026, 8),
          );
        }
      }
    }
    const lacquer = kit.std('#1c2231', 0.36, 0.32);
    lacquer.side = THREE.DoubleSide;
    attach(mergeGeometries(plates), lacquer);
    attach(mergeGeometries([...rims, ...studs]), edge);
    attach(mergeGeometries(cords), silk);
  }
}

function tabi(kit: AccessoryKit, side: string) {
  const foot = `foot${side}`;
  const { x, y, z } = kit.rig.bind[foot];
  const leather = kit.std('#221c1f', 0.69);
  const bind: Weights = () => [[foot, 1]];
  const shape = [
    [-0.081, 0.003, 0.067],
    [-0.054, 0.046, 0.093],
    [0, 0.05, 0.11],
    [0.06, 0.045, 0.098],
    [0.124, 0.06, 0.072],
    [0.174, 0.053, 0.059],
    [0.197, 0.006, 0.045],
  ];
  const upper: Surface = (u, v) => {
    const d = v * 0.278 - 0.081;
    const a = tau * u;
    return [
      x + Math.sign(sin(a)) * pow(abs(sin(a)), 0.76) * profile(shape, d, 1),
      0.023 + (0.5 + 0.5 * cos(a)) * profile(shape, d, 2),
      z + d,
    ];
  };
  kit.skinned(panel(36, 24, upper, true, true), leather, bind);
  const sole = kit.sphere(0.063, kit.std('#745337', 0.85), [1, 0.23, 2.25]);
  kit.attach(foot, sole, [x, 0.018, z + 0.057]);
  const knee = kit.rig.bind['shin' + side];
  kit.skinned(
    panel(
      28,
      34,
      (u, v) => {
        const a = u * tau,
          r = 0.049 + 0.016 * v + 0.003 * sin(37 * v + sin(a));
        return [x + v * 0.44 * (knee.x - x) + sin(a) * r, y - 0.038 + 0.24 * v, z + cos(a) * r];
      },
      true,
    ),
    woven(kit.colors.uCloth),
    (p) => {
      const w = step(p.y, y, y + 0.06);
      return [
        [foot, 1 - w],
        [`shin${side}`, w],
      ];
    },
  );
  for (const s of [1, -1]) {
    kit.skinned(
      line(
        (t) => [x + s * (t - 0.5) * 0.105, 0.031 + 0.076 * sin(PI * t), z + 0.055 + s * (t - 0.5) * 0.1],
        0.008,
      ),
      woven(kit.colors.uWrap),
      bind,
    );
  }
}

export function outfit(kit: AccessoryKit) {
  gi(kit);
  obi(kit);
  for (const s of [-1, 1]) {
    const side = s > 0 ? 'L' : 'R';
    sleeve(kit, s, side);
    gauntlets(kit, side);
    hakama(kit, s, side);
    tabi(kit, side);
  }
}
