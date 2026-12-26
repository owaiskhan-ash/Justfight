/**
 * Game orchestrator: owns the renderer, stage, fighters and match; runs the fixed-step loop
 * and turns match events into camera work, VFX, audio and UI updates.
 */
import * as THREE from 'three';
import { AudioEngine } from './audio/audio';
import { CameraDirector } from './camera/director';
import { characterById, ROSTER } from './characters/roster';
import { AIController, DummyController, type Difficulty, type DummyMode } from './combat/ai';
import { Fighter, moveTotal } from './combat/fighter';
import { Match, type Controller, type MatchEvent } from './combat/match';
import { FX } from './fx/fx';
import { InputManager } from './input/input';
import { FighterModel } from './model/fighterModel';
import { buildBloodMoonEnv } from './render/env';
import { PostFX } from './render/postfx';
import { RenStudio } from './render/renStudio';
import renPortrait from '../assets/ren-0.jpg';
import tigerPortrait from '../assets/raja-0.jpg';
import magnusPortrait from '../assets/magnus-0.jpg';
import { Stage } from './stage/stage';
import { clamp, damp, lerp, rand } from './core/math';
import { clonePose } from './anim/pose';
import type { CharacterDef, MoveDef, Pose, TrailLimb } from './types';
import { store, type FighterHud, type Mode, type Quality, type Tag, type UIState } from '../ui/store';

const STEP = 1 / 60;

const QUALITY: Record<Quality, { shells: number; ratio: number; shadow: number; samples: number; bloom: boolean }> = {
  high: { shells: 16, ratio: 1.6, shadow: 2048, samples: 4, bloom: true },
  medium: { shells: 9, ratio: 1.15, shadow: 1024, samples: 2, bloom: true },
  low: { shells: 0, ratio: 1, shadow: 1024, samples: 0, bloom: false },
};

class HumanController implements Controller {
  private input: InputManager;
  private player: 0 | 1;
  private right: THREE.Vector3;
  private facingRight = true;

  constructor(input: InputManager, player: 0 | 1, right: THREE.Vector3) {
    this.input = input;
    this.player = player;
    this.right = right;
  }

  command(me: Fighter, opp: Fighter) {
    const r = this.input.poll(this.player);
    const side = (opp.pos.x - me.pos.x) * this.right.x + (opp.pos.z - me.pos.z) * this.right.z;
    if (Math.abs(side) > 0.25) this.facingRight = side > 0;
    const fr = this.facingRight;
    return {
      f: fr ? r.right : r.left,
      b: fr ? r.left : r.right,
      u: r.up,
      d: r.down,
      lp: r.lp,
      rp: r.rp,
      lk: r.lk,
      rk: r.rk,
      throw: r.throw,
      rage: r.rage,
    };
  }
}

const LIMBS: TrailLimb[] = ['handL', 'handR', 'footL', 'footR', 'weapon'];

interface Snapshot {
  pos: THREE.Vector3;
  heading: number;
  pose: Pose;
  limbs: TrailLimb[];
}

interface ReplayFrame {
  snaps: Snapshot[];
  events: MatchEvent[];
}

export interface StartOptions {
  mode: Mode;
  p1: string;
  p2: string;
  difficulty: Difficulty;
}

export class Game {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private director = new CameraDirector();
  private stage!: Stage;
  private fx = new FX();
  private post!: PostFX;
  readonly audio = new AudioEngine();
  readonly input = new InputManager();
  private container: HTMLElement;

  private models = new Map<string, FighterModel>();
  private showcase: Fighter[] = [];
  private fighters: [Fighter, Fighter] | null = null;
  private match: Match | null = null;
  private dummy: DummyController | null = null;
  private opts: StartOptions | null = null;

  private last = 0;
  private time = 0;
  private acc = 0;
  private slowTime = 0;
  private slowScale = 1;
  private cineFreeze = 0;
  private koAngle = 0;
  private bannerId = 0;
  private tagId = 0;
  private comboKey = 0;
  private hudCache = '';
  private flash = 0;
  private ca = 0;
  private radial = 0;
  private rageShade = 0;
  private resultTimer = 0;
  private frameTimes: number[] = [];
  private disposed = false;
  private hitboxGroup = new THREE.Group();
  private envTex: THREE.Texture | null = null;
  private software: boolean;
  studio!: RenStudio;
  private arenaReady = false;
  private pendingMode: Mode | null = null;
  private vsTime = 0;
  private record: ReplayFrame[] = [];
  private koMark = -1;
  private replay: { frames: ReplayFrame[]; saved: Snapshot[]; t: number; last: number; focus: THREE.Vector3; angle: number } | null = null;

  constructor(container: HTMLElement) {
    this.container = container;
    this.renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
    const gl = this.renderer.getContext();
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const device = gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
    this.software = /swiftshader|llvmpipe|softpipe|software rasterizer/i.test(device);
    const { settings } = store.get();
    if (this.software && settings.autoQuality) store.set({ settings: {...settings, quality: 'low'} });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.domElement.className = 'absolute inset-0 h-full w-full';
    container.appendChild(this.renderer.domElement);
    this.scene.fog = new THREE.FogExp2('#0a2430', 0.017);
  }

