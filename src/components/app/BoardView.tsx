import React from "react";
import { motion, AnimatePresence } from "motion/react";
import { GridView } from "@grid/GridView";
import { ListView } from "@list/ListView";
import { TierListView } from "@tiers/TierListView";
import { PixelWordmark } from "@/components/pixel/PixelWordmark";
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

  if (!showWatermark && !showDate) return null;

  return (
    <div className="mt-4 grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-center gap-3 px-2">
      <div className="flex min-w-0 items-center">
        {showWatermark && (
          <span className="flex items-center text-(--board-ink) opacity-45">
            <PixelWordmark />
          </span>
        )}
      </div>

      {showDate ? (
        <div className="justify-self-end text-caption-2 font-medium tabular-nums opacity-45 text-(--board-ink)">
          {new Date().toLocaleDateString().replace(/\//g, "-")}
        </div>
      ) : (
        <span aria-hidden />
      )}
    </div>
  );
};
