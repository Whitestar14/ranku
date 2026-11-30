import { get, set, del, keys } from "idb-keyval";
import type { PersistStorage } from "zustand/middleware";
import type {
  AspectRatio,
  BoardBackground,
  BoardCorners,
  CellData,
  Crop,
  GlobalState,
  GridConfig,
  ProjectType,
  Rank,
  TierRow,
} from "@/types";
import {
  DEFAULT_TIER_COLORS,
  normalizeTierColor,
} from "@/constants/tierColors";
import { createBlankCell, createId } from "@/utils/storeUtils";
import { DEFAULT_ASPECT } from "@/utils/ui";
import {
  DEFAULT_BOARD_CORNERS,
  DEFAULT_CELL_WIDTH,
  DEFAULT_LIST_ROW_HEIGHT,
  DEFAULT_TIER_ROW_HEIGHT,
  DEFAULT_TIER_SPACING,
  LIST_ROW_HEIGHT_MAX,
  LIST_ROW_HEIGHT_MIN,
  TIER_ROW_HEIGHT_MAX,
  TIER_ROW_HEIGHT_MIN,
  clampCellWidth,
  clampImageGap,
  clampImageRadius,
} from "@/utils/boardStyle";
import { logError } from "@/utils/log";

/**
 * The one schema this build reads and writes. A save from any other version is
 * refused rather than guessed at, so there is no upgrade path to maintain.
 */
export const SCHEMA_VERSION = 9;

export const ACCENT_BLUE_DARK = "#0a84ff";
export const ACCENT_BLUE_LIGHT = "#007aff";

export const systemAccentFor = (isDark: boolean) =>
  isDark ? ACCENT_BLUE_DARK : ACCENT_BLUE_LIGHT;

/** New projects follow the appearance until the user picks a fixed sheet. */
export const defaultBoardBackground = (): BoardBackground => ({ kind: "auto" });

const ASPECT_RATIOS: readonly AspectRatio[] = ["1:1", "3:4", "4:3", "16:9", "9:16"];

const asAspectRatio = (value: unknown): AspectRatio =>
  ASPECT_RATIOS.includes(value as AspectRatio)
    ? (value as AspectRatio)
    : DEFAULT_ASPECT;

const intIn = (value: unknown, min: number, max: number, fallback: number) =>
  typeof value === "number" && Number.isFinite(value)
    ? Math.min(max, Math.max(min, Math.round(value)))
    : fallback;

const clampListRowHeightIn = (value: unknown) =>
  intIn(value, LIST_ROW_HEIGHT_MIN, LIST_ROW_HEIGHT_MAX, DEFAULT_LIST_ROW_HEIGHT);

const clampTierRowHeightIn = (value: unknown) =>
  intIn(value, TIER_ROW_HEIGHT_MIN, TIER_ROW_HEIGHT_MAX, DEFAULT_TIER_ROW_HEIGHT);

/**
 * How long writes are held before hitting IndexedDB.
 */
const WRITE_DELAY = 250;

/** The store's own save. Objects, not JSON: serializing is left to the flush. */
export interface Workspace {
  ranks?: Record<string, unknown>;
  /** Ids of the projects held in their own keys. */
  rankIds?: string[];
  [key: string]: unknown;
}

interface Envelope {
  state: Workspace;
  version?: number;
}

let pending: { name: string; value: Envelope } | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;

/** One key per project, alongside a manifest under the store's own name. */
const RANK_KEY_PREFIX = "anime-ranker-state:rank:";
const rankKey = (id: string) => `${RANK_KEY_PREFIX}${id}`;

/**
 * A fingerprint of the project last written, so an untouched board is not
 * rewritten. A fingerprint rather than the serialization itself: holding every
 * board's JSON alongside the board doubled the memory a workspace costs.
 */
const writtenRanks = new Map<string, number>();

