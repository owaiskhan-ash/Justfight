/** Pre-fight splash using each fighter's key art. */
import type { Game } from '../game/game';
import { characterById } from '../game/characters/roster';
import { cn } from '../utils/cn';
import { useUI } from './store';
import { CHARACTER_ART } from './characterArt';

export function Versus({ game }: { game: Game }) {
  const { versus } = useUI();
  if (!versus) return null;
  const sides = [characterById(versus.p1), characterById(versus.p2)];
  return (
    <button type="button" className="absolute inset-0 z-20 cursor-pointer overflow-hidden bg-[#05080e] text-left" onClick={() => game.skipIntro()} aria-label="Skip versus screen">
      {sides.map((def, i) => (
        <div
          key={i}
          className={cn('absolute inset-y-0 w-[56%]', i === 0 ? 'anim-left left-0' : 'anim-right right-0')}
          style={{ clipPath: i === 0 ? 'polygon(0 0, 100% 0, 78% 100%, 0 100%)' : 'polygon(22% 0, 100% 0, 100% 100%, 0 100%)' }}
        >
          <img
            src={CHARACTER_ART[def.id]}
            alt={def.name}
            className={cn('h-full w-full object-cover object-[50%_6%]', i === 1 && '-scale-x-100', i === 1 && versus.mirror && 'hue-rotate-180')}
          />
          <div className="absolute inset-0" style={{ background: `linear-gradient(${i === 0 ? 90 : 270}deg, transparent 40%, ${def.accent}33), linear-gradient(0deg, #05080e 2%, transparent 45%)` }} />
          <div className={cn('absolute bottom-[9%] flex flex-col', i === 0 ? 'left-5 items-start sm:left-12' : 'right-5 items-end sm:right-12')}>
            <span className="font-lore text-[10px] tracking-[0.4em] sm:text-sm" style={{ color: def.accent }}>
              {def.style.toUpperCase()}
            </span>
            <span className="font-display text-5xl italic leading-none drop-shadow-[0_4px_0_rgba(0,0,0,0.7)] sm:text-8xl">{def.name}</span>
            <span className="font-lore text-sm text-amber-100 sm:text-xl">{def.title}</span>
          </div>
        </div>
      ))}
      <div className="anim-slam absolute inset-0 flex items-center justify-center" style={{ animationDelay: '0.3s' }}>
        <span className="title-gold font-display text-[clamp(80px,26vh,240px)] italic leading-none">VS</span>
      </div>
      <div className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-black/80 to-transparent" />
      <p className="anim-rise absolute inset-x-0 top-[3.5%] text-center font-lore text-xs tracking-[0.5em] text-amber-200 drop-shadow-[0_2px_6px_black] sm:text-base">TEMPLE OF THE BLOOD MOON</p>
    </button>
  );
}
