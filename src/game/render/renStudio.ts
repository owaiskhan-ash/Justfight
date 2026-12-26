import * as THREE from 'three';
import type { FighterModel } from '../model/fighterModel';
import type { Pose } from '../types';
import { BASE_POSE, buildTrack, clonePose, copyPose, lerpPose, sampleTrack, withDelta } from '../anim/pose';
import { clamp, damp, lerp } from '../core/math';

export const shots = ['Full body', 'Face', 'Hand'] as const;
export type StudioShot = (typeof shots)[number];
export const poses = ['Stance', 'Palm strike', 'Punch', 'Grab', 'Guard'] as const;
export type StudioPose = (typeof poses)[number];
export type HandSide = 'L' | 'R';

/** The title, inspection views and player one all use the same skinned mesh. */
export class RenStudio {
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(28, 1, 0.025, 20);
  private key = new THREE.DirectionalLight('#ffe3ce', 3.08);
  private inspectionLight = new THREE.DirectionalLight('#f4f8ff', 0.82);
  private main: Pose;
  private targets: Record<StudioPose, Pose>;
  private base: Pose;
  private pose: Pose;
  private shot: StudioShot | null = null;
  private selected: StudioPose = 'Stance';
  private hand: HandSide = 'L';
  private fingerCurl: number | null = null;
  private yaw = 0;
  private pitch = 0;
  private zoom = 1;
  private span = 1;
  private offset = new THREE.Vector2();
  private focus = new THREE.Vector3();
  private look = new THREE.Vector3();
  private time = 0;
  private dirty = true;
  private reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor(
    private model: FighterModel,
    env: THREE.Texture | null,
    readonly onDemand = false,
  ) {
    this.scene.environment = env;
    this.scene.environmentIntensity = 0.25;
    this.key.position.set(-2.68, 3.55, 2.08);
    this.key.target.position.set(0, 1.32, 0);
    this.key.castShadow = true;
    const size = onDemand ? 768 : 2048;
    this.key.shadow.mapSize.set(size, size);
    this.key.shadow.radius = 2.3;
    this.key.shadow.bias = -0.00013;
    this.key.shadow.normalBias = 0.0016;
    Object.assign(this.key.shadow.camera, {
      left: -1.18,
      right: 1.18,
      top: 1.18,
      bottom: -1.18,
      near: 1.1,
      far: 6,
    });
    this.key.shadow.camera.updateProjectionMatrix();
    const fire = new THREE.DirectionalLight('#ff5719', 7.8);
    fire.position.set(1.35, 0.95, -2.8);
    const moon = new THREE.DirectionalLight('#69b5ff', 3.86);
    moon.position.set(-2.2, 0.56, -2.4);
    const bounce = new THREE.HemisphereLight('#9fb9fc', '#e59872', 0.5);
    this.scene.add(this.key, this.key.target, fire, moon, bounce, this.inspectionLight);

    const def = model.def;
    const stance = withDelta(BASE_POSE, def.stance);
    const impact = (id: string) => {
      const move = def.moves.find((m) => m.id === id)!;
      return sampleTrack(buildTrack(stance, move.anim), move.startup, clonePose(stance));
    };
    this.targets = {
      Stance: stance,
      'Palm strike': impact('jab'),
      Punch: impact('cut'),
      Grab: sampleTrack(buildTrack(stance, def.throwScript.attacker), 29, clonePose(stance)),
      Guard: withDelta(stance, def.guard),
    };
    // Reverse the lead for the title so the open hand frames, rather than covers, the face.
    this.main = withDelta(stance, {
      hipsR: [0.025, 0.41, 0],
      spine: [0.069, 0.04, 0],
      chest: [0.075, 0.045, 0.095],
      head: [0.025, -0.368, -0.118],
      neck: [0.019, -0.163, 0],
      handR: [0.018, 0.03, 0.812],
      elbowR: [-0.56, -0.88, -0.14],
      handRR: [0.76, -0.04, 0.49],
      fingersR: [0.135, 0.72, 0.14],
      handL: [0.056, -0.012, 0.625],
      elbowL: [0.6, -0.84, -0.44],
      handLR: [0.39, -0.08, 0.87],
      fingersL: [0.315, 0.52, 0.23],
      footL: [0.33, 0, -0.28],
      footR: [-0.27, 0, 0.31],
      footRR: [0, -0.04, 0],
      footLR: [0, 0.86, 0],
    });
    this.base = clonePose(this.main);
    this.pose = clonePose(this.main);
  }

  show() {
    const m = this.model;
    this.scene.add(m.group, m.world);
    m.setVisible(true);
    m.group.position.set(0, 0, 0);
    m.group.rotation.set(0, 0, 0);
    m.uniforms.uRimStrength.value = 0;
    m.uniforms.uFlash.value = 0;
    this.time = 0;
    this.inspect(null);
    copyPose(this.main, this.base);
  }

  hide(arena: THREE.Scene) {
    if (this.model.group.parent === this.scene) arena.add(this.model.group, this.model.world);
  }

  inspect(shot: StudioShot | null, pose: StudioPose = 'Stance') {
    this.shot = shot;
    this.selected = pose;
    this.focusHand(pose === 'Punch' ? 'R' : 'L');
  }