const fingerprint = (value: string): number => {
  let hash = 0x811c9dc5;
  for (let i = 0; i < value.length; i += 1) {
    hash = Math.imul(hash ^ value.charCodeAt(i), 0x01000193);
  }
  return hash >>> 0;
};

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
    const serialized = JSON.stringify(ranks[id]);
    const signature = fingerprint(serialized);
    if (writtenRanks.get(id) === signature) return;
    writtenRanks.set(id, signature);
    writes.push(set(rankKey(id), serialized));
  });

  [...writtenRanks.keys()].forEach((id) => {
    if (ids.includes(id)) return;
    writtenRanks.delete(id);
    writes.push(del(rankKey(id)));
  });

  const { ranks: _ranks, ...rest } = state;
  writes.push(
    set(
      name,
      JSON.stringify({
        version: value.version,
        state: { ...rest, rankIds: ids },
      }),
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
      const stored = await get(rankKey(id));
      if (typeof stored !== "string") return;
      writtenRanks.set(id, fingerprint(stored));
      try {
        ranks[id] = JSON.parse(stored);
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

/**
 * The store's IndexedDB storage. It is handed state objects rather than JSON,
 * because the save is written on a timer: serializing the whole workspace on
 * every store change charged a copy of every poster to each pointer move.
 */
export const idbStorage: PersistStorage<Workspace> = {
  getItem: async (name: string): Promise<Envelope | null> => {
    // A held write is newer than what is on disk, so it wins.
    if (pending?.name === name) return pending.value;
    const stored = await get(name);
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
    const projectKeys = (await keys()).filter(
      (key) => typeof key === "string" && key.startsWith(RANK_KEY_PREFIX),
    );
    writtenRanks.clear();
    await Promise.all([...projectKeys.map((key) => del(key)), del(name)]);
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

const DEFAULT_GRID: GridConfig = { rows: 3, cols: 3 };
const LIST_START_LENGTH = 5;

export const createBlankRank = (
  type: ProjectType = "ranking",
  /** Board sheet for the new project; follows the active appearance. */
  background: BoardBackground = defaultBoardBackground(),
): Rank => {
  const now = Date.now();
  const base = {
    id: createId("rank"),
    title:
      type === "tierlist"
        ? "My Tier List"
        : type === "list"
          ? "My List"
          : "My Ranking",
    aspectRatio: DEFAULT_ASPECT,
    background,
    boardCorners: DEFAULT_BOARD_CORNERS,
    showTitle: true,
    showDate: true,
    showWatermark: true,
    createdAt: now,
    updatedAt: now,
    lastOpenedAt: now,
  };

  if (type === "tierlist") {
    return {
      ...base,
      type: "tierlist",
      tiers: createDefaultTierRows(),
      rowHeight: DEFAULT_TIER_ROW_HEIGHT,
      spacing: DEFAULT_TIER_SPACING,
      justify: "left",
      showTileLabels: false,
      labelAlign: "center",
    };
  }

  if (type === "list") {
    return {
      ...base,
      type: "list",
      cells: blankCells(LIST_START_LENGTH),
      rowHeight: DEFAULT_LIST_ROW_HEIGHT,
      imagePadding: true,
      imageRadius: 0,
      imageGap: 0,
      borderless: false,
      showNumbers: true,
      showScores: true,
      showImages: true,
      showRowTitles: true,
    };
  }

  return {
    ...base,
    type: "ranking",
    grid: { ...DEFAULT_GRID },
    cells: blankCells(DEFAULT_GRID.rows * DEFAULT_GRID.cols),
    cellWidth: DEFAULT_CELL_WIDTH,
    imageRadius: 0,
    imageGap: 0,
    borderless: false,
    showNumbers: true,
    showTileLabels: false,
    labelAlign: "center",
  };
};

/**
 * A blank project wearing the current one's shape and appearance: same board
 * type, same grid, same tiers, same sizes — no artwork.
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

/** "My Ranking" -> "My Ranking 2"; never returns the source title itself. */
const nextUntitled = (title: string): string => {
  const match = /^(.*?)\s+(\d+)$/.exec(title.trim());
  if (match) return `${match[1]} ${Number(match[2]) + 1}`;
  return `${title.trim()} 2`;
};

/* ─── Reading a project back in ──────────────────────────────────────── */

/**
 * Reads the sheet as one value. Saves written before the background was a single
 * field (`backgroundColor` plus an optional `backgroundImage`) are read as the
 * combination they described, so the four kinds are the only thing downstream
 * ever sees.
 */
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
    x: intIn(crop.x, 0, 100, 50),
    y: intIn(crop.y, 0, 100, 50),
  };
};

const coerceCells = (value: unknown): CellData[] =>
  Array.isArray(value) ? value.map(coerceCell) : [];

const coerceCell = (value: unknown): CellData => {
  const cell = (value ?? {}) as Partial<CellData>;
  const crop = cell.crop;
  return {
    id: typeof cell.id === "string" ? cell.id : createId("cell"),
    imageSrc: typeof cell.imageSrc === "string" ? cell.imageSrc : null,
    ...(typeof cell.textLabel === "string" ? { textLabel: cell.textLabel } : {}),
    ...(typeof cell.rating === "number" ? { rating: cell.rating } : {}),
    ...(crop && Number.isFinite(crop.zoom)
      ? {
          crop: {
            zoom: crop.zoom,
            x: intIn(crop.x, 0, 100, 50),
            y: intIn(crop.y, 0, 100, 50),
          },
        }
      : {}),
    ...(cell.meta ? { meta: cell.meta } : {}),
  };
};

/**
 * A tier list always has at least one row: deleting the last one is refused, so
 * there is no empty shape to read back into. A stored list that somehow has
 * none gets the default rows rather than a sheet with nothing on it.
 */
const coerceTiers = (value: unknown): TierRow[] => {
  const rows = Array.isArray(value)
    ? value.map((candidate) => {
        const row = (candidate ?? {}) as Partial<TierRow>;
        return {
          id: typeof row.id === "string" ? row.id : createId("tier"),
          label: typeof row.label === "string" ? row.label : "?",
          color: normalizeTierColor(row.color),
          items: coerceCells(row.items),
        };
      })
    : [];
  return rows.length > 0 ? rows : createDefaultTierRows();
};

const coerceGrid = (value: unknown): GridConfig => {
  const grid = (value ?? {}) as Partial<GridConfig>;
  return {
    rows: intIn(grid.rows, 1, 50, DEFAULT_GRID.rows),
    cols: intIn(grid.cols, 1, 20, DEFAULT_GRID.cols),
  };
};

/**
 * Reads a project from a backup. The shape must already be this schema's: a
 * rank that is missing the fields its own `type` promises is refused outright,
 * because a half-read board is worse than a skipped one.
 */
export const coerceRank = (candidate: unknown): Rank | null => {
  if (!candidate || typeof candidate !== "object") return null;
  const rank = candidate as Record<string, unknown>;

  if (typeof rank.id !== "string" || typeof rank.title !== "string") return null;
  if (rank.type !== "ranking" && rank.type !== "list" && rank.type !== "tierlist")
    return null;
  if (rank.type === "tierlist" && !Array.isArray(rank.tiers)) return null;
  if (rank.type !== "tierlist" && !Array.isArray(rank.cells)) return null;
  /* A ranking board carries its own grid; without one it is some other
     schema's idea of a project. */
  if (rank.type === "ranking" && (!rank.grid || typeof rank.grid !== "object"))
    return null;

  const boardCorners: BoardCorners =
    rank.boardCorners === "rounded" ? "rounded" : DEFAULT_BOARD_CORNERS;
  const base = {
    id: rank.id,
    title: rank.title,
    aspectRatio: asAspectRatio(rank.aspectRatio),
    background: coerceBackground(rank),
    boardCorners,
    showTitle: rank.showTitle !== false,
    showDate: rank.showDate !== false,
    showWatermark: rank.showWatermark !== false,
    createdAt: intIn(rank.createdAt, 0, Number.MAX_SAFE_INTEGER, Date.now()),
    updatedAt: intIn(rank.updatedAt, 0, Number.MAX_SAFE_INTEGER, Date.now()),
    lastOpenedAt: intIn(
      rank.lastOpenedAt,
      0,
      Number.MAX_SAFE_INTEGER,
      intIn(rank.updatedAt, 0, Number.MAX_SAFE_INTEGER, Date.now()),
    ),
  };

  if (rank.type === "tierlist") {
    return {
      ...base,
      type: "tierlist",
      tiers: coerceTiers(rank.tiers),
      rowHeight: clampTierRowHeightIn(rank.rowHeight),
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
  const imageRadius = clampImageRadius(rank.imageRadius as number);
  const imageGap = clampImageGap(rank.imageGap as number);

  if (rank.type === "list") {
    return {
      ...base,
      type: "list",
      cells,
      rowHeight: clampListRowHeightIn(rank.rowHeight),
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

  const grid = coerceGrid(rank.grid);
  const total = grid.rows * grid.cols;
  while (cells.length < total) cells.push(createBlankCell());
  if (cells.length > total) cells.length = total;

  return {
    ...base,
    type: "ranking",
    grid,
    cells,
    cellWidth: clampCellWidth(rank.cellWidth as number),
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

export const exportStateToJson = (state: GlobalState) => {
  /* Backups carry durable state only. Exporting the live store wrote the
     selection, an armed placement and a pending dialog callback into the file
     (the last one as `null`), which made the backup larger and the restore
     noisier than it needed to be. */
  const snapshot: GlobalState = {
    version: SCHEMA_VERSION,
    activeRankId: state.activeRankId,
    theme: state.theme,
    ranks: state.ranks,
    inbox: state.inbox,
    preferences: state.preferences,
  };
  const dataStr = JSON.stringify(snapshot);
  const blob = new Blob([dataStr], { type: "application/json" });
  const url = URL.createObjectURL(blob);

  const exportFileDefaultName = `anime-ranker-backup-${new Date().toISOString().slice(0, 10)}.json`;

  const linkElement = document.createElement("a");
  linkElement.setAttribute("href", url);
  linkElement.setAttribute("download", exportFileDefaultName);
  document.body.appendChild(linkElement);
  linkElement.click();
  linkElement.remove();

  /* Revoking on the same tick can cancel the download in Safari, so the URL is
     released once the browser has had a chance to start reading it. */
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
};
