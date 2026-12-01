import type {
  AspectRatio,
  BoardCorners,
  LabelAlign,
  ProjectType,
  Rank,
  TierJustify,
  TierSpacing,
} from "@/types";

export type { BoardCorners };

/* Every rule drawn inside a board belongs to the board's own palette, not to the
   app's: the sheet decides what a hairline looks like on it. */
const HAIRLINE = "var(--board-hairline)";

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
export const DEFAULT_LIST_ROW_HEIGHT = 80;
/** How much room a List row gives its artwork by default, in px. */
export const LIST_IMAGE_PADDING = 8;
/** The corner an artwork may be given, and the gutter it may be given. */
export const IMAGE_RADIUS_MAX = 32;
export const IMAGE_GAP_MAX = 32;
/** Title captions scale against their artwork box; this is the range offered. */
export const CAPTION_SCALE_MIN = 0.85;
export const CAPTION_SCALE_MAX = 2;
export const DEFAULT_CAPTION_SCALE = 1.25;

export type { TierSpacing };
export const TIER_SPACING: Record<TierSpacing, number> = {
  spaced: 8,
  tight: 0,
};
export const DEFAULT_TIER_SPACING: TierSpacing = "tight";

export const tierGapFor = (spacing: TierSpacing) => TIER_SPACING[spacing];

/**
 * Board's border radius default config
 */
export const DEFAULT_BOARD_CORNERS: BoardCorners = "square";

/**
 * The radius the board container draws. A rounded board reuses the project's
 * own radius when it has one, so the surface and its contents agree — except
 * for a List table, whose corner belongs to the board setting alone: the
 * artwork's radius must not reshape the table around it.
 */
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

const clampInt = (
  value: unknown,
  min: number,
  max: number,
  fallback: number,
) =>
  typeof value === "number" && Number.isFinite(value)
    ? Math.min(max, Math.max(min, Math.round(value)))
    : fallback;

export const clampImageRadius = (radius?: number): number =>
  clampInt(radius, 0, IMAGE_RADIUS_MAX, 0);

export const clampImageGap = (gap?: number): number =>
  clampInt(gap, 0, IMAGE_GAP_MAX, 0);

export const clampCaptionScale = (scale?: number): number => {
  if (typeof scale !== "number" || !Number.isFinite(scale)) {
    return DEFAULT_CAPTION_SCALE;
  }
  return Math.min(
    CAPTION_SCALE_MAX,
    Math.max(CAPTION_SCALE_MIN, Math.round(scale * 100) / 100),
  );
};

export const clampCellWidth = (width?: number): number =>
  clampInt(width, CELL_WIDTH_MIN, CELL_WIDTH_MAX, DEFAULT_CELL_WIDTH);

export const clampTierRowHeight = (height?: number): number =>
  clampInt(
    height,
    TIER_ROW_HEIGHT_MIN,
    TIER_ROW_HEIGHT_MAX,
    DEFAULT_TIER_ROW_HEIGHT,
  );

export const clampListRowHeight = (height?: number): number =>
  clampInt(
    height,
    LIST_ROW_HEIGHT_MIN,
    LIST_ROW_HEIGHT_MAX,
    DEFAULT_LIST_ROW_HEIGHT,
  );

/** The board interface */
export interface Board {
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
  /** The board's own heading, above the sheet. */
  showTitle: boolean;
  /** Whether a List row prints its own name. */
  showRowTitles: boolean;
  /** Whether a grid or tier poster prints its caption over the artwork. */
  showTileLabels: boolean;
  labelAlign: LabelAlign;
  /** Whether a ranked List draws its score column. */
  showScores: boolean;
  /** Whether a ranked List draws its artwork. */
  showImages: boolean;
  showDate: boolean;
  showWatermark: boolean;
  aspectRatio: AspectRatio;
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
  /** Whether the board surface is rounded or square. */
  boardCorners: BoardCorners;
  /** Outer radius of the board surface, in px. */
  boardRadius: number;
  /** Inset around a List row's artwork, in px. 0 means flush. */
  imageInset: number;
  /** Multiplier applied to title captions and List row names. */
  captionScale: number;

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

/** builds a single flattened shape for the views to read from. */
const buildBoard = (rank: Rank): Board => {
  const imageRadius =
    rank.type === "tierlist" ? 0 : clampImageRadius(rank.imageRadius);
  const common = {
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
      ...common,
      isCard: false,
      isSeamless: true,
      gap: 0,
      rowGap: 0,
      borderless: false,
      showNumbers: false,
      showScores: false,
      showImages: true,
      showRowTitles: false,
      showTileLabels: rank.showTileLabels,
      labelAlign: rank.labelAlign,
      justify: rank.justify,
      cellWidth: DEFAULT_CELL_WIDTH,
      rowHeight: clampTierRowHeight(rank.rowHeight),
      spacing: rank.spacing,
      spacingGap: tierGapFor(rank.spacing),
      imageInset: 0,
      tileShadow: () => undefined,
      rowSeparator: (index) => index > 0,
    };
  }

  const gap = clampImageGap(rank.imageGap);
  const isCard = imageRadius > 0 || gap > 0;
  const rowGap = rank.type === "list" ? gap : 0;

  return {
    ...common,
    isCard,
    isSeamless: !isCard,
    gap,
    rowGap,
    borderless: rank.borderless,
    showNumbers: rank.showNumbers,
    showScores: rank.type === "list" ? rank.showScores : false,
    showImages: rank.type === "list" ? rank.showImages : true,
    showRowTitles: rank.type === "list" ? rank.showRowTitles : false,
    showTileLabels: rank.type === "ranking" ? rank.showTileLabels : false,
    labelAlign: rank.type === "ranking" ? rank.labelAlign : "center",
    justify: "left",
    cellWidth:
      rank.type === "ranking"
        ? clampCellWidth(rank.cellWidth)
        : DEFAULT_CELL_WIDTH,
    rowHeight:
      rank.type === "list"
        ? clampListRowHeight(rank.rowHeight)
        : DEFAULT_TIER_ROW_HEIGHT,
    spacing: DEFAULT_TIER_SPACING,
    spacingGap: 0,
    imageInset:
      rank.type === "list" && rank.imagePadding ? LIST_IMAGE_PADDING : 0,
    tileShadow: (index, cols, count) =>
      tileShadowFor(rank.borderless, gap, index, cols, count),
    rowSeparator: (index) => rowGap === 0 && !rank.borderless && index > 0,
  };
};

/** The wash a drop target takes on while something hovers over it. */
export const dropTint = (amount = 20) =>
  `color-mix(in srgb, var(--color-primary) ${amount}%, transparent)`;
