import React from "react";
import { motion, AnimatePresence } from "motion/react";
import { GridView } from "@/components/views/GridView";
import { ListView } from "@/components/views/ListView";
import { TierListView } from "@/components/views/TierListView";
import { PixelWordmark } from "@/components/app/PixelWordmark";
import { resolveBoardStyle } from "@/utils/boardStyle";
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
    <div
      className={`flex items-end gap-4 px-2 mt-4 opacity-45 ${
        showWatermark ? "justify-between" : "justify-end"
      }`}
    >
      {showWatermark && (
        <div
          className="flex items-center"
          style={{ color: "var(--board-ink)" }}
        >
          <PixelWordmark />
        </div>
      )}
      {showDate && (
        <div
          className="text-caption-2 font-medium tabular-nums"
          style={{ color: "var(--board-ink)" }}
        >
          {new Date().toLocaleDateString().replace(/\//g, "-")}
        </div>
      )}
    </div>
  );
};
