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
      const c = Math.round(218 + (over ? 14 : -8) + slub * 40 + fibre * 6);
      color.set([c, c, c, 255], i);
      const nx = over ? Math.sin(((x + y) / 4) * Math.PI * 2) * 0.22 : Math.cos(((x - y) / 4) * Math.PI * 2) * 0.22;
      const ny = over ? Math.cos(((x - y) / 4) * Math.PI * 2) * 0.22 : Math.sin(((x + y) / 4) * Math.PI * 2) * 0.22;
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

/** Painted hamon (temper line) on the blade: bright, wavy, with a darker edge band. */
export function hamonTexture(): THREE.Texture | null {
  // Headless simulation has no canvas; the katana then uses its physical steel colour only.
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 64;
  const g = c.getContext('2d')!;
  g.fillStyle = '#7d8995';
  g.fillRect(0, 0, 512, 64);
  g.strokeStyle = '#eef6ff';
  g.lineWidth = 6;
  g.beginPath();
  for (let x = 0; x <= 512; x += 4) {
    const y = 34 + Math.sin(x / 28) * 4 + Math.sin(x / 9) * 1.5;
    if (x === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.stroke();
  g.fillStyle = 'rgba(40,52,64,0.55)';
  g.fillRect(0, 50, 512, 14);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export function woven(color: THREE.ColorRepresentation, roughness = 0.85, embroidery?: THREE.Color) {
  const mat = new THREE.MeshStandardMaterial({
    color,
    ...renFabricMaps(),
    normalScale: new THREE.Vector2(0.09, 0.09),
    roughness,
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
        .replace('#include <map_fragment>', `#include <map_fragment>
          vec2 st = vFabricUv * vec2(18.0, 16.0);
          st.x += mod(floor(st.y), 2.0) * 0.5;
          vec2 cell = fract(st) - vec2(0.5, 0.0);
          float d = length(cell);
          float wave = abs(fract(d * 4.0) - 0.5);
          float aa = max(fwidth(wave), 0.02);
          float stitch = (1.0 - smoothstep(0.055, 0.055 + aa, wave)) * step(cell.y, 0.7);
          float hem = 1.0 - smoothstep(0.12, 0.2, vFabricUv.y);
          diffuseColor.rgb = mix(diffuseColor.rgb, uEmbroidery * 0.42, stitch * hem * 0.46);
        `);
    };
    mat.customProgramCacheKey = () => 'ren-woven-wave-embroidery-v2';
  }
  return mat;
}

/**
 * Human skin and garments in bind space. Skin gets layered tone variation, pores, warm blush, lip
 * colour, faint vessel warmth and a scar; cloth gets twill, slub and dye-fade variation.
 */
export const renPaint = /* glsl */ `
vec3 paintColor(vec3 p, vec4 a, vec4 b, out float rough) {
  float n1 = vnoise(p * 42.0);
  float n2 = vnoise(p * 190.0);
  float n3 = vnoise(p * 9.0);
  float pore = step(0.80, hash13(floor(p * 820.0)));

  // ----- skin -----
  vec3 skin = uSkin * (0.86 + 0.14 * n3 + 0.06 * n1);
  skin *= 1.0 - pore * 0.08;
  float cheek = smoothstep(0.03, 0.07, abs(p.x)) * smoothstep(1.64, 1.70, p.y) * (1.0 - smoothstep(1.74, 1.79, p.y));
  skin = mix(skin, skin * vec3(1.07, 0.88, 0.84), cheek * smoothstep(0.05, 0.1, p.z) * 0.42);
  float vessel = smoothstep(0.62, 0.8, vnoise(p * 70.0)) * smoothstep(0.02, 0.07, abs(p.x)) * step(0.05, p.z);
  skin = mix(skin, skin * vec3(1.05, 0.82, 0.8), vessel * 0.22);
  // lips and mouth crease
  float lip = smoothstep(0.012, 0.0, abs(p.y - 1.676)) * smoothstep(0.03, 0.0, abs(p.x)) * step(0.08, p.z);
  skin = mix(skin, uSkin * vec3(0.66, 0.36, 0.34) * (0.9 + 0.1 * n2), lip * 0.82);
  // eyelid and under-eye shadow
  float eyeShade = smoothstep(0.024, 0.0, abs(p.y - 1.755)) * smoothstep(0.024, 0.0, abs(abs(p.x) - 0.04)) * step(0.06, p.z);
  skin = mix(skin, skin * vec3(0.82, 0.74, 0.74), eyeShade * 0.6);
  // faint healed scar (left eyebrow to cheek) and stubble shadow
  float scar = abs(p.x + 0.045 + (p.y - 1.76) * 0.34);
  float line = (1.0 - smoothstep(0.0012, 0.0032, scar)) * step(1.766, p.y) * step(p.y, 1.802) * step(0.09, p.z);
  skin = mix(skin, uSkin * vec3(0.68, 0.4, 0.36), line * 0.55);
  float stubble = (1.0 - smoothstep(1.66, 1.7, p.y)) * smoothstep(0.063, 0.09, p.z) * step(0.04, abs(p.x));
  skin *= 1.0 - stubble * (0.05 + n2 * 0.09);
  rough = 0.42 + 0.22 * n2 + pore * 0.12;

  // ----- ivory cotton -----
  float twillA = sin((p.x + p.y) * 1100.0);
  float twillB = sin((p.x - p.y) * 1100.0);
  float slub = smoothstep(0.7, 0.9, vnoise(vec3(p.x * 6.0, p.y * 260.0, p.z * 6.0)));
  vec3 ivory = uIvory * (0.86 + 0.07 * twillA + 0.05 * twillB) * (0.92 + 0.12 * n3 + 0.05 * slub);
  float wrinkleLine = smoothstep(0.7, 0.95, vnoise(p * vec3(18.0, 7.0, 22.0)));
  ivory *= 1.0 - wrinkleLine * 0.07;

  // ----- indigo cloth with aizome fade and visible weave -----
  float weft = sin(p.y * 1300.0) * sin((p.x + p.z) * 1200.0);
  float fade = smoothstep(0.4, 1.0, vnoise(p * vec3(4.0, 2.0, 4.0)));
  vec3 indigo = uCloth * (0.78 + 0.1 * n3 + 0.05 * weft) * (1.0 - fade * 0.14);

  vec3 col = skin;
  col = mix(col, ivory, smoothstep(0.28, 0.7, a.y));
  col = mix(col, indigo, smoothstep(0.3, 0.72, b.x));
  col = mix(col, uWrap * (0.8 + 0.18 * n2 + 0.04 * twillA), smoothstep(0.3, 0.72, a.w));

  // ----- hair -----
  float strand = sin((p.x * 0.8 + p.y * 2.0) * 900.0 + n1 * 6.0) * 0.5 + 0.5;
  vec3 hair = uHair * (0.85 + 0.25 * strand);
  col = mix(col, hair, smoothstep(0.35, 0.7, b.y));
  rough = mix(rough, mix(0.53, 0.88, max(a.y, b.x)), smoothstep(0.3, 0.7, a.y + b.x));
  rough = mix(rough, 0.3 + 0.3 * strand, smoothstep(0.35, 0.7, b.y));
  return col;
}
`;
