import React, { useCallback, useMemo, useRef, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { useStore } from "@/store/useStore";
import { selectCells } from "@/store/selectors";
import { Tile } from "@tile/Tile";
import { DEFAULT_CELL_WIDTH, selectActiveBoard } from "@/core/board";
import { BoardAddButton } from "@/components/ui/BoardAddButton";

export const GridView = React.memo(function GridView() {
  const board = useStore(useShallow(selectActiveBoard));
  const cells = useStore(selectCells);
  const cols = useStore((s) => {
    const rank = s.ranks[s.activeRankId];
    return rank && rank.type === "ranking" ? rank.grid.cols : 3;
  });
  const rows = useStore((s) => {
    const rank = s.ranks[s.activeRankId];
    return rank && rank.type === "ranking" ? rank.grid.rows : 1;
  });
  const handleGridChange = useStore((s) => s.handleGridChange);
  const title = useStore((s) => s.ranks[s.activeRankId]?.title ?? "");
  const isPlacing = useStore((s) => s.placement !== null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [focusIndex, setFocusIndex] = useState(0);

  const count = cells.length;
  const gap = board?.gap ?? 0;

  const addColumn = useCallback(
    () => handleGridChange({ rows, cols: cols + 1 }),
    [handleGridChange, rows, cols],
  );

  const seamless = !!board?.isSeamless;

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
        ref={containerRef}
        role="grid"
        data-export-board=""
        aria-label={`${title} ranking board`}
        aria-rowcount={Math.ceil(count / cols)}
        aria-colcount={cols}
        onKeyDown={handleKeyDown}
        className="grid w-full mx-auto"
        style={{
          ...boardStyle,
          borderRadius: seamless ? board.boardRadius : undefined,
          overflow: seamless ? "hidden" : undefined,
        }}
      >
        {cells.map((cell, index) => (
          <Tile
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
      </div>

      <div className="hidden shrink-0 md:block">
        <BoardAddButton label="Add column" onClick={addColumn} />
      </div>
    </div>
  );
});
