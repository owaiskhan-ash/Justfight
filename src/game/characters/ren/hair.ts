import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { AccessoryKit } from '../../model/kit';
import type { V3 } from '../../types';
import { woven } from './materials';
import { panel, tau, line, step } from './tailor';

const { sin, cos, abs, pow, PI } = Math;
const arc = (x: number) => Math.sign(x) * pow(abs(x), 0.77);

function hairMaterial(tint: THREE.Color) {
  const material = new THREE.MeshPhysicalMaterial({
    color: tint,
    roughness: 0.55,
    specularIntensity: 0.43,
    envMapIntensity: 0.67,
  });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 flow;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nflow=uv;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 flow;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float strand = flow.x + .023*sin(flow.y*9.+flow.x*4.);
        float fibre = sin(strand*157.)*.38 + sin(strand*635.+2.)*.22;
        fibre *= 1.-smoothstep(.011,.055,fwidth(strand));
        diffuseColor.rgb *= 1.1+fibre;`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\nroughnessFactor+=fibre*.17;',
      );
  };
  return material;
}

// Sweep a tapered lock along its own parallel-transport frame. Batch all
// the locks and flyaways into one draw rather than one mesh per strand.
function lock(points: V3[], width: number, fine = false) {
  const path = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const rows = fine ? 9 : 16;
  const frames = path.computeFrenetFrames(rows, false);
  const spine = path.getSpacedPoints(rows);
  return panel(
    fine ? 3 : 7,
    rows,
    (u, t) => {
      const i = Math.round(t * rows),
        a = u * tau;
      const w = width * (0.42 + sin(PI * t) * 0.6) * (1 - step(t, 0.59, 1) * 0.99);
      return spine[i]
        .clone()
        .addScaledVector(frames.normals[i], w * cos(a))
        .addScaledVector(frames.binormals[i], w * sin(a) * 0.75)
        .toArray();
    },
    true,
  );
}

function hairline(angle: number, t: number, r = 0): V3 {
  const front = cos(angle);
  const phi = (0.25 * front + 0.08) * (1 - t) + t * PI * 0.5;
  const height = sin(phi);
  const width = cos(phi) * (0.089 + r);
  return [
    arc(sin(angle)) * width,
    1.737 + height * (0.161 + r),
    0.047 - 0.011 * height + arc(front) * cos(phi) * (0.135 + r),
  ];
}

function headband(kit: AccessoryKit) {
  const red = woven(kit.colors.uSash.clone().multiplyScalar(1.38), 0.72);
  const brass = kit.metal(kit.colors.uGold, 0.51);
  const band = (u: number, v: number, offset = 0): V3 => {
    const a = u * tau;
    const y = 1.745 + 0.032 * cos(a) + 0.038 * v + 0.002 * sin(a * 3 + v * 2);
    const ripple = 0.00088 * cos(16 * v + sin(a * 5)) + 0.00047 * sin(29 * v + 2 * sin(6 * a)) + offset;
    const r = Math.sqrt(1 - ((y - 1.748) / 0.171) ** 2);
    return [arc(sin(a)) * (0.095 * r + ripple), y, 0.047 + arc(cos(a)) * (0.136 * r + ripple)];
  };
  const attach = (geo: THREE.BufferGeometry, mat: THREE.Material) =>
    kit.attach('head', kit.mesh(geo, mat), [0, 0, 0]);
  attach(panel(128, 38, band, true), red);
  for (const h of [0.045, 0.955])
    attach(
      line((t) => band(t, h), 0.00135, 112),
      red,
    );
  // Small eight-pointed brass sun pin above the brow.
  const sun: THREE.BufferGeometry[] = [
    line((t) => band(0.01 * cos(tau * t), 0.5 + 0.285 * sin(tau * t), 0.0016), 0.0011, 32),
  ];
  for (let i = 0; i < 8; i++) {
    sun.push(
      line((t) => band(0.0055 * t * cos((i * PI) / 4), 0.5 + 0.19 * t * sin((i * PI) / 4), 0.002), 0.0013, 5),
    );
  }
  attach(mergeGeometries(sun), brass);
  const knot = kit.sphere(0.022, red, [1, 0.84, 1]);
  kit.attach('head', knot, [0.022, 1.738, -0.084]);
  const ribbon = woven(kit.colors.uSash, 0.72);
  ribbon.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = kit.clock;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        transformed.x += .025*uv.y*sin(8.*uv.y-uTime*3.);
        transformed.y += .042*uv.y*sin(6.*uv.y-uTime*3.5);`,
      );
  };
  for (const s of [-1, 1]) {
    const path = (u: number, t: number): V3 => {
      const w = (u - 0.5) * (0.044 - 0.014 * t);
      return [
        0.02 + t * (0.103 + 0.072 * s) + 0.052 * sin(t * 5 + s) * t + w * cos(t * 5 + s),
        1.74 +
          (0.032 + 0.006 * s) * sin(8 * t + s * 0.6) -
          (0.104 + 0.055 * s) * t +
          w * sin(t * 5 + s) -
          step(t, 0.88, 1) * 0.016 * sin(u * 4),
        -0.085 - (0.342 - 0.065 * s) * t + 0.01 * sin(u * 6) * t + 0.042 * step(t, 0.88, 1) * u,
      ];
    };
    attach(panel(10, 36, path), ribbon);
  }
}

