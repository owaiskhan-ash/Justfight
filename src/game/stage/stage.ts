/** "Temple of the Blood Moon" — sky, arena, temple ruins, fire, jungle, atmosphere and light rig. */
import * as THREE from 'three';
import { bannerTexture, floorRoughnessTexture, floorTexture, leafTexture, mistTexture, rayTexture, runeTexture } from './textures';

const PLATFORM = 8.8;
const MOON_DIR = new THREE.Vector3(-0.34, 0.2, -0.92).normalize();

const SKY_FRAG = /* glsl */ `
uniform float uTime;
uniform vec3 uMoon;
varying vec3 vDir;
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float a=0.5, s=0.0; for(int i=0;i<5;i++){ s+=a*n2(p); p*=2.03; a*=0.5; } return s; }
void main(){
  vec3 d = normalize(vDir);
  float h = d.y;
  vec3 zenith = vec3(0.004, 0.011, 0.028);
  vec3 horizon = vec3(0.016, 0.075, 0.102);
  vec3 col = mix(horizon, zenith, smoothstep(0.0, 0.5, h));
  float md = dot(d, uMoon);
  col += vec3(0.55, 0.12, 0.03) * pow(max(md, 0.0), 22.0) * 0.55;
  col += vec3(1.0, 0.36, 0.1) * pow(max(md, 0.0), 420.0) * 0.8;
  // stars
  vec2 sp = vec2(atan(d.z, d.x) * 160.0, d.y * 260.0);
  float star = step(0.9965, h21(floor(sp))) * smoothstep(0.45, 0.0, length(fract(sp) - 0.5));
  col += vec3(0.8, 0.9, 1.0) * star * smoothstep(0.02, 0.25, h) * (0.6 + 0.4 * sin(uTime * 2.0 + sp.x));
  // moon disc with maria
  float disc = smoothstep(0.99505, 0.99535, md);
  if (disc > 0.0) {
    vec3 side = normalize(cross(uMoon, vec3(0,1,0)));
    vec3 up = cross(side, uMoon);
    vec2 m = vec2(dot(d, side), dot(d, up)) * 22.0;
    float crater = fbm(m * 2.2 + 3.0);
    vec3 moon = mix(vec3(1.0, 0.56, 0.26), vec3(0.62, 0.2, 0.08), smoothstep(0.4, 0.68, crater));
    moon *= 1.0 - 0.35 * smoothstep(0.5, 1.0, length(m) / 2.2);
    col = mix(col, moon * 2.1, disc);
  }
  // drifting clouds
  if (h > -0.02) {
    vec2 cp = d.xz / (h + 0.18);
    float c = fbm(cp * 1.4 + vec2(uTime * 0.008, 0.0));
    float cov = smoothstep(0.5, 0.82, c) * smoothstep(-0.02, 0.08, h) * smoothstep(0.75, 0.2, h);
    vec3 cloud = mix(vec3(0.012, 0.035, 0.055), vec3(0.42, 0.13, 0.05), pow(max(md, 0.0), 9.0));
    col = mix(col, cloud, cov * 0.88);
  }
  col = mix(col, vec3(0.006, 0.022, 0.03), smoothstep(0.0, -0.15, h));
  gl_FragColor = vec4(col, 1.0);
}`;

const FLAME_VERT = /* glsl */ `
uniform float uScale;
varying vec2 vUv;
void main(){
  vUv = uv;
  vec3 c = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  vec3 right = normalize(vec3(viewMatrix[0][0], 0.0, viewMatrix[2][0]));
  vec3 w = c + right * position.x * uScale + vec3(0.0, position.y * uScale, 0.0);
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}`;