  /* ───────────────────────── boot ───────────────────────── */
  async init() {
    const progress = async (p: number, label: string) => {
      store.set({ loading: { progress: p, label } });
      await new Promise((r) => setTimeout(r, 30));
    };
    const ren = characterById('ren');
    await progress(0.08, 'Preparing Ren...');
    await ren.model.surface?.ready;
    if (this.disposed) return;
    this.envTex = this.software ? null : buildBloodMoonEnv(this.renderer);
    this.scene.environment = this.envTex;
    this.scene.environmentIntensity = 0.85;
    this.studio = new RenStudio(this.model(ren, 0, 0), this.envTex, this.software);
    this.resize();
    window.addEventListener('resize', this.resize);
    document.addEventListener('visibilitychange', this.onVisibility);
    this.input.onPause = () => this.togglePause();
    this.toTitle();
    this.last = performance.now();
    this.renderer.setAnimationLoop(this.loop);

    // The live model is available before the arena and fur meshes are finished.
    await progress(.17, 'Raising the temple...');
    if (this.disposed) return;
    this.stage = new Stage();
    this.scene.add(this.stage.group, this.fx.group, this.hitboxGroup);

    for (const [i, def] of ROSTER.entries()) {
      await progress(0.25 + (i / ROSTER.length) * 0.5, `Sculpting ${def.name}, ${def.title}...`);
      if (this.disposed) return;
      this.model(def, 0, def === ren ? 0 : i);
    }

    await progress(0.8, 'Painting portraits…');
    await Promise.all(ROSTER.map(def => def.model.surface?.ready));
    if (this.disposed) return;
    // Avoid three synchronous GPU readbacks on CPU-rendered browsers.
    const portraits: Record<string, string> = this.software
      ? { 'ren-0': renPortrait, 'raja-0': tigerPortrait, 'magnus-0': magnusPortrait } : {};
    for (const def of ROSTER) {
      portraits[`${def.id}-0`] ??= this.portrait(this.model(def, 0, def === ren ? 0 : ROSTER.indexOf(def)), def);
    }
    store.set({ portraits });

    await progress(0.92, 'Lighting the braziers…');
    if (this.disposed) return;
    const q = QUALITY[store.get().settings.quality];
    this.post = new PostFX(this.renderer, this.scene, this.director.camera, q.samples);
    this.applyQuality(store.get().settings.quality);
    this.arenaReady = true;
    if (this.pendingMode) this.toSelect(this.pendingMode);
  }

  private model(def: CharacterDef, palette: number, slot: number) {
    const key = `${def.id}-${palette}-${slot}`;
    let m = this.models.get(key);
    if (!m) {
      m = new FighterModel(def, palette, QUALITY[store.get().settings.quality].shells);
      this.models.set(key, m);
      this.scene.add(m.group, m.world);
      m.setVisible(false);
    }
    return m;
  }

  private portrait(model: FighterModel, def: CharacterDef) {
    const r = this.renderer;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(def.accent).multiplyScalar(0.045);
    if (this.envTex) {
      scene.environment = this.envTex;
      scene.environmentIntensity = 0.9;
    }
    const k = new THREE.DirectionalLight('#fff0dc', 3);
    k.position.set(1.5, 2, 3);
    const rim = new THREE.DirectionalLight(def.accent, 3.5);
    rim.position.set(-3, 2, -2);
    scene.add(k, rim, new THREE.HemisphereLight('#9ab8d0', '#3a2418', 1.4));

    const parent = model.group.parent;
    const visible = model.group.visible;
    const fighter = new Fighter(def, model, 0);
    fighter.reset(0, 0, 0);
    fighter.animate(0);
    model.setVisible(true);
    scene.add(model.group);
    model.group.updateMatrixWorld(true);
    const head = model.boneWorld('head', new THREE.Vector3());
    const cam = new THREE.PerspectiveCamera(24, 1, 0.05, 20);
    const gorilla = def.voice === 'gorilla';
    cam.position.set(head.x + (def.voice === 'human' ? 0.25 : 0.45), head.y + 0.08, head.z + (gorilla ? 1.7 : def.voice === 'human' ? 1.22 : 1.55));
    cam.lookAt(head.x, head.y + (gorilla ? 0.01 : -0.005), head.z + 0.05);
    r.setPixelRatio(1);
    r.setSize(200, 200, false);
    r.render(scene, cam);
    const url = r.domElement.toDataURL('image/jpeg', 0.9);
    parent?.add(model.group);
    model.setVisible(visible);
    this.resize();
    return url;
  }

  dispose() {
    this.disposed = true;
    this.renderer.setAnimationLoop(null);
    window.removeEventListener('resize', this.resize);
    document.removeEventListener('visibilitychange', this.onVisibility);
    this.input.dispose();
    this.audio.dispose();
    this.studio?.dispose();
    for (const model of this.models.values()) model.dispose();
    this.envTex?.dispose();
    this.post?.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  private onVisibility = () => {
    if (document.hidden && store.get().screen === 'match' && !store.get().paused) this.togglePause();
  };

  private resize = () => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const low = this.software && store.get().settings.quality === 'low';
    const limit = store.get().screen === 'title' ? 1190 : 760;
    const ratio = Math.min(window.devicePixelRatio || 1, QUALITY[store.get().settings.quality].ratio,
      low ? limit / Math.max(w,h) : Infinity);
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(w, h, false);
    this.director.camera.aspect = w / h;
    this.director.camera.updateProjectionMatrix();
    this.post?.resize(w, h, ratio);
    this.fx.particles.uniforms.uScale.value = h * ratio * 1.2;
    this.studio.invalidate();
  };

  private applyQuality(q: Quality) {
    const s = QUALITY[q];
    for (const m of this.models.values()) m.setShells(s.shells);
    this.stage?.setShadowSize(s.shadow);
    this.post?.setBloom(s.bloom);
    this.resize();
  }

  setSettings(patch: Partial<UIState['settings']>) {
    const prev = store.get().settings;
    const settings = { ...prev, ...patch };
    store.set({ settings });
    try {
      localStorage.setItem('feral-kings.settings', JSON.stringify(settings));
    } catch {
      /* private mode */
    }
    this.audio.setVolumes(settings.sfx, settings.music);
    this.audio.announcer = settings.announcer;
    this.director.shakeScale = settings.shake ? 1 : 0.25;
    if (settings.quality !== prev.quality) this.applyQuality(settings.quality);
  }

  unlockAudio() {
    this.audio.unlock();
    const s = store.get().settings;
    this.audio.setVolumes(s.sfx, s.music);
    this.audio.announcer = s.announcer;
    this.director.shakeScale = s.shake ? 1 : 0.25;
  }

  /* ───────────────────────── screens ───────────────────────── */
  private hideAll() {
    this.studio.hide(this.scene);
    for (const m of this.models.values()) m.setVisible(false);
    this.fx.clear();
    this.fighters = null;
    this.match = null;
    this.dummy = null;
    this.replay = null;
    this.record = [];
    this.koMark = -1;
    this.vsTime = 0;
    store.set({ versus: null, replay: false });
    this.showcase = [];
    this.hitboxGroup.clear();
  }

