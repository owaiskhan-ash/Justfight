import { useState } from 'react';
import type { Game } from '../game/game';
import { characterById, ROSTER } from '../game/characters/roster';
import type { Difficulty } from '../game/combat/ai';
import { cn } from '../utils/cn';
import { useMenuKeys } from './menu';
import { Modal, MoveList } from './Panels';
import { store, useUI } from './store';
import { CHARACTER_ART } from './characterArt';

const Stat = ({ label, v, color }: { label: string; v: number; color: string }) => (
  <div className="flex items-center gap-2">
    <span className="w-16 text-base uppercase tracking-widest text-white/55">{label}</span>
    <div className="flex gap-0.5">
      {Array.from({ length: 10 }, (_, i) => (
        <span key={i} className="h-2.5 w-3 -skew-x-12" style={{ background: i < v ? color : 'rgba(255,255,255,0.12)' }} />
      ))}
    </div>
  </div>
);

export function Select({ game }: { game: Game }) {
  const ui = useUI();
  const { selection, focus, mode } = ui;
  const [moves, setMoves] = useState(false);
  const [art, setArt] = useState(false);
  const ids = [selection.p1, selection.p2];
  const def = characterById(ids[focus]);
  const labels = mode === 'versus' ? ['PLAYER 1', 'PLAYER 2'] : mode === 'watch' ? ['CPU 1', 'CPU 2'] : ['PLAYER 1', mode === 'training' ? 'DUMMY' : 'CPU'];

  const pick = (slot: 0 | 1, id: string) => {
    game.audio.ui('move');
    game.setSelection(slot === 0 ? id : selection.p1, slot === 1 ? id : selection.p2, slot);
  };
  const cycle = (d: number) => {
    const i = ROSTER.findIndex((c) => c.id === ids[focus]);
    pick(focus, ROSTER[(i + d + ROSTER.length) % ROSTER.length].id);
  };
  const fight = () => {
    game.audio.ui('select');
    game.start({ mode, p1: selection.p1, p2: selection.p2, difficulty: ui.difficulty });
  };
  useMenuKeys({
    left: () => !moves && !art && cycle(-1),
    right: () => !moves && !art && cycle(1),
    up: () => !moves && game.setSelection(selection.p1, selection.p2, 0),
    down: () => !moves && game.setSelection(selection.p1, selection.p2, 1),
    tab: () => game.setSelection(selection.p1, selection.p2, focus ? 0 : 1),
    ok: () => !moves && !art && fight(),
    back: () => {
      if (moves || art) {
        setMoves(false);
        setArt(false);
        return;
      }
      game.audio.ui('back');
      game.toTitle();
    },
  });

  return (
    <div className="absolute inset-0 flex flex-col">
      <header className="pointer-events-none flex items-start justify-between bg-gradient-to-b from-black/75 to-transparent px-4 pt-3 pb-8 sm:px-8">
        <button className="pointer-events-auto whitespace-nowrap text-xl tracking-widest text-white/70 hover:text-white max-sm:text-base" onClick={() => game.toTitle()}>
          ◀ BACK
        </button>
        <h2 className="title-gold text-center font-display text-[clamp(18px,5.7vw,48px)] leading-tight [@media(max-height:520px)]:text-[7vh]">CHOOSE YOUR FIGHTER</h2>
        <span className="w-16 text-right text-xl uppercase tracking-widest text-amber-200/70 max-sm:text-base">{mode === 'watch' ? 'spectate' : mode}</span>
      </header>

      <div className="relative min-h-0 flex-1">
        <aside
          key={`${def.id}-${focus}`}
          className={cn(
            'absolute top-0 max-h-full w-[min(92vw,360px)] overflow-y-auto border-amber-400/40 bg-[#060c14]/80 p-4 backdrop-blur-md [touch-action:pan-y] max-sm:hidden',
            focus === 0 ? 'anim-right right-4 border-r-4 sm:right-8' : 'anim-left left-4 border-l-4 sm:left-8',
          )}
        >
          <p className="font-lore text-xs tracking-[0.35em]" style={{ color: def.accent }}>
            {def.species.toUpperCase()}
          </p>
          <h3 className="font-display text-5xl leading-none">{def.name}</h3>
          <p className="font-lore text-base text-amber-200">{def.title}</p>
          <p className="mt-1 text-lg text-white/60">{def.style}</p>
          {def.id === 'ren' && (
            <p className="mt-1 text-base leading-tight text-teal-200/90">1 Open Palm &middot; 2 Dawn Jab &middot; 3 / 4 Kicks</p>
          )}
          <p className="mt-2 font-sans text-[13px] leading-relaxed text-white/75 [@media(max-height:560px)]:hidden">{def.bio}</p>
          <div className="mt-3 space-y-1">
            <Stat label="Power" v={def.stats.power} color={def.accent} />
            <Stat label="Speed" v={def.stats.speed} color={def.accent} />
            <Stat label="Defense" v={def.stats.defense} color={def.accent} />
            <Stat label="Range" v={def.stats.range} color={def.accent} />
          </div>
          <p className="mt-3 text-base uppercase tracking-widest text-white/45">Rage Art</p>
          <p className="font-lore text-lg text-red-300">{def.rageName}</p>
          <div className="mt-3 flex gap-2">
            <button className="flex-1 border border-amber-400/50 py-0.5 text-xl hover:bg-amber-400/15" onClick={() => setMoves(true)}>
              MOVE LIST
            </button>
            <button className="flex-1 border border-white/25 py-0.5 text-xl hover:bg-white/10" onClick={() => setArt(true)}>
              CONCEPT ART
            </button>
          </div>
        </aside>
      </div>

      <footer className="flex flex-wrap items-end justify-center gap-3 bg-gradient-to-t from-black/90 via-black/60 to-transparent px-3 pt-8 pb-3 sm:gap-5 lg:gap-10">
        {([0, 1] as const).map((slot) => (
          <div key={slot} className={cn('order-1', slot === 1 && 'order-3')}>
            <p className={cn('text-lg tracking-[0.3em]', slot === 0 ? 'text-orange-300' : 'text-sky-300 text-right')}>{labels[slot]}</p>
            <div className="flex gap-1.5">
              {ROSTER.map((c) => (
                <button
                  key={c.id}
                  aria-label={`${labels[slot]}: select ${c.name}`}
                  aria-pressed={ids[slot] === c.id}
                  onClick={() => pick(slot, c.id)}
                  className={cn(
                    'relative h-12 w-12 overflow-hidden border-2 transition sm:h-18 sm:w-18 lg:h-22 lg:w-22',
                    ids[slot] === c.id
                      ? slot === 0
                        ? 'scale-105 border-orange-400 shadow-[0_0_24px_rgba(255,140,40,0.7)]'
                        : 'scale-105 border-sky-400 shadow-[0_0_24px_rgba(60,170,255,0.7)]'
                      : 'border-white/20 opacity-55 grayscale hover:opacity-100 hover:grayscale-0',
                  )}
                >
                  <img src={ui.portraits[`${c.id}-0`]} alt={c.name} className="h-full w-full object-cover" />
                  <span className="absolute inset-x-0 bottom-0 bg-black/70 text-center text-base leading-5 tracking-wider">{c.name}</span>
                </button>
              ))}
            </div>
          </div>
        ))}
        <div className="order-2 flex flex-col items-center gap-2 max-sm:order-4 max-sm:w-full">
          {(mode === 'arcade' || mode === 'watch') && (
            <div className="flex gap-1">
              {(['easy', 'normal', 'hard'] as Difficulty[]).map((d) => (
                <button
                  key={d}
                  onClick={() => {
                    game.audio.ui('move');
                    store.set({ difficulty: d });
                  }}
                  className={cn('border px-3 text-lg uppercase', ui.difficulty === d ? 'border-amber-400 bg-orange-600/60' : 'border-white/20 text-white/60')}
                >
                  {d}
                </button>
              ))}
            </div>
          )}
          <button
            onClick={fight}
            className="skew-l bg-gradient-to-r from-orange-600 to-red-700 px-12 py-1 font-display text-4xl tracking-wider shadow-[0_0_40px_rgba(255,90,20,0.5)] transition hover:brightness-125 sm:text-5xl"
          >
            FIGHT!
          </button>
          <button className="text-lg text-white/60 underline sm:hidden" onClick={() => setMoves(true)}>
            {def.name} move list
          </button>
          <p className="text-base tracking-widest text-white/40 max-sm:hidden">← → fighter · ↑ ↓ side · ENTER fight</p>
        </div>
      </footer>

      {moves && (
        <Modal title={`${def.name} — MOVE LIST`} onClose={() => setMoves(false)} wide>
          <MoveList def={def} />
        </Modal>
      )}
      {art && (
        <Modal title={`${def.name} — CONCEPT ART`} onClose={() => setArt(false)}>
          <img src={CHARACTER_ART[def.id]} alt={`${def.name} concept art`} className="mx-auto max-h-[68vh] w-auto" />
          <p className="mt-2 text-center text-base text-white/50">Art-direction reference. The in-game fighter is sculpted in code from this brief.</p>
        </Modal>
      )}
    </div>
  );
}
