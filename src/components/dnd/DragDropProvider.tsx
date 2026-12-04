import React, {
  ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import {
  DndContext,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  DragStartEvent,
  DragEndEvent,
  pointerWithin,
  useDndContext,
  type CollisionDetection,
} from "@dnd-kit/core";
import { useStore } from "@/store/useStore";
import type { ImageMeta } from "@/types";
import { useDragState, DragKind } from "@/state/dragState";
import { DRAG_TYPE, DROP_TYPE } from "@/constants/drag";
import { selectActiveRank } from "@/store/selectors";
import { useBoardInteractionState } from "@/state/interactionState";
import { useDockState } from "@/state/dockState";
import { cellAtPoint, useCellDrop } from "@/state/cellDropState";
import { AppImage } from "@/components/app/AppImage";

const PREVIEW_MAX = 124;

function previewSize(ratio?: string, width?: number, fallbackRatio = "3:4") {
  const source = ratio && ratio.includes(":") ? ratio : fallbackRatio;
  const [rw, rh] = source.split(":").map(Number);
  const safeRw = rw > 0 ? rw : 3;
  const safeRh = rh > 0 ? rh : 4;

  let w = Math.min(typeof width === "number" ? width : 120, PREVIEW_MAX);
  let h = (w * safeRh) / safeRw;
  if (h > PREVIEW_MAX) {
    h = PREVIEW_MAX;
    w = (h * safeRw) / safeRh;
  }
  return {
    width: Math.round(w),
    aspectRatio: `${safeRw} / ${safeRh}`,
  };
}

const BOARD_TOKENS = [
  "--board-ink",
  "--board-muted",
  "--board-hairline",
  "--board-layer",
  "--board-layer-hover",
  "--board-chip",
] as const;

/** The board sheet is the ancestor carrying the palette inline. */
const boardSheetOf = (node: HTMLElement): HTMLElement | null => {
  let current = node.parentElement;
  while (current) {
    if (current.style.getPropertyValue("--board-ink")) return current;
    current = current.parentElement;
  }
  return null;
};

const RowGhost: React.FC<{ index?: number }> = ({ index }) => {
  const host = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const node = host.current;
    if (!node || index === undefined) return;
    const source = document.querySelector<HTMLElement>(
      `[data-list-row="${index}"]`,
    );
    if (!source) return;

    const clone = source.cloneNode(true) as HTMLElement;
    clone.removeAttribute("data-list-row");
    clone.removeAttribute("tabindex");
    clone.setAttribute("aria-hidden", "true");

    clone.classList.remove("opacity-0", "z-0");

    clone.style.transition = "none";
    clone.style.animation = "none";
    clone.classList.remove("item-enter", "animate-in");
    clone.style.width = `${source.offsetWidth}px`;
    clone.style.transform = "none";
    clone.style.pointerEvents = "none";

    clone.style.borderTopWidth = "0px";
    clone.style.boxShadow = "var(--material-shadow-high)";

    const sheet = boardSheetOf(source);
    if (sheet) {
      const painted = getComputedStyle(sheet);
      BOARD_TOKENS.forEach((token) =>
        clone.style.setProperty(token, painted.getPropertyValue(token)),
      );
      const fill = painted.backgroundColor;
      const isPainted =
        !!fill && fill !== "transparent" && fill !== "rgba(0, 0, 0, 0)";
      node.style.backgroundColor = isPainted ? fill : "var(--color-surface)";
    }

    node.replaceChildren(clone);
    return () => {
      node.replaceChildren();
      node.style.backgroundColor = "";
    };
  }, [index]);

  return <div ref={host} className="pointer-events-none" />;
};