  private buildShowcase() {
    const { selection } = store.get();
    const ids = [selection.p1, selection.p2];
    this.showcase = ids.map((id, i) => {
      const def = characterById(id);
      const mirror = i === 1 && ids[0] === ids[1];
      const model = this.model(def, mirror ? 1 : 0, i);
      model.setVisible(true);
      const f = new Fighter(def, model, i as 0 | 1);
      return f;
    });
  }

  private placeShowcase() {
    const [a, b] = this.showcase;
    a.reset(-1.2, 0, 0.25);
    b.reset(1.2, 0, -0.25);
    a.animate(this.time);
    b.animate(this.time);
    this.focusShowcase(store.get().focus);
  }

  private focusShowcase(focus: 0 | 1) {
    this.showcase.forEach((fighter, index) => fighter.model.setVisible(index === focus));
  }

  toTitle() {
    this.hideAll();
    this.studio.show();
    store.set({ screen: 'title', hud: null, banner: null, tags: [], paused: false, result: null, card: null, letterbox: false, moveName: null, training: null });
    if (this.software) this.resize();
    this.studio.render(this.renderer,0);
    this.audio.intensity = 0;
    this.director.orbit(new THREE.Vector3(), 4.6, 1.2, 0, 1.12, 38, 1, 0);
    this.stage?.setRage(0);
    this.rageShade = 0;
  }

  toSelect(mode: Mode) {
    if (!this.arenaReady) {
      this.pendingMode = mode;
      store.set({screen: 'loading'});
      return;
    }
    this.pendingMode = null;
    this.hideAll();
    store.set({ screen: 'select', mode, hud: null, banner: null, tags: [], paused: false, result: null, card: null, letterbox: false, moveName: null, training: null, focus: 0 });
    if (this.software) this.resize();
    this.buildShowcase();
    this.placeShowcase();
    this.updateShowcase(1, store.get());
    this.audio.intensity = 0;
  }

  setSelection(p1: string, p2: string, focus: 0 | 1) {
    const cur = store.get();
    const changed = cur.selection.p1 !== p1 || cur.selection.p2 !== p2;
    store.set({ selection: { p1, p2 }, focus });
    if (cur.screen === 'select') {
      const prevFocus = this.showcase[focus];
      if (changed || !prevFocus) {
        for (const m of this.models.values()) m.setVisible(false);
        this.buildShowcase();
        this.placeShowcase();
      } else this.focusShowcase(focus);
      // the focused fighter roars in approval
      const f = this.showcase[focus];
      if (f) {
        f.setState('intro', 10);
        const roarAt = f.def.voice === 'human' ? 34 : f.def.voice === 'tiger' ? 58 : 126;
        f.t = roarAt;
        this.audio.roar(f.def.voice, 0.6);
      }
    }
  }

  /* ───────────────────────── match ───────────────────────── */
  start(opts: StartOptions) {
    this.unlockAudio();
    this.hideAll();
    this.opts = opts;
    const d1 = characterById(opts.p1);
    const d2 = characterById(opts.p2);
    const m1 = this.model(d1, 0, 0);
    const m2 = this.model(d2, opts.p1 === opts.p2 ? 1 : 0, 1);
    m1.setVisible(true);
    m2.setVisible(true);
    const fighters: [Fighter, Fighter] = [new Fighter(d1, m1, 0), new Fighter(d2, m2, 1)];
    this.fighters = fighters;

    const right = this.director.right;
    let c1: Controller = new HumanController(this.input, 0, right);
    let c2: Controller;
    this.input.solo = opts.mode !== 'versus';
    if (opts.mode === 'arcade') c2 = new AIController(opts.difficulty);
    else if (opts.mode === 'versus') c2 = new HumanController(this.input, 1, right);
    else if (opts.mode === 'training') c2 = this.dummy = new DummyController();
    else {
      c1 = new AIController(opts.difficulty);
      c2 = new AIController(opts.difficulty);
    }
    this.match = new Match(fighters, [c1, c2], {
      roundsToWin: 2,
      roundSeconds: opts.mode === 'training' ? 0 : 60,
      training: opts.mode === 'training',
    });
    if (opts.mode === 'training') this.match.phase = 'ready';

    this.acc = 0;
    this.slowTime = 0;
    this.cineFreeze = 0;
    this.resultTimer = 0;
    this.rageShade = 0;
    this.hudCache = '';
    this.audio.intensity = 1;
    store.set({
      screen: 'match',
      mode: opts.mode,
      difficulty: opts.difficulty,
      selection: { p1: opts.p1, p2: opts.p2 },
      banner: null,
      tags: [],
      paused: false,
      result: null,
      card: null,
      moveName: null,
      letterbox: opts.mode !== 'training',
      skippable: opts.mode !== 'training',
      roundsToWin: 2,
      training:
        opts.mode === 'training'
          ? { dummy: 'stand', hitboxes: false, move: '—', frames: '', advantage: '', combo: 0, damage: 0 }
          : null,
    });
    this.syncHud(true);
    this.director.fight(fighters[0].pos, fighters[1].pos, 1, true);
    if (opts.mode !== 'training') {
      this.vsTime = 2.8;
      store.set({ versus: { p1: opts.p1, p2: opts.p2, mirror: opts.p1 === opts.p2 } });
      this.audio.gong(true);
    }
  }

  rematch() {
    if (this.opts) this.start(this.opts);
  }

  togglePause() {
    const s = store.get();
    if (s.screen !== 'match') return;
    const paused = !s.paused;
    store.set({ paused });
    if (paused) this.audio.suspend();
    else {
      this.audio.resume();
      this.last = performance.now();
    }
  }

  skipIntro() {
    if (this.vsTime > 0) {
      this.vsTime = 0;
      store.set({ versus: null });
    } else if (this.replay) {
      this.endReplay();
    } else if (this.match?.phase === 'intro') {
      this.match.skipIntro();
      store.set({ card: null, skippable: false });
    }
  }

  setTraining(patch: { dummy?: DummyMode; hitboxes?: boolean }) {
    const t = store.get().training;
    if (!t) return;
    if (patch.dummy && this.dummy) this.dummy.mode = patch.dummy;
    store.set({ training: { ...t, ...patch } });
    if (patch.hitboxes === false) this.hitboxGroup.clear();
  }

  /* ───────────────────────── loop ───────────────────────── */
  /** set by automated tests to drive the simulation manually */
  private frozen = false;

