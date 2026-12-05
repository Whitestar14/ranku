import { createStore, get, set, del, keys } from "idb-keyval";
import type { PersistStorage } from "zustand/middleware";
import type {
  BoardBackground,
  BoardCorners,
  CellData,
  Crop,
  GlobalState,
  ProjectType,
  Rank,
  TierRow,
} from "@/types";
import { DEFAULT_TIER_COLORS, normalizeTierColor } from "@/utils/tierColors";
import { createBlankCell, createId } from "@/utils/storeUtils";
import {
  BASE_BOARD_APPEARANCE,
  BOARD_TYPE_DEFAULTS,
  DEFAULT_BOARD_CORNERS,
  DEFAULT_GRID,
  DEFAULT_TIER_SPACING,
  clampAspectRatio,
  clampCaptionScale,
  clampCellWidth,
  clampGridConfig,
  clampImageGap,
  clampImageRadius,
  clampInt,
  clampListRowHeight,
  clampTierRowHeight,
} from "@/core/board";
import { logError } from "@/utils/log";
import { encodeRanku, rankuFileName } from "@/utils/rankuFile";
import { saveBlob } from "@/utils/download";

export const SCHEMA_VERSION = 9;

export const ACCENT_BLUE_DARK = "#0a84ff";
export const ACCENT_BLUE_LIGHT = "#007aff";

export const systemAccentFor = (isDark: boolean) =>
  isDark ? ACCENT_BLUE_DARK : ACCENT_BLUE_LIGHT;

export const defaultBoardBackground = (): BoardBackground => ({ kind: "auto" });

/**
 * How long writes are held before hitting IndexedDB.
 */
const WRITE_DELAY = 250;

/** The store's own save. */
export interface Workspace {
  ranks?: Record<string, unknown>;
  rankIds?: string[];
  [key: string]: unknown;
}

interface Envelope {
  state: Workspace;
  version?: number;
}

let pending: { name: string; value: Envelope } | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;

const store = createStore("ranku-db", "keyval-store");

/** One key per project, alongside a manifest under the store's own name. */
const RANK_KEY_PREFIX = "ranku-state:rank:";
const rankKey = (id: string) => `${RANK_KEY_PREFIX}${id}`;

/** Identity of the last saved project; immer keeps untouched boards stable, so
 *  a reference check skips serializing. */
const writtenRanks = new Map<string, unknown>();

/**
 * Splits a workspace into per-project records. Only the projects whose
 * serialization changed are written, so editing one board does not rewrite
 * every other board's posters through IndexedDB.
 */
const writeState = async (name: string, value: Envelope): Promise<void> => {
  const state = value.state;
  const ranks = state.ranks ?? {};
  const ids = Object.keys(ranks);
  const writes: Promise<unknown>[] = [];

  ids.forEach((id) => {
    if (writtenRanks.get(id) === ranks[id]) return;
    writtenRanks.set(id, ranks[id]);
    writes.push(set(rankKey(id), JSON.stringify(ranks[id]), store));
  });

  [...writtenRanks.keys()].forEach((id) => {
    if (ids.includes(id)) return;
    writtenRanks.delete(id);
    writes.push(del(rankKey(id), store));
  });

  const { ranks: _ranks, ...rest } = state;
  writes.push(
    set(
      name,
      JSON.stringify({
        version: value.version,
        state: { ...rest, rankIds: ids },
      }),
      store,
    ),
  );
  await Promise.all(writes);
};

/** Reassembles the workspace a manifest points at. */
const readState = async (value: Envelope | null): Promise<Envelope | null> => {
  const state = value?.state;
  if (!value || !state) return null;

  /* A save made before projects had their own keys still holds them inline;
     it is handed back as it is and split on the next write. */
  if (state.ranks && !Array.isArray(state.rankIds)) return value;

  const ids = Array.isArray(state.rankIds) ? state.rankIds : [];
  const ranks: Record<string, unknown> = {};
  await Promise.all(
    ids.map(async (id) => {
      const stored = await get(rankKey(id), store);
      if (typeof stored !== "string") return;
      try {
        ranks[id] = JSON.parse(stored);
        writtenRanks.set(id, ranks[id]);
      } catch {
        /* One unreadable project must not lose the rest. */
      }
    }),
  );

  const { rankIds: _ids, ...rest } = state;
  return { version: value.version, state: { ...rest, ranks } };
};

