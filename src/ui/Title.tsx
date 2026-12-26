import { useState, type CSSProperties } from 'react';
import { ArrowDown, ArrowUp, CornerDownLeft, Rotate3d } from 'lucide-react';
import logo from '../assets/feral-kings.webp';
import portrait from '../assets/ren-menu.webp';
import type { Game } from '../game/game';
import { useMenuKeys } from './menu';
import { ControlsHelp, SettingsPanel } from './Panels';
import { Inspect } from './Inspect';
import type { Mode } from './store';
import './title.css';

const items: [Mode | 'controls' | 'settings', string][] = [
  ['arcade', 'Arcade'],
  ['versus', 'Versus'],
  ['training', 'Training'],
  ['watch', 'Spectate'],
  ['controls', 'How to play'],
  ['settings', 'Settings'],
];

const sparks = Array.from(
  { length: 39 },
  (_, i) =>
    ({
      left: `${(i * 37.17) % 99}%`,
      bottom: `${((i * 13.23) % 42) - 10}%`,
      animationDuration: `${6 + ((i * 1.77) % 7)}s`,
      animationDelay: `-${(i * 3.25) % 10}s`,
      '--spark': `${1.4 + (i % 4) * 0.72}px`,
    }) as CSSProperties,
);

export function Title({ game }: { game: Game }) {
  const [sel, setSel] = useState(0);
  const [panel, setPanel] = useState<'controls' | 'settings' | 'inspect' | null>(null);
  const choose = (i: number) => {
    const [item] = items[i];
    game.unlockAudio();
    game.audio.ui('select');
    if (item === 'controls' || item === 'settings') setPanel(item);
    else game.toSelect(item);
  };
  const move = (d: number) => {
    setSel((s) => (s + d + items.length) % items.length);
    game.audio.ui('move');
  };
  const inspect = () => {
    game.audio.ui('select');
    game.studio.inspect('Full body');
    setPanel('inspect');
  };
  const close = () => {
    if (panel === 'inspect') game.studio.inspect(null);
    game.audio.ui('back');
    setPanel(null);
  };
  useMenuKeys(
    panel
      ? panel === 'inspect'
        ? {}
        : { back: close }
      : {
          up: () => move(-1),
          down: () => move(1),
          ok: () => choose(sel),
          inspect,
        },
  );

  if (panel === 'inspect') return <Inspect game={game} onClose={close} />;

  return (
    <div className="title-scene absolute inset-0">
      {game.studio.onDemand && (
        <img className="ren-plate" src={portrait} alt="Ren in an open palm guard" draggable={false} />
      )}
      <div aria-hidden="true" className="title-shade" />
      <div className="title-sparks" aria-hidden="true">
        {sparks.map((style, i) => (
          <i key={i} style={style} />
        ))}
      </div>
      <div className="title-content">
        <header className="title-mark">
          <h1>
            <img draggable={false} src={logo} alt="Feral Kings" />
          </h1>
          <p>Tournament of the Blood Moon</p>
        </header>
        <nav aria-label="Main menu" className="title-nav">
          {items.map(([id, label], i) => (
            <button
              key={id}
              type="button"
              data-selected={sel === i}
              onMouseEnter={() => setSel(i)}
              onFocus={() => setSel(i)}
              onClick={() => choose(i)}
            >
              <span>{label}</span>
            </button>
          ))}
        </nav>
      </div>
      <footer className="title-footer">
        <div className="key-legend">
          <kbd>
            <ArrowUp />
          </kbd>
          <kbd>
            <ArrowDown />
          </kbd>{' '}
          <span>Navigate</span>
          <kbd>
            <CornerDownLeft />
          </kbd>{' '}
          <span>Select</span>
        </div>
        <button
          type="button"
          className="inspect-cta"
          aria-keyshortcuts="V"
          aria-label="Inspect Ren"
          onClick={inspect}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.stopPropagation();
          }}
        >
          <Rotate3d size={23} /> Inspect Ren <kbd>V</kbd>
        </button>
      </footer>
      {panel === 'controls' && <ControlsHelp onClose={close} />}
      {panel === 'settings' && <SettingsPanel game={game} onClose={close} />}
    </div>
  );
}
