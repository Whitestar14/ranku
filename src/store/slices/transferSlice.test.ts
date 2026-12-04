import { beforeEach, describe, expect, it, vi } from "vitest";
import type {
  CellData,
  GridBoard,
  InboxItem,
  ListBoard,
  ProjectType,
  Rank,
  TierBoard,
} from "@/types";
import { createBlankRank } from "@/utils/storage";

/* The store persists to IndexedDB, which does not exist in a node test. The
   write path is not what these tests are about. */
vi.mock("idb-keyval", () => ({
  /* Ranku opens its own store; these tests never read or write it. */
  createStore: () => ({}),
  entries: async () => [],
  get: async () => undefined,
  set: async () => undefined,
  del: async () => undefined,
  keys: async () => [],
}));

const { useStore } = await import("@/store/useStore");

const COLLECTION = "col-general";

const resetStore = (type: ProjectType = "ranking"): Rank => {
  const rank = createBlankRank(type);
  useStore.setState({
    activeRankId: rank.id,
    ranks: { [rank.id]: rank },
    inbox: {
      collections: [{ id: COLLECTION, name: "General", items: [] }],
      activeCollectionId: COLLECTION,
      lastTargetCollectionId: COLLECTION,
    },
    preferences: {
      ...useStore.getState().preferences,
      skipDuplicateWarning: false,
    },
  });
  return rank;
};

const activeRank = (): Rank =>
  useStore.getState().ranks[useStore.getState().activeRankId];

const cellBoard = (): GridBoard | ListBoard => {
  const rank = activeRank();
  if (rank.type === "tierlist") throw new Error("expected a cell board");
  return rank;
};

const tierBoard = (): TierBoard => {
  const rank = activeRank();
  if (rank.type !== "tierlist") throw new Error("expected a tier board");
  return rank;
};

const setCell = (index: number, patch: Partial<CellData>) => {
  const rank = cellBoard();
  const state = useStore.getState();
  const cells = rank.cells.map((cell, i) =>
    i === index ? { ...cell, ...patch } : cell,
  );
  useStore.setState({
    ranks: { ...state.ranks, [rank.id]: { ...rank, cells } },
  });
};

const inboxItems = (): InboxItem[] =>
  useStore.getState().inbox.collections[0].items;

const searchMeta = {
  provider: "anilist" as const,
  providerId: "anilist:1",
  title: "Cowboy Bebop",
};

const crop = { zoom: 1.6, x: 42, y: 68 };

describe("metadata travels with artwork", () => {
  beforeEach(() => {
    resetStore();
  });

  it("keeps catalogue facts when a search result lands on a cell", () => {
    useStore
      .getState()
      .handleItemTransfer(
        { type: "search", imageSrc: "https://cdn/a.jpg", meta: searchMeta },
        { type: "cell", index: 0 },
      );

    expect(cellBoard().cells[0].meta).toEqual(searchMeta);
    expect(inboxItems()[0].meta).toEqual(searchMeta);
  });

  it("stamps the added date when the library sends an image to a cell", () => {
    const item: InboxItem = {
      id: "inbox-1",
      imageSrc: "https://cdn/b.jpg",
      createdAt: 1_700,
      meta: { provider: "myanimelist", title: "Bebop" },
    };
    useStore.setState((state) => ({
      inbox: {
        ...state.inbox,
        collections: [{ ...state.inbox.collections[0], items: [item] }],
      },
    }));

    useStore
      .getState()
      .handleItemTransfer(
        { type: "inbox", collectionId: COLLECTION, itemId: item.id },
        { type: "cell", index: 1 },
      );

    expect(cellBoard().cells[1].meta).toEqual({
      provider: "myanimelist",
      title: "Bebop",
      addedAt: 1_700,
    });
  });

  it("describes a fresh board image instead of inheriting the old description", () => {
    setCell(0, {
      imageSrc: "https://cdn/old.jpg",
      meta: searchMeta,
      crop,
    });

    useStore
      .getState()
      .handleItemTransfer(
        { type: "search", imageSrc: "https://cdn/new.jpg" },
        { type: "cell", index: 0 },
      );

    expect(cellBoard().cells[0].imageSrc).toBe("https://cdn/new.jpg");
    expect(cellBoard().cells[0].meta).toBeUndefined();
    expect(cellBoard().cells[0].crop).toBeUndefined();
  });

  it("carries metadata back to the library when the image leaves the board", () => {
    setCell(2, { imageSrc: "https://cdn/c.jpg", meta: searchMeta });

    useStore
      .getState()
      .handleItemTransfer({ type: "cell", index: 2 }, { type: "inbox" });

    expect(inboxItems()).toHaveLength(1);
    expect(inboxItems()[0].meta).toEqual(searchMeta);
    expect(cellBoard().cells[2].meta).toBeUndefined();
  });

  it("adds metadata to a new tier item", () => {
    resetStore("tierlist");
    const rowId = tierBoard().tiers[0].id;

    useStore
      .getState()
      .handleItemTransfer(
        { type: "search", imageSrc: "https://cdn/d.jpg", meta: searchMeta },
        { type: "tier", rowId, targetIndex: -1 },
      );

    const row = tierBoard().tiers.find((r) => r.id === rowId);
    expect(row?.items[0].meta).toEqual(searchMeta);
  });
});