/** Writes whatever is held. Called by the timer and before the page unloads. */
export const flushPersistedState = (): void => {
  if (timer !== null) {
    clearTimeout(timer);
    timer = null;
  }
  if (!pending) return;
  const { name, value } = pending;
  pending = null;
  void writeState(name, value).catch((err) =>
    logError("Failed to persist state", err),
  );
};

if (typeof window !== "undefined") {
  window.addEventListener("pagehide", flushPersistedState);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") flushPersistedState();
  });
}

/** IndexedDB storage, handed state objects rather than JSON (saves run on a timer). */
export const idbStorage: PersistStorage<Workspace> = {
  getItem: async (name: string): Promise<Envelope | null> => {
    // A held write is newer than what is on disk, so it wins.
    if (pending?.name === name) return pending.value;
    const stored = await get(name, store);
    /* A value that is not a string was written by a schema this build does not
       read, so it is reported as absent. */
    if (typeof stored !== "string") return null;
    let value: Envelope;
    try {
      value = JSON.parse(stored) as Envelope;
    } catch {
      return null;
    }
    return readState(value);
  },
  setItem: (name: string, value: Envelope): Promise<void> => {
    pending = { name, value };
    if (timer === null) timer = setTimeout(flushPersistedState, WRITE_DELAY);
    return Promise.resolve();
  },
  removeItem: async (name: string): Promise<void> => {
    pending = null;
    const projectKeys = (await keys(store)).filter(
      (key) => typeof key === "string" && key.startsWith(RANK_KEY_PREFIX),
    );
    writtenRanks.clear();
    await Promise.all([
      ...projectKeys.map((key) => del(key, store)),
      del(name, store),
    ]);
  },
};

/** The tiers a tier list opens with, painted from the shared palette. */
const DEFAULT_TIER_LABELS = ["S", "A", "B", "C", "D", "F"];

const createDefaultTierRows = (): TierRow[] =>
  DEFAULT_TIER_LABELS.map((label, i) => ({
    id: `tier-${label.toLowerCase()}`,
    label,
    color: DEFAULT_TIER_COLORS[i],
    items: [],
  }));

const blankCells = (count: number): CellData[] =>
  Array.from({ length: count }, createBlankCell);

const LIST_START_LENGTH = 5;

const DEFAULT_TITLES: Record<ProjectType, string> = {
  ranking: "My Ranking",
  list: "My List",
  tierlist: "My Tier List",
};

export const createBlankRank = (
  type: ProjectType = "ranking",
  /** Board sheet for the new project; follows the active appearance. */
  background: BoardBackground = defaultBoardBackground(),
): Rank => {
  const now = Date.now();
  const base = {
    ...BASE_BOARD_APPEARANCE,
    id: createId("rank"),
    title: DEFAULT_TITLES[type],
    background,
    createdAt: now,
    updatedAt: now,
    lastOpenedAt: now,
  };

  if (type === "tierlist") {
    return {
      ...base,
      ...BOARD_TYPE_DEFAULTS.tierlist,
      type: "tierlist",
      tiers: createDefaultTierRows(),
    };
  }

  if (type === "list") {
    return {
      ...base,
      ...BOARD_TYPE_DEFAULTS.list,
      type: "list",
      cells: blankCells(LIST_START_LENGTH),
    };
  }

  return {
    ...base,
    ...BOARD_TYPE_DEFAULTS.ranking,
    type: "ranking",
    grid: { ...DEFAULT_GRID },
    cells: blankCells(DEFAULT_GRID.rows * DEFAULT_GRID.cols),
  };
};

/**
 * creates a blank project with the same schema and appearance as the current one
 */
export const createRankLike = (source: Rank): Rank => {
  const now = Date.now();
  if (source.type === "tierlist") {
    return {
      ...source,
      id: createId("rank"),
      title: nextUntitled(source.title),
      background: withoutPicture(source.background),
      tiers: source.tiers.map((row) => ({
        ...row,
        id: createId("tier"),
        items: [],
      })),
      createdAt: now,
      updatedAt: now,
      lastOpenedAt: now,
    };
  }
  return {
    ...source,
    id: createId("rank"),
    title: nextUntitled(source.title),
    background: withoutPicture(source.background),
    cells: blankCells(source.cells.length),
    createdAt: now,
    updatedAt: now,
    lastOpenedAt: now,
  };
};

