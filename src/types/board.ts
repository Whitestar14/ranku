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

/** Fields every board shares, whichever layout it draws. */
interface BoardBase {
  id: string;
  title: string;
  aspectRatio: AspectRatio;
  background: BoardBackground;
  boardCorners: BoardCorners;
  showTitle: boolean;
  showDate: boolean;
  showWatermark: boolean;
  /** Multiplier on title/caption type, so captions can be sized per board. */
  captionScale: number;
  createdAt: number;
  updatedAt: number;
  lastOpenedAt: number;
}

/** Grid board: positions in a rows × columns lattice. */
export interface GridBoard extends BoardBase {
  type: "ranking";
  grid: GridConfig;
  cells: CellData[];
  cellWidth: number;
  imageRadius: number;
  imageGap: number;
  borderless: boolean;
  showNumbers: boolean;
  showTileLabels: boolean;
  labelAlign: LabelAlign;
}

/** Ranked list: one row per position. */
export interface ListBoard extends BoardBase {
  type: "list";
  cells: CellData[];
  rowHeight: number;
  imagePadding: boolean;
  imageRadius: number;
  imageGap: number;
  borderless: boolean;
  showNumbers: boolean;
  showScores: boolean;
  showImages: boolean;
  showRowTitles: boolean;
}

/** Tier list: rows with names and colours. */
export interface TierBoard extends BoardBase {
  type: "tierlist";
  tiers: TierRow[];
  rowHeight: number;
  spacing: TierSpacing;
  justify: TierJustify;
  showTileLabels: boolean;
  labelAlign: LabelAlign;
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
