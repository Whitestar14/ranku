/**
 * Overlays that are open, in the order they appeared: a menu above a sheet sits
 * after the sheet. A dismissal — a click outside, an Escape — belongs to the top
 * one only, so closing a menu does not also tear down the sheet behind it.
 *
 * A menu keeps its place through its exit animation: the click that dismissed it
 * lands on the backdrop a moment later, and by then the sheet must still see the
 * menu above it or both would close.
 */
const open: symbol[] = [];

export const pushOverlay = (id: symbol): (() => void) => {
  open.push(id);
  return () => {
    const index = open.lastIndexOf(id);
    if (index !== -1) open.splice(index, 1);
  };
};

/** True when nothing is stacked above this overlay. */
export const isTopOverlay = (id: symbol): boolean =>
  open[open.length - 1] === id;
