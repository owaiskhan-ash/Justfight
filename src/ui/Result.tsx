import { useState } from 'react';
import type { Game } from '../game/game';
import { cn } from '../utils/cn';
import { useMenuKeys } from './menu';
import { useUI } from './store';

export function Result({ game }: { game: Game }) {
  const { result, mode } = useUI();
  const [sel, setSel] = useState(0);
  const items: [string, () => void][] = [
    ['REMATCH', () => game.rematch()],
    ['CHANGE FIGHTERS', () => game.toSelect(mode)],
    ['MAIN MENU', () => game.toTitle()],
  ];
  useMenuKeys({
    left: () => setSel((s) => (s + items.length - 1) % items.length),
    right: () => setSel((s) => (s + 1) % items.length),
    ok: () => items[sel][1](),
  });
  if (!result) return null;
  const p = result.winner === 0 ? 'P1' : mode === 'arcade' ? 'CPU' : 'P2';
  return (
    <div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-black/90 via-black/20 to-transparent p-5 sm:p-10">
      <div className="anim-left">
        <p className="font-lore text-sm tracking-[0.5em] text-amber-300">
          {p} VICTORY · {result.wins[0]} – {result.wins[1]}
        </p>
        <h2 className="title-gold font-display text-7xl italic leading-none sm:text-9xl">{result.name}</h2>
        <p className="font-lore text-xl text-white/80 sm:text-2xl">{result.title}</p>
        <p className="mt-2 text-2xl italic text-white/70">“{result.quote}”</p>
      </div>
      <div className="anim-rise mt-5 flex flex-wrap gap-3">
        {items.map(([label, fn], i) => (
          <button
            key={label}
            onMouseEnter={() => setSel(i)}
            onClick={fn}
            className={cn('skew-l px-8 py-1 text-2xl tracking-widest', sel === i ? 'bg-gradient-to-r from-orange-600 to-red-700' : 'bg-white/10')}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
