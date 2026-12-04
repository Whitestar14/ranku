import React, { useCallback, useLayoutEffect, useRef } from "react";
import { useDroppable } from "@dnd-kit/core";
import { useShallow } from "zustand/react/shallow";
import { AnimatePresence } from "motion/react";
import type { TierRow as TierRowData } from "@/types";
import { useStore } from "@/store/useStore";
import { selectTiers } from "@/store/selectors";
import { TierRow } from "@tiers/TierRow";
import { selectActiveBoard } from "@/core/board";
import { DROP_TYPE } from "@/constants/drag";
import { useIsDragging } from "@/state/dragState";
import {
  BOARD_DROP_ZONE,
  useCellDrop,
  type CellRegistration,
} from "@/state/cellDropState";
import { CellDropOverlay } from "@tile/CellDropOverlay";

export const TierListView = React.memo(function TierListView() {
  const board = useStore(useShallow(selectActiveBoard));
  const rows = useStore(selectTiers);
  const sheetRef = useRef<HTMLDivElement>(null);

  const { setNodeRef: setDropNodeRef } = useDroppable({
    id: BOARD_DROP_ZONE.tierlist,
    data: { type: DROP_TYPE.TIER_CELL, cells: true },
  });
  const setSheetRef = useCallback(
    (node: HTMLDivElement | null) => {
      sheetRef.current = node;
      setDropNodeRef(node);
    },
    [setDropNodeRef],
  );

  const isDragging = useIsDragging();
  const cacheCells = useCellDrop((s) => s.cacheCells);
  const releaseCells = useCellDrop((s) => s.release);

  /* Measured once per drag: crossing a position then costs a transform, not a
     layout read. */
  useLayoutEffect(() => {
    if (!isDragging) return;
    const registrations: CellRegistration[] = [];
    rows.forEach((row, rowIndex) => {
      row.items.forEach((item, itemIndex) => {
        registrations.push({
          selector: `[data-tier-item="${row.id}-${item.id}"]`,
          target: { rowId: row.id, index: itemIndex },
          pulseId: `tier-drop-${row.id}-${item.id}`,
        });
      });
      registrations.push({
        selector: `[data-tier-lane="${row.id}"]`,
        target: { rowId: row.id, index: -1 },
        pulseId: `tier-drop-${row.id}-append`,
      });
      registrations.push({
        selector: `[data-tier-label="${row.id}"]`,
        target: { type: DROP_TYPE.TIER_ROW, index: rowIndex },
      });
    });
    cacheCells(sheetRef.current, registrations);
    return releaseCells;
  }, [isDragging, rows, cacheCells, releaseCells]);

  const handleUpdateRow = useCallback(
    (rowId: string, updates: Partial<TierRowData>) => {
      const { ranks, activeRankId, handleSetTiers } = useStore.getState();
      const rank = ranks[activeRankId];
      if (!rank || rank.type !== "tierlist") return;
      handleSetTiers(
        rank.tiers.map((r) => (r.id === rowId ? { ...r, ...updates } : r)),
      );
    },
    [],
  );

  const handleMoveRow = useCallback(
    (index: number, direction: "up" | "down") => {
      const { ranks, activeRankId, handleSetTiers } = useStore.getState();
      const rank = ranks[activeRankId];
      if (!rank || rank.type !== "tierlist") return;
      const target = direction === "up" ? index - 1 : index + 1;
      if (target < 0 || target >= rank.tiers.length) return;
      const next = [...rank.tiers];
      [next[index], next[target]] = [next[target], next[index]];
      handleSetTiers(next);
    },
    [],
  );

  const handleInsertAfter = useCallback((index: number) => {
    useStore.getState().handleInsertTierBelow(index);
  }, []);

  const handleDeleteRow = useCallback((index: number) => {
    const { ranks, activeRankId, handleSetTiers } = useStore.getState();
    const rank = ranks[activeRankId];
    if (!rank || rank.type !== "tierlist") return;
    /* A tier list is its rows: the last one stays, or the sheet has nothing to
       draw and the board has no state to fall back to. */
    if (rank.tiers.length <= 1) return;
    handleSetTiers(rank.tiers.filter((_, i) => i !== index));
  }, []);

  if (!board) return null;

  return (
    <div className="flex w-full flex-col">
      <div
        ref={setSheetRef}
        data-export-board=""
        className="relative overflow-hidden border border-[color:var(--board-hairline)]"
        style={{ borderRadius: board.boardRadius }}
      >
        <AnimatePresence initial={false}>
          {rows.map((row, index) => (
            <TierRow
              key={row.id}
              row={row}
              index={index}
              aspectRatio={board.aspectRatio}
              height={board.rowHeight}
              spacing={board.spacing}
              justify={board.justify}
              canDelete={rows.length > 1}
              onUpdate={handleUpdateRow}
              onMove={handleMoveRow}
              onDelete={handleDeleteRow}
              onInsertAfter={handleInsertAfter}
            />
          ))}
        </AnimatePresence>

        <CellDropOverlay />
      </div>
    </div>
  );
});
