import { useEffect, useRef, useState } from "react";
import { Game } from "./game/game";
import { store, useUI } from "./ui/store";
import { Loading, ErrorScreen } from "./ui/Loading";
import { Title } from "./ui/Title";
import { Select } from "./ui/Select";
import { Hud } from "./ui/Hud";
import { Overlays } from "./ui/Overlays";
import { Pause } from "./ui/Pause";
import { Result } from "./ui/Result";
import { TouchControls } from "./ui/Touch";
import { TrainingPanel } from "./ui/Training";
import { Versus } from "./ui/Versus";

export default function App() {
  const host = useRef<HTMLDivElement>(null);
  const [game, setGame] = useState<Game | null>(null);
  const ui = useUI();

  useEffect(() => {
    if (!host.current) return;
    let g: Game;
    try {
      g = new Game(host.current);
    } catch (e) {
      store.set({ error: `This game needs WebGL 2. ${(e as Error).message}` });
      return;
    }
    setGame(g);
    const params = new URLSearchParams(location.search);
    g.init()
      .then(() => {
        if (params.has("debug")) (window as unknown as { __fk: unknown }).__fk = g.debugApi();
      })
      .catch((e: Error) => {
        console.error(e);
        store.set({ error: e.message });
      });
    const unlock = () => g.unlockAudio();
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
      g.dispose();
      setGame(null);
    };
  }, []);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#04080d] font-hud text-white">
      {(ui.screen === 'loading' || ui.screen === 'title') && <div aria-hidden="true" className="moon-pass" />}
      <div ref={host} className="absolute inset-0" />
      {ui.error ? (
        <ErrorScreen message={ui.error} />
      ) : (
        <>
          {ui.screen === "loading" && <Loading />}
          {game && ui.screen === "title" && <Title game={game} />}
          {game && ui.screen === "select" && <Select game={game} />}
          {game && ui.screen === "match" && (
            <>
              <Hud />
              <Overlays game={game} />
              <TouchControls game={game} />
              <TrainingPanel game={game} />
              {!ui.letterbox && !ui.versus && !ui.paused && (
                <button type="button" aria-label="Pause match" aria-keyshortcuts="Escape" onClick={() => game.togglePause()}
                  className="absolute right-3 top-25 z-10 border border-white/20 bg-black/35 px-3 text-lg tracking-wider text-white/65 hover:border-amber-300/60 hover:text-white">
                  PAUSE
                </button>
              )}
              <Versus game={game} />
            </>
          )}
          {game && ui.screen === "match" && ui.paused && <Pause game={game} />}
          {game && ui.screen === "result" && <Result game={game} />}
        </>
      )}
    </div>
  );
}
