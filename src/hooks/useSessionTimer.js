import { useEffect, useRef, useState } from 'react';

export function useSessionTimer(running = true) {
  const [elapsed, setElapsed] = useState(0);
  const startRef = useRef(performance.now());
  const rafRef = useRef(0);

  useEffect(() => {
    if (!running) return;
    startRef.current = performance.now() - elapsed * 1000;
    const tick = () => {
      setElapsed((performance.now() - startRef.current) / 1000);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running]);

  return elapsed;
}
