/** Shared modal panels: how-to-play, settings and move lists. */
import type { ReactNode } from 'react';
import type { Game } from '../game/game';
import type { CharacterDef, MoveDef } from '../game/types';
import { cn } from '../utils/cn';
import { useUI, type Quality } from './store';

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm" onClick={onClose}>
      <div
        className={cn('anim-rise flex max-h-full w-full flex-col border border-amber-400/30 bg-[#0a121c]/95 shadow-2xl', wide ? 'max-w-4xl' : 'max-w-2xl')}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-center justify-between border-b border-amber-400/20 bg-gradient-to-r from-orange-900/50 to-transparent px-5 py-2">
          <h2 className="font-display text-2xl tracking-wide text-amber-200">{title}</h2>
          <button className="px-3 text-2xl text-white/60 hover:text-white" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </header>
        <div className="overflow-y-auto px-5 py-4 [touch-action:pan-y]">{children}</div>
      </div>
    </div>
  );
}

const Key = ({ children }: { children: ReactNode }) => (
  <kbd className="inline-block min-w-7 rounded border border-white/25 bg-white/10 px-1.5 text-center font-hud text-lg leading-6">{children}</kbd>
);

export function ControlsHelp({ onClose }: { onClose: () => void }) {
  const rows: [string, ReactNode, ReactNode][] = [
    ['Walk back / forward', <><Key>A</Key> <Key>D</Key></>, <><Key>←</Key> <Key>→</Key></>],
    ['Sidestep (tap) · Jump (hold)', <Key>W</Key>, <Key>↑</Key>],
    ['Sidestep (tap) · Crouch (hold)', <Key>S</Key>, <Key>↓</Key>],
    ['1 · Left punch', <Key>U</Key>, <><Key>Num4</Key> / <Key>[</Key></>],
    ['2 · Right punch', <Key>I</Key>, <><Key>Num5</Key> / <Key>]</Key></>],
    ['3 · Left kick', <Key>J</Key>, <><Key>Num1</Key> / <Key>;</Key></>],
    ['4 · Right kick', <Key>K</Key>, <><Key>Num2</Key> / <Key>'</Key></>],
    ['Throw (or 1+3)', <Key>O</Key>, <><Key>Num6</Key> / <Key>=</Key></>],
    ['Rage Art (or ↘+1+2)', <Key>L</Key>, <><Key>Num3</Key> / <Key>-</Key></>],
  ];
  return (
    <Modal title="HOW TO PLAY" onClose={onClose} wide>
      <table className="w-full text-left text-xl">
        <thead className="text-base uppercase tracking-widest text-amber-300/80">
          <tr>
            <th className="py-1 font-normal">Action</th>
            <th className="font-normal">Player 1</th>
            <th className="font-normal">Player 2</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([a, p1, p2]) => (
            <tr key={a} className="border-t border-white/5">
              <td className="py-1 pr-3 text-white/85">{a}</td>
              <td className="pr-3">{p1}</td>
              <td>{p2}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-4 grid gap-3 text-lg leading-snug text-white/75 sm:grid-cols-2">
        <p><b className="text-amber-300">Guard:</b> stand still or hold back to block highs and mids. Hold down to block lows (and duck highs). Mids beat crouching.</p>
        <p><b className="text-amber-300">Juggle:</b> launchers (↘+2) throw the enemy airborne — keep hitting before they land. Damage scales down.</p>
        <p><b className="text-amber-300">Counter &amp; armor:</b> hit an opponent mid-attack for a counter. Some heavy moves armor through highs and mids — lows break it.</p>
        <p><b className="text-amber-300">Primal Rage:</b> below 27% health you glow red and may unleash your Rage Art once. Break throws by pressing 1 or 2.</p>
      </div>
      <p className="mt-3 text-base text-white/50">Gamepad: D-pad/stick to move, X/□ = 1, Y/△ = 2, A/✕ = 3, B/○ = 4, LB = throw, RB = Rage Art, Start = pause.</p>
    </Modal>
  );
}

export function SettingsPanel({ game, onClose }: { game: Game; onClose: () => void }) {
  const { settings } = useUI();
  const slider = (label: string, value: number, on: (v: number) => void) => (
    <label className="flex items-center gap-4">
      <span className="w-40 text-white/80">{label}</span>
      <input type="range" min={0} max={1} step={0.05} value={value} onChange={(e) => on(Number(e.target.value))} className="flex-1 accent-orange-500" />
      <span className="w-12 text-right text-amber-200">{Math.round(value * 100)}</span>
    </label>
  );
  const toggle = (label: string, value: boolean, on: (v: boolean) => void) => (
    <label className="flex cursor-pointer items-center gap-4">
      <span className="w-40 text-white/80">{label}</span>
      <input type="checkbox" checked={value} onChange={(e) => on(e.target.checked)} className="h-5 w-5 accent-orange-500" />
    </label>
  );
  return (
    <Modal title="SETTINGS" onClose={onClose}>
      <div className="flex flex-col gap-3 text-xl">
        <div className="flex items-center gap-4">
          <span className="w-40 text-white/80">Graphics</span>
          {(['low', 'medium', 'high'] as Quality[]).map((q) => (
            <button
              key={q}
              onClick={() => game.setSettings({ quality: q, autoQuality: false })}
              className={cn('border px-4 py-0.5 uppercase', settings.quality === q ? 'border-amber-400 bg-orange-600/60' : 'border-white/20 hover:border-white/50')}
            >
              {q}
            </button>
          ))}
        </div>
        <p className="-mt-1 text-base text-white/45">High: 16-layer fur, bloom, 2K shadows · Low: no fur shells (best for phones).</p>
        {toggle('Auto quality', settings.autoQuality, (v) => game.setSettings({ autoQuality: v }))}
        {slider('Effects volume', settings.sfx, (v) => game.setSettings({ sfx: v }))}
        {slider('Music volume', settings.music, (v) => game.setSettings({ music: v }))}
        {toggle('Announcer voice', settings.announcer, (v) => game.setSettings({ announcer: v }))}
        {toggle('Screen shake', settings.shake, (v) => game.setSettings({ shake: v }))}
      </div>
    </Modal>
  );
}

const levelColor: Record<string, string> = { high: 'text-sky-300', mid: 'text-amber-300', low: 'text-emerald-300', throw: 'text-fuchsia-300' };

export function MoveList({ def }: { def: CharacterDef }) {
  const row = (m: Pick<MoveDef, 'name' | 'notation' | 'level' | 'damage' | 'startup' | 'adv' | 'launch' | 'knockdown' | 'armor'>, extra?: string) => (
    <tr key={m.name} className="border-t border-white/5">
      <td className="py-0.5 pr-2 text-white">
        {m.name}
        {m.launch ? <span className="ml-1 text-sm text-orange-400">LAUNCH</span> : null}
        {m.armor ? <span className="ml-1 text-sm text-slate-300">ARMOR</span> : null}
      </td>
      <td className="pr-2 text-amber-100">{m.notation}</td>
      <td className={cn('pr-2 uppercase', levelColor[m.level])}>{m.level}</td>
      <td className="pr-2 text-right">{extra ?? m.damage}</td>
      <td className="pr-2 text-right text-white/70">i{m.startup}</td>
      <td className="text-right text-white/70">{m.adv.block > 0 ? `+${m.adv.block}` : m.adv.block}</td>
    </tr>
  );
  const throwDamage = def.throwScript.hits.reduce((s, h) => s + h.dmg, 0);
  const rageDamage = def.rageScript.hits.reduce((s, h) => s + h.dmg, 0);
  return (
    <table className="w-full text-left text-lg leading-tight">
      <thead className="text-sm uppercase tracking-widest text-white/45">
        <tr>
          <th className="font-normal">Move</th>
          <th className="font-normal">Input</th>
          <th className="font-normal">Level</th>
          <th className="text-right font-normal">Dmg</th>
          <th className="text-right font-normal">Start</th>
          <th className="text-right font-normal">Block</th>
        </tr>
      </thead>
      <tbody>
        {def.moves.map((m) => row(m))}
        {row({ name: def.throwName, notation: '1+3', level: 'throw', damage: throwDamage, startup: 12, adv: { block: 0, hit: 0 } })}
        {row({ name: `★ ${def.rageName}`, notation: '↘1+2 (rage)', level: 'mid', damage: rageDamage, startup: def.rageMove.startup, adv: def.rageMove.adv, armor: def.rageMove.armor })}
      </tbody>
    </table>
  );
}
