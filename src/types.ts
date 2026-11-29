export interface GridConfig {
  rows: number;
  cols: number;
}

/** Where a poster came from, as far as the app can prove. */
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

/** How one artwork is framed inside the box that shows it. */
export interface Crop {
  zoom: number;
  /** Horizontal framing, 0–100; 50 is centred. */
  x: number;
  /** Vertical framing, 0–100; 50 is centred. */
  y: number;
}

/** One position that can hold an artwork: a grid cell or a list row. */
export interface CellData {
  id: string;
  imageSrc: string | null;
  textLabel?: string;
  rating?: number;
  /** Framing belongs to the artwork, so it travels with it. */
  crop?: Crop;
  /** Describes `imageSrc`; cleared whenever the artwork itself changes. */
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

export type BoardCorners = "rounded" | "square";

export type AspectRatio = "1:1" | "3:4" | "4:3" | "16:9" | "9:16";

/** In a tier list, whether a row's items are separated or butt together. */
export type TierSpacing = "spaced" | "tight";

/** Where a tier row's items sit horizontally. */
export type TierJustify = "left" | "center" | "right";

export interface TierRow {
  id: string;
  label: string;
  color: string;
  items: CellData[];
}

/** What every board has, whatever shape it draws. */
interface BoardBase {
  id: string;
  title: string;
  /** The frame a grid tile, a list thumbnail or a tier item is drawn in. */
  aspectRatio: AspectRatio;
  backgroundColor: string;
  boardCorners: BoardCorners;
  /** The board's own heading. Also hides a List row's titles. */
  showTitle: boolean;
  showDate: boolean;
  showWatermark: boolean;
  createdAt: number;
  updatedAt: number;
}

/** A fixed grid of tiles, numbered reading order. */
export interface GridBoard extends BoardBase {
  type: "ranking";
  /** `cells` is always exactly `rows × cols` long. */
  grid: GridConfig;
  cells: CellData[];
  cellWidth: number;
  imageRadius: number;
  imageGap: number;
  borderless: boolean;
  showNumbers: boolean;
}

/** Ordered rows, each with a rank, a name, a score and its artwork. */
export interface ListBoard extends BoardBase {
  type: "list";
  /** One entry per row, top to bottom. */
  cells: CellData[];
  rowHeight: number;
  /** Whether each row's artwork is inset by the default padding. */
  imagePadding: boolean;
  imageRadius: number;
  imageGap: number;
  borderless: boolean;
  showNumbers: boolean;
  showScores: boolean;
  showImages: boolean;
}

/** Rows of tiers, each holding any number of artworks. */
export interface TierBoard extends BoardBase {
  type: "tierlist";
  tiers: TierRow[];
  /** The height every tier row's item rail stands. */
  rowHeight: number;
  spacing: TierSpacing;
  justify: TierJustify;
}

export type Rank = GridBoard | ListBoard | TierBoard;

/** The two board shapes that hold artwork in positions. */
export type CellBoard = GridBoard | ListBoard;

/** Visibility switches, all of which are plain booleans on a board. */
export type VisualToggleKey =
  | "showNumbers"
  | "showTitle"
  | "showDate"
  | "showWatermark"
  | "showScores"
  | "showImages"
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
  /** Schema this state is written in. Older saves are refused, not converted. */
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
    /** Disables the SVG noise layer while keeping specular highlights. */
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

/**
 * The one board surface the next dock tap will fill. Selection in the library
 * is deliberately not part of this: a card can be selected for bulk actions
 * without arming a drop anywhere.
 */
export type InteractionState =
  | { type: "cell"; index: number }
  | { type: "tier-item"; rowId: string; itemId: string }
  | null;

/** An image explicitly picked up from the dock, waiting for a board tap. */
export interface Placement {
  itemId: string;
  collectionId: string;
  imageSrc: string;
}