  private loop = () => {
    if (this.frozen) return;
    const now = performance.now();
    const real = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    const ui = store.get();
    if (ui.screen === 'title') {
      this.studio.render(this.renderer,real);
      return;
    }
    if (ui.screen === 'loading') return;
    if (this.input.pollStart()) this.togglePause();
    if (ui.paused) return;
    this.monitorPerformance(real);

    let dt = real;
    if (this.slowTime > 0) {
      this.slowTime -= real;
      dt = real * this.slowScale;
    }
    this.time += dt;

    if (ui.screen === 'select') this.updateShowcase(dt, ui);
    else if (this.match) this.updateMatch(dt, real);

    this.fx.update(dt);
    this.director.update(real);
    const focus = this.fighters ?? this.showcase;
    const mid = new THREE.Vector3();
    if (focus.length === 2) mid.copy(focus[0].pos).add(focus[1].pos).multiplyScalar(0.5).setY(0);
    this.stage.update(this.time, dt, mid);
    for (const f of this.fighters ?? this.showcase) f.model.update(dt, this.time);

    const u = this.post.uniforms;
    this.flash = Math.max(0, this.flash - real * 3.5);
    this.ca *= Math.exp(-real * 7);
    this.radial *= Math.exp(-real * 5);
    this.rageShade = lerp(this.rageShade, this.match?.cine?.rage ? 1 : 0, damp(5, real));
    this.stage.setRage(this.rageShade);
    u.uFlash.value = this.flash;
    u.uCA.value = 0.0011 + this.ca;
    u.uRadial.value = this.radial;
    u.uDesat.value = this.match?.phase === 'ko' && this.match.phaseT < 90 ? 0.35 : 0;
    u.uTint.value.setRGB(1 - this.rageShade * 0.08, 1 - this.rageShade * 0.3, 1 - this.rageShade * 0.3);
    this.post.render(real);
  };

  private monitorPerformance(real: number) {
    const s = store.get().settings;
    if (!s.autoQuality || s.quality === 'low' || store.get().screen !== 'match') {
      this.frameTimes = [];
      return;
    }
    this.frameTimes.push(real);
    if (this.frameTimes.length >= 150) {
      const avg = this.frameTimes.reduce((a, b) => a + b, 0) / this.frameTimes.length;
      this.frameTimes = [];
      if (avg > 1 / 36) this.setSettings({ quality: s.quality === 'high' ? 'medium' : 'low' });
    }
  }

  private updateShowcase(dt: number, ui: UIState) {
    this.acc += dt;
    let steps = 0;
    while (this.acc >= STEP && steps++ < 5) {
      this.acc -= STEP;
      for (const f of this.showcase) {
        f.t++;
        const end = f.def.intro[f.def.intro.length - 1].f;
        if (f.state === 'intro' && f.t > end) f.setState('idle', 14);
        f.animate(this.time);
      }
    }
    if (this.acc > STEP * 5) this.acc = 0;

    const cam = this.director;
    const f = this.showcase[ui.focus] ?? this.showcase[0];
    if (!f) return;
    const narrow = cam.camera.aspect < 1;
    const shift = narrow ? 0 : (ui.focus === 0 ? 1 : -1) * Math.min(1.22, .54 * cam.camera.aspect);
    const z = narrow ? 5.35 / (.85*cam.aspectBoost) : 4.41;
    const p = new THREE.Vector3(f.pos.x + shift + (ui.focus === 0 ? -0.2 : 0.2), 1.25, z);
    const l = new THREE.Vector3(f.pos.x + shift, narrow ? .63 : .76, 0);
    cam.local(new THREE.Vector3(), 0, [p.x, p.y, p.z], [l.x, l.y, l.z], 36, dt, 4);
  }

  private updateMatch(dt: number, real: number) {
    const match = this.match!;
    const fighters = this.fighters!;
    if (this.vsTime > 0) {
      this.vsTime -= real;
      this.director.orbit(new THREE.Vector3(), 6.5, 2.2, this.vsTime * 0.25, 1, 40, dt, 0);
      if (this.vsTime <= 0) store.set({ versus: null });
      for (const f of fighters) f.animate(this.time);
      return;
    }
    if (this.replay) {
      this.updateReplay(dt, real);
      return;
    }
    this.acc += dt;
    let steps = 0;
    while (this.acc >= STEP && steps < 5) {
      this.acc -= STEP;
      steps++;
      if (this.cineFreeze > 0) {
        this.cineFreeze--;
        continue;
      }
      match.cameraForward.copy(this.director.forward);
      match.step();
      this.input.endFrame();
      const events = match.events.splice(0);
      for (const e of events) this.onEvent(e);
      this.stepEffects();
      if (this.recordFrame(events)) break;
    }
    if (this.acc > STEP * 5) this.acc = 0;

    // hit-stop judder on the defender
    if (match.hitstop > 0 && match.lastHit) {
      for (const f of fighters) {
        if (f.state === 'hit' || f.state === 'juggle' || f.state === 'block') {
          const amp = (f.state === 'block' ? 0.008 : 0.022) * Math.min(1, match.hitstop / 6);
          f.model.group.position.set(f.pos.x + rand(-amp, amp), f.pos.y + rand(-amp, amp) * 0.5, f.pos.z + rand(-amp, amp));
          f.model.group.updateMatrixWorld(true);
        }
      }
    }

    this.updateCamera(dt);
    this.syncHud(false);

    if (match.phase === 'done' && !store.get().result) {
      this.resultTimer += real;
      if (this.resultTimer > 1.1 && match.winner) {
        const w = match.winner;
        store.set({
          result: { winner: w.index, name: w.def.name, title: w.def.title, quote: w.def.winQuote, wins: [match.wins[0], match.wins[1]] },
          screen: 'result',
          banner: null,
        });
      }
    }
  }

  /* ───────────────────────── KO replay ───────────────────────── */
  private activeLimbs(f: Fighter): TrailLimb[] {
    const m: MoveDef | null = f.state === 'attack' ? f.move : null;
    const cine = this.match?.cine;
    if (cine && cine.attacker === f) {
      const h = cine.script.hits.find((x) => cine.t >= x.f - 8 && cine.t <= x.f + 3);
      if (!h) return [];
      return h.limb === 'both' ? ['handL', 'handR'] : h.limb === 'head' || h.limb === 'body' ? [] : [h.limb];
    }
    if (!m || f.moveFrame < m.startup - 6 || f.moveFrame > m.startup + m.active + 1) return [];
    return m.limb === 'both' ? ['handL', 'handR'] : m.limb === 'head' || m.limb === 'body' ? [] : [m.limb];
  }

