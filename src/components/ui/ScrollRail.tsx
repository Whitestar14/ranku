import React, { useCallback, useEffect, useRef, useState } from "react";
import { observeResize } from "@/utils/resizeObserver";

export interface ScrollRailProps {
  children: React.ReactNode;
  className?: string;
  scrollerClassName?: string;
  contentClassName?: string;
  /** Vertical alignment of the row within the rail. */
  align?: "start" | "center";
  /** Width of the trailing space that keeps the last item clear of the edge. */
  trailingSpace?: string;
  /**
   * Remembers the horizontal offset under this key. The dock unmounts its
   * library while an item is dragged out, and without a memory the rail came
   * back at offset 0 every time it auto-reopened.
   */
  persistKey?: string;
}

const EDGE_FADE = 34;

const scrollMemory = new Map<string, number>();

export const ScrollRail: React.FC<ScrollRailProps> = ({
  children,
  className,
  scrollerClassName,
  contentClassName,
  align = "start",
  trailingSpace = "pr-10",
  persistKey,
}) => {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: false, end: false });
  const childCount = React.Children.count(children);
  /* Zero while the dock hides the rail; the saved offset is restored on the
     first frame where it has a width again. */
  const lastWidthRef = useRef(0);

  const measure = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const { scrollWidth, clientWidth } = el;

    if (clientWidth === 0) {
      lastWidthRef.current = 0;
      return;
    }

    if (persistKey && lastWidthRef.current === 0) {
      const saved = scrollMemory.get(persistKey);
      if (saved && saved > 0 && el.scrollLeft === 0) {
        el.scrollLeft = saved;
      }
    }
    lastWidthRef.current = clientWidth;
    const left = el.scrollLeft;
    if (persistKey) scrollMemory.set(persistKey, left);

    const next = {
      start: left > 8,
      end: left < scrollWidth - clientWidth - 8,
    };
    setEdges((prev) =>
      prev.start === next.start && prev.end === next.end ? prev : next,
    );
  }, [persistKey]);

  useEffect(() => {
    measure();
    const el = scrollerRef.current;
    if (!el) return;
    const stops = [
      observeResize(el, measure),
      ...Array.from(el.children).map((child) => observeResize(child, measure)),
    ];
    return () => stops.forEach((stop) => stop());
  }, [measure, childCount]);

  const stops = [
    edges.start ? `transparent 0, #000 ${EDGE_FADE}px` : `#000 0`,
    edges.end
      ? `#000 calc(100% - ${EDGE_FADE}px), transparent 100%`
      : `#000 100%`,
  ].join(", ");
  const edgeMask =
    edges.start || edges.end
      ? {
          maskImage: `linear-gradient(to right, ${stops})`,
          WebkitMaskImage: `linear-gradient(to right, ${stops})`,
        }
      : undefined;

  return (
    <div className={`relative ${className ?? ""}`}>
      <div
        ref={scrollerRef}
        onScroll={measure}
        className={`w-full overflow-x-auto overflow-y-hidden overscroll-x-contain
                    scrollbar-none touch-pan-x ${scrollerClassName ?? ""}`}
        style={edgeMask}
      >
        <div
          className={`flex w-max gap-2 ${trailingSpace} ${
            align === "center" ? "h-full items-center" : "items-start"
          } ${contentClassName ?? ""}`}
        >
          {children}
        </div>
      </div>
    </div>
  );
};
