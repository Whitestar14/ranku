import { get, set, del } from "idb-keyval";
import { StateStorage } from "zustand/middleware";
import type {
  AspectRatio,
  BoardCorners,
  CellData,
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

/** New projects follow the accent until the user picks a fixed swatch. */
export const defaultBoardBackground = () => "auto";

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

let pending: { name: string; value: string } | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;

/** Writes whatever is held. Called by the timer and before the page unloads. */
export const flushPersistedState = (): void => {
  if (timer !== null) {
    clearTimeout(timer);
    timer = null;
  }
  if (!pending) return;
  const { name, value } = pending;
  pending = null;
  void set(name, value).catch((err) => logError("Failed to persist state", err));
};

if (typeof window !== "undefined") {
  window.addEventListener("pagehide", flushPersistedState);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") flushPersistedState();
  });
}

/**
 * The store's IndexedDB storage. A value that is not a string was written by a
 * schema this build does not read, so it is reported as absent.
 */
export const idbStorage: StateStorage = {
  getItem: async (name: string): Promise<string | null> => {
    // A held write is newer than what is on disk, so it wins.
    if (pending?.name === name) return pending.value;
    const value = await get(name);
    return typeof value === "string" ? value : null;
  },
  setItem: (name: string, value: string): Promise<void> => {
    pending = { name, value };
    if (timer === null) timer = setTimeout(flushPersistedState, WRITE_DELAY);
    return Promise.resolve();
  },
  removeItem: async (name: string): Promise<void> => {
    pending = null;
    await del(name);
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
  backgroundColor: string = defaultBoardBackground(),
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
    backgroundColor,
    boardCorners: DEFAULT_BOARD_CORNERS,
    showTitle: true,
    showDate: true,
    showWatermark: true,
    createdAt: now,
    updatedAt: now,
  };

  if (type === "tierlist") {
    return {
      ...base,
      type: "tierlist",
      tiers: createDefaultTierRows(),
      rowHeight: DEFAULT_TIER_ROW_HEIGHT,
      spacing: DEFAULT_TIER_SPACING,
      justify: "left",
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
      tiers: source.tiers.map((row) => ({
        ...row,
        id: createId("tier"),
        items: [],
      })),
      createdAt: now,
      updatedAt: now,
    };
  }
  return {
    ...source,
    id: createId("rank"),
    title: nextUntitled(source.title),
    cells: blankCells(source.cells.length),
    createdAt: now,
    updatedAt: now,
  };
};

/** "My Ranking" -> "My Ranking 2"; never returns the source title itself. */
const nextUntitled = (title: string): string => {
  const match = /^(.*?)\s+(\d+)$/.exec(title.trim());
  if (match) return `${match[1]} ${Number(match[2]) + 1}`;
  return `${title.trim()} 2`;
};

/* ─── Reading a project back in ──────────────────────────────────────── */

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

const coerceTiers = (value: unknown): TierRow[] =>
  Array.isArray(value)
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
    backgroundColor:
      typeof rank.backgroundColor === "string" ? rank.backgroundColor : "auto",
    boardCorners,
    showTitle: rank.showTitle !== false,
    showDate: rank.showDate !== false,
    showWatermark: rank.showWatermark !== false,
    createdAt: intIn(rank.createdAt, 0, Number.MAX_SAFE_INTEGER, Date.now()),
    updatedAt: intIn(rank.updatedAt, 0, Number.MAX_SAFE_INTEGER, Date.now()),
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
