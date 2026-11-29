import { createSelector } from "reselect";
import { AppState } from "./useStore";
import type { CellData, TierRow } from "@/types";

// Basic selectors
export const selectActiveRankId = (state: AppState) => state.activeRankId;
export const selectRanks = (state: AppState) => state.ranks;
export const selectInbox = (state: AppState) => state.inbox;
export const selectTheme = (state: AppState) => state.theme;
export const selectPreferences = (state: AppState) => state.preferences;

// Memoized selectors
export const selectActiveRank = createSelector(
  [selectRanks, selectActiveRankId],
  (ranks, activeRankId) => ranks[activeRankId],
);

/** A grid's tiles or a list's rows. Empty for a tier list. */
export const selectCells = createSelector(
  [selectActiveRank],
  (activeRank): CellData[] =>
    activeRank && activeRank.type !== "tierlist" ? activeRank.cells : [],
);

/** A tier list's rows. Empty for a grid or a list. */
export const selectTiers = createSelector(
  [selectActiveRank],
  (activeRank): TierRow[] =>
    activeRank && activeRank.type === "tierlist" ? activeRank.tiers : [],
);

export const selectActiveCollectionId = createSelector(
  [selectInbox],
  (inbox) => inbox.activeCollectionId,
);

export const selectCollections = createSelector(
  [selectInbox],
  (inbox) => inbox.collections,
);

export const selectActiveCollection = createSelector(
  [selectCollections, selectActiveCollectionId],
  (collections, activeCollectionId) =>
    collections.find((c) => c.id === activeCollectionId),
);

export const selectTierRowById = (rowId: string) =>
  createSelector([selectTiers], (rows) => rows.find((r) => r.id === rowId));

export const selectTierItem = (rowId: string, index: number) =>
  createSelector(
    [selectTierRowById(rowId)],
    (row) => row?.items[index],
  );
