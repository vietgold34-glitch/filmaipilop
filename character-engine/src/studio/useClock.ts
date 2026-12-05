import { useEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';

/** Đồng hồ phát lại dựa trên gsap.ticker (đồng bộ requestAnimationFrame, có deltaTime chuẩn). */
export function useClock(duration: number, playing: boolean, loop: boolean, onEnd: () => void) {
  const [time, setTime] = useState(0);
  const tRef = useRef(0);
  const endRef = useRef(onEnd);
  endRef.current = onEnd;
  useEffect(() => {
    if (!playing) return;
    const tick = (_t: number, deltaMs: number) => {
      let n = tRef.current + deltaMs / 1000;
      if (n >= duration) {
        if (loop) n = n % duration;
        else {
          n = duration;
          endRef.current();
        }
      }
      tRef.current = n;
      setTime(n);
    };
    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
  }, [playing, duration, loop]);
  const seek = (t: number) => {
    tRef.current = Math.max(0, Math.min(duration, t));
    setTime(tRef.current);
  };
  return { time: Math.min(time, duration), seek };
}
