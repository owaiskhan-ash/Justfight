import type { Game } from '../game/game';
import type { DummyMode } from '../game/combat/ai';
import { cn } from '../utils/cn';
import { useUI } from './store';

export function TrainingPanel({ game }: { game: Game }) {
  const { training } = useUI();
  if (!training) return null;
  const modes: DummyMode[] = ['stand', 'crouch', 'block', 'random', 'cpu'];
  return (
    <div className="absolute bottom-3 left-1/2 z-10 w-[min(96vw,620px)] -translate-x-1/2 border border-white/15 bg-black/70 px-3 py-2 text-lg backdrop-blur-sm max-sm:bottom-52">
      <div className="flex flex-wrap items-center gap-1">
        <span className="mr-1 text-white/50">DUMMY</span>
        {modes.map((m) => (
          <button
            key={m}
            onClick={(e) => {
              e.currentTarget.blur();
              game.setTraining({ dummy: m });
            }}
            className={cn('border px-2 uppercase leading-6', training.dummy === m ? 'border-amber-400 bg-orange-600/60' : 'border-white/20 text-white/60')}
          >
            {m}
          </button>
        ))}
        <button
          onClick={(e) => {
            e.currentTarget.blur();
            game.setTraining({ hitboxes: !training.hitboxes });
          }}
          className={cn('ml-auto border px-2 leading-6', training.hitboxes ? 'border-emerald-400 bg-emerald-700/50' : 'border-white/20 text-white/60')}
        >
          HITBOXES
        </button>
      </div>
      <div className="mt-1 flex flex-wrap gap-x-4 leading-tight">
        <span className="text-amber-200">{training.move}</span>
        <span className="text-white/60">{training.frames}</span>
        <span>{training.advantage}</span>
        <span className="text-orange-300">
          combo {training.combo} · {training.damage} dmg
        </span>
      </div>
    </div>
  );
}
