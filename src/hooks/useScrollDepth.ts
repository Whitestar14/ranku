import { useCallback, useEffect, useState } from "react";
import { useMotionValue, useSpring, type MotionValue } from "motion/react";
import { motion as motionPreset } from "@/lib/motion";
import { observeResize } from "@/utils/resizeObserver";

export interface ScrollDepth {
  /** Spring-smoothed scroll progress: 0 at the top, 1 once fully scrolled. */
  depth: MotionValue<number>;
  /** A plain boolean for affordances that are not animated, such as a hairline. */
  isScrolled: boolean;
}

export function useScrollDepth<T extends HTMLElement>(): {
  ref: (node: T | null) => void;
  isScrolled: boolean;
  depth: MotionValue<number>;
} {
  const [element, setElement] = useState<T | null>(null);
  const raw = useMotionValue(0);
  const depth = useSpring(raw, motionPreset.scroll);
  const [isScrolled, setIsScrolled] = useState(false);

  const ref = useCallback((node: T | null) => setElement(node), []);

  useEffect(() => {
    const el = element;
    if (!el) return;

    const read = () => {
      const max = el.scrollHeight - el.clientHeight;
      raw.set(max > 0 ? Math.min(1, el.scrollTop / max) : 0);
      setIsScrolled((was) => {
        const next = el.scrollTop > 2;
        return was === next ? was : next;
      });
    };

    read();
    el.addEventListener("scroll", read, { passive: true });

    const stops = [
      observeResize(el, read),
      ...Array.from(el.children).map((child) => observeResize(child, read)),
    ];

    return () => {
      el.removeEventListener("scroll", read);
      stops.forEach((stop) => stop());
    };
  }, [element, raw]);

  return { ref, isScrolled, depth };
}
