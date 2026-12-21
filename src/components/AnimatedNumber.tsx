"use client";
import { useEffect, useRef, useState } from "react";
import { animate, useReducedMotion } from "framer-motion";

/** Rolls from the old number to the new one in ~250ms (skipped when the visitor prefers reduced motion). */
export default function AnimatedNumber({ value, digits = 2 }: { value: number | null; digits?: number }) {
  const reduce = useReducedMotion();
  const [shown, setShown] = useState<number | null>(value);
  const prev = useRef<number | null>(value);
  useEffect(() => {
    const from = prev.current; prev.current = value;
    if (value === null || from === null || reduce) { setShown(value); return; }
    const c = animate(from, value, { duration: 0.25, ease: [0.22, 1, 0.36, 1], onUpdate: setShown });
    return () => c.stop();
  }, [value, reduce]);
  return <>{shown === null ? "—" : shown.toFixed(digits)}</>;
}