const FLAME_FRAG = /* glsl */ `
uniform float uTime;
uniform float uSeed;
varying vec2 vUv;
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
void main(){
  float x = vUv.x - 0.5, y = vUv.y;
  float n = n2(vec2(x * 7.0 + uSeed, y * 5.0 - uTime * 4.2)) * 0.65 + n2(vec2(x * 15.0, y * 11.0 - uTime * 7.0 + uSeed)) * 0.35;
  float w = 0.36 * (1.0 - y * 0.75);
  float s = 1.0 - smoothstep(w * 0.25, w, abs(x + (n - 0.5) * 0.42 * y));
  s *= 1.0 - smoothstep(0.3, 1.0, y + (n - 0.5) * 0.85);
  s *= smoothstep(0.0, 0.12, y);
  vec3 col = mix(vec3(1.0, 0.16, 0.01), vec3(1.0, 0.55, 0.08), smoothstep(0.25, 0.75, s));
  col = mix(col, vec3(1.0, 0.92, 0.6), smoothstep(0.72, 1.0, s) * (1.0 - y));
  gl_FragColor = vec4(col * s * 2.2, s);
}`;

export class Stage {
  readonly group = new THREE.Group();
  readonly key: THREE.DirectionalLight;
  private lights: { l: THREE.PointLight; base: number; seed: number }[] = [];
  private timeUniform = { value: 0 };
  private rune: THREE.MeshBasicMaterial;
  private banners: { mesh: THREE.Mesh; base: Float32Array; seed: number }[] = [];
  private mist: THREE.Mesh[] = [];
  private rays: THREE.Mesh[] = [];
  private lanterns: { group: THREE.Group; seed: number }[] = [];
  private rageTint = 0;

