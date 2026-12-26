/**
 * Combat VFX & Booms: dynamic 3D impact lights, fresnel shockwave domes, cracked-stone craters,
 * tumbling rock debris, sparks, streaks, multi-stage explosions, claw arcs and limb trails.
 */
import * as THREE from 'three';
import type { FighterModel } from '../model/fighterModel';
import type { TrailLimb } from '../types';
import { craterTexture } from '../stage/textures';
import { rand } from '../core/math';

function radialTexture(stops: [number, string][]) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [o, col] of stops) grad.addColorStop(o, col);
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function starTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  g.translate(128, 128);
  const glow = g.createRadialGradient(0, 0, 0, 0, 0, 92);
  glow.addColorStop(0, 'rgba(255,255,255,1)');
  glow.addColorStop(0.28, 'rgba(255,230,170,0.85)');
  glow.addColorStop(0.6, 'rgba(255,140,55,0.35)');
  glow.addColorStop(1, 'rgba(255,90,20,0)');
  g.fillStyle = glow;
  g.fillRect(-128, -128, 256, 256);
  g.fillStyle = 'rgba(255,248,225,0.98)';
  for (let i = 0; i < 12; i++) {
    g.save();
    g.rotate((i / 12) * Math.PI * 2 + rand(-0.14, 0.14));
    const len = i % 2 ? rand(62, 92) : rand(96, 128);
    const w = i % 2 ? 5 : 8;
    g.beginPath();
    g.moveTo(0, -w);
    g.lineTo(len, 0);
    g.lineTo(0, w);
    g.fill();
    g.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function clawTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const g = c.getContext('2d')!;
  for (let i = -1; i <= 1; i++) {
    const y = 64 + i * 28;
    const grd = g.createLinearGradient(0, y, 256, y);
    grd.addColorStop(0, 'rgba(255,160,60,0)');
    grd.addColorStop(0.25, 'rgba(255,200,110,0.9)');
    grd.addColorStop(0.7, 'rgba(255,255,240,1)');
    grd.addColorStop(1, 'rgba(255,140,40,0)');
    g.fillStyle = grd;
    g.beginPath();
    g.moveTo(8, y);
    g.quadraticCurveTo(132, y - 16 - i * 4, 248, y + 6);
    g.quadraticCurveTo(132, y - 4 - i * 4, 8, y);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

interface P {
  p: THREE.Vector3;
  v: THREE.Vector3;
  life: number;
  max: number;
  color: THREE.Color;
  size: number;
  gravity: number;
  drag: number;
  streak: boolean;
}

const MAX = 1400;

class Particles {
  readonly points: THREE.Points;
  readonly lines: THREE.LineSegments;
  private list: P[] = [];
  private pPos = new Float32Array(MAX * 3);
  private pCol = new Float32Array(MAX * 3);
  private pSize = new Float32Array(MAX);
  private lPos = new Float32Array(MAX * 6);
  private lCol = new Float32Array(MAX * 6);
  readonly uniforms = { uScale: { value: 500 } };

  constructor() {
    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.BufferAttribute(this.pPos, 3).setUsage(THREE.DynamicDrawUsage));
    pg.setAttribute('color', new THREE.BufferAttribute(this.pCol, 3).setUsage(THREE.DynamicDrawUsage));
    pg.setAttribute('size', new THREE.BufferAttribute(this.pSize, 1).setUsage(THREE.DynamicDrawUsage));
    const pm = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `attribute float size; attribute vec3 color; varying vec3 vC; uniform float uScale;
        void main(){ vC=color; vec4 mv=modelViewMatrix*vec4(position,1.0); gl_PointSize=size*uScale/max(0.1,-mv.z); gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `varying vec3 vC; void main(){ float d=length(gl_PointCoord-0.5); float a=smoothstep(0.5,0.04,d); gl_FragColor=vec4(vC*a,a); }`,
    });
    this.points = new THREE.Points(pg, pm);
    this.points.frustumCulled = false;
    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.BufferAttribute(this.lPos, 3).setUsage(THREE.DynamicDrawUsage));
    lg.setAttribute('color', new THREE.BufferAttribute(this.lCol, 3).setUsage(THREE.DynamicDrawUsage));
    this.lines = new THREE.LineSegments(
      lg,
      new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    this.lines.frustumCulled = false;
  }

  add(p: P) {
    if (this.list.length >= MAX) this.list.shift();
    this.list.push(p);
  }

  update(dt: number) {
    let n = 0;
    let s = 0;
    const alive: P[] = [];
    for (const p of this.list) {
      p.life -= dt;
      if (p.life <= 0) continue;
      p.v.y -= p.gravity * dt;
      p.v.multiplyScalar(Math.exp(-p.drag * dt));
      p.p.addScaledVector(p.v, dt);
      if (p.p.y < 0.02 && p.gravity > 0) {
        p.p.y = 0.02;
        p.v.y *= -0.4;
        p.v.x *= 0.8;
        p.v.z *= 0.8;
      }
      alive.push(p);
      const k = p.life / p.max;
      const i = Math.min(1, k * 2.2);
      this.pPos.set([p.p.x, p.p.y, p.p.z], n * 3);
      this.pCol.set([p.color.r * i, p.color.g * i, p.color.b * i], n * 3);
      this.pSize[n] = p.size * (p.streak ? 0.58 : 0.4 + 0.65 * k);
      n++;
      if (p.streak) {
        const tail = 0.044;
        this.lPos.set([p.p.x, p.p.y, p.p.z, p.p.x - p.v.x * tail, p.p.y - p.v.y * tail, p.p.z - p.v.z * tail], s * 6);
        this.lCol.set([p.color.r * i, p.color.g * i, p.color.b * i, 0, 0, 0], s * 6);
        s++;
      }
    }
    this.list = alive;
    const pg = this.points.geometry;
    pg.setDrawRange(0, n);
    pg.getAttribute('position').needsUpdate = true;
    pg.getAttribute('color').needsUpdate = true;
    pg.getAttribute('size').needsUpdate = true;
    const lg = this.lines.geometry;
    lg.setDrawRange(0, s * 2);
    lg.getAttribute('position').needsUpdate = true;
    lg.getAttribute('color').needsUpdate = true;
  }

  clear() {
    this.list = [];
  }
}

interface Sprite {
  s: THREE.Sprite;
  life: number;
  max: number;
  from: number;
  to: number;
  opacity: number;
  rise: number;
}

interface Ring {
  m: THREE.Mesh;
  life: number;
  max: number;
  from: number;
  to: number;
}

interface Slash {
  m: THREE.Mesh;
  life: number;
  max: number;
  scaleX: number;
  scaleY: number;
}

interface ShockDome {
  m: THREE.Mesh;
  u: { uAlpha: { value: number }; uColor: { value: THREE.Color } };
  life: number;
  max: number;
  from: number;
  to: number;
  flatY: number;
}

interface Debris {
  m: THREE.Mesh;
  v: THREE.Vector3;
  rot: THREE.Vector3;
  life: number;
  max: number;
  baseScale: number;
}

interface Crater {
  m: THREE.Mesh;
  life: number;
  max: number;
}

interface FlashLight {
  light: THREE.PointLight;
  life: number;
  max: number;
  peak: number;
}

class Trail {
  readonly mesh: THREE.Mesh;
  private samples: [THREE.Vector3, THREE.Vector3][] = [];
  private static N = 13;
  private color: THREE.Color;

  constructor(color: THREE.Color) {
    this.color = color;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(Trail.N * 2 * 3), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(Trail.N * 2 * 3), 3).setUsage(THREE.DynamicDrawUsage));
    const idx: number[] = [];
    for (let i = 0; i < Trail.N - 1; i++) {
      const k = i * 2;
      idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
    g.setIndex(idx);
    this.mesh = new THREE.Mesh(
      g,
      new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
    );
    this.mesh.frustumCulled = false;
  }

  step(a: THREE.Vector3 | null, b: THREE.Vector3 | null) {
    if (a && b) this.samples.unshift([a, b]);
    else this.samples.pop();
    if (this.samples.length > Trail.N) this.samples.length = Trail.N;
    const pos = this.mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
    const col = this.mesh.geometry.getAttribute('color') as THREE.BufferAttribute;
    const n = this.samples.length;
    for (let i = 0; i < Trail.N; i++) {
      const s = this.samples[Math.min(i, n - 1)];
      if (!s) break;
      pos.setXYZ(i * 2, s[0].x, s[0].y, s[0].z);
      pos.setXYZ(i * 2 + 1, s[1].x, s[1].y, s[1].z);
      const f = i < n ? Math.pow(1 - i / Trail.N, 1.85) * 1.15 : 0;
      col.setXYZ(i * 2, Math.min(2.6, this.color.r * f + f * 0.45), Math.min(2.4, this.color.g * f + f * 0.35), Math.min(2.2, this.color.b * f + f * 0.2));
      col.setXYZ(i * 2 + 1, this.color.r * f * 0.16, this.color.g * f * 0.16, this.color.b * f * 0.16);
    }
    this.mesh.visible = n > 1;
    pos.needsUpdate = true;
    col.needsUpdate = true;
  }
}

export class FX {
  readonly group = new THREE.Group();
  readonly particles = new Particles();
  private sprites: Sprite[] = [];
  private rings: Ring[] = [];
  private slashes: Slash[] = [];
  private domes: ShockDome[] = [];
  private debris: Debris[] = [];
  private craters: Crater[] = [];
  private lights: FlashLight[] = [];
  private trails = new Map<string, Trail>();

  private starTex = starTexture();
  private clawTex = clawTexture();
  private craterTex = craterTexture();
  private glowTex = radialTexture([
    [0, 'rgba(255,255,255,1)'],
    [0.32, 'rgba(255,235,200,0.55)'],
    [0.7, 'rgba(255,160,80,0.16)'],
    [1, 'rgba(255,120,40,0)'],
  ]);
  private dustTex = radialTexture([
    [0, 'rgba(215,195,165,0.78)'],
    [0.5, 'rgba(155,140,122,0.34)'],
    [1, 'rgba(100,90,82,0)'],
  ]);
  private fireSmokeTex = radialTexture([
    [0, 'rgba(255,200,110,0.92)'],
    [0.35, 'rgba(235,88,20,0.62)'],
    [0.72, 'rgba(65,24,14,0.28)'],
    [1, 'rgba(20,12,10,0)'],
  ]);

  private ringGeo = new THREE.RingGeometry(0.84, 1, 48);
  private slashGeo = new THREE.PlaneGeometry(1, 1);
  private domeGeo = new THREE.SphereGeometry(1, 24, 16);
  private debrisGeo = new THREE.DodecahedronGeometry(1, 0);
  private craterGeo = new THREE.PlaneGeometry(1, 1);
  private rockMat = new THREE.MeshStandardMaterial({ color: '#4c4948', roughness: 0.88, metalness: 0.08 });
  private hotRockMat = new THREE.MeshStandardMaterial({ color: '#38221c', emissive: '#ff4810', emissiveIntensity: 1.5, roughness: 0.7 });

  constructor() {
    this.group.add(this.particles.points, this.particles.lines);
    // Pool of 4 dynamic 3D impact lights
    for (let i = 0; i < 4; i++) {
      const light = new THREE.PointLight('#ff9a38', 0, 12, 1.7);
      this.group.add(light);
      this.lights.push({ light, life: 0, max: 0.15, peak: 0 });
    }
  }

  private flashLight(pos: THREE.Vector3, color: THREE.ColorRepresentation, peak: number, life: number, dist = 11) {
    // pick an inactive light or the one closest to finishing
    let slot = this.lights[0];
    for (const l of this.lights) if (l.life < slot.life) slot = l;
    slot.light.position.copy(pos);
    slot.light.color.set(color);
    slot.light.distance = dist;
    slot.light.intensity = peak;
    slot.peak = peak;
    slot.life = life;
    slot.max = life;
  }

  private dome(pos: THREE.Vector3, color: THREE.ColorRepresentation, from: number, to: number, life: number, flatY = 1) {
    const u = { uAlpha: { value: 1 }, uColor: { value: new THREE.Color(color) } };
    const mat = new THREE.ShaderMaterial({
      uniforms: u,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      vertexShader: `varying vec3 vN; varying vec3 vV;
        void main(){
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vN = normalize(normalMatrix * normal);
          vV = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `uniform float uAlpha; uniform vec3 uColor; varying vec3 vN; varying vec3 vV;
        void main(){
          float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 3.4);
          float a = clamp((0.02 + f * 0.85) * uAlpha, 0.0, 0.9);
          gl_FragColor = vec4(uColor * (0.75 + f * 0.95) * a, a);
        }`,
    });
    const m = new THREE.Mesh(this.domeGeo, mat);
    m.position.copy(pos);
    m.scale.set(from, from * flatY, from);
    this.group.add(m);
    this.domes.push({ m, u, life, max: life, from, to, flatY });
  }

  private spawnDebris(pos: THREE.Vector3, count: number, power = 1, hot = false) {
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(this.debrisGeo, hot && i % 3 === 0 ? this.hotRockMat : this.rockMat);
      const baseScale = rand(0.032, 0.088) * power;
      m.position.set(pos.x + rand(-0.4, 0.4), Math.max(0.08, pos.y + rand(0.02, 0.25)), pos.z + rand(-0.4, 0.4));
      m.scale.set(baseScale * rand(0.7, 1.4), baseScale * rand(0.5, 1.1), baseScale * rand(0.7, 1.4));
      const a = rand(0, Math.PI * 2);
      const spd = rand(2.2, 6.2) * power;
      const v = new THREE.Vector3(Math.cos(a) * spd, rand(3.2, 7.6) * power, Math.sin(a) * spd);
      const rot = new THREE.Vector3(rand(-12, 12), rand(-12, 12), rand(-12, 12));
      this.group.add(m);
      this.debris.push({ m, v, rot, life: rand(0.75, 1.45), max: 1.45, baseScale });
    }
  }

  private spawnCrater(pos: THREE.Vector3, size = 2.4) {
    while (this.craters.length >= 4) {
      const old = this.craters.shift()!;
      this.group.remove(old.m);
      (old.m.material as THREE.Material).dispose();
    }
    const mat = new THREE.MeshBasicMaterial({
      map: this.craterTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.95,
    });
    const m = new THREE.Mesh(this.craterGeo, mat);
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = rand(0, Math.PI * 2);
    m.position.set(pos.x, 0.012 + this.craters.length * 0.002, pos.z);
    m.scale.setScalar(size);
    this.group.add(m);
    this.craters.push({ m, life: 4.5, max: 4.5 });
  }

  private sprite(tex: THREE.Texture, pos: THREE.Vector3, color: THREE.ColorRepresentation, from: number, to: number, life: number, additive: boolean, opacity = 1, rise = 0, hdr = 1) {
    const mat = new THREE.SpriteMaterial({
      map: tex,
      color: new THREE.Color(color).multiplyScalar(hdr),
      transparent: true,
      depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      rotation: rand(0, Math.PI * 2),
      opacity,
    });
    const s = new THREE.Sprite(mat);
    s.position.copy(pos);
    s.scale.setScalar(from);
    this.group.add(s);
    this.sprites.push({ s, life, max: life, from, to, opacity, rise });
  }

  private ring(pos: THREE.Vector3, color: THREE.ColorRepresentation, from: number, to: number, life: number, flat: boolean, camera?: THREE.Camera, hdr = 2) {
    const m = new THREE.Mesh(
      this.ringGeo,
      new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(hdr), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
    );
    m.position.copy(pos);
    if (flat) m.rotation.x = -Math.PI / 2;
    else if (camera) m.quaternion.copy(camera.quaternion);
    m.scale.setScalar(from);
    this.group.add(m);
    this.rings.push({ m, life, max: life, from, to });
  }

  private burst(pos: THREE.Vector3, dir: THREE.Vector3, n: number, color: THREE.ColorRepresentation, speed: number, spread: number, streak: boolean, gravity = 7) {
    const base = new THREE.Color(color);
    for (let i = 0; i < n; i++) {
      const v = new THREE.Vector3(rand(-1, 1), rand(-0.6, 1.15), rand(-1, 1)).normalize().multiplyScalar(spread);
      v.add(dir).normalize().multiplyScalar(speed * rand(0.35, 1.35));
      this.particles.add({
        p: pos.clone(),
        v,
        life: rand(0.2, 0.62),
        max: 0.62,
        color: base.clone().multiplyScalar(rand(1.6, 3.8)),
        size: rand(0.02, 0.052),
        gravity,
        drag: 3.0,
        streak,
      });
    }
  }

  /** Multi-stage explosive boom used for heavy slams, Rage hits, and KOs. */
  boom(pos: THREE.Vector3, scale: number, color: THREE.ColorRepresentation, camera: THREE.Camera) {
    this.flashLight(pos, color, 36 * scale, 0.26, 14);
    this.dome(pos, color, 0.18 * scale, 1.75 * scale, 0.34);
    this.sprite(this.starTex, pos, '#ffdfa8', 0.28 * scale, 1.35 * scale, 0.15, true, 0.95, 0, 1.45);
    this.sprite(this.glowTex, pos, color, 0.45 * scale, 1.65 * scale, 0.22, true, 0.45, 0, 1.1);
    this.ring(pos, '#ffe2b0', 0.12 * scale, 1.4 * scale, 0.26, false, camera, 1.45);
    this.ring(pos, color, 0.2 * scale, 2.15 * scale, 0.36, false, camera, 1.35);
    // Fiery dark-rimmed smoke clouds (normal blend so they frame rather than wash out)
    for (let i = 0; i < Math.round(6 * scale); i++) {
      const p = pos.clone().add(new THREE.Vector3(rand(-0.35, 0.35) * scale, rand(-0.12, 0.3) * scale, rand(-0.35, 0.35) * scale));
      this.sprite(this.fireSmokeTex, p, '#ff8e3a', 0.24 * scale, 0.95 * scale, rand(0.32, 0.62), false, 0.65, rand(0.35, 1.0), 1.0);
    }
    this.burst(pos, new THREE.Vector3(0, 0.6, 0), Math.round(42 * scale), color, 6.4 * scale, 1.5, true, 9);
    this.burst(pos, new THREE.Vector3(0, 0.9, 0), Math.round(18 * scale), '#fff0cc', 4.0 * scale, 1.6, false, 4);
  }

  hit(pos: THREE.Vector3, dir: THREE.Vector3, weight: 'light' | 'medium' | 'heavy', camera: THREE.Camera, counter = false, claw = false) {
    const w = weight === 'heavy' ? 1.45 : weight === 'medium' ? 1.1 : 0.8;
    const col = counter ? '#ff421c' : weight === 'heavy' ? '#ff9432' : '#ffbf66';
    this.flashLight(pos, col, weight === 'heavy' ? 30 : weight === 'medium' ? 18 : 9, weight === 'heavy' ? 0.2 : 0.12);
    this.sprite(this.starTex, pos, counter ? '#ff5530' : '#ffe4b4', 0.2 * w, 0.88 * w, 0.14, true, 0.95, 0, 1.45);
    this.sprite(this.glowTex, pos, col, 0.38 * w, 0.95 * w, 0.18, true, 0.42, 0, 1.05);
    this.burst(pos, dir.clone().multiplyScalar(1.2), Math.round(24 * w), col, 5.4 * w, 0.95, true);
    this.burst(pos, dir, Math.round(10 * w), '#fff4dc', 2.6, 1.25, false, 3);
    if (weight !== 'light') {
      this.ring(pos, counter ? '#ff6a38' : '#ffd094', 0.08, 0.72 * w, 0.22, false, camera, 1.5);
    }
    if (weight === 'heavy' || counter) {
      this.dome(pos, counter ? '#ff4a20' : '#ff9a42', 0.12, 0.88 * w, 0.24);
      this.ring(pos, '#ffe8c0', 0.06, 1.08 * w, 0.28, false, camera, 1.35);
      for (let i = 0; i < 3; i++) {
        const p = pos.clone().add(new THREE.Vector3(rand(-0.18, 0.18), rand(-0.18, 0.18), rand(-0.18, 0.18)));
        this.sprite(this.fireSmokeTex, p, col, 0.2, 0.65 * w, 0.3, false, 0.58, 0.3, 1.0);
      }
    }
    if (claw) this.clawSlash(pos, counter ? '#ff5028' : '#ffaa44', camera, rand(-0.7, 0.7));
  }

  block(pos: THREE.Vector3, dir: THREE.Vector3, camera: THREE.Camera) {
    this.flashLight(pos, '#58b8ff', 18, 0.15, 8);
    this.sprite(this.glowTex, pos, '#7cc8ff', 0.26, 0.9, 0.17, true, 1, 0, 2);
    this.ring(pos, '#8fd2ff', 0.1, 0.56, 0.22, false, camera, 2.4);
    this.dome(pos, '#58b8ff', 0.1, 0.52, 0.18);
    this.burst(pos, dir.clone().negate(), 16, '#9fd8ff', 3.6, 0.85, true);
  }

  armor(pos: THREE.Vector3, camera: THREE.Camera) {
    this.flashLight(pos, '#d8eeff', 28, 0.2, 10);
    this.sprite(this.glowTex, pos, '#ffffff', 0.42, 1.35, 0.22, true, 1, 0, 2.1);
    this.ring(pos, '#ffffff', 0.1, 0.98, 0.28, false, camera, 2.0);
    this.dome(pos, '#b8dcff', 0.15, 0.9, 0.24);
    this.burst(pos, new THREE.Vector3(0, 1, 0), 20, '#d8ecff', 3.8, 1.5, true);
  }

  dust(pos: THREE.Vector3, n: number, spread = 0.42) {
    for (let i = 0; i < n; i++) {
      const p = pos.clone().add(new THREE.Vector3(rand(-spread, spread), rand(0.03, 0.2), rand(-spread, spread)));
      this.sprite(this.dustTex, p, '#a89882', rand(0.2, 0.34), rand(0.65, 1.15), rand(0.5, 0.95), false, 0.58, 0.28);
    }
  }

  slam(pos: THREE.Vector3, camera: THREE.Camera, big = false) {
    const s = big ? 1.4 : 1.0;
    const gpos = pos.clone().setY(0.05);
    this.spawnCrater(gpos, 2.4 * s);
    this.spawnDebris(gpos, big ? 20 : 13, s, big);
    this.flashLight(pos.clone().setY(0.45), '#ff7828', 42 * s, 0.32, 16);
    this.dome(gpos, '#ff7828', 0.25 * s, 2.45 * s, 0.42, 0.52);
    this.ring(pos.clone().setY(0.04), '#ff9c40', 0.22, 3.1 * s, 0.46, true, undefined, 1.7);
    this.ring(pos.clone().setY(0.07), '#ffeac2', 0.1, 1.85 * s, 0.3, true, undefined, 1.5);
    this.ring(pos.clone().setY(0.1), '#ff5018', 0.15, 2.35 * s, 0.38, false, camera, 1.35);
    this.dust(pos, big ? 20 : 14, 0.95 * s);
    for (let i = 0; i < (big ? 8 : 5); i++) {
      const p = pos.clone().add(new THREE.Vector3(rand(-0.55, 0.55) * s, rand(0.08, 0.35), rand(-0.55, 0.55) * s));
      this.sprite(this.fireSmokeTex, p, '#ff7a28', 0.32 * s, 1.25 * s, rand(0.38, 0.72), false, 0.68, rand(0.6, 1.4), 1.0);
    }
    this.burst(pos.clone().setY(0.12), new THREE.Vector3(0, 1.6, 0), big ? 64 : 44, '#ff9838', 6.4 * s, 1.5, true, 12);
    this.sprite(this.glowTex, pos.clone().setY(0.3), '#ff7820', 0.65 * s, 1.85 * s, 0.24, true, 0.5, 0, 1.15);
  }

  clap(pos: THREE.Vector3, camera: THREE.Camera) {
    this.flashLight(pos, '#a8dcff', 42, 0.26, 15);
    this.dome(pos, '#9cd4ff', 0.18, 2.2, 0.36);
    for (let i = 0; i < 4; i++) this.ring(pos, i === 0 ? '#ffffff' : '#9ed8ff', 0.12 + i * 0.1, 1.5 + i * 0.65, 0.28 + i * 0.08, false, camera, 2.0);
    this.sprite(this.starTex, pos, '#e8f6ff', 0.45, 2.1, 0.2, true, 1, 0, 2.4);
    this.burst(pos, new THREE.Vector3(), 36, '#cfeaff', 6.2, 1.7, true, 2);
  }

  /** Triple razor-claw slash arc in 3D space */
  clawSlash(pos: THREE.Vector3, color: THREE.ColorRepresentation, camera: THREE.Camera, angle: number) {
    const m = new THREE.Mesh(
      this.slashGeo,
      new THREE.MeshBasicMaterial({ map: this.clawTex, color: new THREE.Color(color).multiplyScalar(2.6), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    m.position.copy(pos);
    m.quaternion.copy(camera.quaternion);
    m.rotateZ(angle);
    m.scale.set(0.35, 0.32, 1);
    this.group.add(m);
    this.slashes.push({ m, life: 0.22, max: 0.22, scaleX: 2.1, scaleY: 0.85 });
  }

  swordCut(pos: THREE.Vector3, camera: THREE.Camera, color: THREE.ColorRepresentation, angle: number) {
    const shape = new THREE.Shape();
    shape.moveTo(-0.8, -0.18);
    shape.quadraticCurveTo(0.03, 0.52, 0.85, 0.12);
    shape.quadraticCurveTo(0.05, 0.28, -0.8, -0.18);
    const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape, 28), new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(1.7), blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide, transparent: true, depthWrite: false,
    }));
    mesh.position.copy(pos);
    mesh.quaternion.copy(camera.quaternion);
    mesh.rotateZ(angle - 0.5);
    this.group.add(mesh);
    this.slashes.push({ m: mesh, life: 0.2, max: 0.2, scaleX: 1.2, scaleY: 0.9 });
    this.flashLight(pos, color, 14, 0.12, 5);
  }

  /** Big crossing shock slash used by Rage Arts & K.O. */
  slash(pos: THREE.Vector3, color: THREE.ColorRepresentation, camera: THREE.Camera, angle: number) {
    const m = new THREE.Mesh(
      this.slashGeo,
      new THREE.MeshBasicMaterial({ map: this.glowTex, color: new THREE.Color(color).multiplyScalar(3.6), transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }),
    );
    m.position.copy(pos);
    m.quaternion.copy(camera.quaternion);
    m.rotateZ(angle);
    m.scale.set(0.25, 0.1, 1);
    this.group.add(m);
    this.slashes.push({ m, life: 0.26, max: 0.26, scaleX: 4.8, scaleY: 0.14 });
  }

  rageBurst(pos: THREE.Vector3, camera: THREE.Camera) {
    this.flashLight(pos, '#ff2610', 52, 0.45, 16);
    this.dome(pos, '#ff2e12', 0.2, 2.4, 0.48);
    this.sprite(this.glowTex, pos, '#ff2a10', 0.6, 3.5, 0.55, true, 0.95, 0, 1.8);
    this.ring(pos, '#ff4820', 0.2, 2.6, 0.48, false, camera, 2.4);
    this.ring(pos.clone().setY(0.06), '#ff3010', 0.25, 3.2, 0.55, true, undefined, 2.4);
    // Rising fiery aura pillar sprites
    for (let i = 0; i < 8; i++) {
      const p = pos.clone().add(new THREE.Vector3(rand(-0.35, 0.35), rand(-0.6, 0.6), rand(-0.35, 0.35)));
      this.sprite(this.fireSmokeTex, p, '#ff3410', 0.35, 1.35, rand(0.45, 0.8), true, 0.75, rand(1.2, 2.6), 1.6);
    }
    this.burst(pos, new THREE.Vector3(0, 1.2, 0), 54, '#ff5a20', 5.2, 1.6, true, -1.2);
  }

  /** Huge dramatic K.O. detonation */
  koBoom(pos: THREE.Vector3, camera: THREE.Camera) {
    this.boom(pos, 1.45, '#ff5518', camera);
    this.slash(pos, '#ffd88a', camera, 0.65);
    this.slash(pos, '#ff5822', camera, -0.65);
    this.spawnDebris(pos.clone().setY(0.15), 14, 1.15, true);
  }

  ember(pos: THREE.Vector3, color: THREE.ColorRepresentation = '#ff3a12') {
    this.particles.add({
      p: pos.clone().add(new THREE.Vector3(rand(-0.34, 0.34), rand(-0.6, 0.45), rand(-0.34, 0.34))),
      v: new THREE.Vector3(rand(-0.24, 0.24), rand(0.45, 1.25), rand(-0.24, 0.24)),
      life: rand(0.45, 0.95),
      max: 0.95,
      color: new THREE.Color(color).multiplyScalar(2.8),
      size: rand(0.022, 0.055),
      gravity: -0.5,
      drag: 0.55,
      streak: false,
    });
  }

  /** feed limb trail samples; call once per simulation step */
  trail(model: FighterModel, limb: TrailLimb, active: boolean, color: THREE.ColorRepresentation) {
    const key = `${model.group.uuid}-${limb}`;
    let t = this.trails.get(key);
    if (!t) {
      if (!active) return;
      t = new Trail(new THREE.Color(color).multiplyScalar(1.9));
      this.trails.set(key, t);
      this.group.add(t.mesh);
    }
    if (!active) {
      t.step(null, null);
      return;
    }
    if (limb === 'weapon') {
      t.step(model.weaponPoint(1, new THREE.Vector3()), model.weaponPoint(0.05, new THREE.Vector3()));
      return;
    }
    const hand = limb.startsWith('hand');
    const side = limb.endsWith('L') ? 'L' : 'R';
    const end = model.strikePoint(limb, new THREE.Vector3());
    const mid = model.boneWorld(hand ? `farm${side}` : `shin${side}`, new THREE.Vector3());
    const dir = end.clone().sub(mid).normalize();
    const reach = hand ? (model.rig.bones[`middle1${side}`] ? .045 : .19) : .16;
    t.step(end.clone().addScaledVector(dir, reach), end.clone().addScaledVector(dir, hand ? -0.12 : -0.22));
  }

  update(dt: number) {
    this.particles.update(dt);
    for (const l of this.lights) {
      if (l.life <= 0) continue;
      l.life = Math.max(0, l.life - dt);
      const k = l.life / l.max;
      l.light.intensity = l.peak * k * k;
    }
    this.sprites = this.sprites.filter((s) => {
      s.life -= dt;
      if (s.life <= 0) {
        this.group.remove(s.s);
        s.s.material.dispose();
        return false;
      }
      const k = 1 - s.life / s.max;
      s.s.scale.setScalar(s.from + (s.to - s.from) * (1 - Math.pow(1 - k, 3)));
      s.s.position.y += s.rise * dt;
      s.s.material.opacity = s.opacity * Math.min(1, (1 - k) * 1.6);
      return true;
    });
    this.rings = this.rings.filter((r) => {
      r.life -= dt;
      if (r.life <= 0) {
        this.group.remove(r.m);
        (r.m.material as THREE.Material).dispose();
        return false;
      }
      const k = 1 - r.life / r.max;
      r.m.scale.setScalar(r.from + (r.to - r.from) * (1 - Math.pow(1 - k, 2.5)));
      (r.m.material as THREE.MeshBasicMaterial).opacity = 1 - k;
      return true;
    });
    this.domes = this.domes.filter((d) => {
      d.life -= dt;
      if (d.life <= 0) {
        this.group.remove(d.m);
        (d.m.material as THREE.Material).dispose();
        return false;
      }
      const k = 1 - d.life / d.max;
      const sc = d.from + (d.to - d.from) * (1 - Math.pow(1 - k, 2.6));
      d.m.scale.set(sc, sc * d.flatY, sc);
      d.u.uAlpha.value = Math.pow(1 - k, 1.5);
      return true;
    });
    this.slashes = this.slashes.filter((s) => {
      s.life -= dt;
      if (s.life <= 0) {
        this.group.remove(s.m);
        (s.m.material as THREE.Material).dispose();
        if (s.m.geometry !== this.slashGeo) s.m.geometry.dispose();
        return false;
      }
      const k = 1 - s.life / s.max;
      s.m.scale.set(0.35 + k * s.scaleX, s.scaleY * (1 - k * 0.75) + 0.01, 1);
      (s.m.material as THREE.MeshBasicMaterial).opacity = 1 - k * k;
      return true;
    });
    this.debris = this.debris.filter((d) => {
      d.life -= dt;
      if (d.life <= 0) {
        this.group.remove(d.m);
        return false;
      }
      d.v.y -= 17.5 * dt;
      d.m.position.addScaledVector(d.v, dt);
      d.m.rotation.x += d.rot.x * dt;
      d.m.rotation.y += d.rot.y * dt;
      d.m.rotation.z += d.rot.z * dt;
      if (d.m.position.y < d.baseScale * 0.5) {
        d.m.position.y = d.baseScale * 0.5;
        d.v.y *= -0.42;
        d.v.x *= 0.72;
        d.v.z *= 0.72;
        d.rot.multiplyScalar(0.75);
      }
      if (d.life < 0.3) d.m.scale.multiplyScalar(0.92);
      return true;
    });
    this.craters = this.craters.filter((c) => {
      c.life -= dt;
      if (c.life <= 0) {
        this.group.remove(c.m);
        (c.m.material as THREE.Material).dispose();
        return false;
      }
      (c.m.material as THREE.MeshBasicMaterial).opacity = Math.min(0.92, (c.life / c.max) * 2.2);
      return true;
    });
  }

  clear() {
    this.particles.clear();
    for (const s of this.sprites) {
      this.group.remove(s.s);
      s.s.material.dispose();
    }
    this.sprites = [];
    for (const r of this.rings) {
      this.group.remove(r.m);
      (r.m.material as THREE.Material).dispose();
    }
    this.rings = [];
    for (const s of this.slashes) {
      this.group.remove(s.m);
      (s.m.material as THREE.Material).dispose();
      if (s.m.geometry !== this.slashGeo) s.m.geometry.dispose();
    }
    this.slashes = [];
    for (const l of this.lights) {
      l.life = 0;
      l.light.intensity = 0;
    }
    for (const c of this.craters) {
      this.group.remove(c.m);
      (c.m.material as THREE.Material).dispose();
    }
    this.craters = [];
    for (const d of this.debris) this.group.remove(d.m);
    this.debris = [];
    for (const d of this.domes) {
      this.group.remove(d.m);
      (d.m.material as THREE.Material).dispose();
    }
    this.domes = [];
    for (const t of this.trails.values()) {
      this.group.remove(t.mesh);
      t.mesh.geometry.dispose();
      (t.mesh.material as THREE.Material).dispose();
    }
    this.trails.clear();
  }
}
