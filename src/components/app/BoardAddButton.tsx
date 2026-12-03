import React from "react";
import { Plus } from "lucide-react";
import { useStore } from "@/store/useStore";
import { Rank } from "@/types";

export const BoardAddButton: React.FC<{
  activeRank?: Rank;
  className?: string;
}> = ({ className = "", activeRank }) => {
  const addRow = React.useCallback(() => {
    const state = useStore.getState();
    const rank = state.ranks[state.activeRankId];
    if (!rank) return;
    if (rank.type === "list") {
      state.handleInsertCellBelow(rank.cells.length - 1);
    } else if (rank.type === "tierlist") {
      state.handleInsertTierBelow(rank.tiers.length - 1);
    } else {
      state.handleGridChange({
        rows: rank.grid.rows + 1,
        cols: rank.grid.cols,
      });
    }
  }, []);

  const label =
    activeRank?.type === "tierlist"
      ? "Add tier"
      : activeRank?.type === "list"
        ? "Add row"
        : "Add row";

  return (
    <>
      <button
        type="button"
        data-export-hide=""
        onClick={addRow}
        aria-label={label}
        title={label}
        className={`grid size-6 shrink-0 place-items-center rounded-full
          border border-border bg-surface-secondary text-muted
               transition-[color,border-color,background-color,transform] duration-150
               mt-2 touch-target
               hover:border-primary/50 hover:bg-hover hover:text-primary
               active:scale-95 focus-visible:focus-ring ${className}`}
      >
        <Plus size={18} strokeWidth={2.2} />
      </button>
    </>
  );
};
