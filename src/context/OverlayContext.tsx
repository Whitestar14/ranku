import React, { createContext, useContext, useMemo, useRef } from "react";

/**
 * Which overlay is on top.
 *
 * A dismissal (a click outside, an Escape) belongs to the top layer only, so
 * closing a menu must not also tear down the sheet behind it. The stack lives
 * in a ref behind a context value that never changes: overlays subscribe to it
 * by calling `push`/`isTop`, never by rendering it, so opening a menu cannot
 * re-render the tree.
 *
 * A menu keeps its place through its exit animation, which is why callers
 * release their slot on a timer rather than immediately.
 */
export interface OverlayStack {
  push: (id: symbol) => () => void;
  isTop: (id: symbol) => boolean;
}

const OverlayStackContext = createContext<OverlayStack | null>(null);

export const OverlayProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const stack = useRef<symbol[]>([]);

  const api = useMemo<OverlayStack>(
    () => ({
      push(id) {
        stack.current.push(id);
        return () => {
          const index = stack.current.lastIndexOf(id);
          if (index !== -1) stack.current.splice(index, 1);
        };
      },
      isTop(id) {
        return stack.current[stack.current.length - 1] === id;
      },
    }),
    [],
  );

  return (
    <OverlayStackContext.Provider value={api}>
      {children}
    </OverlayStackContext.Provider>
  );
};

/** Fallback so a stray overlay outside the provider still behaves sanely. */
const detachedStack = (() => {
  const open: symbol[] = [];
  return {
    push(id: symbol) {
      open.push(id);
      return () => {
        const index = open.lastIndexOf(id);
        if (index !== -1) open.splice(index, 1);
      };
    },
    isTop(id: symbol) {
      return open[open.length - 1] === id;
    },
  } satisfies OverlayStack;
})();

export const useOverlayStack = (): OverlayStack =>
  useContext(OverlayStackContext) ?? detachedStack;
