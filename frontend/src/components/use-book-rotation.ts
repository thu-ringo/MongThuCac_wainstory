'use client';
import { useEffect, useState } from 'react';

export function useBookRotation(count: number, delay: number) {
  const [index, select] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  useEffect(() => {
    if (count < 2 || paused || hover || focus) return;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let timer: ReturnType<typeof setInterval> | undefined;
    function schedule() {
      clearInterval(timer);
      if (!document.hidden && !motion.matches)
        timer = setInterval(() => select((i) => (i + 1) % count), delay);
    }
    schedule();
    document.addEventListener('visibilitychange', schedule);
    motion.addEventListener('change', schedule);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', schedule);
      motion.removeEventListener('change', schedule);
    };
  }, [count, delay, paused, hover, focus]);
  return {
    index,
    select,
    paused,
    toggle: () => setPaused((v) => !v),
    events: {
      onMouseEnter: () => setHover(true),
      onMouseLeave: () => setHover(false),
      onFocus: () => setFocus(true),
      onBlur: (e: React.FocusEvent<HTMLElement>) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setFocus(false);
      },
    },
  };
}