  constructor() {
    const g = this.group;

    /* ── sky ── */
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(180, 48, 24),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: { uTime: this.timeUniform, uMoon: { value: MOON_DIR } },
        vertexShader: `varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: SKY_FRAG,
      }),
    );
    sky.renderOrder = -10;
    g.add(sky);

    /* ── lights ── */
    g.add(new THREE.HemisphereLight('#6ea6cc', '#3a2416', 1.05));
    const key = new THREE.DirectionalLight('#dbe8ff', 2.3);
    key.position.set(-3.5, 7, 5.5);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.left = -4.5;
    key.shadow.camera.right = 4.5;
    key.shadow.camera.top = 4.5;
    key.shadow.camera.bottom = -4.5;
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 22;
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.025;
    g.add(key, key.target);
    this.key = key;
    const rimWarm = new THREE.DirectionalLight('#ff7426', 2.6);
    rimWarm.position.set(6, 3.2, -5.5);
    const rimCool = new THREE.DirectionalLight('#2f8cff', 1.5);
    rimCool.position.set(-7, 3.5, -4);
    const fill = new THREE.DirectionalLight('#ffd2a8', 0.95);
    fill.position.set(4, 1.6, 6);
    g.add(rimWarm, rimCool, fill);

    /* ── platform ── */
    const floorMap = floorTexture(2048, PLATFORM);
    const roughMap = floorRoughnessTexture(1024, PLATFORM);
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(PLATFORM, 96),
      new THREE.MeshPhysicalMaterial({
        map: floorMap,
        bumpMap: floorMap,
        bumpScale: 2.2,
        roughnessMap: roughMap,
        roughness: 0.72,
        metalness: 0.16,
        clearcoat: 0.35,
        clearcoatRoughness: 0.4,
        envMapIntensity: 0.9,
      }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    g.add(floor);
    const stone = new THREE.MeshPhysicalMaterial({ color: '#4a4f58', roughness: 0.8, metalness: 0.05, clearcoat: 0.15, clearcoatRoughness: 0.6, envMapIntensity: 0.8 });
    const stoneDark = new THREE.MeshPhysicalMaterial({ color: '#262b33', roughness: 0.85, clearcoat: 0.12, clearcoatRoughness: 0.65, envMapIntensity: 0.7 });
    const bronzeTrim = new THREE.MeshPhysicalMaterial({ color: '#8f6428', roughness: 0.3, metalness: 0.85, clearcoat: 0.4, clearcoatRoughness: 0.25, envMapIntensity: 1.3 });
    const side = new THREE.Mesh(new THREE.CylinderGeometry(PLATFORM, PLATFORM + 0.25, 0.7, 96, 1, true), stoneDark);
    side.position.y = -0.35;
    g.add(side);
    const lip = new THREE.Mesh(new THREE.TorusGeometry(PLATFORM, 0.1, 10, 128), stone);
    lip.rotation.x = Math.PI / 2;
    lip.position.y = -0.04;
    g.add(lip);
    const goldBand = new THREE.Mesh(new THREE.TorusGeometry(PLATFORM + 0.02, 0.028, 8, 128), bronzeTrim);
    goldBand.rotation.x = Math.PI / 2;
    goldBand.position.y = 0.01;
    g.add(goldBand);
    for (const [r, y] of [
      [PLATFORM + 0.9, -0.62],
      [PLATFORM + 1.7, -0.86],
    ]) {
      const step = new THREE.Mesh(new THREE.CylinderGeometry(r, r + 0.1, 0.24, 72), stoneDark);
      step.position.y = y;
      g.add(step);
    }
    const ground = new THREE.Mesh(new THREE.CircleGeometry(120, 64), new THREE.MeshStandardMaterial({ color: '#0a1816', roughness: 1 }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -1;
    g.add(ground);

    this.rune = new THREE.MeshBasicMaterial({
      map: runeTexture(2048, PLATFORM, 7.75),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const runes = new THREE.Mesh(new THREE.CircleGeometry(PLATFORM, 96), this.rune);
    runes.rotation.x = -Math.PI / 2;
    runes.position.y = 0.004;
    g.add(runes);

    this.buildBraziers(stone);
    this.buildArchway(stone, stoneDark, bronzeTrim);
    this.buildPillars(stone, stoneDark);
    this.buildBanners();
    this.buildTemple();
    this.buildMountains();
    this.buildJungle();
    this.buildParticles();
    this.buildAtmosphere();
  }

  private buildBraziers(stone: THREE.Material) {
    const bronze = new THREE.MeshStandardMaterial({ color: '#6d4a22', roughness: 0.45, metalness: 0.8 });
    const profile = [
      [0.0, 0.0],
      [0.18, 0.02],
      [0.14, 0.12],
      [0.22, 0.18],
      [0.46, 0.36],
      [0.52, 0.46],
      [0.45, 0.46],
      [0.4, 0.4],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    const bowl = new THREE.LatheGeometry(profile, 28);
    const spots: [number, number, boolean][] = [
      [-6.4, -8.4, true],
      [6.4, -8.4, true],
      [-10.4, 2.6, true],
      [10.4, 2.6, true],
      [-5.6, 9.6, false],
      [5.6, 9.6, false],
    ];
    spots.forEach(([x, z, lit], i) => {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 1.25, 8), stone);
      base.position.set(x, -0.38, z);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.12, 0.72), stone);
      cap.position.set(x, 0.3, z);
      const b = new THREE.Mesh(bowl, bronze);
      b.position.set(x, 0.34, z);
      this.group.add(base, cap, b);
      for (let k = 0; k < 2; k++) {
        const geo = new THREE.PlaneGeometry(1, 1);
        geo.translate(0, 0.5, 0);
        const flame = new THREE.Mesh(
          geo,
          new THREE.ShaderMaterial({
            uniforms: { uTime: this.timeUniform, uSeed: { value: i * 7.3 + k * 3.1 }, uScale: { value: k ? 0.8 : 1.25 } },
            vertexShader: FLAME_VERT,
            fragmentShader: FLAME_FRAG,
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
          }),
        );
        flame.position.set(x, 0.7 + k * 0.03, z);
        flame.frustumCulled = false;
        this.group.add(flame);
      }
      if (lit) {
        const l = new THREE.PointLight('#ff7d2c', 34, 17, 1.8);
        l.position.set(x * 0.96, 1.45, z * 0.96);
        this.group.add(l);
        this.lights.push({ l, base: 34, seed: i * 1.7 });
      }
    });
  }

  private buildArchway(stone: THREE.Material, dark: THREE.Material, bronze: THREE.Material) {
    const gate = new THREE.Group();
    gate.position.set(0, -1, -14.8);
    const lanternGlow = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffaa40').multiplyScalar(2.4), fog: false });
    const runeGlow = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff6a22').multiplyScalar(1.9) });

    // Twin monolith gate pillars
    for (const s of [-1, 1]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.58, 7.4, 12), dark);
      col.position.set(s * 4.5, 3.7, 0);
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.85, 1.65), stone);
      base.position.set(s * 4.5, 0.42, 0);
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.08, 8, 24), bronze);
      collar.rotation.x = Math.PI / 2;
      collar.position.set(s * 4.5, 5.9, 0);
      // vertical glowing rune strip facing the arena
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 3.6), runeGlow);
      strip.position.set(s * 4.5, 3.3, 0.53);
      gate.add(col, base, collar, strip);

      // Hanging temple lantern on inner bracket
      const hang = new THREE.Group();
      hang.position.set(s * 3.55, 6.2, 0.15);
      const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.9, 6), bronze);
      chain.position.y = -0.45;
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.24, 6), dark);
      cap.position.y = -0.95;
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.16, 0.48, 6), lanternGlow);
      core.position.y = -1.28;
      const bottom = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.14, 0.12, 6), bronze);
      bottom.position.y = -1.56;
      hang.add(chain, cap, core, bottom);
      gate.add(hang);
      this.lanterns.push({ group: hang, seed: s * 2.4 });
    }

    // Lower crossbeam & upper ceremonial lintel with upturned eaves
    const beamLow = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.5, 0.72), dark);
    beamLow.position.set(0, 6.3, 0);
    const beamTop = new THREE.Mesh(new THREE.BoxGeometry(12.6, 0.65, 1.05), stone);
    beamTop.position.set(0, 7.55, 0);
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(13.2, 0.22, 1.25), dark);
    ridge.position.set(0, 7.98, 0);
    const crest = new THREE.Mesh(new THREE.OctahedronGeometry(0.42), bronze);
    crest.position.set(0, 8.45, 0);
    crest.scale.set(1.4, 1, 0.5);
    gate.add(beamLow, beamTop, ridge, crest);

    // Upturned curved roof horns
    for (const s of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.5, 4), dark);
      horn.position.set(s * 6.75, 8.2, 0);
      horn.rotation.z = -s * 1.15;
      horn.rotation.y = Math.PI / 4;
      gate.add(horn);
    }
    this.group.add(gate);
  }

  private buildPillars(stone: THREE.Material, dark: THREE.Material) {
    const rand = mulberry(11);
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2 + 0.17;
      const r = 13.2 + rand() * 1.8;
      const x = Math.sin(a) * r;
      const z = Math.cos(a) * r;
      // keep the front low so the camera is never blocked
      const front = z > 6;
      const h = front ? 1.2 + rand() * 1.2 : 2.4 + rand() * 4.2;
      const geo = new THREE.CylinderGeometry(0.42, 0.5, h, 12, 6);
      const p = geo.getAttribute('position') as THREE.BufferAttribute;
      for (let v = 0; v < p.count; v++) {
        const k = 1 + (rand() - 0.5) * 0.1;
        p.setXYZ(v, p.getX(v) * k, p.getY(v) + (p.getY(v) > h / 2 - 0.01 ? (rand() - 0.5) * 0.4 : 0), p.getZ(v) * k);
      }
      geo.computeVertexNormals();
      const pillar = new THREE.Mesh(geo, i % 3 ? stone : dark);
      pillar.position.set(x, h / 2 - 1, z);
      this.group.add(pillar);
      const foot = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.3, 1.3), dark);
      foot.position.set(x, -0.85, z);
      foot.rotation.y = a;
      this.group.add(foot);
      if (!front && h > 4.2) {
        const cap = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.34, 1.25), stone);
        cap.position.set(x, h - 1 + 0.1, z);
        cap.rotation.y = a + rand() * 0.2;
        this.group.add(cap);
      }
    }
    for (let i = 0; i < 70; i++) {
      const a = rand() * Math.PI * 2;
      const r = 10.4 + rand() * 3.5;
      const s = 0.12 + rand() * 0.42;
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), rand() > 0.5 ? stone : dark);
      rock.position.set(Math.sin(a) * r, -0.98 + s * 0.4, Math.cos(a) * r);
      rock.rotation.set(rand() * 3, rand() * 3, rand() * 3);
      this.group.add(rock);
    }
  }

  private buildBanners() {
    const tiger = bannerTexture('tiger');
    const gorilla = bannerTexture('gorilla');
    const pole = new THREE.MeshStandardMaterial({ color: '#2a1a10', roughness: 0.7 });
    const gold = new THREE.MeshStandardMaterial({ color: '#b88a3c', roughness: 0.35, metalness: 0.85 });
    const spots: [number, number, THREE.Texture][] = [
      [-4.1, -10.6, tiger],
      [4.1, -10.6, gorilla],
      [-10.4, -4.8, gorilla],
      [10.4, -4.8, tiger],
    ];
    spots.forEach(([x, z, map], i) => {
      const yaw = Math.atan2(-x, -z);
      const holder = new THREE.Group();
      holder.position.set(x, 0, z);
      holder.rotation.y = yaw;
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 5.2, 8), pole);
      p.position.set(0, 1.5, -0.08);
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.7, 8), pole);
      bar.rotation.z = Math.PI / 2;
      bar.position.y = 4.0;
      const tip = new THREE.Mesh(new THREE.OctahedronGeometry(0.14), gold);
      tip.position.set(0, 4.25, -0.08);
      const geo = new THREE.PlaneGeometry(1.45, 3.4, 8, 14);
      const cloth = new THREE.Mesh(
        geo,
        new THREE.MeshStandardMaterial({ map, side: THREE.DoubleSide, roughness: 0.8, alphaTest: 0.5, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.1 }),
      );
      cloth.position.y = 2.28;
      holder.add(p, bar, tip, cloth);
      this.group.add(holder);
      this.banners.push({ mesh: cloth, base: (geo.getAttribute('position').array as Float32Array).slice(), seed: i * 2.1 });
    });
  }

  private buildTemple() {
    const rand = mulberry(31);
    const wall = new THREE.MeshStandardMaterial({ color: '#16232c', roughness: 0.95 });
    const roof = new THREE.MeshStandardMaterial({ color: '#0d151c', roughness: 0.8 });
    const windowGeo = new THREE.PlaneGeometry(0.34, 0.62);
    const windowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffae45').multiplyScalar(1.7), fog: false });
    const windows = new THREE.InstancedMesh(windowGeo, windowMat, 420);
    let w = 0;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const towers: [number, number, number, number][] = [
      [0, -44, 11, 4],
      [-13, -38, 6.5, 3],
      [13, -39, 7, 3],
      [-27, -33, 5, 2],
      [28, -30, 5.5, 3],
      [-42, -12, 7, 3],
      [42, -8, 6, 3],
      [-38, 22, 5, 2],
      [37, 24, 6, 3],
      [6, 46, 6, 3],
      [-18, 42, 4, 2],
    ];
    for (const [x, z, width, tiers] of towers) {
      let y = -1;
      let wd = width;
      const yaw = Math.atan2(-x, -z);
      const holder = new THREE.Group();
      holder.position.set(x, 0, z);
      holder.rotation.y = yaw;
      for (let t = 0; t < tiers; t++) {
        const h = 2.6 - t * 0.2;
        const body = new THREE.Mesh(new THREE.BoxGeometry(wd, h, wd * 0.6), wall);
        body.position.y = y + h / 2;
        holder.add(body);
        const count = Math.floor(wd / 1.2);
        for (let k = 0; k < count && w < 420; k++) {
          if (rand() > 0.55) continue;
          const lx = -wd / 2 + (k + 0.5) * (wd / count);
          const pos = new THREE.Vector3(lx, y + h * 0.45, wd * 0.3 + 0.02).applyAxisAngle(THREE.Object3D.DEFAULT_UP, yaw);
          pos.x += x;
          pos.z += z;
          q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, yaw);
          m.compose(pos, q, new THREE.Vector3(1, 1, 1));
          windows.setMatrixAt(w++, m);
        }
        y += h;
        const eave = new THREE.Mesh(new THREE.ConeGeometry(wd * 0.82, 1.35, 4, 1), roof);
        eave.rotation.y = Math.PI / 4;
        eave.scale.z = 0.66;
        eave.position.y = y + 0.55;
        holder.add(eave);
        y += 0.55;
        wd *= 0.72;
      }
      const spire = new THREE.Mesh(new THREE.ConeGeometry(0.25, 2.2, 6), roof);
      spire.position.y = y + 1.4;
      holder.add(spire);
      this.group.add(holder);
    }
    windows.count = w;
    this.group.add(windows);
  }

  private buildMountains() {
    const rand = mulberry(57);
    const mats = [
      new THREE.MeshBasicMaterial({ color: '#082029', fog: false }),
      new THREE.MeshBasicMaterial({ color: '#06171f', fog: false }),
    ];
    for (let i = 0; i < 46; i++) {
      const a = (i / 46) * Math.PI * 2;
      const r = 88 + rand() * 22 + (i % 2) * 8;
      const h = 9 + rand() * 20;
      const geo = new THREE.ConeGeometry(13 + rand() * 10, h, 6, 3);
      const p = geo.getAttribute('position') as THREE.BufferAttribute;
      for (let v = 0; v < p.count; v++) {
        if (p.getY(v) < h / 2 - 0.1 && p.getY(v) > -h / 2 + 0.1) {
          p.setX(v, p.getX(v) * (0.7 + rand() * 0.6));
          p.setZ(v, p.getZ(v) * (0.7 + rand() * 0.6));
        }
      }
      const mt = new THREE.Mesh(geo, mats[i % 2]);
      mt.position.set(Math.sin(a) * r, h / 2 - 4, Math.cos(a) * r);
      this.group.add(mt);
    }
  }

  private buildJungle() {
    const rand = mulberry(73);
    const map = leafTexture();
    const card = new THREE.PlaneGeometry(1, 1);
    const card2 = card.clone().rotateY(Math.PI / 2);
    const leafMat = new THREE.MeshStandardMaterial({ map, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.9, color: '#4f7a70' });
    const count = 260;
    const meshes = [new THREE.InstancedMesh(card, leafMat, count), new THREE.InstancedMesh(card2, leafMat, count)];
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#1a120c', roughness: 1 });
    const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.3, 1, 6), trunkMat, 70);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    let t = 0;
    for (let i = 0; i < count; i++) {
      const a = rand() * Math.PI * 2;
      const r = 17 + rand() * 13;
      const low = i % 3 === 0;
      const x = Math.sin(a) * r;
      const z = Math.cos(a) * r;
      const s = low ? 2 + rand() * 2 : 3 + rand() * 3.5;
      const y = low ? -0.6 + rand() * 0.5 : 2 + rand() * 3.5;
      q.setFromEuler(new THREE.Euler(rand() * 0.4 - 0.2, rand() * Math.PI, rand() * 0.6 - 0.3));
      m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(s, s * 0.85, s));
      for (const mesh of meshes) mesh.setMatrixAt(i, m);
      if (!low && t < 70) {
        const h = y + 1;
        q.identity();
        m.compose(new THREE.Vector3(x, h / 2 - 1, z), q, new THREE.Vector3(1, h, 1));
        trunks.setMatrixAt(t++, m);
      }
    }
    trunks.count = t;
    this.group.add(...meshes, trunks);
  }

  private buildParticles() {
    const make = (count: number, vertex: string, color: string, size: number) => {
      const seeds = new Float32Array(count * 4);
      for (let i = 0; i < count * 4; i++) seeds[i] = Math.random();
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
      geo.setAttribute('seed', new THREE.BufferAttribute(seeds, 4));
      const mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uTime: this.timeUniform, uColor: { value: new THREE.Color(color).multiplyScalar(2.5) }, uSize: { value: size } },
        vertexShader: `attribute vec4 seed; uniform float uTime; uniform float uSize; varying float vA;
          void main(){ ${vertex}
            vec4 mv = modelViewMatrix * vec4(p, 1.0);
            gl_PointSize = uSize * (0.5 + seed.w) * 420.0 / max(0.5, -mv.z);
            gl_Position = projectionMatrix * mv; }`,
        fragmentShader: `uniform vec3 uColor; varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d) * vA; gl_FragColor = vec4(uColor * a, a); }`,
      });
      const pts = new THREE.Points(geo, mat);
      pts.frustumCulled = false;
      this.group.add(pts);
    };
    // fireflies
    make(
      130,
      `float a = seed.x * 6.2831; float r = 9.5 + seed.y * 11.0;
       vec3 p = vec3(sin(a)*r, 0.2 + seed.z*3.4, cos(a)*r);
       p.x += sin(uTime*0.5 + seed.w*30.0)*0.8; p.y += sin(uTime*0.8 + seed.x*40.0)*0.4; p.z += cos(uTime*0.4 + seed.y*20.0)*0.8;
       vA = 0.35 + 0.65 * max(0.0, sin(uTime*2.0 + seed.w*25.0));`,
      '#b8ff6a',
      0.018,
    );
    // embers from the braziers and drifting over the arena
    make(
      220,
      `float life = fract(uTime*(0.09 + seed.y*0.12) + seed.x);
       float pick = floor(seed.z*4.0);
       vec2 c = pick < 1.0 ? vec2(-6.4,-8.4) : pick < 2.0 ? vec2(6.4,-8.4) : pick < 3.0 ? vec2(-10.4,2.6) : vec2(10.4,2.6);
       vec3 p = vec3(c.x + sin(life*9.0 + seed.w*20.0)*0.45*life + life*1.4*(seed.w-0.5), 0.9 + life*5.5, c.y + cos(life*7.0 + seed.x*20.0)*0.45*life);
       vA = (1.0 - life) * smoothstep(0.0, 0.08, life);`,
      '#ff7420',
      0.014,
    );
  }

  private buildAtmosphere() {
    const mistMap = mistTexture();
    const mistMat = new THREE.MeshBasicMaterial({ map: mistMap, color: '#3f7f8c', transparent: true, opacity: 0.3, depthWrite: false });
    const rand = mulberry(3);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const r = 13 + rand() * 9;
      const mm = new THREE.Mesh(new THREE.PlaneGeometry(13, 13), mistMat);
      mm.rotation.x = -Math.PI / 2;
      mm.position.set(Math.sin(a) * r, -0.55 + rand() * 0.45, Math.cos(a) * r);
      this.group.add(mm);
      this.mist.push(mm);
    }
    const rayMat = new THREE.MeshBasicMaterial({
      map: rayTexture(),
      color: '#ff8c4a',
      transparent: true,
      opacity: 0.055,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    });
    for (let i = 0; i < 5; i++) {
      const ray = new THREE.Mesh(new THREE.PlaneGeometry(1.2 + rand() * 1.8, 30), rayMat);
      ray.position.set(-9 + i * 2.6 + rand(), 5.5, -15 - rand() * 4);
      ray.rotation.z = -0.55 - rand() * 0.15;
      this.group.add(ray);
      this.rays.push(ray);
    }
  }

  /** 0..1 — darken and redden the sky during Rage Arts */
  setRage(v: number) {
    this.rageTint = v;
  }

  setShadowSize(n: number) {
    this.key.castShadow = n > 0;
    if (n > 0 && this.key.shadow.mapSize.x !== n) {
      this.key.shadow.mapSize.set(n, n);
      this.key.shadow.map?.dispose();
      this.key.shadow.map = null;
    }
  }

  update(time: number, dt: number, focus: THREE.Vector3) {
    this.timeUniform.value = time;
    for (const { l, base, seed } of this.lights) {
      l.intensity = base * (0.82 + Math.sin(time * 11 + seed * 5) * 0.09 + Math.sin(time * 23.7 + seed) * 0.09) * (1 - this.rageTint * 0.7);
    }
    this.rune.opacity = 0.55 + Math.sin(time * 1.6) * 0.2 + this.rageTint * 0.45;
    for (const b of this.banners) {
      const p = b.mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) {
        const x = b.base[i * 3];
        const y = b.base[i * 3 + 1];
        const hang = (1.7 - y) / 3.4;
        p.setZ(i, Math.sin(time * 2.2 + y * 2.3 + x * 1.7 + b.seed) * 0.13 * hang);
      }
      p.needsUpdate = true;
    }
    this.mist.forEach((m, i) => (m.rotation.z += dt * (i % 2 ? 0.03 : -0.025)));
    for (const l of this.lanterns) {
      l.group.rotation.z = Math.sin(time * 1.65 + l.seed) * 0.075;
      l.group.rotation.x = Math.cos(time * 1.2 + l.seed) * 0.04;
    }
    // keep the shadow frustum centred on the action
    this.key.target.position.copy(focus);
    this.key.position.set(focus.x - 3.5, 7, focus.z + 5.5);
  }
}

function mulberry(a: number) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