const CustomDragOverlay = () => {
  const { active } = useDndContext();
  const rank = useStore(selectActiveRank);
  if (!active?.data.current || !rank) return null;

  const data = active.data.current;

  if (data.type === DRAG_TYPE.TIER_ROW) {
    return (
      <div
        className="material-thick rounded-tile squircle pointer-events-none flex items-center justify-center px-5 py-3"
        style={{
          backgroundColor: data.color || "var(--color-surface-elevated)",
          minWidth: 96,
          opacity: 0.95,
        }}
      >
        <span
          className="text-title-2 truncate font-bold"
          style={{ color: data.textColor || "#fff" }}
        >
          {data.label || ""}
        </span>
      </div>
    );
  }

  if (data.isRow) {
    return <RowGhost index={data.index} />;
  }

  if (!data.imageSrc) return null;

  if (data.type === DRAG_TYPE.TIER_ITEM) {
    const size = previewSize(data.aspectRatio, data.width, rank.aspectRatio);
    return (
      <div
        className="material squircle rounded-tile pointer-events-none overflow-hidden shadow-(--material-shadow-high)"
        style={{
          width: size.width,
          aspectRatio: size.aspectRatio,
          opacity: 0.95,
          rotate: "-1.5deg",
        }}
      >
        <AppImage
          src={data.imageSrc}
          alt=""
          noPlaceholder
          className="h-full w-full"
        />
      </div>
    );
  }

  const size = previewSize(data.aspectRatio, data.width, rank.aspectRatio);
  return (
    <div
      className="material squircle rounded-tile pointer-events-none overflow-hidden shadow-(--material-shadow-high)"
      style={{
        width: size.width,
        aspectRatio: size.aspectRatio,
        opacity: 0.95,
        rotate: "-1.5deg",
      }}
    >
      <AppImage
        src={data.imageSrc}
        alt=""
        noPlaceholder
        className="h-full w-full"
      />
    </div>
  );
};

const pointerOf = (event: Event | null): { x: number; y: number } | null => {
  if (!event) return null;
  if ("touches" in event) {
    const touch = (event as TouchEvent).touches[0];
    return touch ? { x: touch.clientX, y: touch.clientY } : null;
  }
  const pointer = event as PointerEvent;
  return typeof pointer.clientX === "number"
    ? { x: pointer.clientX, y: pointer.clientY }
    : null;
};

