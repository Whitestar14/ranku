import React from "react";
import { dropTint } from "@/core/board";
import { useCellDrop } from "@/state/cellDropState";

/**
 * A surface's drop tint.
 */
export const CellDropOverlay = React.memo(function CellDropOverlay({
  radius = 0,
}: {
  radius?: number;
}) {
  const over = useCellDrop((s) => s.over);
  const cells = useCellDrop((s) => s.cells);

  const target = over === null ? null : (cells?.[over] ?? null);
  if (!target) return null;

  return (
    <span
      aria-hidden
      className="pointer-events-none absolute top-0 left-0 z-20"
      style={{
        width: target.width,
        height: target.height,
        transform: `translate3d(${target.left}px, ${target.top}px, 0)`,
        background: dropTint(),
        borderRadius: radius || undefined,
      }}
    />
  );
});
