/**
 * Fighter skin/fur material: a MeshPhysicalMaterial patched with a procedural paint
 * function (evaluated in bind space, so no UVs are needed) and optional fur shells.
 * Physical layer: fabric/fur sheen, subtle skin clearcoat, procedural micro-surface
 * normal detail (pores, weave, grain) and a warm subsurface wrap glow on skin.
 */
import * as THREE from 'three';

export type Uniforms = Record<string, { value: unknown }>;

const NOISE = /* glsl */ `
float hash13(vec3 p3) {
  p3 = fract(p3 * 0.1031);
  p3 += dot(p3, p3.zyx + 31.32);
  return fract((p3.x + p3.y) * p3.z);
}
float vnoise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash13(i), hash13(i + vec3(1,0,0)), f.x), mix(hash13(i + vec3(0,1,0)), hash13(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(hash13(i + vec3(0,0,1)), hash13(i + vec3(1,0,1)), f.x), mix(hash13(i + vec3(0,1,1)), hash13(i + vec3(1,1,1)), f.x), f.y),
    f.z);
}
`;

export function makePaintMaterial(
  paint: string,
  uniforms: Uniforms,
  cacheKey: string,
  shell: number | null,
): THREE.MeshPhysicalMaterial {
  const mat = new THREE.MeshPhysicalMaterial({
    roughness: 0.7,
    metalness: 0.0,
    // fabric / fur retro-reflection and a whisper of skin clearcoat
    sheen: 0.6,
    sheenRoughness: 0.5,
    sheenColor: new THREE.Color('#d8b58f'),
    clearcoat: 0.22,
    clearcoatRoughness: 0.55,
    specularIntensity: 0.9,
    envMapIntensity: 1.15,
  });
  const shellUniform = { value: shell ?? 0 };
  if (shell !== null) mat.defines = { FUR_SHELL: '' };
  const declUniforms = Object.entries(uniforms)
    .map(([name, u]) => {
      if (u.value instanceof THREE.Color) return `uniform vec3 ${name};`;
      return `uniform float ${name};`;
    })
    .join('\n');

  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms, { uShell: shellUniform });
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute vec4 aMaskA;
        attribute vec4 aMaskB;
        varying vec3 vRest;
        varying vec4 vMaskA;
        varying vec4 vMaskB;
        uniform float uShell;
        uniform float uFurLen;
        uniform float uTime;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vRest = position;
        vMaskA = aMaskA;
        vMaskB = aMaskB;`,
      )
      .replace(
        '#include <skinning_vertex>',
        `#include <skinning_vertex>
        #ifdef FUR_SHELL
          float furL = aMaskB.w * uFurLen;
          vec3 furN = normalize(objectNormal);
          transformed += furN * furL * uShell;
          transformed.y -= furL * uShell * uShell * 0.55;
          transformed.x += sin(uTime * 2.3 + position.y * 19.0) * furL * 0.1 * uShell;
        #endif`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        ${declUniforms.replace('uniform float uFurLen;', '').replace('uniform float uTime;', '')}
        uniform float uShell;
        varying vec3 vRest;
        varying vec4 vMaskA;
        varying vec4 vMaskB;
        ${NOISE}
        ${paint}`,
      )
      .replace(
        '#include <normal_fragment_begin>',
        `#include <normal_fragment_begin>
        // Procedural micro-surface: pores, weave and grain perturb the shading normal.
        {
          float microH = vnoise(vRest * 320.0) * 0.62 + vnoise(vRest * 84.0) * 0.38;
          vec3 dRdx = dFdx(vRest);
          vec3 dRdy = dFdy(vRest);
          float dHx = dFdx(microH);
          float dHy = dFdy(microH);
          vec3 bumpGrad = dHx * dRdx + dHy * dRdy;
          float bumpAmt = mix(0.55, 0.22, clamp(vMaskB.w, 0.0, 1.0));
          normal = normalize(normal - bumpGrad * bumpAmt * 2.4);
        }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float paintRough = 0.7;
        vec3 paintCol = paintColor(vRest, vMaskA, vMaskB, paintRough);
        #ifdef FUR_SHELL
          if (vMaskB.w < 0.08) discard;
          vec3 strandP = vRest * uDensity;
          strandP.y *= 0.62;
          float rnd = hash13(floor(strandP));
          vec3 fc = fract(strandP) - 0.5;
          if (rnd < uShell * 0.9 + 0.03 || dot(fc, fc) > 0.66 - uShell * 0.42) discard;
          paintCol *= 0.66 + 0.62 * uShell + (rnd - 0.5) * 0.22;
        #else
          paintCol *= mix(1.0, 0.82, clamp(vMaskB.w, 0.0, 1.0));
        #endif
        diffuseColor.rgb = paintCol;`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        roughnessFactor = paintRough;`,
      )
      .replace(
        '#include <opaque_fragment>',
        `vec3 viewDir = normalize(vViewPosition);
        float ndv = saturate(dot(normal, viewDir));
        float fres = pow(1.0 - ndv, 2.5);
        float velvet = pow(1.0 - ndv, 1.7) * clamp(vMaskB.w, 0.0, 1.0);
        // Moonlight silver sheen on top edges + warm brazier fire bounce on lower edges
        vec3 moonSheen = vec3(0.45, 0.68, 0.95) * velvet * (0.14 + 0.16 * max(0.0, normal.y));
        vec3 fireSheen = vec3(1.0, 0.42, 0.12) * pow(1.0 - ndv, 3.0) * (0.16 + 0.12 * max(0.0, -normal.y));
        outgoingLight += moonSheen + fireSheen;
        // Subsurface wrap: warm light bleeding through skin on the shadow side
        float sss = pow(max(dot(normal, normalize(vec3(0.35, 0.45, -0.82))), 0.0), 2.2) * vMaskA.z;
        outgoingLight += vec3(0.85, 0.32, 0.18) * sss * 0.16;
        outgoingLight += uRim * fres * uRimStrength;
        outgoingLight = mix(outgoingLight, vec3(2.5, 1.85, 1.25), uFlash);
        #include <opaque_fragment>`,
      );
  };
  mat.customProgramCacheKey = () => `${cacheKey}-${shell === null ? 'base' : 'shell'}-phys2`;
  return mat;
}
