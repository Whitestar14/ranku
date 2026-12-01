import {
  Calendar,
  Droplets,
  Hash,
  Image as ImageIcon,
  ListOrdered,
  Star,
  Type,
} from "lucide-react";
import type {
  AspectRatio,
  GridConfig,
  LabelAlign,
  ProjectType,
  VisualToggleKey,
} from "@/types";
import type { BoardPatch } from "@/store/slices/rankSlice";

import type { Board } from "@/board";
import {
  CAPTION_SCALE_MAX,
  CAPTION_SCALE_MIN,
  CELL_WIDTH_MAX,
  CELL_WIDTH_MIN,
  LIST_ROW_HEIGHT_MAX,
  LIST_ROW_HEIGHT_MIN,
  TIER_ROW_HEIGHT_MAX,
  TIER_ROW_HEIGHT_MIN,
} from "@/board";

export interface SettingsContext {
  projectType: ProjectType;
  board: Board;
  rows: number;
  cols: number;
  cellCount: number;
  tierCount: number;
  patch: (updates: BoardPatch) => void;
  setGrid: (grid: GridConfig) => void;
  setListLength: (length: number) => void;
  setTierCount: (count: number) => void;
  toggle: (key: VisualToggleKey) => void;
}

export type SettingControl =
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
      options: { value: string; label: string }[];
      onChange: (ctx: SettingsContext, value: string) => void;
    }
  | {
      kind: "toggle";
      value: (ctx: SettingsContext) => boolean;
      onChange: (ctx: SettingsContext, value: boolean) => void;
    };

export interface SettingItem {
  id: string;
  label: string;
  icon?: React.ComponentType<{ size?: number }>;
  /** Restricts the row to the boards it means something on. */
  for?: ProjectType[];
  control: SettingControl;
  /** Options that appear under this row while it is on. A row with options is
   *  a combo: one switch, and the settings it governs directly beneath it. */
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
    value: (ctx) => Boolean(ctx.board[key as keyof Board]),
    onChange: (ctx, value) => {
      if (value !== Boolean(ctx.board[key as keyof Board])) ctx.toggle(key);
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

const aspectRatioItem: SettingItem = {
  id: "aspect-ratio",
  label: "Aspect Ratio",
  control: {
    kind: "segmented",
    value: (c) => c.board.aspectRatio,
    options: ASPECT_RATIOS.map((ratio) => ({ value: ratio, label: ratio })),
    onChange: (c, value) => c.patch({ aspectRatio: value as AspectRatio }),
  },
};

const imagePaddingItem: SettingItem = {
  id: "image-padding",
  label: "Image Padding",
  control: {
    kind: "segmented",
    value: (c) => (c.board.imageInset > 0 ? "padded" : "flush"),
    options: [
      { value: "padded", label: "Padded" },
      { value: "flush", label: "Flush" },
    ],
    onChange: (c, value) => c.patch({ imagePadding: value === "padded" }),
  },
};

/** The size of a caption belongs to the caption, so it sits inside the combo
 *  that owns it rather than in a section of its own. */
const titleSizeItem: SettingItem = {
  id: "title-size",
  label: "Title Size",
  control: {
    kind: "slider",
    value: (c) => c.board.captionScale,
    min: CAPTION_SCALE_MIN,
    max: CAPTION_SCALE_MAX,
    step: 0.05,
    suffix: "×",
    onChange: (c, value) => c.patch({ captionScale: value }),
  },
};

/**
 * Size, shape and structure. Names say which object the number belongs to:
 * a grid has a cell, a List and a tier rail have a row, and only a List row's
 * gutter is called a row gap.
 */
export const SETTING_GROUPS: SettingGroup[] = [
  {
    id: "layout",
    title: "Layout",
    items: [
      {
        id: "rows",
        label: "Rows",
        for: ["ranking"],
        control: {
          kind: "stepper",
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
          value: (ctx) => ctx.board.rowHeight,
          min: TIER_ROW_HEIGHT_MIN,
          max: TIER_ROW_HEIGHT_MAX,
          step: 4,
          onChange: (ctx, value) => ctx.patch({ rowHeight: value }),
        },
      },
      toggle("showImages", "Images", ImageIcon, {
        for: ["list"],
        children: [aspectRatioItem, imagePaddingItem],
      }),
    ],
  },
  {
    id: "content",
    title: "Content",
    items: [
      toggle("showRowTitles", "Row Titles", ListOrdered, {
        for: ["list"],
        children: [titleSizeItem],
      }),
      toggle("showTileLabels", "Image Titles", Type, {
        for: ["ranking", "tierlist"],
        children: [
          {
            id: "caption-position",
            label: "Position",
            control: {
              kind: "segmented",
              value: (c) => c.board.labelAlign,
              options: [
                { value: "center", label: "Centered" },
                { value: "left", label: "Left" },
              ],
              onChange: (c, value) =>
                c.patch({ labelAlign: value as LabelAlign }),
            },
          },
          titleSizeItem,
        ],
      }),
    ],
  },
  {
    id: "decorations",
    title: "Decorations",
    items: [
      toggle("showTitle", "Board Title", Type),
      toggle("showNumbers", "Numbers", Hash, { for: ["ranking", "list"] }),
      toggle("showScores", "Scores", Star, { for: ["list"] }),
      toggle("showDate", "Date", Calendar),
      toggle("showWatermark", "Watermark", Droplets),
    ],
  },
];

/** True when the row means anything for this board right now. */
export const itemApplies = (
  item: SettingItem,
  ctx: SettingsContext,
): boolean => !item.for || item.for.includes(ctx.projectType);