export function topknot(kit: AccessoryKit) {
  const tint = kit.colors.uHair;
  const hair = hairMaterial(tint);
  const locks: THREE.BufferGeometry[] = [];
  let seed = 4671;
  const noise = () => (seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5;
  const scalp = panel(72, 30, (u, v) => hairline(u * tau, v), true);
  kit.attach('head', kit.mesh(scalp, hair), [0, 0, 0]);

  for (let i = 0; i < 185; i++) {
    const angle = (i * tau) / 185;
    const fine = i % 4 !== 0;
    const points: V3[] = [];
    const lift = 0.005 + 0.016 * noise();
    for (let k = 0; k < 6; k++) {
      const t = k / 6;
      const a = angle + 0.14 * sin(t * 4 + angle * 2) + 0.095 * noise();
      points.push(hairline(a, t, 0.002 + sin(t * PI) * lift - 0.008 * (1 - step(t, 0, 0.32))));
    }
    points.push([0.009 * noise(), 1.894, -0.034]);
    locks.push(lock(points, fine ? 0.00078 : 0.01, fine));
  }

  // A folded, cord-bound chonmage with a broken silhouette at the nape.
  kit.attach('head', kit.sphere(0.037, hair, [1, 1.1, 1.18]), [0, 1.912, -0.034]);
  kit.attach('head', kit.sphere(0.032, hair, [1, 1.45, 1.3]), [0, 1.882, -0.022]);
  for (let i = 0; i < 46; i++) {
    const a = (tau * i) / 46,
      x = cos(a),
      z = sin(a);
    const dx = noise() * 0.012;
    locks.push(
      lock(
        [
          [x * 0.018, 1.875, -0.025 + z * 0.02],
          [x * 0.04, 1.92 + noise() * 0.02, -0.034 + z * 0.044],
          [x * 0.026 + dx, 1.949 + noise() * 0.009, -0.034 + z * 0.032],
          [-x * 0.018 + dx, 1.929, -0.033 - z * 0.02],
          [-x * 0.03 + dx, 1.9 + noise() * 0.028, -0.08 - z * 0.02],
        ],
        i % 2 ? 0.008 : 0.0017,
      ),
    );
  }
  for (let i = 0; i < 42; i++) {
    const x = 0.078 * noise(),
      z = -0.029 + 0.064 * noise();
    locks.push(
      lock(
        [
          [0, 1.902, -0.03],
          [x, 1.933, z],
          [x + 0.022 * noise(), 1.946 + 0.02 * noise(), z - 0.022],
          [x + 0.025 * noise(), 1.926 + 0.044 * noise(), z - 0.078],
        ],
        i % 3 === 0 ? 0.004 : 0.0007,
        i % 3 !== 0,
      ),
    );
  }
  for (let i = 0; i < 4; i++) {
    const geo = new THREE.TorusGeometry(0.032, 0.004, 7, 26);
    const cord = kit.mesh(geo, i === 1 ? kit.metal(kit.colors.uGold) : woven(kit.colors.uSash));
    cord.rotation.x = PI * 0.5 + 0.21;
    cord.scale.y = 1.21;
    kit.attach('head', cord, [0, 1.876 + i * 0.005, -0.024]);
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 24; i++) {
      const x = s * (0.034 + noise() * 0.076);
      const z = -0.062 + noise() * 0.034;
      locks.push(
        lock(
          [
            [x, 1.774, z + 0.015],
            [x, 1.7, z],
            [x * 1.15, 1.65 + noise() * 0.033, z - 0.015],
            [x * 1.21, 1.628 + noise() * 0.065, z - 0.033],
          ],
          i % 4 ? 0.0105 : 0.0018,
        ),
      );
    }
    // Stray wisps fall in front of, not through, the temples and cheeks.
    for (let i = 0; i < 17; i++) {
      const n = noise(),
        w = 0.008 * n;
      locks.push(
        lock(
          [
            [s * 0.068, 1.816, 0.093],
            [s * (0.08 + w), 1.769, 0.093 + 0.021 * n],
            [s * (0.082 + w), 1.716, 0.106 + 0.027 * n],
            [s * 0.079, 1.675 + 0.03 * n, 0.119 + 0.033 * n],
            [s * (0.066 + w), 1.656 + 0.08 * n, 0.131 + 0.04 * n],
          ],
          i % 4 === 0 ? 0.006 : 0.0014,
        ),
      );
    }
    for (let i = 0; i < 9; i++) {
      const d = 0.02 * noise();
      locks.push(
        lock(
          [
            [s * 0.006, 1.865, 0.073],
            [s * (0.04 + d), 1.846, 0.143],
            [s * (0.071 + d), 1.799, 0.146],
            [s * (0.072 + d), 1.745 + d, 0.147],
            [s * (0.052 + d), 1.719 + 2 * d, 0.169],
          ],
          i % 4 ? 0.001 : 0.005,
        ),
      );
    }
  }
  kit.attach('head', kit.mesh(mergeGeometries(locks), hair), [0, 0, 0]);
  headband(kit);
}