  private snapshot(f: Fighter): Snapshot {
    return { pos: f.pos.clone(), heading: f.heading, pose: clonePose(f.pose), limbs: this.activeLimbs(f) };
  }

  /** returns true when the replay takes over */
  private recordFrame(events: MatchEvent[]) {
    const match = this.match!;
    if (match.rules.training) return false;
    this.record.push({ snaps: this.fighters!.map((f) => this.snapshot(f)), events: events.filter((e) => e.type === 'hit' || e.type === 'cineHit') });
    if (this.record.length > 160) {
      this.record.shift();
      if (this.koMark >= 0) this.koMark--;
    }
    if (events.some((e) => e.type === 'ko')) this.koMark = this.record.length - 1;
    if (match.phase === 'ko' && match.phaseT >= 70 && this.koMark >= 0 && !match.cine) {
      this.startReplay();
      return true;
    }
    return false;
  }

  private startReplay() {
    const from = Math.max(0, this.koMark - 50);
    const frames = this.record.slice(from, Math.min(this.record.length, this.koMark + 26));
    const koSnap = this.record[this.koMark]?.snaps;
    const mid = koSnap
      ? koSnap[0].pos.clone().add(koSnap[1].pos).multiplyScalar(0.5)
      : this.fighters![0].pos.clone().add(this.fighters![1].pos).multiplyScalar(0.5);
    const focus = mid.clone().setY(1.1);
    for (let i = this.koMark; i >= from; i--) {
      const hit = this.record[i]?.events[0];
      if (hit && (hit.type === 'hit' || hit.type === 'cineHit')) {
        // Blend between the impact point and the midpoint so both fighters stay framed
        focus.copy(hit.point).lerp(mid.clone().setY(1.1), 0.35);
        break;
      }
    }
    // Keep the replay camera side-on (±0.28 rad) so neither fighter's back obscures the blow
    const baseAz = Math.atan2(-this.director.forward.x, -this.director.forward.z);
    const sweep = Math.random() < 0.5 ? -0.28 : 0.28;
    this.koMark = -1;
    this.replay = {
      frames,
      saved: this.fighters!.map((f) => this.snapshot(f)),
      t: 0,
      last: -1,
      focus,
      angle: baseAz + sweep,
    };
    this.fx.clear();
    this.audio.whoosh(true);
    this.flash = 0.65;
    store.set({ replay: true, banner: null, letterbox: true, skippable: true });
  }

  private applySnapshot(f: Fighter, s: Snapshot) {
    f.pos.copy(s.pos);
    f.heading = s.heading;
    f.showSnapshot(s.pose);
  }

  private updateReplay(dt: number, real: number) {
    const r = this.replay!;
    const fighters = this.fighters!;
    r.t += real * 60 * 0.36;
    const n = r.frames.length;
    const upto = Math.min(n - 1, Math.floor(r.t));
    for (let j = r.last + 1; j <= upto; j++) {
      const fr = r.frames[j];
      fighters.forEach((f, i) => {
        this.applySnapshot(f, fr.snaps[i]);
        for (const l of LIMBS) this.fx.trail(f.model, l, fr.snaps[i].limbs.includes(l), f.def.accent);
      });
      for (const e of fr.events) {
        if (e.type !== 'hit' && e.type !== 'cineHit') continue;
        const heavy = e.type === 'hit' ? e.weight === 'heavy' : e.big;
        this.fx.hit(e.point, e.attacker.forward(), heavy ? 'heavy' : 'medium', this.director.camera);
        this.audio.hit(heavy ? 'heavy' : 'medium');
        this.director.shake(heavy ? 0.45 : 0.25);
        this.radial = 0.7;
      }
    }
    r.last = upto;
    const k = r.t / Math.max(1, n);
    this.director.orbit(
      new THREE.Vector3(r.focus.x, 0, r.focus.z),
      3.85 - k * 0.65,
      0.72 + r.focus.y * 0.35,
      r.angle + (k - 0.5) * 0.36,
      0.42 + r.focus.y * 0.58,
      35,
      dt,
      0,
    );
    if (r.t > n + 16) this.endReplay();
  }

  private endReplay() {
    const r = this.replay;
    if (!r) return;
    this.fighters!.forEach((f, i) => this.applySnapshot(f, r.saved[i]));
    this.replay = null;
    this.fx.clear();
    this.acc = 0;
    this.flash = 0.45;
    store.set({ replay: false, skippable: false });
  }

