/** On-screen controls, shown on touch devices. */
import { useEffect, useState, type MouseEvent, type PointerEvent } from 'react';
import type { Game } from '../game/game';
import type { Action } from '../game/input/input';
import { cn } from '../utils/cn';
import { useUI } from './store';

export function TouchControls({ game }: { game: Game }) {
  const { mode, hud } = useUI();
  const [touch, setTouch] = useState(() => window.matchMedia?.('(pointer: coarse)').matches ?? false);
  useEffect(() => {
    const on = () => setTouch(true);
    window.addEventListener('touchstart', on, { once: true });
    return () => window.removeEventListener('touchstart', on);
  }, []);
  if (!touch || mode === 'watch') return null;

  const bind = (a: Action) => ({
    onPointerDown: (e: PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      game.input.setTouch(a, true);
    },
    onPointerUp: () => game.input.setTouch(a, false),
    onPointerCancel: () => game.input.setTouch(a, false),
    onLostPointerCapture: () => game.input.setTouch(a, false),
    onContextMenu: (e: MouseEvent) => e.preventDefault(),
  });
  const btn = (a: Action, label: string, cls: string) => (
    <button
      {...bind(a)}
      className={cn('pointer-events-auto absolute flex h-14 w-14 touch-none items-center justify-center rounded-full border-2 text-2xl font-bold backdrop-blur-sm active:scale-95 active:brightness-150', cls)}
    >
      {label}
    </button>
  );
  const rage = hud?.[0].rage && !hud[0].rageUsed;
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-48">
      <div className="absolute bottom-4 left-4 h-40 w-40">
        {btn('left', '◀', 'left-0 top-12 border-white/30 bg-black/40')}
        {btn('right', '▶', 'left-[104px] top-12 border-white/30 bg-black/40')}
        {btn('up', '▲', 'left-[52px] top-0 border-white/30 bg-black/40')}
        {btn('down', '▼', 'left-[52px] top-24 border-white/30 bg-black/40')}
      </div>
      <div className="absolute right-4 bottom-4 h-40 w-40">
        {btn('lp', '1', 'left-0 top-12 border-sky-300/70 bg-sky-900/40')}
        {btn('rp', '2', 'left-[52px] top-0 border-amber-300/70 bg-amber-900/40')}
        {btn('lk', '3', 'left-[52px] top-24 border-emerald-300/70 bg-emerald-900/40')}
        {btn('rk', '4', 'left-[104px] top-12 border-rose-300/70 bg-rose-900/40')}
      </div>
      <div className="absolute right-48 bottom-6 flex flex-col gap-2">
        <button {...bind('throw')} className="pointer-events-auto h-10 w-16 touch-none rounded-full border border-fuchsia-300/60 bg-fuchsia-900/40 text-lg">
          THROW
        </button>
        {rage && (
          <button {...bind('rage')} className="anim-rage pointer-events-auto h-10 w-16 touch-none rounded-full border border-red-400 bg-red-800/70 text-lg">
            RAGE
          </button>
        )}
      </div>
    </div>
  );
}
