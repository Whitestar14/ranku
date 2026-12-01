import React from "react";
import {
  Calendar,
  Droplets,
  Hash,
  Image as ImageIcon,
  Star,
  Type,
} from "lucide-react";
import type {
  AspectRatio,
  BoardBackground,
  BoardCorners,
  GridBoard,
  GridConfig,
  LabelAlign,
  ListBoard,
  ProjectType,
  Rank,
  TierBoard,
  TierSpacing,
  VisualToggleKey,
} from "@/types";
import type { BoardPatch } from "@/store/slices/rankSlice";

import type { Board } from "@/board";
import {
  CAPTION_SCALE_MAX,
  CAPTION_SCALE_MIN,
  CELL_WIDTH_MAX,
  CELL_WIDTH_MIN,
  IMAGE_GAP_MAX,
  IMAGE_RADIUS_MAX,
  LIST_ROW_HEIGHT_MAX,
  LIST_ROW_HEIGHT_MIN,
  TIER_ROW_HEIGHT_MAX,
  TIER_ROW_HEIGHT_MIN,
} from "@/board";
import { BackgroundField } from "../components/settings/BackgroundField";

export interface SettingsContext {
  projectType: ProjectType;
  board: Board;
  rows: number;
  cols: number;
  cellCount: number;
  tierCount: number;
  background: BoardBackground;
  patch: (updates: BoardPatch) => void;
  setGrid: (grid: GridConfig) => void;
  setListLength: (length: number) => void;
  setTierCount: (count: number) => void;
  toggle: (key: VisualToggleKey) => void;
  pickBackgroundImage: () => void;
}

type FieldsOf<T extends ProjectType> = keyof Extract<Rank, { type: T }>;

/** Flattened fields each project declares.. */
type RankField = keyof GridBoard | keyof ListBoard | keyof TierBoard;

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

const PROJECT_TYPES = Object.keys(PROJECT_FIELDS) as ProjectType[];

/** True when `type` owns `field` at all. */
export const typeAccepts = (type: ProjectType, field: RankField): boolean =>
  (PROJECT_FIELDS[type] as readonly string[]).includes(field);

export interface SettingControlBase {
  /** The board field this control reads and writes. */
  field: RankField;
}

export type SettingControl = SettingControlBase &
  (
    | {
        kind: "stepper";
        value: (ctx: SettingsContext) => number;
        min: number;
        max: number;
        onChange: (ctx: SettingsContext, value: number) => void;
      }
    | {
        kind: "slider";
        value: (ctx: SettingsContext) => number;
        min: number;
        max: number;
        step: number;
        suffix?: string;
        onChange: (ctx: SettingsContext, value: number) => void;
      }
    | {
        kind: "segmented";
        value: (ctx: SettingsContext) => string;
        options: { value: string; label: React.ReactNode }[];
        onChange: (ctx: SettingsContext, value: string) => void;
      }
    | {
        kind: "toggle";
        value: (ctx: SettingsContext) => boolean;
        onChange: (ctx: SettingsContext, value: boolean) => void;
      }
    | {
        kind: "custom";
        render: (ctx: SettingsContext) => React.ReactNode;
      }
  );

export interface SettingItem {
  id: string;
  label: string;
  icon?: React.ComponentType<{ size?: number }>;
  for?: ProjectType[];
  control: SettingControl;
  children?: SettingItem[];
}

export interface SettingGroup {
  id: string;
  title: string;
  items: SettingItem[];
}

const toggle = (
  key: VisualToggleKey,
  label: string,
  icon: SettingItem["icon"],
  extra: Partial<SettingItem> = {},
): SettingItem => ({
  id: key,
  label,
  icon,
  control: {
    kind: "toggle",
    field: key as RankField,
    value: (ctx) => Boolean(ctx.board[key as keyof Board]),
    onChange: (ctx, value) => {
      if (value !== Boolean(ctx.board[key as keyof Board])) ctx.toggle(key);
    },
  },
  ...extra,
});

/** A feature switch that reads as two words rather than a knob. */
const combo = (
  key: VisualToggleKey,
  label: string,
  icon: SettingItem["icon"],
  extra: Partial<SettingItem> = {},
): SettingItem => ({
  id: key,
  label,
  icon,
  control: {
    kind: "segmented",
    field: key as RankField,
    value: (ctx) => (ctx.board[key as keyof Board] ? "on" : "off"),
    options: [
      { value: "off", label: "Hidden" },
      { value: "on", label: "Shown" },
    ],
    onChange: (ctx, value) => {
      const next = value === "on";
      if (next !== Boolean(ctx.board[key as keyof Board])) ctx.toggle(key);
    },
  },
  ...extra,
});

const ASPECT_RATIOS: readonly AspectRatio[] = [
  "1:1",
  "3:4",
  "4:3",
  "16:9",
  "9:16",
];

