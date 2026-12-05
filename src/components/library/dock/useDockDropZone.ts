import { useCallback, useEffect, useRef, useState } from "react";
import { useDroppable } from "@dnd-kit/core";
import { subscribeDragPoint } from "@/state/dragState";

/** Dwell before a collapsed dock springs open. */
const SPRING_LOAD_DELAY = 400;

interface DockDropZoneOptions {
  isExpanded: boolean;
  setIsExpanded: (expanded: boolean) => void;
  isDraggingFromDock: boolean;
  autoCloseOnDragDesktop: boolean;
}

/**
 * The dock as a drop target: highlight, spring-load on dwell, collapse on
 * leave — all from the pointer the drag provider publishes.
 */
export function useDockDropZone({
  isExpanded,
  setIsExpanded,
  isDraggingFromDock,
  autoCloseOnDragDesktop,
}: DockDropZoneOptions) {
  /** A drag is hovering the dock. */
  const [isDockHot, setIsDockHot] = useState(false);

  const { isOver: isDndOver, setNodeRef: setDroppableRef } = useDroppable({
    id: "inbox-trash",
    data: { type: "inbox-trash" },
  });

  const dockRef = useRef<HTMLDivElement>(null);
  const timers = useRef<{ expand?: number }>({});

  const latest = useRef({
    isExpanded,
    setIsExpanded,
    isDraggingFromDock,
    autoCloseOnDragDesktop,
  });

  useEffect(() => {
    latest.current = {
      isExpanded,
      setIsExpanded,
      isDraggingFromDock,
      autoCloseOnDragDesktop,
    };
  }, [isExpanded, setIsExpanded, isDraggingFromDock, autoCloseOnDragDesktop]);

  const clearExpandTimer = useCallback(
    () => window.clearTimeout(timers.current.expand),
    [],
  );

  useEffect(() => clearExpandTimer, [clearExpandTimer]);

  const setDockRefs = useCallback(
    (node: HTMLDivElement | null) => {
      dockRef.current = node;
      setDroppableRef(node);
    },
    [setDroppableRef],
  );

  useEffect(
    () =>
      subscribeDragPoint((point) => {
        const {
          isExpanded: open,
          setIsExpanded: setOpen,
          isDraggingFromDock: fromDock,
          autoCloseOnDragDesktop: autoClose,
        } = latest.current;

        if (!point) {
          setIsDockHot(false);
          clearExpandTimer();
          return;
        }

        const rect = dockRef.current?.getBoundingClientRect();
        if (!rect) return;

        const inside =
          point.x >= rect.left &&
          point.x <= rect.right &&
          point.y >= rect.top &&
          point.y <= rect.bottom;

        setIsDockHot(inside);
        clearExpandTimer();

        if (inside) {
          // Spring-load: open on dwell so the drop is accepted.
          if (!open) {
            timers.current.expand = window.setTimeout(
              () => setOpen(true),
              SPRING_LOAD_DELAY,
            );
          }
          return;
        }

        const isMobile = window.innerWidth < 768;
        if (open && fromDock && (isMobile || autoClose)) setOpen(false);
      }),
    [clearExpandTimer],
  );

  return { isDockHot, isDndOver, setDockRefs };
}
