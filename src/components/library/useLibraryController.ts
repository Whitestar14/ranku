import { useCallback, useEffect, useMemo, useState } from "react";
import { useStore } from "@/store/useStore";
import { useShallow } from "zustand/react/shallow";
import { useToast } from "@/context/ToastContext";
import { useImagePresenceSets } from "@/hooks/useImagePresenceSets";
import type { ImageSourcePreference, InboxItem } from "@/types";
import type { SearchMode } from "@/core/metadata";
import { useBoardInteractionState } from "@/state/interactionState";
import { useDockState } from "@/state/dockState";
import { useLibraryIngest } from "./useLibraryIngest";
import { useLibraryCollections } from "./useLibraryCollections";

export function useLibraryController(
  requestConfirm: (title: string, message: string, action: () => void) => void,
) {
  const addToast = useToast();
  const { inboxImageSet: usedImageSrcs, boardImageSet: usedOnBoard } =
    useImagePresenceSets();

  const {
    collections,
    activeCollectionId,
    lastTargetCollectionId,
    switchCollection,
    addCollection,
    removeInboxItem,
    removeInboxItems,
    handleItemTransfer,
    handleRecallFromBoard,
    handleRestoreItem,
    searchSource,
    updatePreferences,
  } = useStore(
    useShallow((s) => ({
      collections: s.inbox.collections,
      activeCollectionId: s.inbox.activeCollectionId,
      lastTargetCollectionId: s.inbox.lastTargetCollectionId,
      switchCollection: s.switchCollection,
      addCollection: s.addCollection,
      removeInboxItem: s.removeInboxItem,
      removeInboxItems: s.removeInboxItems,
      handleItemTransfer: s.handleItemTransfer,
      handleRecallFromBoard: s.handleRecallFromBoard,
      handleRestoreItem: s.handleRestoreItem,
      searchSource: (s.preferences.imageSource ??
        "auto") as ImageSourcePreference,
      updatePreferences: s.updatePreferences,
    })),
  );

  const {
    interactionState,
    placement,
    setPlacement,
    isDraggingFromDock,
    setIsDraggingFromDock,
  } = useBoardInteractionState(
    useShallow((s) => ({
      interactionState: s.interactionState,
      placement: s.placement,
      setPlacement: s.setPlacement,
      isDraggingFromDock: s.isDraggingFromDock,
      setIsDraggingFromDock: s.setIsDraggingFromDock,
    })),
  );

  const {
    activeTab,
    setActiveTab,
    isExpanded,
    setExpanded,
    toggleDock,
    expandDock,
  } = useDockState(
    useShallow((s) => ({
      activeTab: s.activeTab,
      setActiveTab: s.setActiveTab,
      isExpanded: s.isExpanded,
      setExpanded: s.setExpanded,
      toggleDock: s.toggleDock,
      expandDock: s.expandDock,
    })),
  );

  const [searchQuery, setSearchQuery] = useState("");
  const [searchMode, setSearchMode] = useState<SearchMode>("characters");
  const [isDragOver, setIsDragOver] = useState(false);
  const [selectedItemIds, setSelectedItemIds] = useState<Set<string>>(
    new Set(),
  );

  const ingest = useLibraryIngest();
  const collectionCtrl = useLibraryCollections({
    collections,
    lastTargetCollectionId,
    requestConfirm,
  });

  const allItems = useMemo(
    () => collections.flatMap((c) => c.items),
    [collections],
  );

  const activeCollection = collections.find((c) => c.id === activeCollectionId);
  const currentItems =
    activeCollectionId === "all-images"
      ? allItems
      : activeCollection?.items || [];
  const isAllView = activeCollectionId === "all-images";

  useEffect(() => {
    setSelectedItemIds(new Set());
    setPlacement(null);
  }, [activeCollectionId, activeTab, setPlacement]);

  /* Placement is a deliberate mode; leaving the dock or its tab ends it. */
  useEffect(() => {
    if (!placement) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPlacement(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [placement, setPlacement]);

  /* Choosing a board target switches to placing; it cancels the bulk bar. */
  useEffect(() => {
    if (
      interactionState?.type === "cell" ||
      interactionState?.type === "tier-item"
    ) {
      setSelectedItemIds((prev) => (prev.size === 0 ? prev : new Set()));
    }
  }, [interactionState]);

  const collectionIdForActions = isAllView ? "all-images" : activeCollectionId;

  const clearSelection = useCallback(() => {
    setSelectedItemIds((prev) => (prev.size === 0 ? prev : new Set()));
  }, []);

  const startPlacement = useCallback(
    (itemId: string) => {
      const item = collections
        .flatMap((c) => c.items)
        .find((i) => i.id === itemId);
      if (!item) return;
      setPlacement({
        itemId: item.id,
        collectionId: collectionIdForActions,
        imageSrc: item.imageSrc,
      });
      setSelectedItemIds(new Set());
    },
    [collections, collectionIdForActions, setPlacement],
  );

  const cancelPlacement = useCallback(() => setPlacement(null), [setPlacement]);

  const handleItemClick = useCallback(
    (_e: React.MouseEvent, itemId: string) => {
      const ui = useBoardInteractionState.getState();

      /* Already carrying an image: tapping another one swaps what is carried. */
      if (ui.placement) {
        const item = collections
          .flatMap((c) => c.items)
          .find((i) => i.id === itemId);
        if (item) {
          ui.setPlacement({
            itemId: item.id,
            collectionId: collectionIdForActions,
            imageSrc: item.imageSrc,
          });
        }
        return;
      }

      setSelectedItemIds((prev) => {
        const next = new Set(prev);
        if (next.has(itemId)) next.delete(itemId);
        else next.add(itemId);
        return next;
      });
    },
    [collections, collectionIdForActions],
  );

  const handleBulkDelete = useCallback(() => {
    if (selectedItemIds.size === 0) return;
    const ids = Array.from(selectedItemIds);
    const n = ids.length;
    requestConfirm(
      `Delete ${n} item${n > 1 ? "s" : ""}?`,
      "They leave the Library. Boards that use them keep their copies. Undo brings them back.",
      () => {
        removeInboxItems(ids);
        clearSelection();
        addToast("info", `Removed ${n} items`);
      },
    );
  }, [
    selectedItemIds,
    removeInboxItems,
    addToast,
    requestConfirm,
    clearSelection,
  ]);

  /** Takes the poster off the board and leaves it in the library. */
  const handleRecall = useCallback(
    (imageSrc: string) => {
      handleRecallFromBoard(imageSrc);
      addToast("info", "Returned to stash");
    },
    [handleRecallFromBoard, addToast],
  );

  const handleDeleteItem = useCallback(
    (item: InboxItem) => {
      removeInboxItem(item.id);
      let originCollectionId = activeCollectionId;
      if (isAllView) {
        const foundCol = collections.find((c) =>
          c.items.some((i) => i.id === item.id),
        );
        if (foundCol) originCollectionId = foundCol.id;
      }
      addToast("info", "Image removed from stash", "Undo", () => {
        handleRestoreItem(item, originCollectionId);
      });
    },
    [
      removeInboxItem,
      activeCollectionId,
      isAllView,
      collections,
      addToast,
      handleRestoreItem,
    ],
  );

  /** Drops the library copies of an artwork shown in the search pane. */
  const removeByImageSrc = useCallback(
    (imageSrc: string) => {
      collections
        .flatMap((c) => c.items)
        .filter((item) => item.imageSrc === imageSrc)
        .forEach(handleDeleteItem);
    },
    [collections, handleDeleteItem],
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragOver(false);

      if (activeTab === "stash" && !isAllView) {
        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
          ingest.ingestFiles(e.dataTransfer.files);
          if (!isExpanded) setExpanded(true);
          return;
        }
      }

      const dragData = e.dataTransfer.getData("application/json");
      if (dragData) {
        try {
          const source = JSON.parse(dragData) as { type?: string };
          if (source.type === "cell") {
            handleItemTransfer(
              { type: "cell", index: (source as { index: number }).index },
              { type: "inbox" },
            );
            expandDock(400);
          } else if (source.type === "tier-item") {
            const t = source as { rowId: string; itemId: string };
            handleItemTransfer(
              { type: "tier", rowId: t.rowId, itemId: t.itemId },
              { type: "inbox" },
            );
            expandDock(400);
          }
        } catch {
          /* ignore */
        }
      }
    },
    [
      activeTab,
      isAllView,
      isExpanded,
      ingest,
      setExpanded,
      handleItemTransfer,
      expandDock,
    ],
  );

  /** A drag the app did not start: a desktop file or another window's image. */
  const handleDragEnter = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragOver(true);
      // Open the dock so a collapsed bar is not a 48px target you have to hit.
      if (!isExpanded) setExpanded(true);
    },
    [isExpanded, setExpanded],
  );

  const handleDragOver = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = "copy";
      setIsDragOver(true);
      if (!isExpanded) setExpanded(true);
    },
    [isExpanded, setExpanded],
  );

  const handleDragLeave = useCallback(() => setIsDragOver(false), []);

  return {
    fileInputRef: ingest.fileInputRef,
    collections,
    activeCollectionId,
    lastTargetCollectionId,
    interactionState,
    placement,
    startPlacement,
    cancelPlacement,
    switchCollection,
    addCollection,
    renameCollection: useStore.getState().renameCollection,
    usedImageSrcs,
    usedOnBoard,
    currentItems,
    isAllView,
    activeTab,
    setActiveTab,
    isExpanded,
    setIsExpanded: setExpanded,
    searchQuery,
    setSearchQuery,
    searchMode,
    setSearchMode,
    searchSource,
    setSearchSource: (source: ImageSourcePreference) =>
      updatePreferences({ imageSource: source }),
    editingNameId: collectionCtrl.editingNameId,
    setEditingNameId: collectionCtrl.setEditingNameId,
    tempName: collectionCtrl.tempName,
    setTempName: collectionCtrl.setTempName,
    commitCollectionRename: collectionCtrl.commitCollectionRename,
    selectedItemIds,
    clearSelection,
    isDragOver,
    setIsDragOver,
    handleItemClick,
    handleBulkDelete,
    handleSmartAdd: collectionCtrl.handleSmartAdd,
    handleDeleteItem,
    removeByImageSrc,
    openCollectionPicker: collectionCtrl.openCollectionPicker,
    handleRecall,
    handleDrop,
    handleDragEnter,
    handleDragOver,
    handleDragLeave,
    toggleExpand: toggleDock,
    handleCollectionPick: collectionCtrl.handleCollectionPick,
    requestDeleteCollection: collectionCtrl.requestDeleteCollection,
    moveItemsToCollection: collectionCtrl.moveItemsToCollection,
    onFileInputChange: ingest.onFileInputChange,
    setIsDraggingFromDock,
    isDraggingFromDock,
  };
}