const aspectRatioItem = (id: string, types: ProjectType[]): SettingItem => ({
  id,
  label: "Aspect Ratio",
  for: types,
  control: {
    kind: "segmented",
    field: "aspectRatio",
    value: (c) => c.board.aspectRatio,
    options: ASPECT_RATIOS.map((ratio) => ({ value: ratio, label: ratio })),
    onChange: (c, value) => c.patch({ aspectRatio: value as AspectRatio }),
  },
});

const imageRadiusItem = (id: string, types: ProjectType[]): SettingItem => ({
  id,
  label: "Image Radius",
  for: types,
  control: {
    kind: "slider",
    field: "imageRadius",
    value: (c) => c.board.imageRadius,
    min: 0,
    max: IMAGE_RADIUS_MAX,
    step: 2,
    suffix: "px",
    onChange: (c, value) => c.patch({ imageRadius: value }),
  },
});

const imagePaddingItem = (id: string, types: ProjectType[]): SettingItem => ({
  id,
  label: "Image Padding",
  for: types,
  control: {
    kind: "segmented",
    field: "imagePadding",
    value: (c) => (c.board.imageInset > 0 ? "padded" : "flush"),
    options: [
      { value: "padded", label: "Padded" },
      { value: "flush", label: "Flush" },
    ],
    onChange: (c, value) => c.patch({ imagePadding: value === "padded" }),
  },
});

/** One size for every caption, whether it names a row or sits over artwork. */
const titleSizeItem = (id: string, types: ProjectType[]): SettingItem => ({
  id,
  label: "Title Size",
  for: types,
  control: {
    kind: "slider",
    field: "captionScale",
    value: (c) => c.board.captionScale,
    min: CAPTION_SCALE_MIN,
    max: CAPTION_SCALE_MAX,
    step: 0.05,
    suffix: "×",
    onChange: (c, value) => c.patch({ captionScale: value }),
  },
});

const captionPositionItem: SettingItem = {
  id: "caption-position",
  label: "Title Position",
  for: ["ranking", "tierlist"],
  control: {
    kind: "segmented",
    field: "labelAlign",
    value: (c) => c.board.labelAlign,
    options: [
      { value: "left", label: "Left" },
      { value: "center", label: "Centered" },
    ],
    onChange: (c, value) => c.patch({ labelAlign: value as LabelAlign }),
  },
};

/** A grid's gutter. A List's own gutter is the row gap below it. */
const gapItem: SettingItem = {
  id: "gap",
  label: "Gap",
  for: ["ranking"],
  control: {
    kind: "slider",
    field: "imageGap",
    value: (c) => c.board.gap,
    min: 0,
    max: IMAGE_GAP_MAX,
    step: 2,
    suffix: "px",
    onChange: (c, value) => c.patch({ imageGap: value }),
  },
};

/** The same field, named for what it separates on a ranked List. */
const rowGapItem: SettingItem = {
  id: "row-gap",
  label: "Row Gap",
  for: ["list"],
  control: {
    kind: "slider",
    field: "imageGap",
    value: (c) => c.board.rowGap,
    min: 0,
    max: IMAGE_GAP_MAX,
    step: 2,
    suffix: "px",
    onChange: (c, value) => c.patch({ imageGap: value }),
  },
};

/** Tier list image spacing.  */
const tierGapItem: SettingItem = {
  id: "tier-gap",
  label: "Image Spacing",
  for: ["tierlist"],
  control: {
    kind: "segmented",
    field: "spacing",
    value: (c) => c.board.spacing,
    options: [
      { value: "tight", label: "None" },
      { value: "spaced", label: "Padded" },
    ],
    onChange: (c, value) => c.patch({ spacing: value as TierSpacing }),
  },
};

/** Global border visiblity on the board. */
const bordersItem: SettingItem = {
  id: "borders",
  label: "Borders",
  for: ["ranking", "list"],
  control: {
    kind: "segmented",
    field: "borderless",
    value: (c) => (c.board.borderless ? "hidden" : "visible"),
    options: [
      { value: "hidden", label: "Hidden" },
      { value: "visible", label: "Visible" },
    ],
    onChange: (c, value) => c.patch({ borderless: value === "hidden" }),
  },
};

/** Dimensions, Appearance, then Decorations. A grid always shows artwork, so
 *  its ratio and radius are plain rows; a List may hide it, so they live under
 *  the Images switch. */
