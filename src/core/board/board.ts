import type {
  AspectRatio,
  BoardAppearance,
  BoardCorners,
  GridBoard,
  GridConfig,
  LabelAlign,
  ListBoard,
  ProjectType,
  Rank,
  TierBoard,
  TierJustify,
  TierSpacing,
} from "@/types";

export type { BoardCorners };

const HAIRLINE = "var(--board-hairline)";

export const ASPECT_RATIOS: readonly AspectRatio[] = [
  "1:1",
  "3:4",
  "4:3",
  "16:9",
  "9:16",
];
export const DEFAULT_ASPECT_RATIO: AspectRatio = "3:4";

/** Card tiles are individually rounded; this is the default when none is set. */
export const DEFAULT_CARD_RADIUS = 16;
/** The width a grid tile opens at, and the narrowest it may be made. */
export const DEFAULT_CELL_WIDTH = 120;
export const CELL_WIDTH_MIN = 120;
export const CELL_WIDTH_MAX = 320;
/** How tall one row stands, in a tier list's rail or a ranked list's band. */
export const DEFAULT_TIER_ROW_HEIGHT = 120;
export const TIER_ROW_HEIGHT_MIN = 100;
export const TIER_ROW_HEIGHT_MAX = 220;
export const LIST_ROW_HEIGHT_MIN = 48;
export const LIST_ROW_HEIGHT_MAX = 160;
export const DEFAULT_LIST_ROW_HEIGHT = 48;
/** How much room a List row gives its artwork by default, in px. */
export const LIST_IMAGE_PADDING = 8;
/** The corner an artwork may be given, and the gutter it may be given. */
export const IMAGE_RADIUS_MAX = 32;
export const IMAGE_GAP_MAX = 32;
/** Title captions scale against their artwork box; this is the range offered. */
export const CAPTION_SCALE_MIN = 0.85;
export const CAPTION_SCALE_MAX = 2;
export const DEFAULT_CAPTION_SCALE = 1.25;

export const DEFAULT_GRID: GridConfig = { rows: 3, cols: 3 };
export const GRID_ROWS_MAX = 50;
export const GRID_COLS_MAX = 20;

export type { TierSpacing };
export const TIER_SPACING: Record<TierSpacing, number> = {
  spaced: 8,
  tight: 0,
};
export const DEFAULT_TIER_SPACING: TierSpacing = "tight";

export const tierGapFor = (spacing: TierSpacing) => TIER_SPACING[spacing];

/** Board's border radius default config. */
export const DEFAULT_BOARD_CORNERS: BoardCorners = "square";

/** Shared base appearance defaults for newly created boards. */
export const BASE_BOARD_APPEARANCE: Omit<BoardAppearance, "background"> = {
  aspectRatio: DEFAULT_ASPECT_RATIO,
  boardCorners: DEFAULT_BOARD_CORNERS,
  showTitle: true,
  showDate: true,
  showWatermark: true,
  captionScale: DEFAULT_CAPTION_SCALE,
};

/** Default config values per board type (excluding entity ids/items/timestamps). */
export const BOARD_TYPE_DEFAULTS = {
  ranking: {
    grid: DEFAULT_GRID,
    cellWidth: DEFAULT_CELL_WIDTH,
    imageRadius: 0,
    imageGap: 0,
    borderless: false,
    showNumbers: true,
    showTileLabels: false,
    labelAlign: "center" as LabelAlign,
  },
  list: {
    aspectRatio: "16:9" as AspectRatio,
    rowHeight: DEFAULT_LIST_ROW_HEIGHT,
    imagePadding: false,
    imageRadius: 0,
    imageGap: 0,
    borderless: false,
    showNumbers: true,
    showScores: true,
    showImages: true,
    showRowTitles: true,
  },
  tierlist: {
    rowHeight: DEFAULT_TIER_ROW_HEIGHT,
    spacing: DEFAULT_TIER_SPACING,
    justify: "left" as TierJustify,
    showTileLabels: false,
    labelAlign: "center" as LabelAlign,
  },
} as const satisfies {
  ranking: Omit<
    GridBoard,
    | keyof BoardAppearance
    | "id"
    | "title"
    | "type"
    | "cells"
    | "createdAt"
    | "updatedAt"
    | "lastOpenedAt"
  >;
  list: Partial<BoardAppearance> &
    Omit<
      ListBoard,
      | keyof BoardAppearance
      | "id"
      | "title"
      | "type"
      | "cells"
      | "createdAt"
      | "updatedAt"
      | "lastOpenedAt"
    >;
  tierlist: Omit<
    TierBoard,
    | keyof BoardAppearance
    | "id"
    | "title"
    | "type"
    | "tiers"
    | "createdAt"
    | "updatedAt"
    | "lastOpenedAt"
  >;
};

