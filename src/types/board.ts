import type { CellData, Crop } from "./image";

export interface GridConfig {
  rows: number;
  cols: number;
}

export type ProjectType = "ranking" | "list" | "tierlist";

export type LabelAlign = "center" | "left";

export type BoardCorners = "rounded" | "square";

export type AspectRatio = "1:1" | "3:4" | "4:3" | "16:9" | "9:16";

export type TierSpacing = "spaced" | "tight";

export type TierJustify = "left" | "center" | "right";

export interface TierRow {
  id: string;
  label: string;
  color: string;
  items: CellData[];
}

export type BoardBackground =
  | { kind: "auto" }
  | { kind: "transparent" }
  | { kind: "color"; color: string }
  | { kind: "image"; src: string; crop?: Crop };

/** Visual options shared by every board regardless of layout. */
export interface BoardAppearance {
  aspectRatio: AspectRatio;
  background: BoardBackground;
  boardCorners: BoardCorners;
  showTitle: boolean;
  showDate: boolean;
  showWatermark: boolean;
  /** Multiplier on title/caption type, so captions can be sized per board. */
  captionScale: number;
}

/** Fields every board shares, whichever layout it draws. */
interface BoardBase extends BoardAppearance {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  lastOpenedAt: number;
}

/** Artwork framing & numbering shared by cell-based boards (grid and list). */
export interface CellSurfaceConfig {
  cells: CellData[];
  imageRadius: number;
  imageGap: number;
  borderless: boolean;
  showNumbers: boolean;
}

/** Artwork overlay caption options shared by grid and tier boards. */
export interface TileLabelConfig {
  showTileLabels: boolean;
  labelAlign: LabelAlign;
}

/** Grid board: positions in a rows × columns lattice. */
export interface GridBoard
  extends BoardBase, CellSurfaceConfig, TileLabelConfig {
  type: "ranking";
  grid: GridConfig;
  cellWidth: number;
}

/** Ranked list: one row per position. */
export interface ListBoard extends BoardBase, CellSurfaceConfig {
  type: "list";
  rowHeight: number;
  imagePadding: boolean;
  showScores: boolean;
  showImages: boolean;
  showRowTitles: boolean;
}

/** Tier list: rows with names and colours. */
export interface TierBoard extends BoardBase, TileLabelConfig {
  type: "tierlist";
  tiers: TierRow[];
  rowHeight: number;
  spacing: TierSpacing;
  justify: TierJustify;
}

export type Rank = GridBoard | ListBoard | TierBoard;

export type CellBoard = GridBoard | ListBoard;

export type VisualToggleKey =
  | "showNumbers"
  | "showTitle"
  | "showDate"
  | "showWatermark"
  | "showScores"
  | "showImages"
  | "showRowTitles"
  | "showTileLabels"
  | "borderless";
