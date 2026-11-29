import React from "react";

/**
 * The frame a selected position draws.
 *
 * It is an overlay, not a shadow on the tile. An *inset* box-shadow is painted
 * under the element's own children, so a full-bleed artwork hid it completely;
 * an outer one was clipped by whichever board edge it sat against. Drawn last,
 * inset, and pointer-transparent, it is always visible and never reflows.
 */
export const TileSelectionRing: React.FC<{
  /** Corner radius of the artwork the frame sits on. */
  radius?: number;
  /** A live drop target gets the heavier frame. */
  isOver?: boolean;
}> = ({ radius, isOver = false }) => (
  <span
    aria-hidden
    className="pointer-events-none absolute inset-0 z-20"
    style={{
      borderRadius: radius || undefined,
      boxShadow: `inset 0 0 0 ${
        isOver ? 2.5 : 2
      }px var(--color-primary)`,
    }}
  />
);