/** Board radius: the project's radius, except a List table, which keeps the
 *  board's own. */
export const boardRadiusFor = (
  corners: BoardCorners,
  itemRadius: number,
  followsItems = true,
): number => {
  if (corners === "square") return 0;
  if (!followsItems) return DEFAULT_CARD_RADIUS;
  return itemRadius > 0 ? itemRadius : DEFAULT_CARD_RADIUS;
};

/** Gutter a board seeds when the Card style is first chosen. */
export const DEFAULT_CARD_GAP = 8;

export const clampInt = (
  value: unknown,
  min: number,
  max: number,
  fallback: number,
) =>
  typeof value === "number" && Number.isFinite(value)
    ? Math.min(max, Math.max(min, Math.round(value)))
    : fallback;

export const clampAspectRatio = (value: unknown): AspectRatio =>
  ASPECT_RATIOS.includes(value as AspectRatio)
    ? (value as AspectRatio)
    : DEFAULT_ASPECT_RATIO;

export const clampGridConfig = (value: unknown): GridConfig => {
  const grid = (value ?? {}) as Partial<GridConfig>;
  return {
    rows: clampInt(grid.rows, 1, GRID_ROWS_MAX, DEFAULT_GRID.rows),
    cols: clampInt(grid.cols, 1, GRID_COLS_MAX, DEFAULT_GRID.cols),
  };
};

export const clampImageRadius = (radius?: unknown): number =>
  clampInt(radius, 0, IMAGE_RADIUS_MAX, 0);

export const clampImageGap = (gap?: unknown): number =>
  clampInt(gap, 0, IMAGE_GAP_MAX, 0);

export const clampCaptionScale = (scale?: unknown): number => {
  if (typeof scale !== "number" || !Number.isFinite(scale)) {
    return DEFAULT_CAPTION_SCALE;
  }
  return Math.min(
    CAPTION_SCALE_MAX,
    Math.max(CAPTION_SCALE_MIN, Math.round(scale * 100) / 100),
  );
};

export const clampCellWidth = (width?: unknown): number =>
  clampInt(width, CELL_WIDTH_MIN, CELL_WIDTH_MAX, DEFAULT_CELL_WIDTH);

export const clampTierRowHeight = (height?: unknown): number =>
  clampInt(
    height,
    TIER_ROW_HEIGHT_MIN,
    TIER_ROW_HEIGHT_MAX,
    DEFAULT_TIER_ROW_HEIGHT,
  );

export const clampListRowHeight = (height?: unknown): number =>
  clampInt(
    height,
    LIST_ROW_HEIGHT_MIN,
    LIST_ROW_HEIGHT_MAX,
    DEFAULT_LIST_ROW_HEIGHT,
  );

/** The resolved board surface consumed by views and settings controls. */
export interface Board extends Omit<BoardAppearance, "background"> {
  readonly rank: Rank;
  readonly type: ProjectType;

  isCard: boolean;
  /** True when positions meet edge to edge, forming one collage. */
  isSeamless: boolean;
  /** Corner radius of an artwork, in px. */
  imageRadius: number;
  /** Gutter between positions, in px. */
  gap: number;
  /** Gutter between List rows, in px. */
  rowGap: number;
  borderless: boolean;
  showNumbers: boolean;
  /** Whether a List row prints its own name. */
  showRowTitles: boolean;
  /** Whether a grid or tier poster prints its caption over the artwork. */
  showTileLabels: boolean;
  labelAlign: LabelAlign;
  /** Whether a ranked List draws its score column. */
  showScores: boolean;
  /** Whether a ranked List draws its artwork. */
  showImages: boolean;
  /** Horizontal placement of tier rail contents. */
  justify: TierJustify;
  /** Tile edge length for a grid board, in px. */
  cellWidth: number;
  /** Row band: a tier rail's height, or a List row's height, in px. */
  rowHeight: number;
  /** The resolved tier spacing preset. */
  spacing: TierSpacing;
  /** The gutter a spacing preset resolves to, in px. */
  spacingGap: number;
  /** Outer radius of the board surface, in px. */
  boardRadius: number;
  /** Inset around a List row's artwork, in px. 0 means flush. */
  imageInset: number;

  /** The hairline a grid position draws against its neighbours, if any. */
  tileShadow: (
    index: number,
    cols: number,
    count: number,
  ) => string | undefined;
  /** Whether a List row draws a rule along its top edge. */
  rowSeparator: (index: number) => boolean;
}

