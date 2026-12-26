import { useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Hand,
  PersonStanding,
  RotateCcw,
  ScanFace,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { poses, shots, type StudioShot, type HandSide } from '../game/render/renStudio';
import type { Game } from '../game/game';
import { useMenuKeys } from './menu';

const icons = [PersonStanding, ScanFace, Hand];

export function Inspect({ game, onClose }: { game: Game; onClose: () => void }) {
  const studio = game.studio;
  const [shot, setShot] = useState<StudioShot>('Full body');
  const [pose, setPose] = useState(0);
  const [hand, setHand] = useState<HandSide>('L');
  const [curl, setCurl] = useState(studio.curl);
  const drag = useRef<{ x: number; y: number; id: number } | null>(null);
  const show = (shot: StudioShot, index: number) => {
    const next = (index + poses.length) % poses.length;
    setShot(shot);
    setPose(next);
    studio.inspect(shot, poses[next]);
    setHand(poses[next] === 'Punch' ? 'R' : 'L');
    setCurl(studio.curl);
    game.audio.ui('move');
  };
  const frame = (step: number) => show(shots[(shots.indexOf(shot) + step + shots.length) % shots.length], pose);
  useMenuKeys({
    left: () => show(shot, pose - 1),
    right: () => show(shot, pose + 1),
    up: () => frame(-1),
    down: () => frame(1),
    back: onClose,
    inspect: onClose,
  });

  return (
    <section className="inspect-screen" aria-label="Inspect Ren">
      <div
        className="absolute inset-0 cursor-grab touch-none active:cursor-grabbing"
        aria-label="Drag to rotate, scroll to zoom"
        onPointerDown={(e) => {
          drag.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onLostPointerCapture={(e) => {
          if (drag.current?.id === e.pointerId) drag.current = null;
        }}
        onPointerMove={(e) => {
          const old = drag.current;
          if (!old || old.id !== e.pointerId) return;
          studio.rotate(e.clientX - old.x, e.clientY - old.y);
          old.x = e.clientX;
          old.y = e.clientY;
        }}
        onWheel={(e) => studio.magnify(Math.exp(-e.deltaY * 0.001))}
      />
      <div className="inspect-top">
        <button type="button" className="inspect-back" onClick={onClose}>
          <ArrowLeft size={20} /> Back
        </button>
        <div className="inspect-zoom">
          <button type="button" aria-label="Zoom out" onClick={() => studio.magnify(0.8)}>
            <ZoomOut />
          </button>
          <button type="button" aria-label="Zoom in" onClick={() => studio.magnify(1.25)}>
            <ZoomIn />
          </button>
          <button
            type="button"
            aria-label="Reset camera"
            onClick={() => {
              studio.reset();
              setCurl(studio.curl);
            }}
          >
            <RotateCcw />
          </button>
        </div>
      </div>
      {shot === 'Hand' && (
        <div className="inspect-grip" role="group" aria-label="Hand controls">
          {(['L', 'R'] as const).map((side) => (
            <button
              type="button"
              key={side}
              aria-pressed={hand === side}
              aria-label={side === 'L' ? 'Left hand' : 'Right hand'}
              onClick={() => {
                studio.focusHand(side);
                setHand(side);
                setCurl(studio.curl);
              }}
            >
              {side === 'L' ? 'Left' : 'Right'}
            </button>
          ))}
          <label>
            Finger curl
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={curl}
              onKeyDown={(e) => {
                if (e.key.startsWith('Arrow')) e.stopPropagation();
              }}
              onChange={(e) => {
                studio.setCurl(e.target.valueAsNumber);
                setCurl(studio.curl);
              }}
            />
          </label>
        </div>
      )}
      <div className="inspect-heading" hidden={shot === 'Hand'}>
        <h2>Ren</h2>
        <p>The Dawn Fist</p>
      </div>
      <div className="inspect-tools">
        <div className="inspect-shots" role="group" aria-label="Camera focus">
          {shots.map((s, i) => {
            const Icon = icons[i];
            return (
              <button key={s} type="button" aria-pressed={s === shot} onClick={() => show(s, pose)}>
                <Icon size={20} />
                {s}
              </button>
            );
          })}
        </div>
        <div className="inspect-poses" role="group" aria-label="Combat pose">
          <button type="button" aria-label="Previous pose" onClick={() => show(shot, pose - 1)}>
            <ChevronLeft />
          </button>
          <span aria-live="polite">{poses[pose]}</span>
          <button type="button" aria-label="Next pose" onClick={() => show(shot, pose + 1)}>
            <ChevronRight />
          </button>
        </div>
        <p className="inspect-tip">Drag to rotate</p>
      </div>
    </section>
  );
}