/** A copy keeps the sheet's colour but not the artwork it was showing. */
const withoutPicture = (background: BoardBackground): BoardBackground =>
  background.kind === "image" ? { kind: "auto" } : background;

/** increase the index of the next blank title. */
const nextUntitled = (title: string): string => {
  const match = /^(.*?)\s+(\d+)$/.exec(title.trim());
  if (match) return `${match[1]} ${Number(match[2]) + 1}`;
  return `${title.trim()} 2`;
};

/** Reads a project, including saves from before `background` was one field. */
const coerceBackground = (rank: Record<string, unknown>): BoardBackground => {
  const value = rank.background as
    | { kind?: unknown; color?: unknown; src?: unknown; crop?: unknown }
    | undefined;

  if (value && typeof value === "object") {
    if (value.kind === "transparent") return { kind: "transparent" };
    if (value.kind === "color" && typeof value.color === "string") {
      return { kind: "color", color: value.color };
    }
    if (value.kind === "image" && typeof value.src === "string" && value.src) {
      const crop = coerceCrop(value.crop);
      return { kind: "image", src: value.src, ...(crop ? { crop } : {}) };
    }
    if (value.kind === "auto") return { kind: "auto" };
  }

  const image =
    typeof rank.backgroundImage === "string" && rank.backgroundImage.length > 0
      ? rank.backgroundImage
      : null;
  if (image) {
    const crop = coerceCrop(rank.backgroundCrop);
    return { kind: "image", src: image, ...(crop ? { crop } : {}) };
  }

  const color =
    typeof rank.backgroundColor === "string" ? rank.backgroundColor : "auto";
  if (color === "auto") return { kind: "auto" };
  if (color === "transparent") return { kind: "transparent" };
  return { kind: "color", color };
};

/** A crop is only meaningful with all three numbers; anything else is absent. */
const coerceCrop = (value: unknown): Crop | undefined => {
  const crop = value as Partial<Crop> | undefined;
  if (!crop || !Number.isFinite(crop.zoom)) return undefined;
  return {
    zoom: crop.zoom as number,
    x: clampInt(crop.x, 0, 100, 50),
    y: clampInt(crop.y, 0, 100, 50),
  };
};

const coerceCells = (value: unknown): CellData[] =>
  Array.isArray(value) ? value.map(coerceCell) : [];

const coerceCell = (value: unknown): CellData => {
  const cell = (value ?? {}) as Partial<CellData>;
  const crop = coerceCrop(cell.crop);
  return {
    id: typeof cell.id === "string" ? cell.id : createId("cell"),
    imageSrc: typeof cell.imageSrc === "string" ? cell.imageSrc : null,
    ...(typeof cell.textLabel === "string"
      ? { textLabel: cell.textLabel }
      : {}),
    ...(typeof cell.rating === "number" ? { rating: cell.rating } : {}),
    ...(crop ? { crop } : {}),
    ...(cell.meta ? { meta: cell.meta } : {}),
  };
};

/** A tier list always has at least one row. */
const coerceTiers = (value: unknown): TierRow[] => {
  const rows = Array.isArray(value)
    ? value.map((candidate) => {
        const row = (candidate ?? {}) as Partial<TierRow>;
        return {
          id: typeof row.id === "string" ? row.id : createId("tier"),
          label: typeof row.label === "string" ? row.label : "?",
          color:
            typeof row.color === "string"
              ? normalizeTierColor(row.color)
              : "#885757",
          items: coerceCells(row.items),
        };
      })
    : [];
  return rows.length > 0 ? rows : createDefaultTierRows();
};

/**
 * Reads a project from a backup.
 */
