/** Minimal external store: the game writes, React reads (useSyncExternalStore). */
import { useSyncExternalStore } from 'react';
import type { Difficulty, DummyMode } from '../game/combat/ai';

export type Screen = 'loading' | 'title' | 'select' | 'match' | 'result';
export type Mode = 'arcade' | 'versus' | 'training' | 'watch';
export type Quality = 'high' | 'medium' | 'low';

export interface FighterHud {
  id: string;
  name: string;
  title: string;
  accent: string;
  hp: number;
  maxHp: number;
  wins: number;
  rage: boolean;
  rageUsed: boolean;
  combo: { hits: number; damage: number; key: number } | null;
}

export interface Tag {
  id: number;
  side: 0 | 1;
  text: string;
  tone: 'counter' | 'armor' | 'launch' | 'break' | 'rage';
}

export interface UIState {
  screen: Screen;
  loading: { progress: number; label: string };
  error: string | null;
  mode: Mode;
  difficulty: Difficulty;
  selection: { p1: string; p2: string };
  focus: 0 | 1;
  hud: [FighterHud, FighterHud] | null;
  timer: number;
  roundsToWin: number;
  banner: { id: number; text: string; sub?: string; kind: string } | null;
  tags: Tag[];
  letterbox: boolean;
  card: { side: 0 | 1; name: string; title: string; species: string; style: string; accent: string } | null;
  moveName: string | null;
  versus: { p1: string; p2: string; mirror: boolean } | null;
  replay: boolean;
  skippable: boolean;
  paused: boolean;
  result: { winner: 0 | 1; name: string; title: string; quote: string; wins: [number, number] } | null;
  training: { dummy: DummyMode; hitboxes: boolean; move: string; frames: string; advantage: string; combo: number; damage: number } | null;
  settings: { quality: Quality; autoQuality: boolean; sfx: number; music: number; announcer: boolean; shake: boolean };
  portraits: Record<string, string>;
}

const coarse = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;

export function loadSettings(): UIState['settings'] {
  const base: UIState['settings'] = {
    quality: coarse ? 'low' : 'high',
    autoQuality: true,
    sfx: 0.8,
    music: 0.5,
    announcer: true,
    shake: !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
  };
  try {
    return { ...base, ...JSON.parse(localStorage.getItem('feral-kings.settings') ?? '{}') };
  } catch {
    return base;
  }
}

function createStore(initial: UIState) {
  let state = initial;
  const subs = new Set<() => void>();
  return {
    get: () => state,
    set(patch: Partial<UIState>) {
      state = { ...state, ...patch };
      subs.forEach((f) => f());
    },
    subscribe(f: () => void) {
      subs.add(f);
      return () => {
        subs.delete(f);
      };
    },
  };
}

export const store = createStore({
  screen: 'loading',
  loading: { progress: 0, label: 'Waking the temple…' },
  error: null,
  mode: 'arcade',
  difficulty: 'normal',
  selection: { p1: 'ren', p2: 'raja' },
  focus: 0,
  hud: null,
  timer: 60,
  roundsToWin: 2,
  banner: null,
  tags: [],
  letterbox: false,
  card: null,
  moveName: null,
  versus: null,
  replay: false,
  skippable: false,
  paused: false,
  result: null,
  training: null,
  settings: loadSettings(),
  portraits: {},
});

export const useUI = () => useSyncExternalStore(store.subscribe, store.get);
