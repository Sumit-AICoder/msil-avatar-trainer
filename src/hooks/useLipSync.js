// Drives an animated mouth from the avatar client's speech events. Without
// true phoneme/viseme data (browsers don't expose it), we approximate visemes
// by oscillating the mouth on a fast clock while speaking, pulsing it up at
// each word boundary so the motion looks word-aligned rather than random.

import { useEffect, useRef, useState } from 'react';

export function useLipSync(clientRef) {
  const [speaking, setSpeaking] = useState(false);
  const [currentWord, setCurrentWord] = useState(null);
  const [mouthLevel, setMouthLevel] = useState(0);
  const wordPulseRef = useRef(0);
  const rafRef = useRef(0);

  useEffect(() => {
    const client = clientRef.current;
    if (!client?.onSpeechEvent) return;

    const off = client.onSpeechEvent((ev) => {
      if (ev.type === 'start') setSpeaking(true);
      if (ev.type === 'end') {
        setSpeaking(false);
        setCurrentWord(null);
        setMouthLevel(0);
      }
      if (ev.type === 'word') {
        setCurrentWord({ word: ev.word, charIndex: ev.charIndex, chunk: ev.chunk });
        wordPulseRef.current = performance.now();
      }
    });

    const t0 = performance.now();
    const tick = () => {
      const now = performance.now();
      const t = (now - t0) / 1000;
      // base oscillation while speaking; envelope decays between words
      const sinceWord = Math.max(0, now - wordPulseRef.current);
      const wordEnv = Math.exp(-sinceWord / 220); // pulse decay (~0.5s)
      const carrier = (Math.sin(t * 22) + 1) / 2; // 22Hz wobble
      const slow = (Math.sin(t * 5.5) + 1) / 2; // 5.5Hz vowel-ish swell
      const target = wordEnv * (0.4 * carrier + 0.6 * slow);
      setMouthLevel((prev) => {
        // smooth toward target so consecutive frames don't jitter
        const goal = speaking ? Math.min(1, target * 1.2) : 0;
        return prev + (goal - prev) * 0.35;
      });
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      off && off();
      cancelAnimationFrame(rafRef.current);
    };
  }, [speaking, clientRef]);

  return { speaking, mouthLevel, currentWord };
}
