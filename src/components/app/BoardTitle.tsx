import React from "react";
import { motion, AnimatePresence } from "motion/react";
import { Edit2 } from "lucide-react";
import { resolveBoardStyle } from "@/utils/boardStyle";
import type { Rank } from "@/types";
import type { useAppController } from "@/hooks/useAppController";

interface BoardTitleProps {
  activeRank: Rank;
  app: ReturnType<typeof useAppController>;
}

const INK = "var(--board-ink)";

export const BoardTitle: React.FC<BoardTitleProps> = ({ activeRank, app }) => {
  const commit = () => {
    app.setIsEditingTitle(false);
    if (app.tempTitle.trim() && app.tempTitle !== activeRank.title) {
      app.updateActiveRank({ title: app.tempTitle });
    }
  };

  const startEditing = () => {
    app.setTempTitle(activeRank.title);
    app.setIsEditingTitle(true);
  };

  return (
    <AnimatePresence mode="wait" initial={false}>
      {(resolveBoardStyle(activeRank).showTitle || app.isEditingTitle) && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          exit={{ opacity: 0, height: 0 }}
          className="text-center mb-5 relative flex justify-center items-center overflow-hidden"
        >
          {app.isEditingTitle ? (
            <input
              ref={app.titleInputRef}
              type="text"
              value={app.tempTitle}
              onChange={(e) => app.setTempTitle(e.target.value)}
              onBlur={commit}
              onKeyDown={(e) => {
                if (e.key === "Enter") commit();
              }}
              autoFocus
              onFocus={(e) => e.target.select()}
              className="text-large-title font-bold tracking-[-0.022em] text-center bg-transparent focus:outline-none w-full max-w-2xl placeholder:text-faint animate-in fade-in zoom-in-95"
              style={{ color: INK }}
            />
          ) : (
            <h1
              className="text-large-title font-bold tracking-[-0.022em] cursor-pointer hover:opacity-80 transition-opacity"
              onClick={startEditing}
              style={{ color: INK }}
            >
              {activeRank.title}
            </h1>
          )}
          <button
            onClick={startEditing}
            className="absolute right-0 p-2 opacity-0 focus-visible:opacity-100 hover:opacity-100 transition-opacity touch-target"
            style={{ color: INK }}
          >
            <Edit2 size={16} />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
