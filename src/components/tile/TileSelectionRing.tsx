import React from "react";

/** Selection frame drawn as an inset overlay: a box-shadow sat under the
 *  artwork or was clipped by the board edge. */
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
