import { StateCreator } from "zustand";
import { AppState } from "../useStore";
import type {
  CellData,
  Crop,
  GridBoard,
  GridConfig,
  ImageMeta,
  ListBoard,
  ProjectType,
  Rank,
  TierBoard,
  TierRow,
  VisualToggleKey,
} from "@/types";
import {
  createBlankCell,
  ensureCells,
  exclusiveProjectImages,
  newTierRowId,
  resizeCells,
  resolveActiveRankId,
  trackImage,
} from "@/utils/storeUtils";
import { createBlankRank, createRankLike } from "@/utils/storage";
import { localMeta } from "@/utils/imageMeta";
import { DEFAULT_TIER_COLORS } from "@/utils/tierColors";
import { PATCHABLE_FIELDS } from "@/core/board/boardFields";
import { useBoardInteractionState } from "@/state/interactionState";

/** A patch any board may receive; each board applies the fields it owns. */
export type BoardPatch = Partial<Omit<GridBoard, "id" | "type">> &
  Partial<Omit<ListBoard, "id" | "type">> &
  Partial<Omit<TierBoard, "id" | "type">>;

export interface RankSlice {
  updateActiveRank: (updates: BoardPatch) => void;
  updateRankById: (id: string, updates: BoardPatch) => void;
  /** Grid shape. Ranking boards only; a list's length is its row count. */
  handleGridChange: (grid: GridConfig) => void;
  /** Adds or removes rows at the end of a ranked List. */
  handleListLength: (length: number) => void;
  /** Inserts one blank row directly after `index` in a ranked List. */
  handleInsertCellBelow: (index: number) => void;
  /** Removes the row at `index` in a ranked List (no-op on the last row). */
  handleRemoveCell: (index: number) => void;
  /** Inserts one blank tier directly after `index` in a tier list. */
  handleInsertTierBelow: (index: number) => void;

  handleVisualToggle: (key: VisualToggleKey) => void;
  handleCellUpload: (index: number, dataUrl: string) => void;
  handleUpdateCell: (index: number, data: Partial<CellData>) => void;
  handleCellClear: (index: number) => void;
  handleSwapCells: (fromIndex: number, toIndex: number) => void;
  handleReorderCells: (fromIndex: number, toIndex: number) => void;
  handleRecallFromBoard: (imageSrc: string) => void;
  handleUpdateTierItem: (
    rowId: string,
    itemId: string,
    data: Partial<CellData>,
  ) => void;
  handleSetTiers: (rows: TierRow[]) => void;
  handleReorderTiers: (fromIndex: number, toIndex: number) => void;
  handleTierItemRemove: (rowId: string, itemId: string) => void;

  handleNewRank: (type: ProjectType) => void;
  /** Blank project inheriting the active project's schema. Returns its id. */
  handleNewRankLikeCurrent: () => string | undefined;
  handleDeleteRank: (id: string) => void;
  /** Deletes several projects at once, optionally dropping their Library art. */
  handleDeleteRanks: (ids: string[], purgeLibrary?: boolean) => void;
  setActiveRankId: (id: string) => void;
}

const MAX_RANK_HISTORY = 30;

const rememberRank = (state: AppState, id: string) => {
  if (!id || !state.ranks[id]) return;
  state.rankHistory = (state.rankHistory ?? []).filter(
    (rankId) => rankId !== id,
  );
  state.rankHistory.push(id);
  if (state.rankHistory.length > MAX_RANK_HISTORY) state.rankHistory.shift();
};

export const createRankSlice: StateCreator<
  AppState,
  [["zustand/immer", never]],
  [],
  RankSlice
