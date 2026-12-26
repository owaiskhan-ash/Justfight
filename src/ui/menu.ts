/** Keyboard navigation for menus (arrows / WASD, Enter / U / J / Space, Escape). */
import { useEffect, useRef } from 'react';

export function useMenuKeys(handlers: { up?: () => void; down?: () => void; left?: () => void; right?: () => void; ok?: () => void; back?: () => void; tab?: () => void; inspect?: () => void }) {
  const ref = useRef(handlers);
  ref.current = handlers;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const h = ref.current;
      const map: Record<string, (() => void) | undefined> = {
        ArrowUp: h.up, KeyW: h.up,
        ArrowDown: h.down, KeyS: h.down,
        ArrowLeft: h.left, KeyA: h.left,
        ArrowRight: h.right, KeyD: h.right,
        Enter: h.ok, NumpadEnter: h.ok, KeyU: h.ok, KeyJ: h.ok,
        Escape: h.back, Backspace: h.back,
        Tab: h.tab,
        KeyV: h.inspect,
      };
      const fn = map[e.code];
      if (fn) {
        e.preventDefault();
        fn();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}
