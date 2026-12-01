import { useCallback, useEffect, useState } from "react";

/** True once a scroller has left its top edge (the header's hairline). */
export function useScrolledPast<T extends HTMLElement>(): {
  ref: (node: T | null) => void;
  isScrolled: boolean;
} {
  const [element, setElement] = useState<T | null>(null);
  const [isScrolled, setIsScrolled] = useState(false);

  const ref = useCallback((node: T | null) => setElement(node), []);

  useEffect(() => {
    const el = element;
    if (!el) return;

    const read = () =>
      setIsScrolled((was) => {
        const next = el.scrollTop > 2;
        return was === next ? was : next;
      });

    read();
    el.addEventListener("scroll", read, { passive: true });
    return () => el.removeEventListener("scroll", read);
  }, [element]);

  return { ref, isScrolled };
}
