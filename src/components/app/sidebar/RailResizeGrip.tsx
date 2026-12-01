import React from "react";
import {
  RAIL_DEFAULT_WIDTH,
  RAIL_MAX_WIDTH,
  RAIL_MIN_WIDTH,
} from "@/constants/layout";

interface RailResizeGripProps {
  railWidth: number;
  isResizing: boolean;
  snapClose: boolean;
  dragWidth: number;
  onStart: (e: React.PointerEvent) => void;
  onCommit: (width: number) => void;
}

/** The rail's right edge: drag to resize, double-click or Home to reset. */
export const RailResizeGrip: React.FC<RailResizeGripProps> = ({
  railWidth,
  isResizing,
  snapClose,
  dragWidth,
  onStart,
  onCommit,
}) => (
  <>
    {isResizing && (
      <div
        aria-live="polite"
        className={`pointer-events-none absolute bottom-4 right-4 z-30 rounded-chip
                   material-thick px-2 py-1 text-caption-1 font-semibold
                   tabular-nums ${snapClose ? "text-destructive" : "text-text"}`}
      >
        {snapClose ? "Release to close" : `${dragWidth}px`}
      </div>
    )}

    <div
      role="separator"
      aria-orientation="vertical"
      aria-label="Resize project sidebar"
      aria-valuemin={RAIL_MIN_WIDTH}
      aria-valuemax={RAIL_MAX_WIDTH}
      aria-valuenow={railWidth}
      aria-valuetext={`${railWidth} pixels`}
      tabIndex={0}
      onPointerDown={onStart}
      onDoubleClick={() => onCommit(RAIL_DEFAULT_WIDTH)}
      onKeyDown={(e) => {
        const step = e.shiftKey ? 32 : 12;
        if (e.key === "ArrowLeft") {
          e.preventDefault();
          onCommit(railWidth - step);
        } else if (e.key === "ArrowRight") {
          e.preventDefault();
          onCommit(railWidth + step);
        } else if (e.key === "Home") {
          e.preventDefault();
          onCommit(RAIL_DEFAULT_WIDTH);
        }
      }}
      title="Drag to resize (double-click to reset)"
      className={`group/grip absolute inset-y-0 right-0 z-20 hidden w-3 cursor-ew-resize
                  touch-none items-center justify-center outline-none
                  focus-visible:ring-2 focus-visible:ring-primary/40 md:flex ${
                    snapClose
                      ? "bg-destructive/10"
                      : isResizing
                        ? "bg-primary/5"
                        : ""
                  }`}
    >
      <span
        aria-hidden
        className={`h-12 w-0.5 rounded-full transition-colors duration-150 ${
          snapClose
            ? "bg-destructive"
            : isResizing
              ? "bg-primary"
              : "bg-[var(--material-hairline)] group-hover/grip:bg-primary/40 group-focus-visible/grip:bg-primary/60"
        }`}
      />
    </div>
  </>
);