> = (set, get) => ({
  updateActiveRank: (updates) =>
    set((state) => {
      applyBoardPatch(state.ranks[state.activeRankId], updates);
    }),
  updateRankById: (id, updates) =>
    set((state) => {
      applyBoardPatch(state.ranks[id], updates);
    }),
  handleGridChange: (next) =>
    set((state) => {
      const current = state.ranks[state.activeRankId];
      if (!current || current.type !== "ranking") return;

      const total = next.rows * next.cols;
      if (total !== current.cells.length) {
        current.cells = resizeCells(
          current.cells,
          current.grid.cols,
          next.rows,
          next.cols,
        );
      }
      current.grid = next;
      current.updatedAt = Date.now();
    }),
  handleListLength: (length) =>
    set((state) => {
      const current = state.ranks[state.activeRankId];
      if (!current || current.type !== "list") return;

      if (length > current.cells.length) {
        ensureCells(current.cells, length - 1);
      } else if (length < current.cells.length) {
        current.cells = current.cells.slice(0, length);
      }
      current.updatedAt = Date.now();
    }),

  handleInsertCellBelow: (index) =>
    set((state) => {
      const current = state.ranks[state.activeRankId];
      if (!current || current.type !== "list") return;
      const at = Math.min(current.cells.length, Math.max(0, index + 1));
      current.cells.splice(at, 0, createBlankCell());
      current.updatedAt = Date.now();
    }),
  handleRemoveCell: (index) =>
    set((state) => {
      const current = state.ranks[state.activeRankId];
      if (!current || current.type !== "list") return;
      if (current.cells.length <= 1) return;
      if (index < 0 || index >= current.cells.length) return;
      current.cells.splice(index, 1);
      current.updatedAt = Date.now();
    }),
  handleInsertTierBelow: (index) =>
    set((state) => {
      const current = state.ranks[state.activeRankId];
      if (!current || current.type !== "tierlist") return;
      const at = Math.min(current.tiers.length, Math.max(0, index + 1));
      current.tiers.splice(at, 0, {
        id: newTierRowId(),
        label: "New",
        color: DEFAULT_TIER_COLORS[at % DEFAULT_TIER_COLORS.length],
        items: [],
      });
      current.updatedAt = Date.now();
    }),

  handleVisualToggle: (key) =>
    set((state) => {
      const current = state.ranks[state.activeRankId];
      if (!current) return;

      switch (key) {
        case "showTitle":
        case "showDate":
        case "showWatermark":
          current[key] = !current[key];
          break;
        case "showNumbers":
          if (current.type === "tierlist") return;
          current.showNumbers = !current.showNumbers;
          break;
        case "borderless":
          if (current.type === "tierlist") return;
          current.borderless = !current.borderless;
          break;
        case "showScores":
        case "showImages":
        case "showRowTitles":
          if (current.type !== "list") return;
          current[key] = !current[key];
          break;
        case "showTileLabels":
          if (current.type === "list") return;
          current.showTileLabels = !current.showTileLabels;
          break;
      }
      current.updatedAt = Date.now();
    }),
  handleCellUpload: (index, dataUrl) => {
    /* Built outside the producer so the library item and the cell do not share
       an immer draft. */
    const meta = localMeta();
    set((state) => {
      const current = state.ranks[state.activeRankId];
      if (!current || current.type === "tierlist" || !current.cells[index]) {
        return;
      }
      const cell = current.cells[index];
      cell.imageSrc = dataUrl;
      cell.meta = meta;
      /* A new artwork brings its own framing; the old crop belongs to the
         picture that just left. */
      delete cell.crop;
      trackImage(state.inbox, dataUrl, meta);
      current.updatedAt = Date.now();
    });
  },
  handleUpdateCell: (index, data) =>
    set((state) => {
      const current = state.ranks[state.activeRankId];
      if (!current || current.type === "tierlist") return;
      const cell = current.cells[index];
      if (!cell) return;

      Object.assign(cell, data);
      if (typeof data.imageSrc === "string" && data.imageSrc) {
        /* A patch that swaps the artwork without describing it invalidates
           whatever the previous image claimed to be — its metadata and its
           framing both. */
        if (!("crop" in data)) delete cell.crop;
        const meta = "meta" in data ? data.meta : undefined;
        setCellMeta(cell, meta);
        trackImage(state.inbox, data.imageSrc, meta);
      }
      current.updatedAt = Date.now();
    }),
  handleCellClear: (index) =>
    set((state) => {
      const current = state.ranks[state.activeRankId];
      if (!current || current.type === "tierlist") return;
      const cell = current.cells[index];
      if (!cell) return;

      cell.imageSrc = null;
      cell.textLabel = undefined;
      cell.rating = undefined;
      delete cell.meta;
      delete cell.crop;
      current.updatedAt = Date.now();
    }),
  handleSwapCells: (fromIndex, toIndex) =>
    set((state) => {
      const current = state.ranks[state.activeRankId];
      if (!current || current.type === "tierlist") return;
      const from = current.cells[fromIndex];
      const to = current.cells[toIndex];
      if (!from || !to) return;

      /* The whole payload moves, framing included: an artwork must not leave
         its crop behind on the position it came from. Plain copies, so the two
         positions never swap live drafts. */
      const moved = snapshotCell(from);
      const replaced = snapshotCell(to);
      applyCellSnapshot(from, replaced);
      applyCellSnapshot(to, moved);

      current.updatedAt = Date.now();
    }),
  handleRecallFromBoard: (imageSrc) =>
    set((state) => {
      const current = state.ranks[state.activeRankId];
      if (!current || !imageSrc) return;

      let cleared = false;
      let recalledMeta: ImageMeta | undefined;
      const recall = (item: CellData) => {
        recalledMeta ??= item.meta ? { ...item.meta } : undefined;
        item.imageSrc = null;
        item.textLabel = undefined;
        item.rating = undefined;
        delete item.crop;
        delete item.meta;
        cleared = true;
      };

      if (current.type === "tierlist") {
        current.tiers.forEach((row) => {
          /* Taken out before it is emptied, or the filter would no longer
             recognise it. */
          const matches = row.items.filter((i) => i.imageSrc === imageSrc);
          if (matches.length === 0) return;
          row.items = row.items.filter((i) => i.imageSrc !== imageSrc);
          matches.forEach(recall);
        });
      } else {
        current.cells.forEach((cell) => {
          if (cell.imageSrc === imageSrc) recall(cell);
        });
      }

      if (!cleared) return;

      trackImage(state.inbox, imageSrc, recalledMeta);

      current.updatedAt = Date.now();
    }),
  handleReorderCells: (fromIndex, toIndex) =>
    set((state) => {
      const current = state.ranks[state.activeRankId];
      if (!current || current.type === "tierlist") return;
      if (fromIndex === toIndex) return;
      if (!current.cells[fromIndex] || !current.cells[toIndex]) return;

      const [movedItem] = current.cells.splice(fromIndex, 1);
      current.cells.splice(toIndex, 0, movedItem);
      current.updatedAt = Date.now();
    }),
  handleUpdateTierItem: (rowId, itemId, data) =>
    set((state) => {
      const current = state.ranks[state.activeRankId];
      if (!current || current.type !== "tierlist") return;

      const row = current.tiers.find((r) => r.id === rowId);
      const item = row?.items.find((i) => i.id === itemId);
      if (!item) return;

      Object.assign(item, data);
      if (typeof data.imageSrc === "string" && data.imageSrc) {
        if (!("crop" in data)) delete item.crop;
        const meta = "meta" in data ? data.meta : undefined;
        setCellMeta(item, meta);
        trackImage(state.inbox, data.imageSrc, meta);
      }
      current.updatedAt = Date.now();
    }),
  handleSetTiers: (rows) =>
    set((state) => {
      const current = state.ranks[state.activeRankId];
      if (!current || current.type !== "tierlist") return;

      current.tiers = rows.map(ensureTierRowId);
      current.updatedAt = Date.now();
    }),
  handleReorderTiers: (fromIndex, toIndex) =>
    set((state) => {
      const current = state.ranks[state.activeRankId];
      if (!current || current.type !== "tierlist") return;
      const rows = current.tiers;
      if (
        fromIndex === toIndex ||
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= rows.length ||
        toIndex >= rows.length
      ) {
        return;
      }
      const [moved] = rows.splice(fromIndex, 1);
      rows.splice(toIndex, 0, moved);
      current.updatedAt = Date.now();
    }),
  handleTierItemRemove: (rowId, itemId) =>
    set((state) => {
      const current = state.ranks[state.activeRankId];
      if (!current || current.type !== "tierlist") return;

      const row = current.tiers.find((r) => r.id === rowId);
      if (!row) return;
      row.items = row.items.filter((i) => i.id !== itemId);
      current.updatedAt = Date.now();
    }),

  handleNewRank: (type) => {
    set((state) => {
      /* A new project is created *into* the current appearance, so a board made
         in light mode does not open as a black rectangle. */
      const newRank = createBlankRank(type);
      rememberRank(state, state.activeRankId);
      state.activeRankId = newRank.id;
      state.ranks[newRank.id] = newRank;
    });
    useBoardInteractionState.getState().setInteractionState(null);
  },
  handleNewRankLikeCurrent: () => {
    const source = get().ranks[get().activeRankId];
    if (!source) return undefined;
    const newRank = createRankLike(source);
    set((state) => {
      rememberRank(state, state.activeRankId);
      state.activeRankId = newRank.id;
      state.ranks[newRank.id] = newRank;
    });
    useBoardInteractionState.getState().setInteractionState(null);
    return newRank.id;
  },

  handleDeleteRank: (id) => get().handleDeleteRanks([id]),

  handleDeleteRanks: (ids, purgeLibrary = false) =>
    set((state) => {
      const doomed = new Set(ids.filter((id) => state.ranks[id]));
      if (doomed.size === 0) return;

      if (purgeLibrary) {
        const purgeable = new Set(
          exclusiveProjectImages(state.ranks, [...doomed]),
        );
        state.inbox.collections.forEach((collection) => {
          collection.items = collection.items.filter(
            (item) => !purgeable.has(item.imageSrc),
          );
        });
      }

      doomed.forEach((id) => {
        delete state.ranks[id];
      });
      state.rankHistory = (state.rankHistory ?? []).filter(
        (rankId) => !doomed.has(rankId),
      );

      if (Object.keys(state.ranks).length === 0) {
        const newRank = createBlankRank("ranking");
        state.activeRankId = newRank.id;
        state.ranks[newRank.id] = newRank;
        state.rankHistory = [];
      } else if (doomed.has(state.activeRankId)) {
        const previous = state.rankHistory[state.rankHistory.length - 1];
        state.activeRankId = previous ?? resolveActiveRankId(state.ranks, "");
      }
    }),
  setActiveRankId: (id) => {
    const prev = get().activeRankId;
    set((state) => {
      if (id === state.activeRankId || !state.ranks[id]) return;
      rememberRank(state, state.activeRankId);
      state.ranks[id].lastOpenedAt = Date.now();
      state.activeRankId = id;
    });
    if (get().activeRankId !== prev) {
      useBoardInteractionState.getState().setInteractionState(null);
    }
  },
});