export const SETTING_GROUPS: SettingGroup[] = [
  {
    id: "dimensions",
    title: "Dimensions",
    items: [
      {
        id: "rows",
        label: "Rows",
        for: ["ranking"],
        control: {
          kind: "stepper",
          field: "grid",
          value: (ctx) => ctx.rows,
          min: 1,
          max: 50,
          onChange: (ctx, value) =>
            ctx.setGrid({ rows: value, cols: ctx.cols }),
        },
      },
      {
        id: "columns",
        label: "Columns",
        for: ["ranking"],
        control: {
          kind: "stepper",
          field: "grid",
          value: (ctx) => ctx.cols,
          min: 1,
          max: 20,
          onChange: (ctx, value) =>
            ctx.setGrid({ rows: ctx.rows, cols: value }),
        },
      },
      {
        id: "cell-size",
        label: "Cell Size",
        for: ["ranking"],
        control: {
          kind: "slider",
          field: "cellWidth",
          value: (ctx) => ctx.board.cellWidth,
          min: CELL_WIDTH_MIN,
          max: CELL_WIDTH_MAX,
          step: 5,
          onChange: (ctx, value) => ctx.patch({ cellWidth: value }),
        },
      },
      {
        id: "list-rows",
        label: "Rows",
        for: ["list"],
        control: {
          kind: "stepper",
          field: "cells",
          value: (ctx) => ctx.cellCount,
          min: 1,
          max: 50,
          onChange: (ctx, value) => ctx.setListLength(value),
        },
      },
      {
        id: "list-row-size",
        label: "Row Size",
        for: ["list"],
        control: {
          kind: "slider",
          field: "rowHeight",
          value: (ctx) => ctx.board.rowHeight,
          min: LIST_ROW_HEIGHT_MIN,
          max: LIST_ROW_HEIGHT_MAX,
          step: 4,
          onChange: (ctx, value) => ctx.patch({ rowHeight: value }),
        },
      },
      {
        id: "tiers",
        label: "Tiers",
        for: ["tierlist"],
        control: {
          kind: "stepper",
          field: "tiers",
          value: (ctx) => ctx.tierCount,
          min: 1,
          max: 20,
          onChange: (ctx, value) => ctx.setTierCount(value),
        },
      },
      {
        /* A List row can be a slim band; a tier band has to hold a poster, so
           the two share a name and a field but not a range. */
        id: "tier-row-size",
        label: "Row Size",
        for: ["tierlist"],
        control: {
          kind: "slider",
          field: "rowHeight",
          value: (ctx) => ctx.board.rowHeight,
          min: TIER_ROW_HEIGHT_MIN,
          max: TIER_ROW_HEIGHT_MAX,
          step: 4,
          onChange: (ctx, value) => ctx.patch({ rowHeight: value }),
        },
      },
    ],
  },
  {
    id: "appearance",
    title: "Appearance",
    items: [
      // Grid view
      aspectRatioItem("grid-aspect-ratio", ["ranking"]),
      gapItem,
      imageRadiusItem("grid-image-radius", ["ranking"]),

      // List view
      combo("showImages", "Images", ImageIcon, {
        for: ["list"],
        children: [
          aspectRatioItem("list-aspect-ratio", ["list"]),
          imagePaddingItem("list-image-padding", ["list"]),
          imageRadiusItem("list-image-radius", ["list"]),
        ],
      }),
      rowGapItem,
      /* A List's row names are its content, not a decoration, so they are
         always drawn; only their size is a setting. */
      titleSizeItem("list-title-size", ["list"]),

      // Tier view
      aspectRatioItem("tier-aspect-ratio", ["tierlist"]),
      {
        id: "alignment",
        label: "Alignment",
        for: ["tierlist"],
        control: {
          kind: "segmented",
          field: "justify",
          value: (c) => c.board.justify,
          options: [
            { value: "left", label: "Left" },
            { value: "center", label: "Center" },
            { value: "right", label: "Right" },
          ],
          onChange: (c, value) =>
            c.patch({ justify: value as "left" | "center" | "right" }),
        },
      },
      tierGapItem,
      combo("showTileLabels", "Image Titles", Type, {
        for: ["ranking", "tierlist"],
        children: [
          titleSizeItem("caption-size", ["ranking", "tierlist"]),
          captionPositionItem,
        ],
      }),

      // Global
      bordersItem,
      {
        id: "board-corners",
        label: "Board Corners",
        for: ["ranking", "list", "tierlist"],
        control: {
          kind: "segmented",
          field: "boardCorners",
          value: (c) => c.board.boardCorners,
          options: [
            { value: "rounded", label: "Rounded" },
            { value: "square", label: "Square" },
          ],
          onChange: (c, value) =>
            c.patch({ boardCorners: value as BoardCorners }),
        },
      },
      {
        id: "background",
        label: "Background",
        for: ["ranking", "list", "tierlist"],
        control: {
          kind: "custom",
          field: "background",
          render: (ctx) =>
            React.createElement(BackgroundField, {
              background: ctx.background,
              onPickImage: ctx.pickBackgroundImage,
              onChange: (background) => ctx.patch({ background }),
            }),
        },
      },
    ],
  },
  {
    id: "decorations",
    title: "Decorations",
    items: [
      toggle("showTitle", "Board Title", Type),
      toggle("showNumbers", "Numbering", Hash, { for: ["ranking", "list"] }),
      toggle("showScores", "Scores", Star, { for: ["list"] }),
      toggle("showDate", "Date", Calendar),
      toggle("showWatermark", "Watermark", Droplets),
    ],
  },
];

/** True when the row means anything for this board right now. */
export const itemApplies = (item: SettingItem, ctx: SettingsContext): boolean =>
  !item.for || item.for.includes(ctx.projectType);
