export interface GridConfig {
  rows: number;
  cols: number;
}

export type ImageProvider = "myanimelist" | "anilist" | "local";

export interface ImageMeta {
  provider?: ImageProvider;
  /** The provider's own id, e.g. AniList media id. */
  providerId?: string;
  title?: string;
  subtitle?: string;
  /** When the artwork was added in ms. */
  addedAt?: number;
}

/** Config for how an artwork is framed and positioned in its containing box. */
export interface Crop {
  zoom: number;
  x: number;
  y: number;
}

/** Cell position that can host an image */
export interface CellData {
  id: string;
  imageSrc: string | null;
  textLabel?: string;
  rating?: number;
  crop?: Crop;
  meta?: ImageMeta;
}

export interface InboxItem {
  id: string;
  imageSrc: string;
  createdAt: number;
  meta?: ImageMeta;
}

export interface InboxCollection {
  id: string;
  name: string;
  items: InboxItem[];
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

/** Base schema for boards (grids/lists/tiers) */
interface BoardBase {
  id: string;
  title: string;
  aspectRatio: AspectRatio;
  background: BoardBackground;
  boardCorners: BoardCorners;
  showTitle: boolean;
  showDate: boolean;
  showWatermark: boolean;
  createdAt: number;
  updatedAt: number;
  lastOpenedAt: number;
}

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

export interface GlobalTheme {
  accentColor: string;
  isDark: boolean;
}

export type ImageSourcePreference = "auto" | "myanimelist" | "anilist";

/**
 * Blur and transparency preference. `auto` follows the system's
 * `prefers-reduced-transparency`
 */
export type GlassEffectsPreference = "auto" | "on" | "off";

export interface GlobalState {
  version: number;
  activeRankId: string;
  theme?: GlobalTheme;
  ranks: Record<string, Rank>;
  inbox: {
    collections: InboxCollection[];
    activeCollectionId: string;
    lastTargetCollectionId?: string;
  };
  preferences: {
    skipDuplicateWarning: boolean;
    glassEffects?: GlassEffectsPreference;
    disableGrain?: boolean;
    autoCloseDockOnDragDesktop: boolean;
    exportTrimmed?: boolean;
    exportFormat?: "png" | "jpeg";
    exportQuality?: number;
    railWidth?: number;
    sidebarOpen?: boolean;
    imageSource?: ImageSourcePreference;
  };
}

export type TransferSource =
  | { type: "cell"; index: number }
  | { type: "inbox"; collectionId: string; itemId?: string }
  | { type: "search"; imageSrc: string; meta?: ImageMeta }
  | { type: "tier"; rowId: string; itemId: string };

export type TransferTarget =
  | { type: "inbox" }
  | { type: "cell"; index: number }
  | { type: "tier"; rowId: string; targetIndex: number };

export type InteractionState =
  | { type: "cell"; index: number }
  | { type: "tier-item"; rowId: string; itemId: string }
  | null;

/** An image explicitly picked up from the dock awaiting drop onto a board. */
export interface Placement {
  itemId: string;
  collectionId: string;
  imageSrc: string;
}
