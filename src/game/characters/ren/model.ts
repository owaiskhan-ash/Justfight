import * as THREE from 'three';
import type { Rig } from '../../anim/rig';
import type { Uniforms } from '../../model/materials';
import type { ModelSpec, V3 } from '../../types';
import { articulation } from './hands';
import { outfit } from './outfit';
import { topknot } from './hair';
import data from './ren.mesh.json';

type Surface = typeof data.skin;
const pending: Promise<void>[] = [];

// Embedded UV atlases keep the offline build and the headless simulator independent of a server.
function map(surface: { map: string }, linear = false) {
  if (typeof document === 'undefined') return null;
  const image = new Image();
  const tex = new THREE.Texture(image);
  if (!linear) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  image.src = surface.map;
  pending.push(
    image.decode().then(() => {
      tex.needsUpdate = true;
    }),
  );
  return tex;
}

const albedo = map(data.skin);
const iris = map(data.eyes);
const hair = map(data.brows);
const enamel = map(data.teeth);
const creases = map({ map: data.palm }, true);
const geometryCache = new Map<Surface, THREE.BufferGeometry>();

function bytes(encoded: string) {
  const str = atob(encoded);
  const raw = new Uint8Array(str.length);
  for (let i = 0; i < raw.length; i++) raw[i] = str.charCodeAt(i);
  return raw;
}

function unpack(surface: Surface, rig: Rig) {
  const cached = geometryCache.get(surface);
  if (cached) return cached;
  const geo = new THREE.BufferGeometry();
  const xyz = new Int16Array(bytes(surface.position).buffer);
  const pos = Float32Array.from(xyz, (v, i) => v / 30000 + (i % 3 === 1 ? 1 : 0));
  const lookup = data.bones.map((name) => {
    if (!rig.bones[name]) throw new Error(`Missing Ren joint: ${name}`);
    return rig.boneIndex(name);
  });
  const ids = bytes(surface.joints).map((i) => lookup[i]);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(bytes(surface.normal).buffer), 3, true));
  geo.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(bytes(surface.uv).buffer), 2, true));
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(ids, 4));
  geo.setAttribute('skinWeight', new THREE.BufferAttribute(bytes(surface.weights), 4, true));
  geo.setAttribute('cavity', new THREE.BufferAttribute(bytes(surface.occlusion), 1, true));
  geo.setIndex(new THREE.BufferAttribute(new Uint16Array(bytes(surface.indices).buffer), 1));
  if (surface === data.skin) {
    // Project into the hand's bind frame so skin lines follow the fingers when they curl.
    const origin = rig.bind.handL;
    const z = rig.bind.middle1L.clone().lerp(rig.bind.ring1L, 0.4).sub(origin).normalize();
    const y = z.clone().cross(rig.bind.index1L.clone().sub(rig.bind.pinky1L)).normalize();
    const x = y.clone().cross(z);
    const p = new THREE.Vector3(),
      n = new THREE.Vector3();
    const coords = new Float32Array(pos.length);
    for (let i = 0; i < pos.length / 3; i++) {
      p.fromArray(pos, i * 3);
      if (Math.abs(p.x) < 0.41) continue;
      n.fromBufferAttribute(geo.getAttribute('normal'), i);
      n.x *= Math.sign(p.x);
      p.x = Math.abs(p.x);
      p.sub(origin);
      coords[i * 3] = (p.dot(x) + 0.064) / 0.16;
      coords[i * 3 + 1] = p.dot(z) / 0.2;
      coords[i * 3 + 2] = THREE.MathUtils.smoothstep(n.dot(y), -0.3, 0.62);
    }
    geo.setAttribute('palm', new THREE.BufferAttribute(coords, 3));
    const delta = new Float32Array(pos.length);
    for (const [i, x, y, z] of surface.lids) delta.set([x / 1e5, y / 1e5, z / 1e5], i * 3);
    geo.morphTargetsRelative = true;
    geo.morphAttributes.position = [new THREE.BufferAttribute(delta, 3)];
  }
  geometryCache.set(surface, geo);
  return geo;
}

