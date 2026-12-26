import { useUI } from './store';
import logo from '../assets/feral-kings.webp';

export function Loading() {
  const { loading } = useUI();
  return (
    <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-black/55">
      <img src={logo} alt="Feral Kings" className="w-[min(54vw,35vh)]" />
      <div className="mt-10 h-px w-64 bg-white/20">
        <div
          className="h-full bg-amber-200 transition-[width]"
          style={{ width: `${loading.progress * 100}%` }}
        />
      </div>
      <p role="status" className="mt-3 text-lg tracking-wider text-white/80">
        {loading.label}
      </p>
    </div>
  );
}

export function ErrorScreen({ message }: { message: string }) {
  return (
    <div className="absolute inset-0 z-50 flex flex-col items-center justify-center gap-3 p-8 text-center">
      <h1 className="font-display text-4xl text-amber-300">Something went wrong</h1>
      <p className="max-w-lg font-sans text-sm text-white/70">{message}</p>
      <button
        className="mt-4 rounded border border-amber-400/60 px-5 py-2 text-xl hover:bg-amber-400/10"
        onClick={() => location.reload()}
      >
        Reload
      </button>
    </div>
  );
}
