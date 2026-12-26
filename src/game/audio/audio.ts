/**
 * Procedural Web Audio engine: cinematic dynamic soundtrack (O-Daiko, Shime-Daiko, shamisen,
 * shakuhachi flute, war-horn brass, Phrygian bass) + booming LFE impact & animal roar SFX.
 */
import { rand } from '../core/math';

type Voice = 'tiger' | 'gorilla' | 'human';

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private sfx!: GainNode;
  private music!: GainNode;
  private reverb!: ConvolverNode;
  private delay!: DelayNode;
  private delaySend!: GainNode;
  private satCurve!: Float32Array<ArrayBuffer>;
  private noiseBuf!: AudioBuffer;
  private timer: number | null = null;
  private step = 0;
  private nextTime = 0;
  intensity = 0; // 0 menu, 1 fight, 2 rage/danger
  sfxVolume = 0.85;
  musicVolume = 0.55;
  announcer = true;

  /** must be called from a user gesture */
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    this.ctx = ctx;

    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 18;
    comp.ratio.value = 4.5;
    comp.attack.value = 0.003;
    comp.release.value = 0.14;
    comp.connect(ctx.destination);

    this.master = ctx.createGain();
    this.master.gain.value = 0.92;
    this.master.connect(comp);

    this.sfx = ctx.createGain();
    this.sfx.gain.value = this.sfxVolume;
    this.sfx.connect(this.master);

    this.music = ctx.createGain();
    this.music.gain.value = this.musicVolume;
    this.music.connect(this.master);

    // Warm soft-clipper curve for punchy sub-booms & war horns
    this.satCurve = new Float32Array(new ArrayBuffer(512 * 4));
    for (let i = 0; i < 512; i++) {
      const x = (i / 256) - 1;
      this.satCurve[i] = Math.tanh(x * 2.6);
    }

    this.noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

    // Lush temple-hall impulse response
    const ir = ctx.createBuffer(2, Math.floor(ctx.sampleRate * 2.2), ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      for (let i = 0; i < d.length; i++) {
        const env = Math.pow(1 - i / d.length, 2.8);
        d[i] = (Math.random() * 2 - 1) * env * (i < 400 ? i / 400 : 1);
      }
    }
    this.reverb = ctx.createConvolver();
    this.reverb.buffer = ir;
    const wet = ctx.createGain();
    wet.gain.value = 0.28;
    this.reverb.connect(wet).connect(this.master);

    // Filtered echo send for shakuhachi / shamisen / booms
    this.delay = ctx.createDelay(1.0);
    this.delay.delayTime.value = 0.245;
    const fb = ctx.createGain();
    fb.gain.value = 0.3;
    const df = ctx.createBiquadFilter();
    df.type = 'lowpass';
    df.frequency.value = 1800;
    this.delaySend = ctx.createGain();
    this.delaySend.gain.value = 0.32;
    this.delaySend.connect(this.delay);
    this.delay.connect(df).connect(fb).connect(this.delay);
    df.connect(this.master);

    this.startMusic();
  }

  setVolumes(sfx: number, music: number) {
    this.sfxVolume = sfx;
    this.musicVolume = music;
    if (this.ctx) {
      this.sfx.gain.value = sfx;
      this.music.gain.value = music;
    }
  }

  suspend() {
    void this.ctx?.suspend();
  }
  resume() {
    void this.ctx?.resume();
  }

  dispose() {
    if (this.timer !== null) window.clearInterval(this.timer);
    void this.ctx?.close();
    this.ctx = null;
  }

  /* ───────────── building blocks ───────────── */
  private env(g: GainNode, t: number, peak: number, attack: number, decay: number) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  }

  private noise(t: number, dur: number, type: BiquadFilterType, f0: number, f1: number, q: number, peak: number, out: AudioNode, attack = 0.004, verb = 0) {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    f.Q.value = q;
    const g = ctx.createGain();
    this.env(g, t, peak, attack, Math.max(0.01, dur - attack));
    src.connect(f).connect(g).connect(out);
    if (verb) {
      const v = ctx.createGain();
      v.gain.value = verb;
      g.connect(v).connect(this.reverb);
    }
    src.start(t, Math.random());
    src.stop(t + dur + 0.06);
  }

  private tone(t: number, type: OscillatorType, f0: number, f1: number, dur: number, peak: number, out: AudioNode, verb = 0, attack = 0.003) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = ctx.createGain();
    this.env(g, t, peak, attack, dur);
    o.connect(g).connect(out);
    if (verb) {
      const v = ctx.createGain();
      v.gain.value = verb;
      g.connect(v).connect(this.reverb);
    }
    o.start(t);
    o.stop(t + dur + attack + 0.06);
  }

  private saturatedSub(t: number, f0: number, f1: number, dur: number, peak: number, out: AudioNode, verb = 0.5) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(18, f1), t + dur);
    const shaper = ctx.createWaveShaper();
    shaper.curve = this.satCurve;
    const drive = ctx.createGain();
    drive.gain.value = 1.75;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(340, t);
    lp.frequency.exponentialRampToValueAtTime(75, t + dur);
    const g = ctx.createGain();
    this.env(g, t, peak, 0.004, dur);
    o.connect(drive).connect(shaper).connect(lp).connect(g).connect(out);
    if (verb > 0) {
      const v = ctx.createGain();
      v.gain.value = verb;
      g.connect(v).connect(this.reverb);
    }
    o.start(t);
    o.stop(t + dur + 0.08);
  }

  private get now() {
    return this.ctx?.currentTime ?? 0;
  }

  /* ───────────── combat & boom sound effects ───────────── */
  whoosh(heavy: boolean) {
    if (!this.ctx) return;
    const t = this.now;
    this.noise(t, heavy ? 0.28 : 0.16, 'bandpass', heavy ? 220 : 580, heavy ? 2100 : 2800, 1.8, heavy ? 0.3 : 0.18, this.sfx, 0.06);
    if (heavy) this.tone(t, 'sine', 120, 52, 0.16, 0.22, this.sfx);
  }

  sword(kind: 'swing' | 'hit' | 'block' | 'draw', heavy = false) {
    if (!this.ctx) return;
    const t = this.now;
    if (kind === 'swing') {
      this.noise(t, heavy ? 0.26 : 0.16, 'bandpass', 460, 4600, 2.5, 0.22, this.sfx, 0.025);
      this.tone(t, 'triangle', 1800, 520, 0.11, 0.055, this.sfx, 0.2);
    } else if (kind === 'draw') {
      this.noise(t, 0.28, 'bandpass', 1800, 5200, 4, 0.22, this.sfx, 0.035, 0.6);
      for (const f of [1760, 2637, 3520]) this.tone(t + 0.05, 'sine', f, f * 0.985, 0.6, 0.065, this.sfx, 0.7);
    } else {
      this.noise(t, 0.095, 'bandpass', 5600, 1700, 3.8, kind === 'block' ? 0.32 : 0.23, this.sfx, 0.001, 0.5);
      for (const f of [1320, 2084, 3110]) this.tone(t, 'triangle', f, f * 0.99, kind === 'block' ? 0.35 : 0.19, 0.075, this.sfx, 0.55);
    }
  }

  /** Cinema-grade LFE sub-drop boom for launchers, heavy slams, Rage hits & K.O.s */
  boom(power = 1) {
    if (!this.ctx) return;
    const t = this.now;
    // Deep saturated bass drop
    this.saturatedSub(t, 128, 22, 0.55 + power * 0.45, Math.min(1.3, 0.85 * power), this.sfx, 0.65);
    // Mid-chest punch harmonic
    this.tone(t, 'triangle', 190, 38, 0.26 + power * 0.16, 0.48 * power, this.sfx, 0.4);
    // Explosive roar body
    this.noise(t, 0.45 + power * 0.45, 'lowpass', 2600, 75, 0.8, Math.min(1.05, 0.78 * power), this.sfx, 0.002, 0.9);
    // Crisp shock-crack transient
    this.noise(t, 0.08, 'highpass', 2400, 1100, 0.6, 0.42 * power, this.sfx, 0.001, 0.35);
  }

  hit(weight: 'light' | 'medium' | 'heavy', counter = false, claw = false) {
    if (!this.ctx) return;
    const t = this.now;
    const w = weight === 'heavy' ? 1 : weight === 'medium' ? 0.76 : 0.5;
    // Punchy low body impact
    this.saturatedSub(t, rand(145, 185) - w * 42, 30, 0.14 + w * 0.28, 0.55 + w * 0.55, this.sfx, w * 0.45);
    // Crisp slap / crack
    this.noise(t, 0.055 + w * 0.075, 'highpass', rand(1800, 2800), 850, 0.8, 0.52 * w + 0.22, this.sfx, 0.001);
    // Meaty crunch
    this.noise(t, 0.11 + w * 0.16, 'lowpass', rand(1000, 1450), 150, 0.95, 0.75 * w + 0.18, this.sfx, 0.002, w * 0.5);
    this.tone(t, 'square', rand(220, 310), 62, 0.055, 0.14 * w, this.sfx);
    if (weight === 'heavy') {
      // Extra shockwave bloom tail on heavy blows
      this.tone(t + 0.015, 'sine', 95, 26, 0.45, 0.55, this.sfx, 0.6);
    }
    if (claw) {
      // Metallic razor claw tear
      this.noise(t, 0.14, 'bandpass', 4200, 1600, 3.2, 0.45, this.sfx, 0.001, 0.4);
      this.tone(t, 'sawtooth', 1450, 420, 0.09, 0.12, this.sfx, 0.35);
    }
    if (counter) {
      // Sharp Tekken-style counter-hit impact sting
      this.tone(t + 0.005, 'sawtooth', 1120, 160, 0.3, 0.22, this.sfx, 0.7);
      this.tone(t + 0.01, 'triangle', 1680, 1240, 0.22, 0.16, this.sfx, 0.65);
    }
  }

  block() {
    if (!this.ctx) return;
    const t = this.now;
    this.tone(t, 'triangle', rand(420, 500), 160, 0.1, 0.34, this.sfx, 0.28);
    this.noise(t, 0.1, 'bandpass', rand(2400, 3300), 1200, 2.8, 0.38, this.sfx, 0.001, 0.28);
    this.tone(t, 'sine', 125, 52, 0.14, 0.46, this.sfx);
  }

  armor() {
    if (!this.ctx) return;
    const t = this.now;
    for (const f of [523, 787, 1180, 1568]) this.tone(t, 'triangle', f, f * 0.985, 0.42, 0.13, this.sfx, 0.75);
    this.saturatedSub(t, 105, 36, 0.28, 0.75, this.sfx, 0.35);
  }

  step_(heavy: boolean) {
    if (!this.ctx) return;
    const t = this.now;
    this.noise(t, 0.08, 'lowpass', heavy ? 540 : 820, 120, 0.7, heavy ? 0.24 : 0.13, this.sfx);
    if (heavy) this.tone(t, 'sine', rand(95, 120), 42, 0.1, 0.26, this.sfx);
  }

  land(heavy: boolean) {
    if (!this.ctx) return;
    const t = this.now;
    this.saturatedSub(t, heavy ? 105 : 130, 28, heavy ? 0.38 : 0.16, heavy ? 0.95 : 0.38, this.sfx, heavy ? 0.5 : 0);
    this.noise(t, heavy ? 0.34 : 0.12, 'lowpass', 760, 90, 0.8, heavy ? 0.56 : 0.22, this.sfx, 0.002, 0.35);
  }

  slam(big = false) {
    if (!this.ctx) return;
    const t = this.now;
    this.boom(big ? 1.35 : 1.0);
    // Cascading stone-crumble debris grains
    const grains = big ? 9 : 5;
    for (let i = 0; i < grains; i++) {
      const dt = 0.04 + i * rand(0.035, 0.075);
      this.noise(t + dt, rand(0.05, 0.11), 'bandpass', rand(700, 2200), rand(280, 700), 2.0, rand(0.18, 0.34), this.sfx, 0.002, 0.45);
    }
  }

  clap() {
    if (!this.ctx) return;
    const t = this.now;
    this.noise(t, 0.14, 'bandpass', 1800, 900, 0.9, 1.05, this.sfx, 0.001, 0.9);
    this.noise(t + 0.015, 0.65, 'lowpass', 1600, 80, 0.65, 0.78, this.sfx, 0.002, 1.0);
    this.saturatedSub(t, 165, 30, 0.58, 0.92, this.sfx, 0.65);
  }

  /** Dramatic KO explosion + resonant doom gong */
  koBoom() {
    if (!this.ctx) return;
    this.boom(1.45);
    this.gong(true);
  }

  /** formant-filtered growl + breath */
  roar(voice: Voice, strength = 1) {
    if (!this.ctx) return;
    if (voice === 'human') {
      const t = this.now;
      this.noise(t, 0.28, 'bandpass', 780, 420, 2.2, 0.16 * strength, this.sfx, 0.012, 0.35);
      this.tone(t, 'triangle', 165, 102, 0.24, 0.17 * strength, this.sfx, 0.3, 0.012);
      return;
    }
    const ctx = this.ctx;
    const t = this.now;
    const dur = voice === 'tiger' ? 1.2 : 1.4;
    const base = voice === 'tiger' ? 118 : 80;
    const out = ctx.createGain();
    this.env(out, t, 0.58 * strength, 0.08, dur);
    out.connect(this.sfx);
    const verb = ctx.createGain();
    verb.gain.value = 0.65;
    out.connect(verb).connect(this.reverb);

    const shaper = ctx.createWaveShaper();
    shaper.curve = this.satCurve;

    const formants = voice === 'tiger' ? [460, 1180, 2350] : [320, 760, 1800];
    formants.forEach((f, i) => {
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(f * 0.72, t);
      bp.frequency.linearRampToValueAtTime(f * 1.18, t + dur * 0.28);
      bp.frequency.linearRampToValueAtTime(f * 0.72, t + dur);
      bp.Q.value = 3.6 - i * 0.6;
      const g = ctx.createGain();
      g.gain.value = [1.45, 0.85, 0.28][i];
      shaper.connect(bp).connect(g).connect(out);
    });

    const am = ctx.createGain();
    am.gain.value = 0.68;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = voice === 'tiger' ? 34 : 23;
    const depth = ctx.createGain();
    depth.gain.value = 0.42;
    lfo.connect(depth).connect(am.gain);
    am.connect(shaper);
    for (const det of [1, 1.014, 0.503]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(base * det * 0.8, t);
      o.frequency.linearRampToValueAtTime(base * det * 1.48, t + dur * 0.26);
      o.frequency.linearRampToValueAtTime(base * det * 0.68, t + dur);
      const g = ctx.createGain();
      g.gain.value = 0.36;
      o.connect(g).connect(am);
      o.start(t);
      o.stop(t + dur + 0.2);
    }
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const ng = ctx.createGain();
    ng.gain.value = 0.52;
    src.connect(ng).connect(am);
    src.start(t);
    src.stop(t + dur + 0.2);
    lfo.start(t);
    lfo.stop(t + dur + 0.2);
  }

  chest() {
    if (!this.ctx) return;
    const t = this.now;
    this.saturatedSub(t, rand(128, 150), 56, 0.14, 0.9, this.sfx, 0.4);
    this.noise(t, 0.075, 'bandpass', 440, 230, 2.4, 0.52, this.sfx, 0.001, 0.35);
  }

  rage() {
    if (!this.ctx) return;
    const t = this.now;
    // Iconic Tekken-style time-freeze bass drop + fiery riser
    this.saturatedSub(t, 92, 24, 1.15, 1.1, this.sfx, 0.8);
    this.tone(t, 'sawtooth', 73.4, 440, 0.85, 0.24, this.sfx, 0.85, 0.38);
    this.tone(t, 'sawtooth', 110, 660, 0.85, 0.14, this.sfx, 0.85, 0.42);
    this.noise(t, 0.95, 'bandpass', 260, 4400, 1.4, 0.36, this.sfx, 0.5, 0.75);
  }

  gong(big = false) {
    if (!this.ctx) return;
    const t = this.now;
    const base = big ? 73.4 : 110;
    [1, 1.48, 2.13, 2.76, 3.41, 4.2, 5.18].forEach((r, i) =>
      this.tone(t, 'sine', base * r, base * r * 0.985, (big ? 3.8 : 2.3) / (1 + i * 0.33), 0.34 / (1 + i * 0.48), this.sfx, 0.85),
    );
    this.noise(t, 0.34, 'lowpass', 2200, 180, 0.65, 0.4, this.sfx, 0.002, 0.9);
  }

  ui(kind: 'move' | 'select' | 'back' = 'move') {
    if (!this.ctx) return;
    const t = this.now;
    if (kind === 'move') this.tone(t, 'triangle', 740, 587, 0.055, 0.16, this.sfx, 0.2);
    else if (kind === 'select') {
      this.tone(t, 'triangle', 440, 440, 0.12, 0.26, this.sfx, 0.45);
      this.tone(t + 0.06, 'triangle', 659, 659, 0.22, 0.26, this.sfx, 0.55);
      this.saturatedSub(t, 110, 52, 0.32, 0.62, this.sfx, 0.35);
    } else this.tone(t, 'triangle', 330, 196, 0.14, 0.2, this.sfx, 0.25);
  }

  say(text: string) {
    if (!this.announcer || !this.ctx || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text.toLowerCase());
      u.pitch = 0.45;
      u.rate = 0.9;
      u.volume = Math.min(1, this.sfxVolume);
      u.lang = 'en-US';
      window.speechSynthesis.speak(u);
    } catch {
      /* speech not available */
    }
  }

  /* ───────────── dynamic martial-arts soundtrack ───────────── */
  private startMusic() {
    if (!this.ctx) return;
    this.nextTime = this.ctx.currentTime + 0.1;
    this.timer = window.setInterval(() => this.schedule(), 35);
  }

  private schedule() {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    if (this.nextTime < ctx.currentTime) this.nextTime = ctx.currentTime + 0.05;
    const bpm = this.intensity >= 2 ? 138 : this.intensity === 1 ? 122 : 82;
    const len = 60 / bpm / 4; // 16th-note step
    while (this.nextTime < ctx.currentTime + 0.18) {
      this.playStep(this.step, this.nextTime, len);
      this.step = (this.step + 1) % 128;
      this.nextTime += len;
    }
  }

  /** Giant bass O-Daiko drum */
  private oDaiko(t: number, v: number, f = 96) {
    this.saturatedSub(t, f, 36, 0.42, v * 0.85, this.music, 0.45);
    this.noise(t, 0.11, 'lowpass', 950, 140, 0.75, v * 0.45, this.music, 0.002, 0.25);
  }

  /** Crisp high Shime-Daiko snare hit */
  private shime(t: number, v: number) {
    this.tone(t, 'triangle', rand(245, 275), 145, 0.09, v * 0.45, this.music, 0.35);
    this.noise(t, 0.075, 'bandpass', 2200, 1400, 1.8, v * 0.32, this.music, 0.001, 0.3);
  }

  /** Traditional Hyoshigi wooden clack */
  private clack(t: number, v: number) {
    this.tone(t, 'square', 1950, 1680, 0.032, v * 0.16, this.music, 0.55);
    this.noise(t, 0.035, 'bandpass', 3200, 2600, 5.5, v * 0.28, this.music, 0.001, 0.45);
  }

  /** Snappy Shamisen / Koto plucked string */
  private shamisen(t: number, freq: number, dur: number, v: number) {
    const ctx = this.ctx!;
    const out = this.filtered(t, 3600, 0.8);
    const o1 = ctx.createOscillator();
    const o2 = ctx.createOscillator();
    o1.type = 'sawtooth';
    o2.type = 'triangle';
    o1.frequency.setValueAtTime(freq * 1.015, t);
    o1.frequency.exponentialRampToValueAtTime(freq, t + 0.025);
    o2.frequency.setValueAtTime(freq * 2.002, t);
    const g = ctx.createGain();
    this.env(g, t, v, 0.002, dur);
    const g2 = ctx.createGain();
    g2.gain.value = 0.35;
    o1.connect(g);
    o2.connect(g2).connect(g);
    g.connect(out);
    g.connect(this.delaySend);
    const rv = ctx.createGain();
    rv.gain.value = 0.45;
    g.connect(rv).connect(this.reverb);
    o1.start(t);
    o2.start(t);
    o1.stop(t + dur + 0.06);
    o2.stop(t + dur + 0.06);
    // plectrum snap
    this.noise(t, 0.02, 'bandpass', freq * 3.5, freq * 2, 2.5, v * 0.55, this.music, 0.001);
  }

  /** Breathy haunting Shakuhachi bamboo flute for menu & dramatic breaks */
  private shakuhachi(t: number, freq: number, dur: number, v: number) {
    const ctx = this.ctx!;
    const g = ctx.createGain();
    this.env(g, t, v, 0.14, dur);
    g.connect(this.music);
    g.connect(this.delaySend);
    const rv = ctx.createGain();
    rv.gain.value = 0.75;
    g.connect(rv).connect(this.reverb);

    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(freq * 0.96, t);
    o.frequency.exponentialRampToValueAtTime(freq, t + 0.11);
    const vib = ctx.createOscillator();
    vib.frequency.value = 5.4;
    const vg = ctx.createGain();
    vg.gain.value = freq * 0.014;
    vib.connect(vg).connect(o.frequency);
    o.connect(g);
    o.start(t);
    vib.start(t);
    o.stop(t + dur + 0.25);
    vib.stop(t + dur + 0.25);

    // Bamboo breath noise tuned around pitch
    this.noise(t, dur + 0.1, 'bandpass', freq * 2.0, freq * 1.85, 6.0, v * 0.48, this.music, 0.1, 0.7);
  }

  /** Cinematic low war-horn / brass stab */
  private warHorn(t: number, freq: number, dur: number, v: number) {
    const ctx = this.ctx!;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(freq * 1.8, t);
    f.frequency.exponentialRampToValueAtTime(freq * 5.2, t + 0.12);
    f.frequency.exponentialRampToValueAtTime(freq * 1.6, t + dur);
    f.Q.value = 1.6;
    const shaper = ctx.createWaveShaper();
    shaper.curve = this.satCurve;
    const g = ctx.createGain();
    this.env(g, t, v, 0.07, dur);
    shaper.connect(f).connect(g).connect(this.music);
    const rv = ctx.createGain();
    rv.gain.value = 0.75;
    g.connect(rv).connect(this.reverb);

    for (const det of [0.996, 1.0, 1.005, 1.5]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(freq * det, t);
      const og = ctx.createGain();
      og.gain.value = det === 1.5 ? 0.22 : 0.35;
      o.connect(og).connect(shaper);
      o.start(t);
      o.stop(t + dur + 0.16);
    }
  }

  private playStep(s: number, t: number, len: number) {
    const bar = Math.floor(s / 16);
    const i = s % 16;
    const I = this.intensity;

    // D Phrygian / Hirajoshi progression: D, D, Eb, C (2 bars each over 8 bars)
    const roots = [73.42, 73.42, 77.78, 65.41]; // D2, D2, Eb2, C2
    const root = roots[Math.floor(bar / 2) % roots.length];

    // Deep atmospheric drone on every 2 bars
    if (i === 0 && bar % 2 === 0) {
      const filter = this.filtered(t, I === 0 ? 280 : 420);
      for (const [m, p] of [[0.5, 0.14], [1, 0.12], [1.5, 0.06]]) {
        this.tone(t, 'sawtooth', root * m, root * m * 0.997, len * 31, p * 0.52, filter, 0.4, len * 4);
      }
    }

    if (I === 0) {
      // Menu: solemn heartbeat taiko + haunting shakuhachi + distant chime
      if (i === 0) this.oDaiko(t, 0.42, 72);
      if (i === 10 && bar % 2 === 1) this.oDaiko(t, 0.24, 82);
      if (i === 0 && bar % 4 === 0) this.tone(t, 'sine', 587.3, 585, len * 14, 0.07, this.music, 1.0, 0.01);
      const flute: Record<number, number> = { 0: 587.3, 6: 659.3, 10: 698.5, 16: 880, 24: 698.5, 32: 659.3, 40: 587.3, 48: 466.2, 56: 440 };
      const f = flute[s % 64];
      if (f && bar >= 0) this.shakuhachi(t, f, len * 5.2, 0.11);
      return;
    }

    // ── Fight & Danger Percussion ──
    if (i === 0 || i === 6 || i === 10) this.oDaiko(t, i === 0 ? 0.78 : 0.54, i === 0 ? 92 : 104);
    if (i === 8) this.oDaiko(t, 0.4, 128);
    if (i === 4 || i === 12) this.shime(t, 0.55);
    if ((i === 14 || i === 15) && bar % 2 === 1) this.shime(t, 0.42);
    if (i === 3 || i === 11) this.clack(t, bar % 2 === 0 ? 0.35 : 0.5);
    if (i % 2 === 0) this.noise(t, 0.038, 'highpass', 6800, 7400, 0.7, i % 4 === 2 ? 0.1 : 0.05, this.music);
    if (I >= 2) {
      // Double-time urgent taiko rolls in Primal Rage / low timer
      if (i === 2 || i === 7 || i === 13 || i === 15) this.oDaiko(t, 0.42, 134);
      if (i % 4 === 3) this.shime(t, 0.38);
    }

    // ── Driving Phrygian Sub-Bass ──
    if (i === 0 || i === 3 || i === 6 || i === 10 || (I >= 2 && i === 14)) {
      const bNote = i === 10 ? root * 1.189 : i === 6 ? root * 1.059 : root;
      this.tone(t, 'sawtooth', bNote * 0.5, bNote * 0.498, len * 2.4, 0.24, this.filtered(t, 260), 0.1, 0.008);
    }

    // ── War-Horn Brass Stabs on downbeats ──
    if (i === 0 && (bar % 4 === 0 || (I >= 2 && bar % 2 === 0))) {
      this.warHorn(t, root * 1.0, len * 7.5, I >= 2 ? 0.26 : 0.2);
    }

    // ── Aggressive Shamisen Riff (D Hirajoshi / Phrygian) ──
    const scale = [293.66, 311.13, 349.23, 392.0, 440.0, 466.16, 587.33]; // D4 Eb4 F4 G4 A4 Bb4 D5
    const riffA = [0, -1, 0, 2, -1, 4, 2, -1, 5, 4, 2, -1, 1, 0, 4, -1];
    const riffB = [6, -1, 5, 4, 2, -1, 4, 5, 6, -1, 4, 2, 1, 2, 0, -1];
    const riff = I >= 2 ? riffB : bar % 4 >= 2 ? riffB : riffA;
    const noteIdx = riff[i];
    if (noteIdx >= 0 && (bar % 8 >= 2 || I >= 2)) {
      const freq = scale[noteIdx] * (I >= 2 && i % 4 === 0 ? 2 : 1);
      this.shamisen(t, freq, len * 2.6, I >= 2 ? 0.17 : 0.14);
    }

    // Dramatic shakuhachi accent on bar 4
    if (bar % 8 === 4 && i === 0) this.shakuhachi(t, 587.33, len * 6, 0.12);
  }

  private filtered(t: number, freq: number, q = 0.7) {
    const f = this.ctx!.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(freq, t);
    f.Q.value = q;
    f.connect(this.music);
    return f;
  }
}
