import React, {
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useDroppable } from "@dnd-kit/core";
import { useShallow } from "zustand/react/shallow";
import { useStore } from "@/store/useStore";
import { selectCells } from "@/store/selectors";
import { GridTile } from "./GridTile";
import { DEFAULT_CELL_WIDTH, selectActiveBoard } from "@/core/board";
import { DROP_TYPE } from "@/constants/drag";
import { useIsDragging } from "@/state/dragState";
import { useBoardInteractionState } from "@/state/interactionState";
import { BOARD_DROP_ZONE, useCellDrop } from "@/state/cellDropState";
import { CellDropOverlay } from "@tile/CellDropOverlay";

export const GridView = React.memo(function GridView() {
  const board = useStore(useShallow(selectActiveBoard));
  const cells = useStore(selectCells);
  const cols = useStore((s) => {
    const rank = s.ranks[s.activeRankId];
    return rank && rank.type === "ranking" ? rank.grid.cols : 3;
  });
  const title = useStore((s) => s.ranks[s.activeRankId]?.title ?? "");
  const isPlacing = useBoardInteractionState((s) => s.placement !== null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [focusIndex, setFocusIndex] = useState(0);

  const count = cells.length;
  const gap = board?.gap ?? 0;
  const seamless = !!board?.isSeamless;

  /*
   * One droppable for the whole board.
   */
  const { setNodeRef: setDropNodeRef } = useDroppable({
    id: BOARD_DROP_ZONE.grid,
    data: { type: DROP_TYPE.CELL, cells: true },
  });
  const setContainerRef = useCallback(
    (node: HTMLDivElement | null) => {
      containerRef.current = node;
      setDropNodeRef(node);
    },
    [setDropNodeRef],
  );

  const isDragging = useIsDragging();
  const cacheCells = useCellDrop((s) => s.cacheCells);
  const releaseCells = useCellDrop((s) => s.release);

  useLayoutEffect(() => {
    if (!isDragging) return;
    cacheCells(
      containerRef.current,
      cells.map((cell, index) => ({
        selector: `[data-cell-index="${index}"]`,
        target: { index },
        pulseId: `cell-drop-${cell.id}`,
      })),
    );
    return releaseCells;
  }, [isDragging, cells, cacheCells, releaseCells]);

  const boardStyle = useMemo<React.CSSProperties>(() => {
    const tile = board?.cellWidth ?? DEFAULT_CELL_WIDTH;
    return {
      gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
      gap: `${gap}px`,
      width: `${cols * tile + (cols - 1) * gap}px`,
      maxWidth: "100%",
    };
  }, [cols, gap, board?.cellWidth]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      const el = (e.target as HTMLElement).closest<HTMLElement>(
        "[data-cell-index]",
      );
      if (!el) return;
      const i = Number(el.dataset.cellIndex);
      let next: number | null = null;

      switch (e.key) {
        case "ArrowRight":
          next = Math.min(i + 1, count - 1);
          break;
        case "ArrowLeft":
          next = Math.max(i - 1, 0);
          break;
        case "ArrowDown":
          next = Math.min(i + cols, count - 1);
          break;
        case "ArrowUp":
          next = Math.max(i - cols, 0);
          break;
        case "Home":
          next = 0;
          break;
        case "End":
          next = count - 1;
          break;
        default:
          return;
      }

      e.preventDefault();
      setFocusIndex(next);
      containerRef.current
        ?.querySelector<HTMLElement>(`[data-cell-index="${next}"]`)
        ?.focus();
    },
    [cols, count],
  );

  if (!board) return null;

  return (
    <div className="flex w-full items-center justify-center gap-2">
      <div
        ref={setContainerRef}
        role="grid"
        data-export-board=""
        aria-label={`${title} ranking board`}
        aria-rowcount={Math.ceil(count / cols)}
        aria-colcount={cols}
        onKeyDown={handleKeyDown}
        className="relative mx-auto grid w-full"
        style={{
          ...boardStyle,
          borderRadius: seamless ? board.boardRadius : undefined,
          overflow: seamless ? "hidden" : undefined,
        }}
      >
        {cells.map((cell, index) => (
          <GridTile
            key={cell.id}
            cell={cell}
            index={index}
            cols={cols}
            count={count}
            tabbable={index === Math.min(focusIndex, count - 1)}
            board={board}
            title={title}
            isPlacing={isPlacing}
            onFocusTile={setFocusIndex}
          />
        ))}

        <CellDropOverlay radius={board.imageRadius} />
      </div>
    </div>
  );
});