describe("framing travels with artwork", () => {
  beforeEach(() => {
    resetStore();
  });

  it("moves a crop to the cell the artwork lands in", () => {
    setCell(0, { imageSrc: "https://cdn/a.jpg", crop });

    useStore
      .getState()
      .handleItemTransfer(
        { type: "cell", index: 0 },
        { type: "cell", index: 3 },
      );

    expect(cellBoard().cells[3].imageSrc).toBe("https://cdn/a.jpg");
    expect(cellBoard().cells[3].crop).toEqual(crop);
    expect(cellBoard().cells[0].imageSrc).toBeNull();
    expect(cellBoard().cells[0].crop).toBeUndefined();
  });

  it("swaps the crop along with the artwork", () => {
    setCell(0, { imageSrc: "https://cdn/a.jpg", crop });
    setCell(1, { imageSrc: "https://cdn/b.jpg" });

    useStore.getState().handleSwapCells(0, 1);

    expect(cellBoard().cells[1].imageSrc).toBe("https://cdn/a.jpg");
    expect(cellBoard().cells[1].crop).toEqual(crop);
    expect(cellBoard().cells[0].crop).toBeUndefined();
  });

  it("keeps the crop on an item moved into a tier row", () => {
    resetStore("tierlist");
    const rowId = tierBoard().tiers[0].id;

    useStore
      .getState()
      .handleItemTransfer(
        { type: "search", imageSrc: "https://cdn/e.jpg" },
        { type: "tier", rowId, targetIndex: -1 },
      );
    const item = tierBoard().tiers[0].items[0];
    useStore.getState().handleUpdateTierItem(rowId, item.id, { crop });

    const otherRow = tierBoard().tiers[1].id;
    useStore
      .getState()
      .handleItemTransfer(
        { type: "tier", rowId, itemId: item.id },
        { type: "tier", rowId: otherRow, targetIndex: -1 },
      );

    const moved = tierBoard().tiers[1].items[0];
    expect(moved.imageSrc).toBe("https://cdn/e.jpg");
    expect(moved.crop).toEqual(crop);
  });

  it("keeps a list row's crop when the row is reordered", () => {
    resetStore("list");
    setCell(0, { imageSrc: "https://cdn/a.jpg", crop });

    useStore.getState().handleReorderCells(0, 2);

    const board = cellBoard();
    expect(board.cells[2].imageSrc).toBe("https://cdn/a.jpg");
    expect(board.cells[2].crop).toEqual(crop);
  });
});

describe("metadata is dropped with the artwork", () => {
  beforeEach(() => {
    resetStore();
  });

  it("clears metadata when a cell is emptied", () => {
    setCell(0, { imageSrc: "https://cdn/a.jpg", meta: searchMeta, crop });

    useStore.getState().handleCellClear(0);

    expect(cellBoard().cells[0].imageSrc).toBeNull();
    expect(cellBoard().cells[0].meta).toBeUndefined();
    expect(cellBoard().cells[0].crop).toBeUndefined();
  });

  it("follows the image when two cells swap", () => {
    setCell(0, { imageSrc: "https://cdn/a.jpg", meta: searchMeta });
    setCell(1, { imageSrc: "https://cdn/b.jpg" });

    useStore.getState().handleSwapCells(0, 1);

    expect(cellBoard().cells[1].meta).toEqual(searchMeta);
    expect(cellBoard().cells[0].meta).toBeUndefined();
  });

  it("marks an uploaded file as local and files it in the library", () => {
    useStore.getState().handleCellUpload(0, "data:image/webp;base64,AAAA");

    const meta = cellBoard().cells[0].meta;
    expect(meta?.provider).toBe("local");
    expect(meta?.addedAt).toBeTypeOf("number");
    expect(inboxItems()[0].meta).toEqual(meta);
  });

  it("does not let a stale description survive an upload", () => {
    setCell(0, { imageSrc: "https://cdn/a.jpg", meta: searchMeta });

    useStore.getState().handleCellUpload(0, "data:image/webp;base64,AAAA");

    expect(cellBoard().cells[0].meta?.provider).toBe("local");
    expect(cellBoard().cells[0].meta?.providerId).toBeUndefined();
  });

  it("keeps metadata on the library copy when a cell is recalled", () => {
    setCell(0, { imageSrc: "https://cdn/a.jpg", meta: searchMeta });

    useStore.getState().handleRecallFromBoard("https://cdn/a.jpg");

    expect(cellBoard().cells[0].imageSrc).toBeNull();
    expect(inboxItems()).toHaveLength(1);
    expect(inboxItems()[0].meta).toEqual(searchMeta);
  });

  it("keeps metadata on the library copy when a tier item is recalled", () => {
    resetStore("tierlist");
    const rowId = tierBoard().tiers[0].id;
    useStore
      .getState()
      .handleItemTransfer(
        { type: "search", imageSrc: "https://cdn/a.jpg", meta: searchMeta },
        { type: "tier", rowId, targetIndex: -1 },
      );
    /* A search drop also files the poster; empty the library so the recall is
       what has to supply the metadata. */
    useStore.setState((state) => ({
      inbox: {
        ...state.inbox,
        collections: [{ ...state.inbox.collections[0], items: [] }],
      },
    }));

    useStore.getState().handleRecallFromBoard("https://cdn/a.jpg");

    const row = tierBoard().tiers.find((r) => r.id === rowId);
    expect(row?.items).toHaveLength(0);
    expect(inboxItems()[0].meta).toEqual(searchMeta);
  });
});

