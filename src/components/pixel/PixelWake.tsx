import React from "react";
import { brandColorAt } from "@/constants/brand";
import { pixelCells } from "./pixelFont";
import { cn } from "@/utils";

/** One glyph as a dot-matrix, its lit pixels waking in a diagonal sweep. */
export const PixelWake: React.FC<{
  char?: string;
  cell?: number;
  label?: string;
  /** Dark mode draws the glyph in one ink; light mode uses the brand palette. */
  mono?: boolean;
  className?: string;
}> = ({ char = "R", cell = 8, label, mono = false, className }) => {
  const { cols, rows, cells } = pixelCells(char);

  return (
    <div
      role="img"
      aria-label={label ?? char}
      className={cn("grid", className)}
      style={{
        gridTemplateColumns: `repeat(${cols}, ${cell}px)`,
        gridTemplateRows: `repeat(${rows}, ${cell}px)`,
      }}
    >
      {cells.map(([x, y]) => (
        <span
          key={`${x}-${y}`}
          aria-hidden
          className="pixel-wake block"
          style={{
            gridColumn: x + 1,
            gridRow: y + 1,
            backgroundColor: mono ? "currentColor" : brandColorAt(x + y),
            animationDelay: `${(x + y) * 80}ms`,
          }}
        />
      ))}
    </div>
  );
};
