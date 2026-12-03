import React, { useCallback, useEffect, useRef, useState } from "react";
import { observeResize } from "@/utils/resizeObserver";

export interface ScrollRailProps {
  children: React.ReactNode;
  className?: string;
  scrollerClassName?: string;
  contentClassName?: string;
  align?: "start" | "center";
  trailingSpace?: string;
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

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const onWheel = (event: WheelEvent) => {
      /* Zoom, and a trackpad's own horizontal gesture, already work. */
      if (event.ctrlKey) return;
      if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
      if (el.scrollWidth <= el.clientWidth + 1) return;

      const unit =
        event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? el.clientWidth : 1;
      const before = el.scrollLeft;
      el.scrollLeft = before + event.deltaY * unit;
      if (el.scrollLeft !== before) event.preventDefault();
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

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
                    scrollbar-none touch-pan-x snap-x ${scrollerClassName ?? ""}`}
        style={edgeMask}
      >
        <div
          className={`flex w-max gap-1 *:snap-start ${trailingSpace} ${
            align === "center" ? "h-full items-center" : "items-start"
          } ${contentClassName ?? ""}`}
        >
          {children}
        </div>
      </div>
    </div>
  );
};
