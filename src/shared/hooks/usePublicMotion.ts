import { useEffect, useState } from 'react';

const preference = '(prefers-reduced-motion: reduce)';
function preferredMotion() {
  if (typeof window === 'undefined') return 'full';
  if (window.matchMedia?.(preference).matches) return 'reduced';
  const device = window.navigator as Navigator & { deviceMemory?: number };
  return device.hardwareConcurrency <= 2 ||
    (device.deviceMemory ?? Infinity) <= 2
    ? 'light'
    : 'full';
}

// Sample once on arrival and once during scrolling. Do not run a permanent
// frame counter on otherwise idle help pages or charge time in hidden tabs.
export default function usePublicMotion() {
  const [motion, setMotion] = useState(preferredMotion);
  useEffect(() => {
    const media = window.matchMedia?.(preference);
    const change = () => setMotion(preferredMotion());
    media?.addEventListener?.('change', change);
    return () => media?.removeEventListener?.('change', change);
  }, []);
  useEffect(() => {
    if (motion !== 'full' || !window.requestAnimationFrame) return;
    let frame = 0;
    function sample() {
      if (document.hidden || frame) return;
      let previous: number | undefined;
      let count = 0,
        slow = 0;
      function measure(now: number) {
        if (previous !== undefined) {
          if (now - previous > 32) slow++;
          if (++count === 24) {
            frame = 0;
            if (slow >= 9) setMotion('light');
            return;
          }
        }
        previous = now;
        frame = window.requestAnimationFrame(measure);
      }
      frame = window.requestAnimationFrame(measure);
    }
    function visibility() {
      window.cancelAnimationFrame(frame);
      frame = 0;
      if (!document.hidden) sample();
    }
    sample();
    window.addEventListener('scroll', sample, { once: true, passive: true });
    document.addEventListener('visibilitychange', visibility);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('scroll', sample);
      document.removeEventListener('visibilitychange', visibility);
    };
  }, [motion]);
  return motion;
}
