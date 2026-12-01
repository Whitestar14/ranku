import type { Rank } from "./board";
import type { ImageMeta, InboxCollection } from "./image";

export interface GlobalTheme {
  accentColor: string;
  isDark: boolean;
}

export type ImageSourcePreference = "auto" | "myanimelist" | "anilist";

/**
 * Blur and transparency preference. `auto` follows the system's
 * `prefers-reduced-transparency`.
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
