import React, { useRef } from "react";
import { motion } from "motion/react";

const SWIPE_THRESHOLD = 14;

interface DockCollapsedBarProps {
  /** The bar is inert while the dock is open. */
  inert: boolean;
  isDraggingItem?: boolean;
  /** Swiping the bar up reopens whichever surface was last showing. */
  onExpand: () => void;
  onOpenLibrary: () => void;
}

export const DockCollapsedBar: React.FC<DockCollapsedBarProps> = ({
  inert,
  isDraggingItem = false,
  onExpand,
  onOpenLibrary,
}) => {
  const swipeStartY = useRef<number | null>(null);

  const handleTouchStart = (e: React.TouchEvent) => {
    swipeStartY.current = e.touches[0]?.clientY ?? null;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    const start = swipeStartY.current;
    if (start === null) return;
    const dy = (e.touches[0]?.clientY ?? start) - start;
    if (dy < -SWIPE_THRESHOLD) {
      swipeStartY.current = null;
      onExpand();
    }
  };

  return (
    <div
      inert={inert || undefined}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      style={{ touchAction: "none" }}
      className={`absolute top-0 right-0 left-0 flex h-12 items-stretch gap-1 px-2 py-1.5 transition-opacity duration-200 ${
        inert
          ? "pointer-events-none opacity-0"
          : "pointer-events-auto opacity-100 delay-75"
      }`}
    >
      {isDraggingItem ? (
        <div
          aria-live="polite"
          className="text-muted flex flex-1 items-center justify-center gap-2"
        >
          <span aria-hidden className="flex items-center gap-1">
            {[0, 1, 2].map((i) => (
              <motion.span
                key={i}
                className="block h-1 w-1 rounded-full bg-current"
                animate={{ opacity: [0.25, 1, 0.25] }}
                transition={{
                  duration: 0.9,
                  repeat: Infinity,
                  delay: i * 0.15,
                  ease: "linear",
                }}
              />
            ))}
          </span>
        </div>
      ) : (
        <button
          type="button"
          aria-label="Open Library"
          className="text-subheadline text-text hover:bg-hover rounded-control flex min-w-0 flex-1 items-center justify-center gap-2 font-medium transition-colors duration-150"
          onClick={onOpenLibrary}
        >
          <span className="text-headline truncate tracking-wide">Library</span>
        </button>
      )}
    </div>
  );
};
