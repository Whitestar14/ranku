import type {
  GridBoard,
  ListBoard,
  ProjectType,
  Rank,
  TierBoard,
} from "@/types";

type FieldsOf<T extends ProjectType> = keyof Extract<Rank, { type: T }>;

/** Flattened fields each project declares. */
export type RankField = keyof GridBoard | keyof ListBoard | keyof TierBoard;

export const PROJECT_FIELDS = {
  ranking: [
    "grid",
    "cells",
    "cellWidth",
    "imageRadius",
    "imageGap",
    "borderless",
    "showNumbers",
    "showTileLabels",
    "labelAlign",
    "aspectRatio",
    "background",
    "boardCorners",
    "showTitle",
    "showDate",
    "showWatermark",
    "captionScale",
  ],
  list: [
    "cells",
    "rowHeight",
    "imagePadding",
    "imageRadius",
    "imageGap",
    "borderless",
    "showNumbers",
    "showScores",
    "showImages",
    "showRowTitles",
    "aspectRatio",
    "background",
    "boardCorners",
    "showTitle",
    "showDate",
    "showWatermark",
    "captionScale",
  ],
  tierlist: [
    "tiers",
    "rowHeight",
    "spacing",
    "justify",
    "showTileLabels",
    "labelAlign",
    "aspectRatio",
    "background",
    "boardCorners",
    "showTitle",
    "showDate",
    "showWatermark",
    "captionScale",
  ],
} as const satisfies { [T in ProjectType]: readonly FieldsOf<T>[] };

/** All fields a board allows callers to patch via `updateActiveRank` / `updateRankById`. */
export const PATCHABLE_FIELDS: Record<ProjectType, ReadonlySet<string>> = {
  ranking: new Set(["title", ...PROJECT_FIELDS.ranking]),
  list: new Set(["title", ...PROJECT_FIELDS.list]),
  tierlist: new Set(["title", ...PROJECT_FIELDS.tierlist]),
};

/** True when `type` owns `field` at all. */
export const typeAccepts = (type: ProjectType, field: RankField): boolean =>
  (PROJECT_FIELDS[type] as readonly string[]).includes(field);