export const coerceRank = (candidate: unknown): Rank | null => {
  if (!candidate || typeof candidate !== "object") return null;
  const rank = candidate as Record<string, unknown>;

  if (typeof rank.id !== "string" || typeof rank.title !== "string")
    return null;
  if (
    rank.type !== "ranking" &&
    rank.type !== "list" &&
    rank.type !== "tierlist"
  )
    return null;
  if (rank.type === "tierlist" && !Array.isArray(rank.tiers)) return null;
  if (rank.type !== "tierlist" && !Array.isArray(rank.cells)) return null;
  if (rank.type === "ranking" && (!rank.grid || typeof rank.grid !== "object"))
    return null;

  const boardCorners: BoardCorners =
    rank.boardCorners === "rounded" ? "rounded" : DEFAULT_BOARD_CORNERS;
  const now = Date.now();
  const updatedAt = clampInt(rank.updatedAt, 0, Number.MAX_SAFE_INTEGER, now);
  const base = {
    id: rank.id,
    title: rank.title,
    aspectRatio: clampAspectRatio(rank.aspectRatio),
    background: coerceBackground(rank),
    boardCorners,
    showTitle: rank.showTitle !== false,
    showDate: rank.showDate !== false,
    showWatermark: rank.showWatermark !== false,
    captionScale: clampCaptionScale(rank.captionScale),
    createdAt: clampInt(rank.createdAt, 0, Number.MAX_SAFE_INTEGER, now),
    updatedAt,
    lastOpenedAt: clampInt(
      rank.lastOpenedAt,
      0,
      Number.MAX_SAFE_INTEGER,
      updatedAt,
    ),
  };

  if (rank.type === "tierlist") {
    return {
      ...base,
      type: "tierlist",
      tiers: coerceTiers(rank.tiers),
      rowHeight: clampTierRowHeight(rank.rowHeight),
      spacing: rank.spacing === "spaced" ? "spaced" : DEFAULT_TIER_SPACING,
      justify:
        rank.justify === "center" || rank.justify === "right"
          ? rank.justify
          : "left",
      showTileLabels: rank.showTileLabels === true,
      labelAlign: rank.labelAlign === "left" ? "left" : "center",
    };
  }

  const cells = coerceCells(rank.cells);
  const imageRadius = clampImageRadius(rank.imageRadius);
  const imageGap = clampImageGap(rank.imageGap);

  if (rank.type === "list") {
    return {
      ...base,
      type: "list",
      cells,
      rowHeight: clampListRowHeight(rank.rowHeight),
      imagePadding: rank.imagePadding === true,
      imageRadius,
      imageGap,
      borderless: rank.borderless === true,
      showNumbers: rank.showNumbers !== false,
      showScores: rank.showScores !== false,
      showImages: rank.showImages !== false,
      showRowTitles: rank.showRowTitles !== false,
    };
  }

  const grid = clampGridConfig(rank.grid);
  const total = grid.rows * grid.cols;
  while (cells.length < total) cells.push(createBlankCell());
  if (cells.length > total) cells.length = total;

  return {
    ...base,
    type: "ranking",
    grid,
    cells,
    cellWidth: clampCellWidth(rank.cellWidth),
    imageRadius,
    imageGap,
    borderless: rank.borderless === true,
    showNumbers: rank.showNumbers !== false,
    showTileLabels: rank.showTileLabels === true,
    labelAlign: rank.labelAlign === "left" ? "left" : "center",
  };
};

export const createDefaultState = (): GlobalState => {
  const rank = createBlankRank("ranking");
  const colId = createId("col");
  return {
    version: SCHEMA_VERSION,
    activeRankId: rank.id,
    theme: {
      accentColor: ACCENT_BLUE_DARK,
      isDark: true,
    },
    ranks: {
      [rank.id]: rank,
    },
    inbox: {
      collections: [{ id: colId, name: "General", items: [] }],
      activeCollectionId: colId,
      lastTargetCollectionId: colId,
    },
    preferences: {
      skipDuplicateWarning: false,
      glassEffects: "auto",
      disableGrain: false,
      autoCloseDockOnDragDesktop: false,
      exportTrimmed: true,
      exportFormat: "png",
      exportQuality: 2,
    },
  };
};

/** Writes the workspace as one compressed `.ranku` file. */
export const exportStateToRanku = async (state: GlobalState): Promise<void> => {
  const snapshot: GlobalState = {
    version: SCHEMA_VERSION,
    activeRankId: state.activeRankId,
    theme: state.theme,
    ranks: state.ranks,
    inbox: state.inbox,
    preferences: state.preferences,
  };
  saveBlob(await encodeRanku(snapshot), rankuFileName());
};