describe("board shaping", () => {
  beforeEach(() => {
    resetStore();
  });

  it("resizes a grid and keeps its tiles in place", () => {
    useStore.getState().handleCellUpload(0, "https://cdn/a.jpg");
    useStore.getState().handleGridChange({ rows: 2, cols: 2 });

    const board = cellBoard() as GridBoard;
    expect(board.grid).toEqual({ rows: 2, cols: 2 });
    expect(board.cells).toHaveLength(4);
    expect(board.cells[0].imageSrc).toBe("https://cdn/a.jpg");
  });

  it("refuses to change a list's length on a grid board", () => {
    useStore.getState().handleListLength(8);
    expect(cellBoard().cells).toHaveLength(9);
  });

  it("grows and shrinks a list by its rows", () => {
    resetStore("list");

    useStore.getState().handleListLength(8);
    expect(cellBoard().cells).toHaveLength(8);

    useStore.getState().handleListLength(3);
    expect(cellBoard().cells).toHaveLength(3);
  });

  it("removes a single list row atomically and keeps the last row", () => {
    resetStore("list");
    setCell(0, { textLabel: "First" });
    setCell(1, { textLabel: "Second" });
    setCell(2, { textLabel: "Third" });

    useStore.getState().handleRemoveCell(1);
    expect(cellBoard().cells).toHaveLength(4);
    expect(cellBoard().cells[0].textLabel).toBe("First");
    expect(cellBoard().cells[1].textLabel).toBe("Third");

    useStore.getState().handleListLength(1);
    useStore.getState().handleRemoveCell(0);
    expect(cellBoard().cells).toHaveLength(1);
  });

  it("ignores foreign-board fields when patching a rank", () => {
    const rank = resetStore("tierlist") as TierBoard;
    useStore.getState().updateActiveRank({
      title: "Renamed",
      // `cellWidth` belongs to grid boards, not tier lists.
      cellWidth: 280,
    });

    const updated = useStore.getState().ranks[rank.id] as unknown as Record<
      string,
      unknown
    >;
    expect(updated.title).toBe("Renamed");
    expect("cellWidth" in updated).toBe(false);
  });
});

describe("atomic transfers and duplicate handling", () => {
  beforeEach(() => {
    resetStore();
  });

  it("does not file a search result into the inbox if a duplicate prompt is cancelled", async () => {
    const { useDuplicateModalState } = await import(
      "@/state/duplicateModalState"
    );
    setCell(0, { imageSrc: "https://cdn/dup.jpg" });

    useStore
      .getState()
      .handleItemTransfer(
        { type: "search", imageSrc: "https://cdn/dup.jpg", meta: searchMeta },
        { type: "cell", index: 1 },
      );

    expect(useDuplicateModalState.getState().isOpen).toBe(true);
    expect(inboxItems()).toHaveLength(0);

    useDuplicateModalState.getState().close();
    expect(inboxItems()).toHaveLength(0);
    expect(cellBoard().cells[1].imageSrc).toBeNull();
  });

  it("reorders a tier item earlier in the same row accurately", () => {
    resetStore("tierlist");
    const rowId = tierBoard().tiers[0].id;
    ["a.jpg", "b.jpg", "c.jpg"].forEach((name) => {
      useStore
        .getState()
        .handleItemTransfer(
          { type: "search", imageSrc: `https://cdn/${name}` },
          { type: "tier", rowId, targetIndex: -1 },
        );
    });

    const items = tierBoard().tiers[0].items;
    useStore
      .getState()
      .handleItemTransfer(
        { type: "tier", rowId, itemId: items[2].id },
        { type: "tier", rowId, targetIndex: 0 },
      );

    expect(tierBoard().tiers[0].items.map((i) => i.imageSrc)).toEqual([
      "https://cdn/c.jpg",
      "https://cdn/a.jpg",
      "https://cdn/b.jpg",
    ]);
  });

  it("removes multiple inbox items in one update", () => {
    useStore.getState().handleInboxUpload("https://cdn/1.jpg");
    useStore.getState().handleInboxUpload("https://cdn/2.jpg");
    useStore.getState().handleInboxUpload("https://cdn/3.jpg");

    const [third, second] = inboxItems();
    useStore.getState().removeInboxItems([third.id, second.id]);

    expect(inboxItems().map((i) => i.imageSrc)).toEqual(["https://cdn/1.jpg"]);
  });
});
