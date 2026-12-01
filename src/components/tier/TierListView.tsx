import React, { useCallback } from "react";
import { useShallow } from "zustand/react/shallow";
import { AnimatePresence } from "motion/react";
import type { TierRow as TierRowData } from "@/types";
import { useStore } from "@/store/useStore";
import { selectTiers } from "@/store/selectors";
import { TierRow } from "@tiers/TierRow";
import { selectActiveBoard } from "@/board";
import { BoardAddButton } from "@/components/ui/BoardAddButton";

export const TierListView = React.memo(function TierListView() {
  const board = useStore(useShallow(selectActiveBoard));
  const rows = useStore(selectTiers);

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

  const addTier = useCallback(() => {
    const { ranks, activeRankId, handleInsertTierBelow } = useStore.getState();
    const rank = ranks[activeRankId];
    if (!rank || rank.type !== "tierlist") return;
    handleInsertTierBelow(rank.tiers.length - 1);
  }, []);

  if (!board) return null;

  return (
    <div className="flex flex-col w-full">
      <div
        data-export-board=""
        className="overflow-hidden border border-[color:var(--board-hairline)]"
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
      </div>

      <BoardAddButton label="Add tier" onClick={addTier} />
    </div>
  );
});
