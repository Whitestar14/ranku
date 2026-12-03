import React from "react";
import { motion, AnimatePresence } from "motion/react";
import { GridView } from "@grid/GridView";
import { ListView } from "@list/ListView";
import { TierListView } from "@tiers/TierListView";
import { PixelWordmark } from "@/components/app/PixelWordmark";
import { BoardAddButton } from "@/components/ui/BoardAddButton";
import { useStore } from "@/store/useStore";
import { resolveBoardStyle } from "@/core/board";
import type { Rank } from "@/types";
import { motion as motionPreset } from "@/lib/motion";

/** Cross-fades between the three board layouts. */
export const BoardView: React.FC<{ activeRank: Rank }> = ({ activeRank }) => (
  <AnimatePresence mode="wait">
    <motion.div
      key={`${activeRank.id}-${activeRank.type}`}
      initial={{ opacity: 0, y: 10 }}
      animate={{
        opacity: 1,
        y: 0,
        transition: motionPreset.enter,
      }}
      exit={{ opacity: 0, y: -6, transition: { duration: 0.12 } }}
    >
      {activeRank.type === "tierlist" ? (
        <TierListView />
      ) : activeRank.type === "list" ? (
        <ListView />
      ) : (
        <GridView />
      )}
    </motion.div>
  </AnimatePresence>
);

export const BoardWatermark: React.FC<{ activeRank: Rank }> = ({
  activeRank,
}) => {
  const { showWatermark, showDate } = resolveBoardStyle(activeRank);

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

  const addLabel =
    activeRank.type === "tierlist"
      ? "Add tier"
      : activeRank.type === "list"
        ? "Add row"
        : "Add row";

  return (
    <div className="mt-4 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 px-2">
      <div className="flex min-w-0 items-center">
        {showWatermark && (
          <span
            className="flex items-center opacity-45"
            style={{ color: "var(--board-ink)" }}
          >
            <PixelWordmark />
          </span>
        )}
      </div>

      <BoardAddButton label={addLabel} onClick={addRow} />

      {showDate ? (
        <div
          className="justify-self-end text-caption-2 font-medium tabular-nums opacity-45"
          style={{ color: "var(--board-ink)" }}
        >
          {new Date().toLocaleDateString().replace(/\//g, "-")}
        </div>
      ) : (
        <span aria-hidden />
      )}
    </div>
  );
};
