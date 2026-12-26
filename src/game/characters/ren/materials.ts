import * as THREE from 'three';

let weave: THREE.DataTexture | null = null;
let weaveNormal: THREE.DataTexture | null = null;

/**
 * Seamless cotton twill (diffuse + tangent-space normal). Generated at runtime so the single-file
 * build stays self-contained; `docs/reference/materials/` holds the exact PNG exports.
 */
export function renFabricMaps() {
  if (weave && weaveNormal) return { map: weave, normalMap: weaveNormal };
  const size = 256;
  const color = new Uint8Array(size * size * 4);
  const normal = new Uint8Array(size * size * 4);
  const rnd = (x: number, y: number) => {
    const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      // 2/1 diagonal twill: warp floats run diagonally, with slight irregular slubs.
      const diag = (x + y) % 4;
      const over = diag < 2 ? 1 : 0;
      const slub = rnd(Math.floor(x / 2), Math.floor(y / 32)) * 0.12;
      const fibre = Math.sin(((x + y * 0.5) / 3.2) * Math.PI * 2) * 0.5 + 0.5;
      const fleck = rnd(x, y) * 18 - 9;
      const dye = 9 * sinThread(x, y) + (rnd(0, y) - 0.5) * 14 + (rnd(x, 0) - 0.5) * 12;
      const c = Math.min(255, Math.round(214 + (over ? 18 : -9) + slub * 40 + fibre * 6 + dye + fleck));
      color.set([c, c, c, 255], i);
      const nx = over
        ? Math.sin(((x + y) / 4) * Math.PI * 2) * 0.22
        : Math.cos(((x - y) / 4) * Math.PI * 2) * 0.22;
      const ny = over
        ? Math.cos(((x - y) / 4) * Math.PI * 2) * 0.22
        : Math.sin(((x + y) / 4) * Math.PI * 2) * 0.22;
      normal.set([Math.round(128 + nx * 127), Math.round(128 + ny * 127), 250, 255], i);
    }
  }
  weave = new THREE.DataTexture(color, size, size);
  weave.colorSpace = THREE.SRGBColorSpace;
  weaveNormal = new THREE.DataTexture(normal, size, size);
  for (const t of [weave, weaveNormal]) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(3, 3);
    t.anisotropy = 8;
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.needsUpdate = true;
  }
  return { map: weave, normalMap: weaveNormal };
}

function sinThread(x: number, y: number) {
  const u = (x * Math.PI) / 128,
    v = (y * Math.PI) / 128;
  return 0.34 * Math.cos(3 * u + 5 * v) + 0.25 * Math.sin(17 * v + 7 * u) + 0.41 * Math.sin(35 * u - 22 * v);
}

export function woven(color: THREE.ColorRepresentation, roughness = 0.85, embroidery?: THREE.Color) {
  const mat = new THREE.MeshPhysicalMaterial({
    color,
    ...renFabricMaps(),
    normalScale: new THREE.Vector2(0.6, 0.6),
    roughness,
    sheen: 0.18,
    sheenRoughness: 0.45,
    sheenColor: new THREE.Color('#a9adbe'),
    specularIntensity: 0.55,
    envMapIntensity: 0.9,
    side: THREE.DoubleSide,
  });
  if (embroidery) {
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uEmbroidery = { value: embroidery };
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vFabricUv;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFabricUv = uv;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vFabricUv; uniform vec3 uEmbroidery;')
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>
          vec2 st = vFabricUv * vec2(18.0, 16.0);
          st.x += mod(floor(st.y), 2.0) * 0.5;
          vec2 cell = fract(st) - vec2(0.5, 0.0);
          float d = length(cell);
          float wave = abs(fract(d * 4.0) - 0.5);
          float aa = max(fwidth(wave), 0.02);
          float stitch = (1.0 - smoothstep(0.055, 0.055 + aa, wave)) * step(cell.y, 0.7);
          float hem = 1.0 - smoothstep(0.12, 0.2, vFabricUv.y);
          diffuseColor.rgb = mix(diffuseColor.rgb, uEmbroidery * 0.42, stitch * hem * 0.46);
        `,
        );
    };
    mat.customProgramCacheKey = () => 'ren-woven-wave-embroidery-v2';
  }
  return mat;
}
