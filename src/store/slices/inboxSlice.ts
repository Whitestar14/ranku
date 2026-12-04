import { StateCreator } from "zustand";
import { AppState } from "../useStore";
import { ImageMeta, InboxCollection, InboxItem } from "@/types";
import {
  createId,
  createInboxItem,
  isImageTracked,
  trackImage,
} from "@/utils/storeUtils";

export interface InboxSlice {
  updateActiveCollection: (updates: Partial<InboxCollection>) => void;

  /** False when the image is already tracked in the dock. */
  handleAddToCollection: (
    imageSrc: string,
    collectionId: string,
    meta?: ImageMeta,
  ) => boolean;
  handleUpdateLastTarget: (colId: string) => void;
  handleRestoreItem: (item: InboxItem, collectionId: string) => void;
  /** False when the image is already tracked in the dock. */
  handleInboxUpload: (dataUrl: string) => boolean;
  switchCollection: (id: string) => void;
  addCollection: () => void;
  deleteCollection: (id: string) => void;
  renameCollection: (id: string, name: string) => void;
  removeInboxItem: (id: string) => void;
  removeInboxItems: (ids: string[]) => void;
  moveItemsToCollection: (itemIds: string[], targetColId: string) => void;
}

export const createInboxSlice: StateCreator<
  AppState,
  [["zustand/immer", never]],
  [],
  InboxSlice
> = (set, get) => ({
  updateActiveCollection: (updates) =>
    set((state) => {
      const collection = state.inbox.collections.find(
        (c) => c.id === state.inbox.activeCollectionId,
      );
      if (collection) Object.assign(collection, updates);
    }),

  handleAddToCollection: (imageSrc, collectionId, meta) => {
    if (isImageTracked(get().inbox, imageSrc, collectionId)) return false;
    let added = false;
    set((state) => {
      const col = state.inbox.collections.find((c) => c.id === collectionId);
      if (col) {
        col.items.unshift(createInboxItem(imageSrc, meta));
        added = true;
      }
    });
    return added;
  },
  handleUpdateLastTarget: (colId) =>
    set((state) => {
      state.inbox.lastTargetCollectionId = colId;
    }),
  handleRestoreItem: (item, collectionId) =>
    set((state) => {
      const col = state.inbox.collections.find((c) => c.id === collectionId);
      if (col && !col.items.some((i) => i.id === item.id)) {
        col.items.push(item);
      }
    }),
  handleInboxUpload: (dataUrl) => {
    if (isImageTracked(get().inbox, dataUrl)) return false;
    set((state) => {
      trackImage(state.inbox, dataUrl);
    });
    return true;
  },
  switchCollection: (id) =>
    set((state) => {
      state.inbox.activeCollectionId = id;
    }),
  addCollection: () =>
    set((state) => {
      const newId = createId("col");
      state.inbox.collections.push({
        id: newId,
        name: "New Collection",
        items: [],
      });
      state.inbox.activeCollectionId = newId;
    }),
  deleteCollection: (id) =>
    set((state) => {
      state.inbox.collections = state.inbox.collections.filter(
        (c) => c.id !== id,
      );
      if (state.inbox.activeCollectionId === id) {
        state.inbox.activeCollectionId = state.inbox.collections[0]?.id || "";
      }
    }),
  renameCollection: (id, name) =>
    set((state) => {
      const col = state.inbox.collections.find((c) => c.id === id);
      if (col) col.name = name;
    }),
  removeInboxItem: (id) =>
    set((state) => {
      state.inbox.collections.forEach((col) => {
        col.items = col.items.filter((i) => i.id !== id);
      });
    }),
  removeInboxItems: (ids) =>
    set((state) => {
      if (ids.length === 0) return;
      const doomed = new Set(ids);
      state.inbox.collections.forEach((col) => {
        col.items = col.items.filter((i) => !doomed.has(i.id));
      });
    }),
  moveItemsToCollection: (itemIds, targetColId) =>
    set((state) => {
      const targetCol = state.inbox.collections.find(
        (c) => c.id === targetColId,
      );
      if (!targetCol) return;

      const itemsToMove: InboxItem[] = [];

      state.inbox.collections.forEach((col) => {
        if (col.id === targetColId) return;
        const matching = col.items.filter((i) => itemIds.includes(i.id));
        if (matching.length > 0) {
          col.items = col.items.filter((i) => !itemIds.includes(i.id));
          itemsToMove.push(...matching);
        }
      });

      targetCol.items.unshift(...itemsToMove);
    }),
});
