import { describe, expect, it } from "vitest";
import type { GridBoard, ListBoard, TierBoard } from "@/types";
import {
  DEFAULT_CARD_RADIUS,
  DEFAULT_CELL_WIDTH,
  DEFAULT_TIER_ROW_HEIGHT,
  LIST_IMAGE_PADDING,
  LIST_ROW_HEIGHT_MAX,
  TIER_ROW_HEIGHT_MAX,
  resolveBoardBackground,
  resolveBoardStyle,
} from "./boardStyle";
import { autoBoardBackground } from "@/theme/palettes";
import { createBlankRank } from "./storage";

const makeGrid = (overrides: Partial<GridBoard> = {}): GridBoard => ({
  ...(createBlankRank("ranking") as GridBoard),
  ...overrides,
});

describe("resolveBoardStyle", () => {
  it("keeps a zero radius and zero gap seamless", () => {
    const board = resolveBoardStyle(makeGrid({ imageRadius: 0, imageGap: 0 }));
    expect(board.imageRadius).toBe(0);
    expect(board.imageGap).toBe(0);
    expect(board.isCard).toBe(false);
  });

  it("treats either a gap or a radius as a card layout", () => {
    expect(resolveBoardStyle(makeGrid({ imageRadius: 12, imageGap: 0 })).isCard).toBe(
      true,
    );
    expect(resolveBoardStyle(makeGrid({ imageRadius: 0, imageGap: 6 })).isCard).toBe(
      true,
    );
  });

  it("resolves the same object for an unchanged project", () => {
    /* `useShallow(selectActiveBoard)` relies on this: a fresh object every read
       makes React's store snapshot unstable and re-renders forever. */
    const board = makeGrid({ imageRadius: DEFAULT_CARD_RADIUS, imageGap: 8 });
    expect(resolveBoardStyle(board)).toBe(resolveBoardStyle(board));
  });

  it("resolves a new object after the project changes", () => {
    const board = makeGrid();
    const first = resolveBoardStyle(board);
    const changed = { ...board, imageRadius: 20 };
    expect(resolveBoardStyle(changed)).not.toBe(first);
    expect(resolveBoardStyle(changed).imageRadius).toBe(20);
  });
});

describe("board corners", () => {
  it("leaves a square board square", () => {
    const board = resolveBoardStyle(
      makeGrid({ boardCorners: "square", imageRadius: 20 }),
    );
    expect(board.boardRadius).toBe(0);
  });

  it("rounds a seamless board to the default card radius", () => {
    const board = resolveBoardStyle(
      makeGrid({ boardCorners: "rounded", imageRadius: 0 }),
    );
    expect(board.boardRadius).toBe(DEFAULT_CARD_RADIUS);
  });

  it("reuses the project's own radius when it has one", () => {
    const board = resolveBoardStyle(
      makeGrid({ boardCorners: "rounded", imageRadius: 20 }),
    );
    expect(board.boardRadius).toBe(20);
  });

  it("keeps a List table's corner out of its artwork radius", () => {
    const board = resolveBoardStyle({
      ...(createBlankRank("list") as ListBoard),
      boardCorners: "rounded",
      imageRadius: 22,
    });

    expect(board.imageRadius).toBe(22);
    expect(board.boardRadius).toBe(DEFAULT_CARD_RADIUS);
  });
});

describe("dimension ranges", () => {
  it("holds a grid's tile width to the range its slider offers", () => {
    const board = resolveBoardStyle(makeGrid({ cellWidth: 40 }));
    expect(board.cellWidth).toBe(DEFAULT_CELL_WIDTH);
  });

  it("holds a list's row height to the range its slider offers", () => {
    const board = resolveBoardStyle({
      ...(createBlankRank("list") as ListBoard),
      rowHeight: 400,
    });
    expect(board.rowHeight).toBe(LIST_ROW_HEIGHT_MAX);
  });

  it("holds a tier list's row height to the range its slider offers", () => {
    const board = resolveBoardStyle({
      ...(createBlankRank("tierlist") as TierBoard),
      rowHeight: 40,
    });
    expect(board.rowHeight).toBe(DEFAULT_TIER_ROW_HEIGHT);

    const stretched = resolveBoardStyle({
      ...(createBlankRank("tierlist") as TierBoard),
      rowHeight: TIER_ROW_HEIGHT_MAX + 200,
    });
    expect(stretched.rowHeight).toBe(TIER_ROW_HEIGHT_MAX);
  });
});

describe("per-board fields", () => {
  it("gives a list its artwork inset only when it is padded", () => {
    const base = createBlankRank("list") as ListBoard;

    expect(resolveBoardStyle({ ...base, imagePadding: true }).imageInset).toBe(
      LIST_IMAGE_PADDING,
    );
    expect(resolveBoardStyle({ ...base, imagePadding: false }).imageInset).toBe(0);
  });

  it("reports a grid as having no list columns", () => {
    const board = resolveBoardStyle(makeGrid());
    expect(board.showScores).toBe(false);
    expect(board.showImages).toBe(true);
  });

  it("carries a tier list's own alignment and spacing", () => {
    const board = resolveBoardStyle({
      ...(createBlankRank("tierlist") as TierBoard),
      justify: "right",
      spacing: "spaced",
    });

    expect(board.justify).toBe("right");
    expect(board.spacing).toBe("spaced");
    expect(board.spacingGap).toBe(8);
  });
});

describe("resolveBoardBackground", () => {
  it("passes fixed colours through untouched", () => {
    expect(resolveBoardBackground("#123456", { isDark: true })).toBe("#123456");
  });

  it("follows dark mode", () => {
    expect(resolveBoardBackground("auto", { isDark: true })).toBe("#1c1c1e");
    expect(autoBoardBackground(true)).toBe("#1c1c1e");
  });

  it("follows light mode", () => {
    const dark = autoBoardBackground(true);
    const light = autoBoardBackground(false);
    expect(dark).not.toBe(light);
    expect(light).toBe("#ffffff");
  });
});