const DragPreview: React.FC = () => {
  const { active, activatorEvent } = useDndContext();
  const ref = useRef<HTMLDivElement>(null);
  const activeData = active?.data.current as
    { isRow?: boolean; index?: number } | undefined;
  const isRow = !!activeData?.isRow;
  const rowIndex = activeData?.index;

  useEffect(() => {
    if (!active) return;
    const node = ref.current;
    if (!node) return;

    const start = pointerOf(activatorEvent as Event | null);
    const initial = active.rect.current.initial;
    let origin = initial ? { left: initial.left, top: initial.top } : null;

    if (isRow && typeof rowIndex === "number") {
      const source = document.querySelector<HTMLElement>(
        `[data-list-row="${rowIndex}"]`,
      );
      if (source) {
        const rect = source.getBoundingClientRect();
        origin = { left: rect.left, top: rect.top };
      }
    }

    const place = (left: number, top: number) => {
      node.style.transform = `translate3d(${left}px, ${top}px, 0)`;
      node.style.opacity = "1";
    };

    if (isRow) {
      if (!origin) return;
      const base = origin;
      place(base.left, base.top);

      if (!start) return;
      const onMove = (event: PointerEvent) =>
        place(
          base.left + event.clientX - start.x,
          base.top + event.clientY - start.y,
        );
      window.addEventListener("pointermove", onMove, { passive: true });
      return () => window.removeEventListener("pointermove", onMove);
    }

    const anchor =
      start ??
      (initial
        ? {
            x: initial.left + initial.width / 2,
            y: initial.top + initial.height / 2,
          }
        : null);
    if (anchor) place(anchor.x, anchor.y);

    const onMove = (event: PointerEvent) => place(event.clientX, event.clientY);
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, [active, activatorEvent, isRow, rowIndex]);

  if (!active?.data.current) return null;

  return createPortal(
    <div
      ref={ref}
      aria-hidden
      className="pointer-events-none fixed top-0 left-0 z-9999 opacity-0 will-change-transform"
    >
      <div className={isRow ? "" : "-translate-x-1/2 -translate-y-1/2"}>
        <CustomDragOverlay />
      </div>
    </div>,
    document.body,
  );
};

interface ActivePayload {
  type: string;
  index?: number;
  id?: string;
  rowId?: string;
  collectionId?: string;
  imageSrc?: string;
  /** Catalogue facts travelling with a search result. */
  meta?: ImageMeta;
  isRow?: boolean;
}

interface OverPayload {
  type: string;
  index?: number;
  rowId?: string;
  /** The surface answers for all of its positions; the cache names which one. */
  cells?: boolean;
}

interface DropContext {
  active: ActivePayload;
  over: OverPayload;
  store: ReturnType<typeof useStore.getState>;
}

interface DropHandler {
  from: string;
  to: string;
  /** Container reorders opt out of the landing pulse on the moved container. */
  silent?: boolean;
  run: (ctx: DropContext) => void;
}

const DROP_HANDLERS: DropHandler[] = [
  {
    from: DRAG_TYPE.TIER_ROW,
    to: DROP_TYPE.TIER_ROW,
    silent: true,
    run: ({ active, over, store }) => {
      const from = active.index;
      const to = over.index;
      if (from === undefined || to === undefined || from === to) return;
      store.handleReorderTiers(from, to);
    },
  },
  {
    from: DRAG_TYPE.INBOX_ITEM,
    to: DROP_TYPE.CELL,
    run: ({ active, over, store }) => {
      if (over.index === undefined || !active.id || !active.collectionId)
        return;
      store.handleItemTransfer(
        { type: "inbox", collectionId: active.collectionId, itemId: active.id },
        { type: "cell", index: over.index },
      );
    },
  },
  {
    from: DRAG_TYPE.SEARCH_ITEM,
    to: DROP_TYPE.CELL,
    run: ({ active, over, store }) => {
      if (over.index === undefined || !active.imageSrc) return;
      store.handleItemTransfer(
        { type: "search", imageSrc: active.imageSrc, meta: active.meta },
        { type: "cell", index: over.index },
      );
    },
  },
  {
    from: DRAG_TYPE.CELL,
    to: DROP_TYPE.CELL,
    run: ({ active, over, store }) => {
      const from = active.index;
      const to = over.index;
      if (from === undefined || to === undefined || from === to) return;
      // A list row reorders; a board tile swaps.
      if (active.isRow) store.handleReorderCells(from, to);
      else store.handleSwapCells(from, to);
    },
  },
  {
    from: DRAG_TYPE.CELL,
    to: DROP_TYPE.DOCK,
    run: ({ active, store }) => {
      if (active.index === undefined) return;
      store.handleItemTransfer(
        { type: "cell", index: active.index },
        { type: "inbox" },
      );
    },
  },
  {
    from: DRAG_TYPE.INBOX_ITEM,
    to: DROP_TYPE.TIER_CELL,
    run: ({ active, over, store }) => {
      if (!over.rowId || !active.id || !active.collectionId) return;
      store.handleItemTransfer(
        { type: "inbox", collectionId: active.collectionId, itemId: active.id },
        { type: "tier", rowId: over.rowId, targetIndex: over.index ?? -1 },
      );
    },
  },
  {
    from: DRAG_TYPE.SEARCH_ITEM,
    to: DROP_TYPE.TIER_CELL,
    run: ({ active, over, store }) => {
      if (!over.rowId || !active.imageSrc) return;
      store.handleItemTransfer(
        { type: "search", imageSrc: active.imageSrc, meta: active.meta },
        { type: "tier", rowId: over.rowId, targetIndex: over.index ?? -1 },
      );
    },
  },
  {
    /* Tier item moved inside the tier list — including across rows, which used
       to be mistaken for a duplicate add. */
    from: DRAG_TYPE.TIER_ITEM,
    to: DROP_TYPE.TIER_CELL,
    run: ({ active, over, store }) => {
      if (!active.rowId || !active.id || !over.rowId) return;
      store.handleItemTransfer(
        { type: "tier", rowId: active.rowId, itemId: active.id },
        { type: "tier", rowId: over.rowId, targetIndex: over.index ?? -1 },
      );
    },
  },
  {
    from: DRAG_TYPE.TIER_ITEM,
    to: DROP_TYPE.DOCK,
    run: ({ active, store }) => {
      if (!active.rowId || !active.id) return;
      store.handleItemTransfer(
        { type: "tier", rowId: active.rowId, itemId: active.id },
        { type: "inbox" },
      );
    },
  },
  {
    from: DRAG_TYPE.TIER_ITEM,
    to: DROP_TYPE.CELL,
    run: ({ active, over, store }) => {
      if (!active.rowId || !active.id || over.index === undefined) return;
      store.handleItemTransfer(
        { type: "tier", rowId: active.rowId, itemId: active.id },
        { type: "cell", index: over.index },
      );
    },
  },
  {
    from: DRAG_TYPE.CELL,
    to: DROP_TYPE.TIER_CELL,
    run: ({ active, over, store }) => {
      if (active.index === undefined || !over.rowId) return;
      store.handleItemTransfer(
        { type: "cell", index: active.index },
        { type: "tier", rowId: over.rowId, targetIndex: over.index ?? -1 },
      );
    },
  },
];

const findDropHandler = (from?: string, to?: string): DropHandler | null =>
  from && to
    ? (DROP_HANDLERS.find((h) => h.from === from && h.to === to) ?? null)
    : null;

/** Prevent images above the dock surface from dropping onto a board */
const dockFirstCollision: CollisionDetection = (args) => {
  const collisions = pointerWithin(args);
  const dock = collisions.find(
    (collision) =>
      collision.data?.droppableContainer.data.current?.type === DROP_TYPE.DOCK,
  );
  return dock ? [dock] : collisions;
};

export const DragDropProvider: React.FC<{ children: ReactNode }> = ({
  children,
}) => {
  const dragStart = useRef<{ x: number; y: number } | null>(null);
  const dragPoint = useRef<{ x: number; y: number } | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const resolveOver = useCallback(() => {
    const point = dragPoint.current;
    const hit = point ? cellAtPoint(point.x, point.y) : null;
    useCellDrop.getState().setOver(hit ? hit.index : null);
  }, []);

  useEffect(() => {
    if (!isDragging) return;
    const onPointerMove = (event: PointerEvent) => {
      dragPoint.current = { x: event.clientX, y: event.clientY };
      resolveOver();
    };
    window.addEventListener("pointermove", onPointerMove, {
      capture: true,
      passive: true,
    });
    window.addEventListener("scroll", resolveOver, {
      capture: true,
      passive: true,
    });
    return () => {
      window.removeEventListener("pointermove", onPointerMove, true);
      window.removeEventListener("scroll", resolveOver, true);
    };
  }, [isDragging, resolveOver]);

  const mouseSensor = useSensor(MouseSensor, {
    activationConstraint: { distance: 4 },
  });
  const touchSensor = useSensor(TouchSensor, {
    activationConstraint: { delay: 180, tolerance: 10 },
  });
  const sensors = useSensors(mouseSensor, touchSensor);

  const handleDragStart = useCallback((event: DragStartEvent) => {
    const activeType = event.active.data.current?.type;
    if (
      activeType === DRAG_TYPE.INBOX_ITEM ||
      activeType === DRAG_TYPE.SEARCH_ITEM
    ) {
      useBoardInteractionState.getState().setIsDraggingFromDock(true);
    }

    // Publish to the ephemeral drag store so grid tiles and tier rows can
    // reveal their drop targets without subscribing to the persisted store.
    if (activeType) {
      useDragState.getState().beginDrag({
        kind: activeType as DragKind,
        index: event.active.data.current?.index,
        id: event.active.id as string,
      });
    }

    const start = pointerOf(event.activatorEvent as Event | null);
    dragStart.current = start;
    dragPoint.current = start;
    setIsDragging(true);
  }, []);

  const handleDragEnd = useCallback((event: DragEndEvent) => {
    useBoardInteractionState.getState().setIsDraggingFromDock(false);
    useDragState.getState().endDrag();
    setIsDragging(false);

    const { active, over } = event;
    const start = dragStart.current;
    const point = dragPoint.current ?? start;
    const activePayload = active.data.current as ActivePayload | undefined;
    const overPayload = over?.data.current as OverPayload | undefined;

    /* Read before the cache is dropped, so a landing pulse still lands. */
    const droppedCell =
      point && overPayload?.cells ? cellAtPoint(point.x, point.y) : null;
    dragStart.current = null;
    dragPoint.current = null;
    useCellDrop.getState().release();

    if (!over || !overPayload) return;

    /* A press that never really moved is a click, not a drop. Measured from the
       pointer rather than from `delta`, which scrolling inflates. */
    if (
      !start ||
      !point ||
      Math.hypot(point.x - start.x, point.y - start.y) < 8
    )
      return;

    /* A surface answers with whatever its geometry found there, so the handlers
       keep seeing a plain `index` — and a tier label reports itself as a row. */
    const overTarget: OverPayload = overPayload.cells
      ? { ...overPayload, ...droppedCell?.cell.target }
      : overPayload;
    const handler = findDropHandler(activePayload?.type, overTarget.type);
    if (!activePayload || !handler) return;

    if (!handler.silent) {
      useDragState
        .getState()
        .setLastDrop(droppedCell?.cell.pulseId ?? String(over.id));
    }

    if (
      activePayload.type === DRAG_TYPE.INBOX_ITEM ||
      activePayload.type === DRAG_TYPE.SEARCH_ITEM
    ) {
      useDockState.getState().expandDock(320);
    }

    handler.run({
      active: activePayload,
      over: overTarget,
      store: useStore.getState(),
    });
  }, []);

  const handleDragCancel = useCallback(() => {
    useBoardInteractionState.getState().setIsDraggingFromDock(false);
    useDragState.getState().endDrag();
    setIsDragging(false);
    dragStart.current = null;
    dragPoint.current = null;
    useCellDrop.getState().release();
  }, []);

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={dockFirstCollision}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragCancel={handleDragCancel}
    >
      {children}
      <DragPreview />
    </DndContext>
  );
};
