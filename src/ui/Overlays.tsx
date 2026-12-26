/** Cinematic overlays: letterbox, fighter name cards, announcements, Rage Art title. */
import { useEffect } from 'react';
import type { Game } from '../game/game';
import { cn } from '../utils/cn';
import { useUI } from './store';

export function Overlays({ game }: { game: Game }) {
  const { letterbox, card, banner, moveName, skippable, paused, replay } = useUI();

  useEffect(() => {
    if (!skippable) return;
    const skip = (e: KeyboardEvent) => {
      if (!e.repeat && ['Enter', 'NumpadEnter', 'Space'].includes(e.code)) game.skipIntro();
    };
    window.addEventListener('keydown', skip);
    return () => window.removeEventListener('keydown', skip);
  }, [skippable, game]);

  return (
    <div className="pointer-events-none absolute inset-0">
      <div className={cn('absolute inset-x-0 top-0 bg-black transition-[height] duration-500', letterbox ? 'h-[9%]' : 'h-0')} />
      <div className={cn('absolute inset-x-0 bottom-0 bg-black transition-[height] duration-500', letterbox ? 'h-[9%]' : 'h-0')} />

      {card && (
        <div
          key={`${card.side}-${card.name}`}
          className={cn('absolute bottom-[13%] flex flex-col', card.side === 0 ? 'anim-left left-0 items-start pl-5 sm:pl-12' : 'anim-right right-0 items-end pr-5 sm:pr-12')}
        >
          <span className="font-lore text-xs tracking-[0.5em] sm:text-sm" style={{ color: card.accent }}>
            {card.species.toUpperCase()} · {card.style.toUpperCase()}
          </span>
          <span className="font-display text-7xl italic leading-none drop-shadow-[0_6px_0_rgba(0,0,0,0.6)] sm:text-9xl">{card.name}</span>
          <span
            className={cn('px-4 font-lore text-lg sm:text-2xl', card.side === 0 ? 'skew-l pr-10' : 'skew-r pl-10')}
            style={{ background: `linear-gradient(90deg, ${card.accent}cc, ${card.accent}55)` }}
          >
            {card.title}
          </span>
        </div>
      )}

      {moveName && (
        <div className="anim-slam absolute inset-x-0 bottom-[10%] flex flex-col items-center gap-1">
          <span className="font-lore text-[clamp(10px,2vh,16px)] tracking-[0.6em] text-red-300">PRIMAL RAGE ART</span>
          <span className="title-gold px-4 text-center font-display text-[clamp(30px,8.5vh,88px)] italic leading-tight tracking-wide">{moveName}</span>
        </div>
      )}

      {banner && !paused && (
        <div key={banner.id} className="absolute inset-0 flex flex-col items-center justify-center">
          <div className="anim-slam flex flex-col items-center">
            <span
              className={cn(
                'title-gold text-center font-display italic leading-none',
                banner.kind === 'ko' ? 'text-[120px] sm:text-[220px]' : banner.kind === 'win' ? 'text-6xl sm:text-9xl' : 'text-7xl sm:text-[150px]',
              )}
            >
              {banner.text}
            </span>
            {banner.sub && <span className="font-display text-4xl tracking-[0.4em] text-amber-100">{banner.sub}</span>}
          </div>
        </div>
      )}

      {replay && (
        <div className="anim-left absolute top-[11%] left-5 flex items-center gap-3 sm:left-10">
          <span className="h-3 w-3 animate-pulse rounded-full bg-red-500 shadow-[0_0_12px_red]" />
          <span className="font-display text-3xl italic tracking-[0.3em] text-white drop-shadow-[0_2px_4px_black] sm:text-5xl">REPLAY</span>
        </div>
      )}

      {skippable && (
        <button className="pointer-events-auto absolute right-4 bottom-[2%] z-10 text-lg tracking-widest text-white/60 hover:text-white" onClick={() => game.skipIntro()}>
          ENTER / TAP TO SKIP ▶▶
        </button>
      )}
    </div>
  );
}
