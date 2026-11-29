import React, { useCallback } from "react";
import { useShallow } from "zustand/react/shallow";
import { AnimatePresence } from "motion/react";
import { Plus, Layers } from "lucide-react";
import type { TierRow as TierRowData } from "@/types";
import { useStore } from "@/store/useStore";
import { selectTiers } from "@/store/selectors";
import { TierRow } from "@/components/TierRow";
import {
  resolveBoardBackground,
  selectActiveBoard,
} from "@/utils/boardStyle";
import { getContrastColor } from "@/theme/palettes";
import { EmptyState } from "@/components/ui/EmptyState";
import { Button } from "@/components/ui/Button";
import {
  DEFAULT_TIER_COLORS,
  FALLBACK_TIER_COLOR,
  normalizeTierColor,
} from "@/constants/tierColors";
import { newTierRowId } from "@/utils/storeUtils";

/** Next unused single letter, so a new tier is named sensibly by default. */
function nextTierLabel(rows: TierRowData[]): string {
  const used = new Set(rows.map((r) => r.label.trim().toUpperCase()));
  for (let i = 0; i < 26; i++) {
    const letter = String.fromCharCode(65 + i);
    if (!used.has(letter)) return letter;
  }
  return "NEW";
}

export const TierListView = React.memo(function TierListView() {
  const board = useStore(useShallow(selectActiveBoard));
  const rows = useStore(selectTiers);
  const backgroundColor = useStore(
    (s) => s.ranks[s.activeRankId]?.backgroundColor ?? "transparent",
  );
  const isDark = useStore((s) => s.theme?.isDark);
  /* The add row sits on the board's own sheet, so it takes its colour from
     that sheet instead of from the app surface — which is what made it vanish
     against a dark custom background. */
  const sheetTextColor = React.useMemo(
    () => getContrastColor(resolveBoardBackground(backgroundColor, { isDark })),
    [backgroundColor, isDark],
  );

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

  const handleDeleteRow = useCallback((index: number) => {
    const { ranks, activeRankId, handleSetTiers } = useStore.getState();
    const rank = ranks[activeRankId];
    if (!rank || rank.type !== "tierlist") return;
    handleSetTiers(rank.tiers.filter((_, i) => i !== index));
  }, []);

  const handleAddRow = useCallback(() => {
    const { ranks, activeRankId, handleSetTiers } = useStore.getState();
    const rank = ranks[activeRankId];
    if (!rank || rank.type !== "tierlist") return;
    const used = new Set(rank.tiers.map((r) => r.color.toLowerCase()));
    const color =
      DEFAULT_TIER_COLORS.find((c) => !used.has(c)) ?? FALLBACK_TIER_COLOR;
    handleSetTiers([
      ...rank.tiers,
      {
        id: newTierRowId(),
        label: nextTierLabel(rank.tiers),
        color: normalizeTierColor(color),
        items: [],
      },
    ]);
  }, []);

  if (!board) return null;

  if (rows.length === 0) {
    return (
      <EmptyState
        icon={<Layers size={24} strokeWidth={1.8} />}
        title="No tiers yet"
        description="Add a tier to start sorting. Drag items in from the Library, or tap an item and then tap a tier."
        action={
          <Button
            onClick={handleAddRow}
            icon={<Plus size={17} strokeWidth={2.5} />}
          >
            Add Tier
          </Button>
        }
      />
    );
  }

  return (
    <div className="flex flex-col w-full">
      <div
        data-export-board=""
        className="border border-hairline overflow-hidden"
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
              onUpdate={handleUpdateRow}
              onMove={handleMoveRow}
              onDelete={handleDeleteRow}
            />
          ))}
        </AnimatePresence>
      </div>

      <button
        type="button"
        data-export-hide=""
        onClick={handleAddRow}
        style={{ "--tier-add-fg": sheetTextColor } as React.CSSProperties}
        className="tier-add mt-3 flex w-full items-center justify-center gap-2 h-10
                   rounded-chip border transition-colors duration-150"
      >
        <Plus size={17} strokeWidth={2.5} />
        <span className="text-subheadline font-medium">Add Tier</span>
      </button>
    </div>
  );
});
