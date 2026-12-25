import { useState } from 'react';
import type { Game } from '../game/game';
import { cn } from '../utils/cn';
import { useMenuKeys } from './menu';
import { ControlsHelp, SettingsPanel } from './Panels';
import type { Mode } from './store';

const ITEMS: { id: Mode | 'controls' | 'settings'; label: string; hint: string }[] = [
  { id: 'arcade', label: 'ARCADE', hint: 'Fight the CPU' },
  { id: 'versus', label: 'VERSUS', hint: 'Two players · one screen' },
  { id: 'training', label: 'TRAINING', hint: 'Frame data & hitboxes' },
  { id: 'watch', label: 'SPECTATE', hint: 'CPU vs CPU cinematic fight' },
  { id: 'controls', label: 'HOW TO PLAY', hint: 'Controls & rules' },
  { id: 'settings', label: 'SETTINGS', hint: 'Graphics & sound' },
];

export function Title({ game }: { game: Game }) {
  const [sel, setSel] = useState(0);
  const [panel, setPanel] = useState<'controls' | 'settings' | null>(null);

  const choose = (i: number) => {
    const item = ITEMS[i];
    game.unlockAudio();
    game.audio.ui('select');
    if (item.id === 'controls' || item.id === 'settings') setPanel(item.id);
    else game.toSelect(item.id);
  };
  const move = (d: number) => {
    if (panel) return;
    setSel((s) => (s + d + ITEMS.length) % ITEMS.length);
    game.audio.ui('move');
  };
  useMenuKeys({
    up: () => move(-1),
    down: () => move(1),
    ok: () => !panel && choose(sel),
    back: () => setPanel(null),
  });

  return (
    <div className="absolute inset-0">
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(90deg,rgba(2,6,12,0.86)_0%,rgba(2,6,12,0.45)_34%,transparent_58%)]" />
      <div className="relative flex h-full max-w-xl flex-col justify-center px-6 sm:px-12">
        <div className="anim-rise">
          <p className="font-lore text-[clamp(9px,1.9vh,14px)] tracking-[0.45em] text-amber-200/80">TOURNAMENT OF THE BLOOD MOON</p>
          <h1 className="title-gold font-display text-[clamp(46px,13.5vh,120px)] leading-[0.98]">
            FERAL
            <br />
            KINGS
          </h1>
        </div>
        <nav className="mt-[2.5vh] flex flex-col items-start" aria-label="Main menu">
          {ITEMS.map((it, i) => (
            <button
              key={it.id}
              onMouseEnter={() => setSel(i)}
              onClick={() => choose(i)}
              className={cn(
                'group flex w-full max-w-sm items-baseline gap-3 border-l-4 py-0.5 pl-4 text-left transition-all duration-150',
                sel === i
                  ? 'skew-l border-amber-400 bg-gradient-to-r from-orange-600/80 to-transparent'
                  : 'border-transparent text-white/70 hover:text-white',
              )}
              style={{ animationDelay: `${0.1 + i * 0.05}s` }}
            >
              <span className="font-display text-[clamp(18px,4.8vh,34px)] leading-[1.3] tracking-wide">{it.label}</span>
              <span className={cn('text-base tracking-wide transition-opacity', sel === i ? 'text-amber-100 opacity-100' : 'opacity-0')}>{it.hint}</span>
            </button>
          ))}
        </nav>
        <p className="mt-[2.5vh] text-base tracking-widest text-white/45 max-sm:hidden [@media(max-height:520px)]:hidden">↑ ↓ to choose · ENTER to confirm · best with sound on</p>
      </div>
      {panel === 'controls' && <ControlsHelp onClose={() => setPanel(null)} />}
      {panel === 'settings' && <SettingsPanel game={game} onClose={() => setPanel(null)} />}
    </div>
  );
}
