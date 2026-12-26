/** Keyboard + gamepad + touch → per-player raw (screen-relative) button state. */
export type Action = 'left' | 'right' | 'up' | 'down' | 'lp' | 'rp' | 'lk' | 'rk' | 'throw' | 'rage';
export type Raw = Record<Action, boolean>;

const ACTIONS: Action[] = ['left', 'right', 'up', 'down', 'lp', 'rp', 'lk', 'rk', 'throw', 'rage'];

const P1: Record<string, Action> = {
  KeyA: 'left', KeyD: 'right', KeyW: 'up', KeyS: 'down', Space: 'up',
  KeyU: 'lp', KeyI: 'rp', KeyJ: 'lk', KeyK: 'rk', KeyO: 'throw', KeyL: 'rage',
};
const P2: Record<string, Action> = {
  ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down',
  Numpad4: 'lp', Numpad5: 'rp', Numpad1: 'lk', Numpad2: 'rk', Numpad6: 'throw', Numpad3: 'rage',
  BracketLeft: 'lp', BracketRight: 'rp', Semicolon: 'lk', Quote: 'rk', Equal: 'throw', Minus: 'rage',
};

export class InputManager {
  /** in single-player modes the arrow keys also drive player 1 */
  solo = true;
  readonly touch: Raw = Object.fromEntries(ACTIONS.map((a) => [a, false])) as Raw;
  private touchTapped = new Set<Action>();
  private held = new Set<string>();
  private tapped = new Set<string>();
  onPause: (() => void) | null = null;
  onAnyKey: (() => void) | null = null;

  constructor() {
    window.addEventListener('keydown', this.down);
    window.addEventListener('keyup', this.up);
    window.addEventListener('blur', this.blur);
  }

  dispose() {
    window.removeEventListener('keydown', this.down);
    window.removeEventListener('keyup', this.up);
    window.removeEventListener('blur', this.blur);
  }

  private down = (e: KeyboardEvent) => {
    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (!e.repeat) this.onPause?.();
      return;
    }
    if (P1[e.code] || P2[e.code]) e.preventDefault();
    if (!e.repeat) {
      this.held.add(e.code);
      this.tapped.add(e.code);
      this.onAnyKey?.();
    }
  };

  private up = (e: KeyboardEvent) => {
    this.held.delete(e.code);
  };

  private blur = () => this.held.clear();

  setTouch(a: Action, v: boolean) {
    this.touch[a] = v;
    if (v) this.touchTapped.add(a);
  }

  /** Call once after every simulation step so quick taps are not lost. */
  endFrame() {
    this.tapped.clear();
    this.touchTapped.clear();
  }

  poll(player: 0 | 1): Raw {
    const out = Object.fromEntries(ACTIONS.map((a) => [a, false])) as Raw;
    const apply = (map: Record<string, Action>) => {
      for (const set of [this.held, this.tapped]) for (const code of set) if (map[code]) out[map[code]] = true;
    };
    apply(player === 0 ? P1 : P2);
    if (player === 0 && this.solo) apply(P2);
    if (player === 0) for (const a of ACTIONS) if (this.touch[a] || this.touchTapped.has(a)) out[a] = true;

    const pads = typeof navigator.getGamepads === 'function' ? navigator.getGamepads() : [];
    const pad = pads?.[player];
    if (pad) {
      const b = (i: number) => !!pad.buttons[i]?.pressed;
      const ax = pad.axes[0] ?? 0;
      const ay = pad.axes[1] ?? 0;
      if (b(14) || ax < -0.45) out.left = true;
      if (b(15) || ax > 0.45) out.right = true;
      if (b(12) || ay < -0.55) out.up = true;
      if (b(13) || ay > 0.55) out.down = true;
      if (b(2)) out.lp = true;
      if (b(3)) out.rp = true;
      if (b(0)) out.lk = true;
      if (b(1)) out.rk = true;
      if (b(4)) out.throw = true;
      if (b(5) || b(7)) out.rage = true;
    }
    return out;
  }

  private startWasDown = false;
  /** gamepad start button edge */
  pollStart() {
    const pads = typeof navigator.getGamepads === 'function' ? navigator.getGamepads() : [];
    const down = !!pads?.[0]?.buttons[9]?.pressed || !!pads?.[1]?.buttons[9]?.pressed;
    const edge = down && !this.startWasDown;
    this.startWasDown = down;
    return edge;
  }
}
