import { cn } from '../utils/cn';
import { useUI, type FighterHud } from './store';

function Bar({ f, side, portrait }: { f: FighterHud; side: 0 | 1; portrait?: string }) {
  const pct = (f.hp / f.maxHp) * 100;
  const low = pct <= 27;
  return (
    <div className={cn('flex min-w-0 flex-1 items-start gap-2', side === 1 && 'flex-row-reverse')}>
      <div
        className={cn('h-12 w-12 shrink-0 overflow-hidden border-2 sm:h-20 sm:w-20', f.rage ? 'anim-rage border-red-500' : side === 0 ? 'border-orange-400/80' : 'border-sky-400/80')}
      >
        {portrait && <img src={portrait} alt="" className={cn('h-full w-full object-cover', side === 1 && '-scale-x-100')} />}
      </div>
      <div className="min-w-0 flex-1">
        <div className={cn('relative h-5 w-full overflow-hidden border border-amber-200/50 bg-black/65 sm:h-7', side === 0 ? 'skew-l' : 'skew-r', low && 'anim-rage')}>
          <div
            className={cn('absolute inset-y-0 bg-red-600/90 transition-[width] delay-300 duration-700', side === 0 ? 'right-0' : 'left-0')}
            style={{ width: `${pct}%` }}
          />
          <div
            className={cn(
              'absolute inset-y-0 transition-[width] duration-100',
              side === 0 ? 'right-0' : 'left-0',
              low ? 'bg-gradient-to-b from-orange-300 via-red-500 to-red-800' : 'bg-gradient-to-b from-yellow-100 via-amber-400 to-orange-600',
            )}
            style={{ width: `${pct}%` }}
          />
        </div>
        <div className={cn('flex items-center justify-between gap-2 px-1', side === 1 && 'flex-row-reverse')}>
          <span className="truncate font-display text-lg tracking-wider drop-shadow-[0_2px_2px_black] sm:text-2xl">{f.name}</span>
          <div className="flex items-center gap-1.5">
            {Array.from({ length: 2 }, (_, i) => (
              <span
                key={i}
                className={cn('h-3 w-3 rotate-45 border border-amber-200/80 sm:h-4 sm:w-4', i < f.wins ? 'bg-amber-400 shadow-[0_0_10px_#ffb02e]' : 'bg-black/50')}
              />
            ))}
          </div>
        </div>
        {f.rage && (
          <p className={cn('px-1 text-base leading-none tracking-[0.3em] text-red-400 drop-shadow-[0_0_6px_red] sm:text-lg', side === 1 && 'text-right')}>
            PRIMAL RAGE{!f.rageUsed && <span className="ml-2 tracking-normal text-amber-200">{side === 0 ? '· L' : '· Num3'}</span>}
          </p>
        )}
      </div>
    </div>
  );
}

export function Hud() {
  const { hud, timer, portraits, tags, card, moveName, skippable, letterbox } = useUI();
  if (!hud) return null;
  const hidden = !!card || !!moveName || skippable || letterbox;
  const mirror = hud[0].id === hud[1].id;
  return (
    <div className={cn('pointer-events-none absolute inset-0 transition-opacity duration-300', hidden && 'opacity-0')}>
      <div className="flex items-start gap-2 bg-gradient-to-b from-black/55 to-transparent px-2 pt-2 pb-6 sm:gap-4 sm:px-6 sm:pt-4">
        <Bar f={hud[0]} side={0} portrait={portraits[`${hud[0].id}-0`]} />
        <div className="flex w-14 shrink-0 flex-col items-center sm:w-24">
          <div className="flex h-11 w-11 rotate-45 items-center justify-center border-2 border-amber-300/80 bg-black/70 sm:h-16 sm:w-16">
            <span className={cn('-rotate-45 font-display text-2xl sm:text-4xl', timer >= 0 && timer <= 10 && 'text-red-400')}>{timer < 0 ? '∞' : timer}</span>
          </div>
        </div>
        <Bar f={hud[1]} side={1} portrait={portraits[`${hud[1].id}-0`]} />
      </div>
      {mirror && <p className="-mt-6 text-center text-sm tracking-widest text-white/40">MIRROR MATCH</p>}

      {([0, 1] as const).map((s) => (
        <div key={s} className={cn('absolute top-[26%] flex flex-col gap-1', s === 0 ? 'left-4 items-start sm:left-8' : 'right-4 items-end sm:right-8')}>
          {hud[s].combo && (
            <div key={`${hud[s].combo!.hits}-${hud[s].combo!.key}`} className="anim-pop flex flex-col" style={{ alignItems: s === 0 ? 'flex-start' : 'flex-end' }}>
              <span className="title-gold font-display text-5xl italic leading-none sm:text-7xl">{hud[s].combo!.hits} HITS</span>
              <span className="text-2xl tracking-widest text-amber-100 drop-shadow-[0_2px_2px_black]">{hud[s].combo!.damage} DAMAGE</span>
            </div>
          )}
          {tags
            .filter((t) => t.side === s)
            .map((t) => (
              <span
                key={t.id}
                className={cn(
                  'font-display text-2xl italic tracking-wider drop-shadow-[0_2px_3px_black] sm:text-3xl',
                  s === 0 ? 'anim-left' : 'anim-right',
                  t.tone === 'counter' && 'text-red-400',
                  t.tone === 'launch' && 'text-orange-300',
                  t.tone === 'armor' && 'text-slate-200',
                  t.tone === 'break' && 'text-sky-300',
                  t.tone === 'rage' && 'text-red-500',
                )}
              >
                {t.text}
              </span>
            ))}
        </div>
      ))}
    </div>
  );
}
