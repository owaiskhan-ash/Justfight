import { useUI } from './store';

export function Loading() {
  const { loading } = useUI();
  return (
    <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-[radial-gradient(ellipse_at_50%_40%,#2a1208_0%,#07101a_55%,#02050a_100%)]">
      <div className="mb-8 h-20 w-20 rounded-full bg-[radial-gradient(circle_at_35%_35%,#ffb066,#d1441a_55%,#4a0f08)] shadow-[0_0_80px_20px_rgba(230,90,30,0.35)]" />
      <h1 className="title-gold font-display text-5xl tracking-wide sm:text-7xl">FERAL KINGS</h1>
      <p className="mt-1 font-lore text-xs tracking-[0.45em] text-amber-200/70 sm:text-sm">TOURNAMENT OF THE BLOOD MOON</p>
      <div className="mt-10 h-1.5 w-72 overflow-hidden rounded-full bg-white/10">
        <div
          className="h-full rounded-full bg-gradient-to-r from-amber-500 to-orange-400 transition-[width] duration-300"
          style={{ width: `${Math.round(loading.progress * 100)}%` }}
        />
      </div>
      <p className="mt-3 text-lg tracking-wider text-white/60">{loading.label}</p>
    </div>
  );
}

export function ErrorScreen({ message }: { message: string }) {
  return (
    <div className="absolute inset-0 z-50 flex flex-col items-center justify-center gap-3 p-8 text-center">
      <h1 className="font-display text-4xl text-amber-300">Something went wrong</h1>
      <p className="max-w-lg font-sans text-sm text-white/70">{message}</p>
      <button className="mt-4 rounded border border-amber-400/60 px-5 py-2 text-xl hover:bg-amber-400/10" onClick={() => location.reload()}>
        Reload
      </button>
    </div>
  );
}
