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

/** A position that can host an image. */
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

/** An image explicitly picked up from the dock awaiting drop onto a board. */
export interface Placement {
  itemId: string;
  collectionId: string;
  imageSrc: string;
}
