import { useState } from 'react';
import type { Game } from '../game/game';
import { characterById } from '../game/characters/roster';
import { cn } from '../utils/cn';
import { useMenuKeys } from './menu';
import { ControlsHelp, Modal, MoveList, SettingsPanel } from './Panels';
import { useUI } from './store';

export function Pause({ game }: { game: Game }) {
  const { selection, mode } = useUI();
  const [sel, setSel] = useState(0);
  const [panel, setPanel] = useState<'moves' | 'moves2' | 'settings' | 'controls' | null>(null);
  const items: [string, () => void][] = [
    ['RESUME', () => game.togglePause()],
    ['MOVE LIST · P1', () => setPanel('moves')],
    ['MOVE LIST · P2', () => setPanel('moves2')],
    ['CONTROLS', () => setPanel('controls')],
    ['SETTINGS', () => setPanel('settings')],
    ['RESTART', () => game.rematch()],
    ['CHARACTER SELECT', () => game.toSelect(mode)],
    ['MAIN MENU', () => game.toTitle()],
  ];
  useMenuKeys({
    up: () => !panel && setSel((s) => (s + items.length - 1) % items.length),
    down: () => !panel && setSel((s) => (s + 1) % items.length),
    ok: () => !panel && items[sel][1](),
    back: () => setPanel(null),
  });
  const def = characterById(panel === 'moves2' ? selection.p2 : selection.p1);
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/65 backdrop-blur-sm">
      <div className="anim-rise flex w-[min(90vw,380px)] flex-col items-stretch gap-1">
        <h2 className="title-gold mb-2 text-center font-display text-6xl italic">PAUSED</h2>
        {items.map(([label, fn], i) => (
          <button
            key={label}
            onMouseEnter={() => setSel(i)}
            onClick={fn}
            className={cn('skew-l py-0.5 text-center text-2xl tracking-widest', sel === i ? 'bg-gradient-to-r from-orange-600 to-red-800' : 'bg-white/5 text-white/70')}
          >
            {label}
          </button>
        ))}
      </div>
      {(panel === 'moves' || panel === 'moves2') && (
        <Modal title={`${def.name} — MOVE LIST`} onClose={() => setPanel(null)} wide>
          <MoveList def={def} />
        </Modal>
      )}
      {panel === 'controls' && <ControlsHelp onClose={() => setPanel(null)} />}
      {panel === 'settings' && <SettingsPanel game={game} onClose={() => setPanel(null)} />}
    </div>
  );
}
