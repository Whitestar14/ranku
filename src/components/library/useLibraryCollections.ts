import { useCallback, useState } from "react";
import { useStore, forgetCollectionInHistory } from "@/store/useStore";
import { useToast } from "@/context/ToastContext";
import { useDockState } from "@/state/dockState";
import type { ImageMeta, InboxCollection, InboxItem } from "@/types";

interface UseLibraryCollectionsOptions {
  collections: InboxCollection[];
  lastTargetCollectionId?: string;
  requestConfirm: (title: string, message: string, action: () => void) => void;
}

/** Manages collection renaming, deletion, smart-adding, and the collection picker flow. */
export function useLibraryCollections({
  collections,
  lastTargetCollectionId,
  requestConfirm,
}: UseLibraryCollectionsOptions) {
  const addToast = useToast();
  const deleteCollection = useStore((s) => s.deleteCollection);
  const renameCollection = useStore((s) => s.renameCollection);
  const moveItemsToCollection = useStore((s) => s.moveItemsToCollection);
  const handleAddToCollection = useStore((s) => s.handleAddToCollection);
  const handleUpdateLastTarget = useStore((s) => s.handleUpdateLastTarget);

  const setActiveTab = useDockState((s) => s.setActiveTab);
  const setExpanded = useDockState((s) => s.setExpanded);

  const [editingNameId, setEditingNameId] = useState<string | null>(null);
  const [tempName, setTempName] = useState("");
  /* The picker is a second step for the same poster, so the catalogue facts
     have to wait alongside the image. */
  const [pendingPicker, setPendingPicker] = useState<{
    imageSrc: string;
    meta?: ImageMeta;
    /** "move" relocates an existing library copy instead of adding one. */
    mode?: "add" | "move";
  } | null>(null);

  const commitCollectionRename = useCallback(
    (colId: string) => {
      if (tempName.trim()) renameCollection(colId, tempName);
      setEditingNameId(null);
    },
    [tempName, renameCollection],
  );

  const toastAddedToCollection = useCallback(
    (imageSrc: string, colId: string, meta?: ImageMeta) => {
      const colName =
        collections.find((c) => c.id === colId)?.name || "Collection";
      addToast("success", `Added to ${colName}`, "Change", () => {
        setPendingPicker({ imageSrc, meta });
        setActiveTab("picker");
      });
    },
    [collections, addToast, setActiveTab],
  );

  const handleSmartAdd = useCallback(
    (imageSrc: string, meta?: ImageMeta) => {
      if (
        lastTargetCollectionId &&
        collections.some((c) => c.id === lastTargetCollectionId)
      ) {
        const added = handleAddToCollection(
          imageSrc,
          lastTargetCollectionId,
          meta,
        );
        if (added)
          toastAddedToCollection(imageSrc, lastTargetCollectionId, meta);
        else addToast("info", "Already in the collection");
      } else {
        setPendingPicker({ imageSrc, meta });
        setActiveTab("picker");
      }
    },
    [
      lastTargetCollectionId,
      collections,
      handleAddToCollection,
      toastAddedToCollection,
      addToast,
      setActiveTab,
    ],
  );

  /** Opens the collection picker for an artwork already in the library. */
  const openCollectionPicker = useCallback(
    (imageSrc: string, meta?: ImageMeta) => {
      setPendingPicker({ imageSrc, meta, mode: "move" });
      setActiveTab("picker");
      setExpanded(true);
    },
    [setActiveTab, setExpanded],
  );

  const handleCollectionPick = useCallback(
    (colId: string) => {
      if (!pendingPicker) return;
      const { imageSrc, meta } = pendingPicker;

      if (pendingPicker.mode === "move") {
        const ids = collections
          .flatMap((c) => c.items)
          .filter((item) => item.imageSrc === imageSrc)
          .map((item) => item.id);
        if (ids.length) moveItemsToCollection(ids, colId);
        handleUpdateLastTarget(colId);
        setPendingPicker(null);
        setActiveTab("search");
        addToast(
          "success",
          `Moved to ${collections.find((c) => c.id === colId)?.name ?? "collection"}`,
        );
        return;
      }

      const added = handleAddToCollection(imageSrc, colId, meta);
      handleUpdateLastTarget(colId);
      setPendingPicker(null);
      setActiveTab("search");
      if (added) toastAddedToCollection(imageSrc, colId, meta);
      else addToast("info", "Already in the collection");
    },
    [
      pendingPicker,
      collections,
      moveItemsToCollection,
      handleAddToCollection,
      handleUpdateLastTarget,
      toastAddedToCollection,
      addToast,
      setActiveTab,
    ],
  );

  const requestDeleteCollection = useCallback(
    (col: { id: string; name: string; items: InboxItem[] }) => {
      const itemCount = col.items ? col.items.length : 0;
      const remove = () => {
        deleteCollection(col.id);
        forgetCollectionInHistory(col.id);
      };
      if (itemCount === 0) {
        remove();
        return;
      }
      requestConfirm(
        `Delete "${col.name}"?`,
        `The collection and its ${itemCount} item${itemCount === 1 ? "" : "s"} leave the Library. This can't be undone.`,
        remove,
      );
    },
    [requestConfirm, deleteCollection],
  );

  return {
    editingNameId,
    setEditingNameId,
    tempName,
    setTempName,
    commitCollectionRename,
    handleSmartAdd,
    openCollectionPicker,
    handleCollectionPick,
    requestDeleteCollection,
    moveItemsToCollection,
  };
}