/** Assigns or removes metadata without leaving an `undefined` key behind. */
const setCellMeta = (cell: CellData, meta: ImageMeta | undefined) => {
  if (meta) cell.meta = meta;
  else delete cell.meta;
};

/** Everything that belongs to the artwork rather than to its position. */
interface CellSnapshot {
  imageSrc: string | null;
  textLabel?: string;
  rating?: number;
  meta?: ImageMeta;
  crop?: Crop;
}

const snapshotCell = (cell: CellData): CellSnapshot => ({
  imageSrc: cell.imageSrc,
  textLabel: cell.textLabel,
  rating: cell.rating,
  meta: cell.meta ? { ...cell.meta } : undefined,
  crop: cell.crop ? { ...cell.crop } : undefined,
});

const applyCellSnapshot = (cell: CellData, snap: CellSnapshot) => {
  cell.imageSrc = snap.imageSrc;
  cell.textLabel = snap.textLabel;
  cell.rating = snap.rating;
  if (snap.crop) cell.crop = snap.crop;
  else delete cell.crop;
  setCellMeta(cell, snap.meta);
};

/** Copies only fields owned by `rank.type`, ignoring undefined or foreign keys. */
const applyBoardPatch = (rank: Rank | undefined, updates: BoardPatch) => {
  if (!rank) return;
  const allowed = PATCHABLE_FIELDS[rank.type];
  const target = rank as unknown as Record<string, unknown>;
  let changed = false;
  for (const [key, value] of Object.entries(updates)) {
    if (value !== undefined && allowed.has(key)) {
      target[key] = value;
      changed = true;
    }
  }
  if (changed) rank.updatedAt = Date.now();
};

/** Gives a row an id only if it arrived without one, so ids survive a save. */
const ensureTierRowId = (row: TierRow): TierRow =>
  row.id?.trim() ? row : { ...row, id: newTierRowId() };
