import { describe, expect, it } from "vitest";
import type { GridBoard, ListBoard, Rank, TierBoard } from "@/types";
import {
  SCHEMA_VERSION,
  coerceRank,
  createBlankRank,
  createDefaultState,
  createRankLike,
} from "./storage";
import {
  DEFAULT_BOARD_CORNERS,
  DEFAULT_CELL_WIDTH,
  DEFAULT_LIST_ROW_HEIGHT,
  DEFAULT_TIER_ROW_HEIGHT,
  LIST_ROW_HEIGHT_MAX,
  TIER_ROW_HEIGHT_MAX,
} from "@/core/board";

const asGrid = (rank: Rank) => rank as GridBoard;

describe("createBlankRank", () => {
  it("opens a grid with a cell per position", () => {
    const rank = asGrid(createBlankRank("ranking"));

    expect(rank.type).toBe("ranking");
    expect(rank.grid).toEqual({ rows: 3, cols: 3 });
    expect(rank.cells).toHaveLength(9);
    expect(rank.cells.every((cell) => cell.imageSrc === null)).toBe(true);
    expect(rank.cellWidth).toBe(DEFAULT_CELL_WIDTH);
    expect(rank.imageRadius).toBe(0);
    expect(rank.imageGap).toBe(0);
    expect(rank.boardCorners).toBe(DEFAULT_BOARD_CORNERS);
  });

  it("opens a list with its row band and its typography switches", () => {
    const rank = createBlankRank("list") as ListBoard;

    expect(rank.type).toBe("list");
    expect(rank.cells).toHaveLength(5);
    expect(rank.rowHeight).toBe(DEFAULT_LIST_ROW_HEIGHT);
    expect(rank.imagePadding).toBe(true);
    expect(rank.showScores).toBe(true);
    expect(rank.showImages).toBe(true);
  });

  it("opens a tier list with its starting tiers and no cells", () => {
    const rank = createBlankRank("tierlist") as TierBoard;

    expect(rank.type).toBe("tierlist");
    expect(rank.tiers).toHaveLength(6);
    expect(rank.tiers.every((row) => row.items.length === 0)).toBe(true);
    expect(rank.rowHeight).toBe(DEFAULT_TIER_ROW_HEIGHT);
    expect("cells" in rank).toBe(false);
  });

  it("stamps the schema it was written in", () => {
    expect(createDefaultState().version).toBe(SCHEMA_VERSION);
  });
});

describe("createRankLike", () => {
  it("copies a list's shape and appearance, not its contents", () => {
    const source = createBlankRank("list") as ListBoard;
    source.rowHeight = 112;
    source.imageRadius = 12;
    source.boardCorners = "rounded";

    const copy = createRankLike(source) as ListBoard;

    expect(copy.id).not.toBe(source.id);
    expect(copy.type).toBe("list");
    expect(copy.rowHeight).toBe(112);
    expect(copy.imageRadius).toBe(12);
    expect(copy.boardCorners).toBe("rounded");
    expect(copy.cells).toHaveLength(source.cells.length);
    expect(copy.cells[0].id).not.toBe(source.cells[0].id);
    expect(copy.cells.every((cell) => cell.imageSrc === null)).toBe(true);
  });

  it("copies a tier list's tiers, emptied and re-identified", () => {
    const source = createBlankRank("tierlist") as TierBoard;

    const copy = createRankLike(source) as TierBoard;

    expect(copy.tiers).toHaveLength(source.tiers.length);
    expect(copy.tiers[0].label).toBe(source.tiers[0].label);
    expect(copy.tiers[0].id).not.toBe(source.tiers[0].id);
    expect(copy.tiers.every((row) => row.items.length === 0)).toBe(true);
  });
});

describe("coerceRank", () => {
  it("reads a current board and holds its dimensions to range", () => {
    const source = { ...createBlankRank("list"), rowHeight: 400 };
    const rank = coerceRank(source) as ListBoard;

    expect(rank.type).toBe("list");
    expect(rank.rowHeight).toBe(LIST_ROW_HEIGHT_MAX);
  });

  it("clamps a tier board's row height", () => {
    const source = { ...createBlankRank("tierlist"), rowHeight: 600 };
    const rank = coerceRank(source) as TierBoard;

    expect(rank.rowHeight).toBe(TIER_ROW_HEIGHT_MAX);
  });

  it("refuses a board from an older schema", () => {
    const older = { ...createBlankRank("ranking") } as Record<string, unknown>;
    delete older.grid;

    expect(coerceRank({ ...older, config: { rows: 3, cols: 3 } })).toBeNull();
  });

  it("refuses anything that is not a board", () => {
    expect(coerceRank(null)).toBeNull();
    expect(coerceRank("My Ranking")).toBeNull();
    expect(coerceRank({ id: "r", title: "x", type: "playlist" })).toBeNull();
  });

  it("keeps the grid and its cells in step", () => {
    const rank = coerceRank({
      ...createBlankRank("ranking"),
      grid: { rows: 2, cols: 2 },
    }) as GridBoard;

    expect(rank.grid).toEqual({ rows: 2, cols: 2 });
    expect(rank.cells).toHaveLength(4);
  });

  it("carries a stored crop through unchanged", () => {
    const source = createBlankRank("ranking") as GridBoard;
    source.cells[0] = { ...source.cells[0], crop: { zoom: 1.4, x: 40, y: 62 } };

    const rank = coerceRank(source) as GridBoard;

    expect(rank.cells[0].crop).toEqual({ zoom: 1.4, x: 40, y: 62 });
  });
});
