import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";

/** Counts up only for genuine numeric statistics. Respects reduced motion. */
export default function CountUp({
  value,
  className,
  format,
}: {
  value: number;
  className?: string;
  /** Formats the (rounded) animated value, e.g. money for a revenue card. */
  format?: (n: number) => string;
}) {
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(reduced ? value : 0);
  const fromRef = useRef(shown);

  useEffect(() => {
    if (reduced) {
      setShown(value);
      return;
    }
    const from = fromRef.current;
    const start = performance.now();
    const duration = 520;
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setShown(Math.round(from + (value - from) * eased));
      if (t < 1) raf = requestAnimationFrame(tick);
      else fromRef.current = value;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, reduced]);

  return <span className={className}>{format ? format(shown) : shown}</span>;
}
