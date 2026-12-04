import React from "react";
import { motion, AnimatePresence } from "motion/react";
import { Edit2 } from "lucide-react";
import { resolveBoardStyle } from "@/core/board";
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
          className="relative mb-5 flex items-center justify-center overflow-hidden text-center"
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
              className="text-large-title placeholder:text-faint animate-in fade-in zoom-in-95 w-full max-w-2xl bg-transparent text-center font-bold tracking-[-0.022em] focus:outline-none"
              style={{ color: INK }}
            />
          ) : (
            <h1
              className="text-large-title cursor-pointer font-bold tracking-[-0.022em] transition-opacity hover:opacity-80"
              onClick={startEditing}
              style={{ color: INK }}
            >
              {activeRank.title}
            </h1>
          )}
          <button
            onClick={startEditing}
            className="touch-target absolute right-0 p-2 opacity-0 transition-opacity hover:opacity-100 focus-visible:opacity-100"
            style={{ color: INK }}
          >
            <Edit2 size={16} />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