  focusHand(side: HandSide) {
    this.hand = side;
    this.reset();
  }

  get curl() {
    return this.fingerCurl ?? this.targets[this.selected][`fingers${this.hand}`][0];
  }

  setCurl(amount: number) {
    this.fingerCurl = clamp(amount, 0, 1);
    this.invalidate();
  }

  invalidate() {
    this.dirty = true;
  }

  reset() {
    this.invalidate();
    this.fingerCurl = null;
    const angle = this.selected === 'Guard' ? 0.93 : 0.29;
    this.yaw = this.shot === 'Hand' ? (this.hand === 'R' ? angle : -angle) : 0.13;
    this.pitch = this.shot === 'Hand' ? 0.11 : 0.025;
    this.zoom = 1;
  }

  rotate(x: number, y: number) {
    this.invalidate();
    this.yaw -= x * 0.009;
    this.pitch = clamp(this.pitch + y * 0.007, -1.18, 1.18);
  }

  magnify(scale: number) {
    this.invalidate();
    this.zoom = clamp(this.zoom * scale, 0.57, 1.8);
  }

  render(renderer: THREE.WebGLRenderer, dt: number) {
    // A software rasterizer can take seconds per lit frame. Keep controls
    // responsive with one pre-rendered rest pose, then render on interaction.
    if (this.onDemand || this.reduced) {
      if (!this.dirty) return;
      this.dirty = false;
      if (this.onDemand && !this.shot) {
        renderer.setClearColor(0, 0);
        renderer.clear();
        return;
      }
    }
    const model = this.model;
    const { width, height } = renderer.domElement;
    const aspect = width / Math.max(1, height);
    const t = this.reduced || this.onDemand ? 0 : this.time;
    const k = this.time === 0 || this.reduced || this.onDemand ? 1 : damp(9, dt);
    this.time += dt;
    lerpPose(this.base, this.shot ? this.targets[this.selected] : this.main, k, this.base);
    const p = copyPose(this.base, this.pose);
    const breath = Math.sin(t * 1.96);
    p.chest[0] += 0.014 * breath;
    p.head[0] -= 0.009 * breath;
    p.handL[1] += 0.016 * breath;
    p.handR[1] += 0.011 * Math.sin(t * 1.96 + 0.24);
    if (this.shot === 'Hand' && this.fingerCurl !== null) {
      const finger = p[`fingers${this.hand}`];
      finger[0] = this.curl;
      finger[1] = 0.72 * (1 - this.curl);
      finger[2] = this.curl * this.curl;
    } else if (!this.shot) {
      p.fingersR[0] += 0.042 * Math.sin(t * 2.15);
      p.fingersL[0] -= 0.045 * breath;
      p.handRR[2] += 0.046 * Math.sin(t * 1.3);
      p.head[1] += 0.032 * Math.sin(t * 0.83);
    }
    model.rig.apply(p);
    model.group.updateMatrixWorld(true);
    model.update(dt, t);

    let fx = 0.5,
      fy = 0.5;
    let span = aspect < 0.96 ? 2.82 : 2.54;
    const yaw = this.shot ? this.yaw : 0.24 + 0.027 * Math.sin(t * 0.47);
    const pitch = this.shot ? this.pitch : 0.004;
    if (!this.shot) {
      const narrow = aspect < 0.95;
      this.look.set(0, 1.427, 0.105);
      span = narrow ? Math.max(1.05 / aspect, 1.78) : Math.max(0.96, 1.42 / aspect);
      fx = narrow ? 0.58 : 0.7;
      fy = narrow ? Math.min(0.05 + 0.43 * aspect, 0.29) : 0.51;
      span += 0.009 * Math.sin(t * 0.71);
    } else if (this.shot === 'Hand') {
      model.boneWorld(`middle1${this.hand}`, this.look);
      span = Math.max(0.37, 0.315 / aspect);
    } else if (this.shot === 'Face') {
      model.boneWorld('head', this.look);
      this.look.y += 0.043;
      span = Math.max(0.512, 0.355 / aspect);
    } else {
      this.look.set(0, 0.956, 0.095);
      fy = aspect < 0.96 ? 0.45 : 0.48;
      span = Math.max(span, 1.18 / aspect);
    }
    this.focus.lerp(this.look, k);
    this.span = lerp(this.span, span / this.zoom, k);
    this.offset.x = lerp(this.offset.x, fx, k);
    this.offset.y = lerp(this.offset.y, fy, k);
    const c = this.camera;
    const distance = this.span / (2 * Math.tan((c.fov * Math.PI) / 360));
    c.position.setFromSphericalCoords(distance, Math.PI / 2 - pitch, yaw).add(this.focus);
    c.lookAt(this.focus);
    c.setViewOffset(
      width,
      height,
      (0.5 - this.offset.x) * width,
      (0.5 - this.offset.y) * height,
      width,
      height,
    );
    this.inspectionLight.position.copy(c.position).sub(this.focus);
    this.inspectionLight.color.set(this.shot ? '#fff7e8' : '#b2d3ff');
    this.inspectionLight.intensity = this.shot ? 1.48 : 0.49;
    renderer.render(this.scene, c);
  }

  dispose() {
    this.key.shadow.dispose();
    this.scene.clear();
  }
}
