import { useCallback, useEffect, useState } from "react";
import { useStore } from "@/store/useStore";
import {
  RAIL_DEFAULT_WIDTH,
  RAIL_DRAG_FLOOR,
  RAIL_MAX_WIDTH,
  RAIL_MIN_WIDTH,
  RAIL_SNAP_CLOSE,
} from "@/constants/layout";

export const clampRail = (width: number) =>
  Math.max(RAIL_MIN_WIDTH, Math.min(RAIL_MAX_WIDTH, Math.round(width)));

const isMobileViewport = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(max-width: 767px)").matches;

export function useRailResize({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  const storedRailWidth = useStore(
    (s) => s.preferences.railWidth ?? RAIL_DEFAULT_WIDTH,
  );
  const updatePreferences = useStore((s) => s.updatePreferences);

  const [railWidth, setRailWidth] = useState(() => clampRail(storedRailWidth));
  const [hydrated, setHydrated] = useState(() =>
    useStore.persist.hasHydrated(),
  );
  const [animateWidth, setAnimateWidth] = useState(false);
  const [isResizing, setIsResizing] = useState(false);
  const [dragWidth, setDragWidth] = useState(railWidth);
  const [snapClose, setSnapClose] = useState(false);

  useEffect(() => {
    const unsubscribe = useStore.persist.onFinishHydration(() =>
      setHydrated(true),
    );
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (hydrated) {
      const frame = requestAnimationFrame(() => setAnimateWidth(true));
      return () => cancelAnimationFrame(frame);
    }
    const timer = window.setTimeout(() => setHydrated(true), 1500);
    return () => window.clearTimeout(timer);
  }, [hydrated]);

  useEffect(() => setRailWidth(clampRail(storedRailWidth)), [storedRailWidth]);

  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty("--rail-width", `${railWidth}px`);
    return () => {
      root.style.removeProperty("--rail-width");
    };
  }, [railWidth]);

  const commitResize = useCallback(
    (width: number) => {
      const next = clampRail(width);
      setRailWidth(next);
      updatePreferences({ railWidth: next });
    },
    [updatePreferences],
  );

  const startResize = (e: React.PointerEvent) => {
    if (!isOpen || isMobileViewport()) return;
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture?.(e.pointerId);
    } catch {
      /* no active pointer */
    }

    const startX = e.clientX;
    const startWidth = railWidth;
    let next = startWidth;
    let armed = false;
    const asideEl = (e.currentTarget as HTMLElement).closest("aside");
    setIsResizing(true);
    setDragWidth(startWidth);
    setSnapClose(false);
    const previousCursor = document.body.style.cursor;
    const previousSelect = document.body.style.userSelect;
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";

    const paintWidth = (width: number) => {
      if (asideEl) asideEl.style.width = `min(${width}px, 86vw)`;
    };
    const onMove = (ev: PointerEvent) => {
      const raw = Math.round(startWidth + ev.clientX - startX);
      const value = Math.min(RAIL_MAX_WIDTH, Math.max(RAIL_DRAG_FLOOR, raw));
      const nowArmed = raw <= RAIL_SNAP_CLOSE;
      if (nowArmed !== armed) {
        armed = nowArmed;
        setSnapClose(armed);
      }
      if (value === next) return;
      next = value;
      setDragWidth(value);
      paintWidth(value);
    };
    const finish = (commit: boolean) => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
      document.body.style.cursor = previousCursor;
      document.body.style.userSelect = previousSelect;
      setIsResizing(false);
      setSnapClose(false);

      if (!commit) {
        paintWidth(startWidth);
        return;
      }
      if (armed) {
        onClose();
        return;
      }
      commitResize(next);
    };
    const onUp = () => finish(true);
    const onCancel = () => finish(false);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
  };

  return {
    railWidth,
    animateWidth,
    isResizing,
    dragWidth,
    snapClose,
    commitResize,
    startResize,
  };
}