function skin(uniforms: Uniforms) {
  const mat = new THREE.MeshPhysicalMaterial({
    map: albedo,
    color: '#ddc6b6',
    roughness: 0.5,
    specularIntensity: 0.66,
    envMapIntensity: 0.65,
  });
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms, { uCrease: { value: creases } });
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute float cavity;
        attribute vec3 palm;
        varying vec3 vPalm;
        varying vec4 vBind;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vBind = vec4(position, cavity);
        vPalm = palm;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec4 vBind;
        varying vec3 vPalm;
        uniform sampler2D uCrease;
        uniform vec3 uRim;
        uniform float uRimStrength, uFlash;
        float grain(vec3 p) {
          p = fract(p * vec3(0.15, 0.104, 0.131));
          p += dot(p, p.yzx + 27.69);
          return fract((p.x + p.y) * p.z);
        }`,
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        vec3 p = vBind.xyz;
        float ao = vBind.w;
        float detail = 1.0 - smoothstep(.0007, .0038, length(fwidth(p)));
        float pore = (grain(floor(p * 1380.0)) - .5) * detail;
        float crease = texture2D(uCrease,vPalm.xy).r * vPalm.z;
        diffuseColor.rgb *= vec3(1.) - crease * vec3(.48,.69,.78);
        float beard = 0.0;
        float scar = 0.0;
        if (p.y > 1.59 && p.z > .015) {
          float x = abs(p.x);
          float chin = 1.0 - smoothstep(1.635, 1.658, p.y - max(0., x-.025)*.89);
          float lip = (1.0 - smoothstep(.004, .011, abs(p.y - 1.679 + x*.18))) *
                      (1.0 - smoothstep(.022, .033, x)) * smoothstep(.12, .155, p.z);
          beard = max(chin, lip) * smoothstep(1.599, 1.635, p.y) * smoothstep(.02, .09, p.z);
          vec3 st = p*vec3(1350., 870., 1450.);
          float stubble = grain(floor(st));
          diffuseColor.rgb *= 1.0 - beard * (.45 + (stubble-.5)*detail*.4);
          // Healed slash across the left cheek, not drawn across the eyeball.
          float line = abs(p.x - .050 + (p.y-1.733)*.48 + pore*.0005);
          scar = (1.0-smoothstep(.0004, .0019, line)) * smoothstep(.11,.129,p.z) *
                 smoothstep(1.693,1.713,p.y) * (1.0-smoothstep(1.738,1.744,p.y));
          diffuseColor.rgb *= mix(vec3(1.), vec3(.78,.48,.42), scar);
        }
        diffuseColor.rgb *= (1.0 + pore*.17) * pow(vec3(ao), vec3(.92,1.04,1.13));`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        roughnessFactor = clamp(.47 + pore*.15 + .11*beard + .09*(1.-ao), .33, .73);`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        float relief = pore*.081 + scar*.082 - crease*.37;
        normal = normalize(normal - vec3(dFdx(relief), dFdy(relief), 0.));`,
      )
      .replace(
        '#include <opaque_fragment>',
        `
        float edge = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 2.7);
        outgoingLight += vec3(.14,.033,.013) * edge * ao;
        outgoingLight += uRim * edge * max(0., uRimStrength-.06);
        outgoingLight = mix(outgoingLight, vec3(2.5,1.85,1.25), uFlash);
        #include <opaque_fragment>`,
      );
  };
  return mat;
}

export const REN_MODEL: ModelSpec = {
  joints: Object.fromEntries(Object.entries(data.bind).map(([name, [x, y, z]]) => [name, [x, y, z] as V3])),
  articulation,
  surface: {
    geometry: (rig) => unpack(data.skin, rig),
    material: skin,
    ready: Promise.all(pending),
    animate(mesh, time) {
      const t = (time + 1.16) % 5.37;
      mesh.morphTargetInfluences![0] = 1 - THREE.MathUtils.smoothstep(Math.abs(t - 4), 0, 0.091);
    },
  },
  tailBones: 0,
  furLength: 0,
  furDensity: 0,
  jawScale: 0.19,
  uniforms: ['uIvory', 'uCloth', 'uWrap', 'uHair', 'uSash', 'uGold'],
  params: {},
  accessories(kit) {
    const eyes = kit.bindSkin(
      unpack(data.eyes, kit.rig),
      new THREE.MeshPhysicalMaterial({
        map: iris,
        alphaTest: 0.35,
        color: '#ccd6d8',
        roughness: 0.21,
        clearcoat: 0.22,
        emissive: '#deeafa',
        emissiveMap: iris,
        emissiveIntensity: 0.055,
        clearcoatRoughness: 0.15,
        envMapIntensity: 0.6,
      }),
    );
    eyes.castShadow = false;
    const brows = kit.bindSkin(
      unpack(data.brows, kit.rig),
      new THREE.MeshStandardMaterial({
        map: hair,
        color: '#211617',
        alphaTest: 0.09,
        transparent: true,
        depthWrite: false,
        roughness: 0.85,
        side: THREE.DoubleSide,
      }),
    );
    brows.castShadow = false;
    kit.bindSkin(
      unpack(data.teeth, kit.rig),
      new THREE.MeshStandardMaterial({
        map: enamel,
        color: '#ab9181',
        roughness: 0.47,
      }),
    );
    outfit(kit);
    topknot(kit);
  },
};
