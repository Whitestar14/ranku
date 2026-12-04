import React from "react";
import { PixelIcon } from "@/components/pixel/PixelIcon";

interface GridEmptyCellProps {
  index: number;
  /** True while any card is in flight, which pre-highlights every empty cell. */
  isDraggingAny: boolean;
  /** An image is being placed; this tap belongs to the cell, not the add menu. */
  isPlacementTarget?: boolean;
  onOpen: (e: React.MouseEvent) => void;
}

/** The "Add" affordance that fills an empty grid position. */
export const GridEmptyCell: React.FC<GridEmptyCellProps> = ({
  index,
  isDraggingAny,
  isPlacementTarget = false,
  onOpen,
}) => (
  <button
    type="button"
    data-export-hide=""
    aria-label={
      isPlacementTarget
        ? `Place the selected image at position ${index + 1}`
        : `Add image to position ${index + 1}`
    }
    onClick={onOpen}
    className={`card-veil absolute inset-0 flex h-full w-full flex-col items-center justify-center gap-1.5 transition-colors duration-150 ${
      isPlacementTarget ? "text-primary bg-primary/10" : "cursor-pointer"
    }`}
    style={
      isPlacementTarget
        ? undefined
        : { color: "var(--board-muted)", background: "var(--board-layer)" }
    }
  >
    <span
      className={`media-scrim ease-spring flex h-[19cqi] max-h-14 min-h-8 w-[19cqi] max-w-14 min-w-8 items-center justify-center rounded-full transition-transform duration-200 ${
        isDraggingAny ? "scale-110" : "group-hover/tile:scale-105"
      }`}
      style={
        isDraggingAny
          ? {
              boxShadow:
                "0 0 0 1.5px var(--color-primary), inset 0 0 0 0.5px rgba(255,255,255,0.2)",
              color: "var(--color-primary)",
            }
          : undefined
      }
    >
      <PixelIcon name="plus" size={18} className="h-[46%] w-[46%]" />
    </span>
    <span className="text-caption-1 font-medium opacity-80 transition-opacity duration-150 group-hover/tile:opacity-100">
      {isPlacementTarget ? "Place" : "Add"}
    </span>
  </button>
);
