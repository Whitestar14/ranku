import type { ImageMeta, ImageProvider } from "@/types";
import type { MediaResult, MetadataSource } from "@/core/metadata";

/**
 * A catalogue's facts about the artwork it supplied. Kept separate from the
 * display helpers in `imageInfo` so the store can build metadata without
 * importing anything that renders.
 */

const PROVIDER_FOR_SOURCE: Record<MetadataSource, ImageProvider> = {
  tenrai: "myanimelist",
  anilist: "anilist",
};

/** What a search result contributes when it becomes a board or library image. */
export const metaFromSearchResult = (
  result: Pick<MediaResult, "id" | "source" | "title" | "subtitle">,
): ImageMeta => ({
  provider: PROVIDER_FOR_SOURCE[result.source],
  providerId: result.id,
  title: result.title,
  ...(result.subtitle ? { subtitle: result.subtitle } : {}),
});

/**
 * The metadata a board position keeps when it takes an image from the library.
 * The library item knows when it arrived even when it predates metadata, so the
 * added date can be filled in from `createdAt`.
 */
export const carriedMeta = (
  meta: ImageMeta | undefined,
  addedAt?: number,
): ImageMeta | undefined => {
  const candidate = meta?.addedAt ?? addedAt;
  const at =
    typeof candidate === "number" && Number.isFinite(candidate)
      ? candidate
      : undefined;
  if (!meta && at === undefined) return undefined;
  return { ...meta, ...(at === undefined ? {} : { addedAt: at }) };
};

/** Artwork produced inside the app: uploaded, pasted, or read from a file. */
export const localMeta = (at: number = Date.now()): ImageMeta => ({
  provider: "local",
  addedAt: at,
});