export type BoardStyle = Board;

export const SHEET_WIDTH: Record<ProjectType, string> = {
  ranking: "w-fit max-w-full",
  list: "w-full max-w-3xl",
  tierlist: "w-full max-w-6xl",
};

export const selectActiveBoard = (state: {
  activeRankId: string;
  ranks: Record<string, Rank>;
}): Board | null => {
  const rank = state.ranks[state.activeRankId];
  return rank ? resolveBoardStyle(rank) : null;
};

const styleCache = new WeakMap<Rank, Board>();

export const resolveBoardStyle = (rank: Rank): Board => {
  const cached = styleCache.get(rank);
  if (cached) return cached;
  const board = buildBoard(rank);
  styleCache.set(rank, board);
  return board;
};

/** The shadow between grid tiles, drawn only by a borderless collage. */
const tileShadowFor = (
  borderless: boolean,
  gap: number,
  index: number,
  cols: number,
  count: number,
): string | undefined => {
  if (borderless) return undefined;
  if (gap > 0) return `0 0 0 0.5px ${HAIRLINE}`;
  return [
    `0 -0.5px 0 0 ${HAIRLINE}`,
    `-0.5px 0 0 0 ${HAIRLINE}`,
    index % cols === cols - 1 ? `0.5px 0 0 0 ${HAIRLINE}` : null,
    index + cols >= count ? `0 0.5px 0 0 ${HAIRLINE}` : null,
  ]
    .filter(Boolean)
    .join(", ");
};

const NEUTRAL_VIEW_FIELDS = {
  isCard: false,
  isSeamless: true,
  gap: 0,
  rowGap: 0,
  borderless: false,
  showNumbers: false,
  showScores: false,
  showImages: true,
  showRowTitles: false,
  showTileLabels: false,
  labelAlign: "center" as LabelAlign,
  justify: "left" as TierJustify,
  cellWidth: DEFAULT_CELL_WIDTH,
  rowHeight: DEFAULT_TIER_ROW_HEIGHT,
  spacing: DEFAULT_TIER_SPACING,
  spacingGap: 0,
  imageInset: 0,
};

/** Builds a single flattened shape for the views to read from. */
const buildBoard = (rank: Rank): Board => {
  const imageRadius =
    rank.type === "tierlist" ? 0 : clampImageRadius(rank.imageRadius);
  const base = {
    ...NEUTRAL_VIEW_FIELDS,
    rank,
    type: rank.type,
    aspectRatio: rank.aspectRatio,
    showTitle: rank.showTitle,
    showDate: rank.showDate,
    showWatermark: rank.showWatermark,
    boardCorners: rank.boardCorners,
    boardRadius: boardRadiusFor(
      rank.boardCorners,
      imageRadius,
      rank.type !== "list",
    ),
    imageRadius,
    captionScale: clampCaptionScale(rank.captionScale),
  };

  if (rank.type === "tierlist") {
    return {
      ...base,
      showTileLabels: rank.showTileLabels,
      labelAlign: rank.labelAlign,
      justify: rank.justify,
      rowHeight: clampTierRowHeight(rank.rowHeight),
      spacing: rank.spacing,
      spacingGap: tierGapFor(rank.spacing),
      tileShadow: () => undefined,
      rowSeparator: (index) => index > 0,
    };
  }

  const gap = clampImageGap(rank.imageGap);
  const isCard = imageRadius > 0 || gap > 0;
  const rowGap = rank.type === "list" ? gap : 0;

  return {
    ...base,
    isCard,
    isSeamless: !isCard,
    gap,
    rowGap,
    borderless: rank.borderless,
    showNumbers: rank.showNumbers,
    ...(rank.type === "list"
      ? {
          showScores: rank.showScores,
          showImages: rank.showImages,
          showRowTitles: rank.showRowTitles,
          rowHeight: clampListRowHeight(rank.rowHeight),
          imageInset: rank.imagePadding ? LIST_IMAGE_PADDING : 0,
        }
      : {
          showTileLabels: rank.showTileLabels,
          labelAlign: rank.labelAlign,
          cellWidth: clampCellWidth(rank.cellWidth),
        }),
    tileShadow: (index, cols, count) =>
      tileShadowFor(rank.borderless, gap, index, cols, count),
    rowSeparator: (index) => rowGap === 0 && !rank.borderless && index > 0,
  };
};

/** The wash a drop target takes on while something hovers over it. */
export const dropTint = (amount = 20) =>
  `color-mix(in srgb, var(--color-primary) ${amount}%, transparent)`;