  private updateCamera(dt: number) {
    const match = this.match!;
    const [a, b] = this.fighters!;
    const cam = this.director;
    const cine = match.cine;

    if (match.phase === 'intro') {
      const f = a.state === 'intro' ? a : b.state === 'intro' ? b : null;
      if (!f) return cam.fight(a.pos, b.pos, dt);
      const t = f.t;
      if (f.def.introCamera) {
        cam.shot(f.pos, f.heading, f.def.introCamera, t, f.def.intro[f.def.intro.length - 1].f, dt);
        return;
      }
      // keep the fighter clear of the name card
      const pan = cam.camera.aspect > 1.2 ? (f.index === 0 ? -0.34 : 0.34) : 0;
      const shot = (p: [number, number, number], l: [number, number, number], fov: number, lambda: number) =>
        cam.local(f.pos, f.heading, [p[0] + pan, p[1], p[2]], [l[0] + pan, l[1], l[2]], fov, dt, lambda);
      if (f.def.voice === 'tiger') {
        if (t < 64) {
          const k = t / 64;
          shot([1.25 - k * 0.6, 0.35 + k * 0.6, 2.9 - k * 0.6], [0, 0.85 + k * 0.35, 0.1], 40, t < 3 ? 0 : 8);
        } else {
          const k = Math.min(1, (t - 64) / 70);
          shot([-0.8 + k * 0.4, 1.5, 2.25 - k * 0.3], [0, 1.52, 0.08], 36, t < 68 ? 0 : 6);
        }
      } else if (t < 54) {
        const k = t / 54;
        shot([-1.8 + k * 0.8, 0.4 + k * 0.2, 3.1], [0, 1.0, 0.2], 40, t < 3 ? 0 : 8);
      } else if (t < 126) {
        const k = (t - 54) / 72;
        shot([0.9 - k * 0.55, 1.35 + k * 0.1, 2.7 - k * 0.3], [0, 1.34, 0], 38, t < 58 ? 0 : 6);
      } else {
        const k = Math.min(1, (t - 126) / 50);
        shot([0.6 - k * 0.3, 1.2 + k * 0.1, 2.3 - k * 0.25], [0, 1.55, 0.1], 36, t < 130 ? 0 : 6);
      }
      return;
    }

    if (cine) {
      if (cine.script.camera) cam.shot(cine.origin, cine.heading, cine.script.camera, cine.t, cine.script.total, dt);
      else {
        // throws: side view that follows the victim up during lifts
        const lift = Math.max(0, cine.victim.pos.y);
        cam.local(cine.origin, cine.heading, [3.0 + lift * 1.1, 1.3 + lift * 0.45, 1.0], [0, 1.08 + lift * 0.55, 0.55], 40, dt, 5);
      }
      return;
    }

    if (match.phase === 'ko') {
      const loser = match.winner ? (match.winner === a ? b : a) : a;
      const mid = a.pos.clone().add(b.pos).multiplyScalar(0.5).lerp(loser.pos, 0.6);
      if (match.phaseT < 3) this.koAngle = Math.atan2(-cam.forward.x, -cam.forward.z);
      const air = Math.max(0, loser.pos.y);
      if (match.phaseT < 110) cam.orbit(mid, 3.6 + air * 0.6, 0.75 + air * 0.35, this.koAngle + match.phaseT * 0.007, 0.8 + air * 0.75, 40, dt, 6);
      else cam.fight(a.pos, b.pos, dt);
      return;
    }

    if ((match.phase === 'winpose' || match.phase === 'done') && match.winner) {
      const w = match.winner;
      const k = clamp(match.phase === 'done' ? 1 : match.phaseT / 200, 0, 1);
      cam.local(w.pos, w.heading, [1.35 - k * 0.75, 0.9 + k * 0.45, 3.3 - k * 0.9], [0, 1.22 + k * 0.1, 0], 38, dt, 3.5);
      return;
    }

    cam.fight(a.pos, b.pos, dt);
  }

  /* ───────────────────────── per-step effects ───────────────────────── */
  private stepEffects() {
    const match = this.match!;
    const fighters = this.fighters!;
    for (const f of fighters) {
      if (f.rage && f.hp > 0 && match.frame % 3 === 0) {
        const bone = Math.random() < 0.5 ? 'chest' : 'hips';
        this.fx.ember(f.model.boneWorld(bone, new THREE.Vector3()));
      }
      const color = f.rage ? '#ff3a18' : f.def.accent;
      const m: MoveDef | null = f.state === 'attack' ? f.move : null;
      const active = !!m && f.moveFrame >= m.startup - 6 && f.moveFrame <= m.startup + m.active + 1 && match.hitstop === 0;
      let limbs: TrailLimb[] = [];
      if (m) limbs = m.limb === 'both' ? ['handL', 'handR'] : m.limb === 'head' || m.limb === 'body' ? [] : [m.limb];
      const cine = match.cine;
      if (cine && cine.attacker === f) {
        const h = cine.script.hits.find((x) => cine.t >= x.f - 8 && cine.t <= x.f + 3);
        if (h) limbs = h.limb === 'both' ? ['handL', 'handR'] : h.limb === 'head' || h.limb === 'body' ? [] : [h.limb];
      }
      for (const l of LIMBS) {
        const on = limbs.includes(l) && (active || (!!cine && cine.attacker === f));
        // freeze an active swing during hit-stop, but always let finished trails fade
        if (!on || match.hitstop === 0) this.fx.trail(f.model, l, on, color);
      }
    }
    if (store.get().training?.hitboxes) this.drawHitboxes();
  }

  private boxes: { hurt: THREE.LineSegments; hit: THREE.LineSegments }[] = [];

