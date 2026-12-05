import { StateCreator } from "zustand";
import { AppState } from "../useStore";
import type {
  CellData,
  Crop,
  ImageMeta,
  Rank,
  TransferSource,
  TransferTarget,
} from "@/types";
import { carriedMeta } from "@/utils/imageMeta";
import {
  createBlankCell,
  createInboxItem,
  findInboxItem,
  findInboxItems,
  targetCollectionId,
} from "@/utils/storeUtils";
import { checkDuplicateAndProceed } from "@/state/duplicateModalState";

/**
 * An artwork in flight. Its framing travels with it, so a poster does not
 * arrive in its new cell with the last occupant's crop.
 */
interface CarriedImage {
  imageSrc: string;
  meta?: ImageMeta;
  crop?: Crop;
}

const applyCrop = (target: CellData, source: CarriedImage) => {
  if (source.crop) target.crop = source.crop;
  else delete target.crop;
};

const clearSourceInDraft = (board: Rank, source: TransferSource) => {
  if (source.type === "cell" && board.type !== "tierlist") {
    const c = board.cells[source.index];
    if (!c) return;
    c.imageSrc = null;
    c.textLabel = undefined;
    c.rating = undefined;
    delete c.meta;
    delete c.crop;
  } else if (source.type === "tier" && board.type === "tierlist") {
    const r = board.tiers.find((tr) => tr.id === source.rowId);
    if (r) r.items = r.items.filter((i) => i.id !== source.itemId);
  }
};

export interface TransferSlice {
  handleItemTransfer: (
    source: TransferSource,
    target: TransferTarget,
    itemIds?: string[],
  ) => void;
}

export const createTransferSlice: StateCreator<
  AppState,
  [["zustand/immer", never]],
  [],
  TransferSlice
> = (set, get) => ({
  handleItemTransfer: (source, target, itemIds) => {
    const state = get();
    const activeRank = state.ranks[state.activeRankId];
    if (!activeRank) return;

    /* Each image travels with the facts that describe it, so a drop describes
       the artwork rather than the position it happened to land on. */
    let imagesToTransfer: CarriedImage[] = [];

    if (source.type === "cell") {
      if (activeRank.type === "tierlist") return;
      const cell = activeRank.cells[source.index];
      if (cell?.imageSrc) {
        imagesToTransfer.push({
          imageSrc: cell.imageSrc,
          meta: cell.meta,
          crop: cell.crop,
        });
      }
    } else if (source.type === "tier") {
      if (activeRank.type !== "tierlist") return;
      const row = activeRank.tiers.find((r) => r.id === source.rowId);
      const item = row?.items.find((i) => i.id === source.itemId);
      if (item?.imageSrc) {
        imagesToTransfer.push({
          imageSrc: item.imageSrc,
          meta: item.meta,
          crop: item.crop,
        });
      }
    } else if (source.type === "search") {
      imagesToTransfer.push({ imageSrc: source.imageSrc, meta: source.meta });
    } else if (source.type === "inbox") {
      if (itemIds && itemIds.length > 0) {
        const validItems = findInboxItems(
          state.inbox,
          itemIds,
          source.collectionId,
        );
        imagesToTransfer = validItems.map((i) => ({
          imageSrc: i.imageSrc,
          meta: carriedMeta(i.meta, i.createdAt),
        }));
      } else if (source.itemId) {
        const item = findInboxItem(
          state.inbox,
          source.itemId,
          source.collectionId,
        );
        if (item) {
          imagesToTransfer.push({
            imageSrc: item.imageSrc,
            meta: carriedMeta(item.meta, item.createdAt),
          });
        }
      } else {
        return;
      }
    }

    if (imagesToTransfer.length === 0) return;

    const carried = imagesToTransfer[0];
    const { imageSrc, meta } = carried;

    const executeTransfer = () => {
      set((draft) => {
        const board = draft.ranks[draft.activeRankId];
        if (!board) return;

        // Compute intra-row index shift before removing the dragged tier item.
        let insertIdx = target.type === "tier" ? target.targetIndex : -1;
        if (
          board.type === "tierlist" &&
          source.type === "tier" &&
          target.type === "tier" &&
          source.rowId === target.rowId &&
          insertIdx !== -1
        ) {
          const sRow = board.tiers.find((r) => r.id === source.rowId);
          const originalIdx = sRow?.items.findIndex(
            (i) => i.id === source.itemId,
          );
          if (
            originalIdx !== undefined &&
            originalIdx !== -1 &&
            originalIdx < insertIdx
          ) {
            insertIdx -= 1;
          }
        }

        // File search drops into the library only when the transfer actually commits.
        if (source.type === "search") {
          const col = draft.inbox.collections.find(
            (c) => c.id === targetCollectionId(draft.inbox),
          );
          if (col && !col.items.some((i) => i.imageSrc === source.imageSrc)) {
            col.items.push(createInboxItem(source.imageSrc, source.meta));
          }
        }

        clearSourceInDraft(board, source);

        if (target.type === "inbox") {
          if (source.type !== "inbox" && source.type !== "search") {
            const col = draft.inbox.collections.find(
              (c) => c.id === targetCollectionId(draft.inbox),
            );
            if (col) {
              // Never re-add an image the library already holds.
              const tracked = new Set<string>();
              draft.inbox.collections.forEach((c) =>
                c.items.forEach((i) => tracked.add(i.imageSrc)),
              );
              imagesToTransfer.forEach(({ imageSrc: img, meta: imgMeta }) => {
                if (tracked.has(img)) return;
                tracked.add(img);
                col.items.push(createInboxItem(img, imgMeta));
              });
            }
          }
        } else if (target.type === "cell") {
          if (board.type === "tierlist") return;
          const c = board.cells[target.index];
          if (c) {
            c.imageSrc = imageSrc;
            /* The old description and framing belong to the image that just left. */
            if (meta) c.meta = meta;
            else delete c.meta;
            applyCrop(c, carried);
          }
        } else if (target.type === "tier") {
          if (board.type !== "tierlist") return;
          const row = board.tiers.find((r) => r.id === target.rowId);
          if (row) {
            const itemsToAdd: CellData[] = imagesToTransfer.map((carry) => ({
              ...createBlankCell(),
              imageSrc: carry.imageSrc,
              ...(carry.meta ? { meta: carry.meta } : {}),
              ...(carry.crop ? { crop: carry.crop } : {}),
            }));

            if (insertIdx === -1 || insertIdx >= row.items.length) {
              row.items.push(...itemsToAdd);
            } else {
              row.items.splice(insertIdx, 0, ...itemsToAdd);
            }
          }
        }
        board.updatedAt = Date.now();
      });
    };

    const cameFromBoard = source.type === "cell" || source.type === "tier";
    if (!cameFromBoard && (target.type === "tier" || target.type === "cell")) {
      checkDuplicateAndProceed(imageSrc, executeTransfer);
    } else {
      executeTransfer();
    }
  },
});