  /** training overlay: green = hurtbox, red = active attack volume */
  private drawHitboxes() {
    if (!this.boxes.length) {
      const make = (geo: THREE.BufferGeometry, color: string) => {
        const lines = new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color, depthTest: false, transparent: true }));
        lines.renderOrder = 10;
        return lines;
      };
      for (let i = 0; i < 2; i++) {
        this.boxes.push({
          hurt: make(new THREE.CylinderGeometry(1, 1, 1, 12).translate(0, 0.5, 0), '#3dff8a'),
          hit: make(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0.5), '#ff3040'),
        });
      }
    }
    if (!this.hitboxGroup.children.length) for (const b of this.boxes) this.hitboxGroup.add(b.hurt, b.hit);
    this.fighters!.forEach((f, i) => {
      const { hurt, hit } = this.boxes[i];
      const h = f.crouching ? 1.22 : f.state === 'juggle' ? 1.3 : f.def.height;
      hurt.position.copy(f.pos);
      hurt.scale.set(f.def.radius, h, f.def.radius);
      const m = f.move;
      hit.visible = f.state === 'attack' && !!m && f.moveFrame >= m.startup && f.moveFrame < m.startup + m.active;
      if (hit.visible && m) {
        hit.position.set(f.pos.x, f.pos.y + m.height[0], f.pos.z);
        hit.rotation.y = f.heading;
        hit.scale.set((m.homing ? 0.75 : 0.26) * 2, m.height[1] - m.height[0], m.reach);
      }
    });
  }

  /* ───────────────────────── events ───────────────────────── */
  private banner(text: string, kind: string, sub?: string, ms = 1300) {
    const id = ++this.bannerId;
    store.set({ banner: { id, text, sub, kind } });
    window.setTimeout(() => {
      if (store.get().banner?.id === id) store.set({ banner: null });
    }, ms);
  }

  private tag(side: 0 | 1, text: string, tone: Tag['tone']) {
    const id = ++this.tagId;
    store.set({ tags: [...store.get().tags.slice(-3), { id, side, text, tone }] });
    window.setTimeout(() => store.set({ tags: store.get().tags.filter((t) => t.id !== id) }), 1100);
  }

  private slowmo(scale: number, seconds: number) {
    this.slowScale = scale;
    this.slowTime = seconds;
  }

  private onEvent(e: MatchEvent) {
    const cam = this.director;
    const audio = this.audio;
    const fx = this.fx;
    const match = this.match!;
    switch (e.type) {
      case 'announce':
        if (e.kind === 'round') {
          this.banner(e.text, e.kind, undefined, 1100);
          audio.gong();
          audio.say(e.text.replace('1', 'one').replace('2', 'two').replace('3', 'three'));
        } else if (e.kind === 'fight') {
          this.banner(e.text, e.kind, undefined, 800);
          audio.gong(true);
          audio.say('Fight!');
        } else if (e.kind === 'ko') {
          this.banner(e.text, e.kind, undefined, 2200);
          audio.gong(true);
          audio.say(e.text === 'K.O.' ? 'K. O.' : e.text);
        } else if (e.kind === 'win') {
          this.banner(e.text, e.kind, e.sub, 2600);
          audio.say(`${e.text}${e.sub ? '. ' + e.sub : ''}`);
        } else {
          this.banner(e.text, e.kind, e.sub);
          audio.say(e.text);
        }
        break;
      case 'intro': {
        const d = e.fighter.def;
        store.set({ card: { side: e.fighter.index, name: d.name, title: d.title, species: d.species, style: d.style, accent: d.accent }, letterbox: true, skippable: true });
        break;
      }
      case 'phase':
        if (e.phase === 'ready') store.set({ card: null, letterbox: false, skippable: false });
        if (e.phase === 'ko') store.set({ letterbox: true });
        if (e.phase === 'fight') store.set({ letterbox: false, skippable: false });
        break;
      case 'whoosh':
        if (e.fighter.move?.fx === 'sword') audio.sword('swing', e.heavy);
        else audio.whoosh(e.heavy);
        break;
      case 'hit': {
        const dir = e.attacker.forward();
        const claw = e.move.fx === 'claw';
        fx.hit(e.point, dir, e.weight, cam.camera, e.counter, claw);
        audio.hit(e.weight, e.counter, claw);
        const heavy = e.weight === 'heavy';
        cam.shake(e.weight === 'light' ? 0.24 : heavy ? 0.68 : 0.42, dir);
        if (heavy) {
          this.ca = 0.0075;
          this.flash = Math.max(this.flash, 0.15);
          cam.zoomPunch(3.0);
        }
        if (e.counter) {
          this.tag(e.attacker.index, 'COUNTER!', 'counter');
          this.ca = Math.max(this.ca, 0.0085);
          fx.boom(e.point, 0.72, '#ff4818', cam.camera);
        }
        if (e.launch) {
          this.tag(e.attacker.index, 'LAUNCH', 'launch');
          fx.boom(e.point, 0.92, '#ff9a38', cam.camera);
          audio.boom(0.85);
          this.slowmo(0.35, 0.3);
          this.radial = 1;
          cam.zoomPunch(4.5);
        }
        if (e.defender.comboHits >= 2) this.comboKey++;
        break;
      }
      case 'block':
        fx.block(e.point, e.attacker.forward(), cam.camera);
        audio.block();
        if (e.attacker.move?.fx === 'sword' || e.defender.def.model.weaponGrip) audio.sword('block');
        cam.shake(0.14);
        break;
      case 'armor':
        fx.armor(e.point, cam.camera);
        audio.armor();
        cam.shake(0.3);
        this.tag(e.defender.index, 'ARMOR', 'armor');
        break;
      case 'land':
        fx.dust(e.fighter.pos, e.heavy ? 9 : 4, e.heavy ? 0.5 : 0.3);
        audio.land(e.heavy);
        if (e.heavy) cam.shake(0.22);
        break;
      case 'step': {
        const voice = e.fighter.def.voice;
        if (voice === 'gorilla' && (match.phase === 'intro' || match.phase === 'winpose')) {
          audio.chest();
          cam.shake(0.14);
        } else audio.step_(e.heavy);
        if (e.heavy && match.phase === 'fight') fx.dust(e.fighter.pos, 3, 0.25);
        break;
      }
      case 'fx':
        if (e.kind === 'slam') {
          fx.slam(e.point, cam.camera);
          audio.slam();
          cam.shake(0.75);
          this.flash = Math.max(this.flash, 0.16);
        } else {
          fx.clap(e.point, cam.camera);
          audio.clap();
          cam.shake(0.55);
          this.radial = 0.8;
        }
        break;
      case 'rage':
        audio.rage();
        fx.rageBurst(e.fighter.model.boneWorld('chest', new THREE.Vector3()), cam.camera);
        this.tag(e.fighter.index, 'PRIMAL RAGE', 'rage');
        this.audio.intensity = 2;
        break;
      case 'roar':
        audio.roar(e.fighter.def.voice, e.fighter.def.voice === 'human' && match.phase === 'intro' ? 0.65 : 1);
        cam.shake(e.fighter.def.voice === 'human' ? 0.08 : 0.3);
        this.radial = Math.max(this.radial, e.fighter.def.voice === 'human' ? 0.16 : 0.6);
        break;
      case 'cineStart':
        if (e.rage) {
          store.set({ letterbox: true, moveName: e.name, banner: null });
          audio.rage();
          audio.say(e.name);
          this.slowmo(0.45, 0.6);
          this.flash = 0.5;
        }
        break;
      case 'cineHit': {
        const dir = e.attacker.forward();
        const isRage = !!match.cine?.rage;
        const isTiger = e.attacker.def.voice === 'tiger';
        fx.hit(e.point, dir, e.big ? 'heavy' : 'medium', cam.camera, isRage, isTiger);
        audio.hit(e.big ? 'heavy' : 'medium', isRage, isTiger);
        if (e.big) {
          fx.boom(e.point, isRage ? 1.25 : 0.9, isRage ? '#ff4a18' : '#ff9838', cam.camera);
          audio.boom(isRage ? 1.15 : 0.85);
        }
        cam.shake(e.big ? 0.75 : 0.38, dir);
        this.ca = e.big ? 0.009 : 0.0035;
        if (isRage) {
          if (isTiger) fx.slash(e.point, '#ff7a2a', cam.camera, rand(-1, 1));
          this.cineFreeze = e.big ? 9 : 4;
        } else this.cineFreeze = e.big ? 5 : 3;
        if (e.slam) {
          fx.slam(e.defender.pos.clone(), cam.camera, isRage);
          audio.slam(isRage);
          cam.shake(isRage ? 0.95 : 0.82);
          this.flash = Math.max(this.flash, isRage ? 0.55 : 0.24);
          this.radial = isRage ? 1.1 : 0.6;
          if (isRage && isTiger) {
            fx.slash(e.point, '#ffd27a', cam.camera, 0.7);
            fx.slash(e.point, '#ffd27a', cam.camera, -0.7);
          }
        }
        break;
      }
      case 'cineEnd':
        store.set({ letterbox: false, moveName: null });
        break;
      case 'throwBreak':
        fx.armor(e.point, cam.camera);
        audio.armor();
        store.set({ letterbox: false, moveName: null });
        this.tag(0, 'THROW BREAK', 'break');
        break;
      case 'ko': {
        const koPos = e.loser.model.boneWorld('chest', new THREE.Vector3());
        fx.koBoom(koPos, cam.camera);
        audio.koBoom();
        cam.shake(0.95);
        this.ca = 0.012;
        this.slowmo(0.24, 1.6);
        this.flash = 0.62;
        this.radial = 1.2;
        break;
      }
      case 'matchEnd':
        this.audio.intensity = 0;
        break;
    }
  }

  /* ───────────────────────── HUD ───────────────────────── */
  private syncHud(force: boolean) {
    const match = this.match;
    const fighters = this.fighters;
    if (!match || !fighters) return;
    const prev = store.get().hud;
    const hud = fighters.map((f, i): FighterHud => {
      const opp = fighters[1 - i];
      const old = prev?.[i].combo ?? null;
      let combo = old;
      if (opp.comboHits >= 2) {
        if (!old || old.hits !== opp.comboHits || old.damage !== opp.comboDamage) {
          combo = { hits: opp.comboHits, damage: opp.comboDamage, key: this.comboKey };
          window.clearTimeout(this.comboTimers[i]);
          this.comboTimers[i] = window.setTimeout(() => this.clearCombo(i), 1600);
        }
      }
      return {
        id: f.def.id,
        name: f.def.name,
        title: f.def.title,
        accent: f.def.accent,
        hp: Math.max(0, f.hp),
        maxHp: f.maxHp,
        wins: match.wins[i],
        rage: f.rage,
        rageUsed: f.rageUsed,
        combo,
      };
    }) as [FighterHud, FighterHud];
    const timer = match.rules.roundSeconds > 0 ? Math.ceil(match.timer / 60) : -1;
    const key = JSON.stringify([hud, timer]);
    if (force || key !== this.hudCache) {
      this.hudCache = key;
      store.set({ hud, timer: match.phase === 'intro' || match.phase === 'ready' ? (match.rules.roundSeconds > 0 ? 60 : -1) : timer });
    }
    if (timer > 0 && timer <= 10 && match.phase === 'fight') this.audio.intensity = 2;

    const t = store.get().training;
    const f = fighters[0];
    if (t) {
      const m = f.move ?? match.lastHit?.move;
      if (m) {
        const adv = match.lastHit && match.lastHit.move === m ? (match.lastHit.advantage === 99 ? 'knockdown' : `${match.lastHit.advantage > 0 ? '+' : ''}${match.lastHit.advantage} ${match.lastHit.blocked ? 'on block' : 'on hit'}`) : '—';
        const frames = `i${m.startup} · ${m.active} active · ${m.recovery} recovery · total ${moveTotal(m)} · ${m.level}`;
        const opp = fighters[1];
        const next = { ...t, move: `${m.name} (${m.notation})`, frames, advantage: adv, combo: opp.comboHits || t.combo, damage: opp.comboDamage || t.damage };
        if (next.move !== t.move || next.advantage !== t.advantage || next.combo !== t.combo || next.damage !== t.damage) store.set({ training: next });
      }
    }
  }

  private comboTimers: number[] = [0, 0];
  private clearCombo(i: number) {
    const hud = store.get().hud;
    if (!hud) return;
    const next = [...hud] as [FighterHud, FighterHud];
    next[i] = { ...next[i], combo: null };
    this.hudCache = '';
    store.set({ hud: next });
  }

  /* ───────────────────────── debug / automated tests ───────────────────────── */
  debugApi() {
    return {
      start: (o: StartOptions) => this.start(o),
      skip: () => {
        if (this.vsTime > 0) this.skipIntro();
        this.skipIntro();
      },
      /** advance like the live loop, including KO recording and replay */
      play: (seconds: number) => {
        for (let i = 0; i < seconds * 60 && this.match; i++) {
          this.time += STEP;
          this.updateMatch(STEP, STEP);
          this.fx.update(STEP);
          this.director.update(STEP);
          for (const f of this.fighters ?? []) f.model.update(STEP, this.time);
        }
      },
      step: (n: number) => {
        for (let i = 0; i < n; i++) {
          if (!this.match) break;
          this.match.cameraForward.copy(this.director.forward);
          this.match.step();
          this.input.endFrame();
          for (const e of this.match.events.splice(0)) this.onEvent(e);
          this.stepEffects();
          this.fx.update(STEP);
          this.updateCamera(STEP);
          this.director.update(STEP);
          for (const f of this.fighters!) f.model.update(STEP, this.time);
          this.time += STEP;
        }
        this.cineFreeze = 0;
      },
      freeze: (v: boolean) => {
        this.frozen = v;
      },
      match: () => this.match,
      fighters: () => this.fighters,
      cam: () => this.director.camera.position.toArray().map((v) => +v.toFixed(2)),
      title: () => this.toTitle(),
      select: (mode: Mode) => this.toSelect(mode),
      render: () => {
        if (store.get().screen === 'title') return this.studio.render(this.renderer, 0);
        this.syncHud(true);
        const mid = new THREE.Vector3();
        if (this.fighters) mid.copy(this.fighters[0].pos).add(this.fighters[1].pos).multiplyScalar(0.5).setY(0);
        this.stage.update(this.time, STEP, mid);
        this.post.render(STEP);
      },
    };
  }
}
