import { useCallback, useMemo, useRef, useState } from "react";
import type { CellData } from "@/types";
import { usePanZoom } from "@/hooks/usePanZoom";
import { useCellInteraction } from "@/hooks/useCellInteraction";
import { useCellMediaUpload } from "@/hooks/useCellMediaUpload";
import { useDropPulse, useIsDragging } from "@/state/dragState";
import { useCropState } from "@/state/cropState";
import { useImageTransferActions } from "@/hooks/useImageTransferActions";
import { DRAG_TYPE } from "@/constants/drag";
import { openImageInfo } from "@/state/imageInfoState";
import { useTileMenu } from "./useTileMenu";
import { useTileFileDrop } from "./useTileFileDrop";

/** How a grid tile, list row, or tier item routes a change. */
export interface TileAdapter {
  index: number;
  item: CellData | undefined;
  aspectRatio: string;
  previewWidth?: number;
  rowId?: string;
  isRow?: boolean;
  selectable?: boolean;
  draggableWhenEmpty?: boolean;
  cellId?: string;
  update: (patch: Partial<CellData>) => void;
  setImage: (src: string) => void;
  importFromUrl?: (url: string) => void;
  returnToLibrary: () => void;
  filename: string;
}

/** The placement an overlay works in, read from the artwork's stored crop. */
const parsePlacement = (item: CellData | undefined) => ({
  zoom: item?.crop?.zoom,
  posX: item?.crop?.x,
  posY: item?.crop?.y,
});

/** Shared behavior for every position that can hold an image. */
export function useTile(adapter: TileAdapter) {
  const {
    index,
    item,
    aspectRatio,
    previewWidth,
    rowId,
    isRow,
    selectable = true,
    draggableWhenEmpty,
    update,
    setImage,
    importFromUrl,
    returnToLibrary,
    filename,
  } = adapter;

  const { copyImage, downloadImage } = useImageTransferActions();
  const openCropSession = useCropState((state) => state.open);
  const tileRef = useRef<HTMLDivElement>(null);
  /* A callback ref: the art frame mounts after the first render, and a plain ref
     would keep handing usePanZoom null. */
  const [imageNode, setImageNode] = useState<HTMLDivElement | null>(null);
  const imageRef = useCallback((node: HTMLDivElement | null) => {
    setImageNode(node);
  }, []);
  const panRef = useMemo(() => ({ current: imageNode }), [imageNode]);

  const {
    isSelected: rawSelected,
    handleInteraction,
    clearInteraction,
    place,
  } = useCellInteraction({
    type: rowId ? "tier-item" : "cell",
    index,
    rowId,
    itemId: item?.id,
  });
  const isSelected = selectable && rawSelected;

  const { fileInputRef, triggerPicker, handleFileChange } = useCellMediaUpload(
    (src) => {
      setImage(src);
      clearInteraction();
    },
  );

  const hasImage = !!item?.imageSrc;

  /* A selected tile is being adjusted, so its artwork can be dragged to pan.
     The wheel stays with the page, and the placement is written back once the
     gesture settles so a move carries it and a reload keeps it. */
  const {
    imageStyle,
    canPan,
    didPan,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
    handlePointerCancel,
  } = usePanZoom(parsePlacement(item), panRef, {
    interactive: isSelected && hasImage,
    wheel: false,
    onCommit: ({ zoom, posX, posY }) =>
      update({
        crop: { zoom, x: Math.round(posX), y: Math.round(posY) },
      }),
  });

  const openCrop = useCallback(() => {
    if (!item?.imageSrc) return;
    const placement = parsePlacement(item);
    openCropSession({
      imageSrc: item.imageSrc,
      aspectRatio,
      zoom: placement.zoom ?? 1,
      posX: placement.posX,
      posY: placement.posY,
      onSave: ({ zoom, posX, posY }) =>
        update({
          crop: { zoom, x: Math.round(posX), y: Math.round(posY) },
        }),
    });
  }, [item, aspectRatio, update, openCropSession]);

  const cellId =
    adapter.cellId ??
    (rowId
      ? `tier-drop-${rowId}-${item?.id ?? index}`
      : `cell-drop-${item?.id ?? index}`);
  const dropPulse = useDropPulse(cellId);

  const setNodeRef = useCallback((node: HTMLDivElement | null) => {
    (tileRef as React.MutableRefObject<HTMLDivElement | null>).current = node;
  }, []);

  const dragId = rowId
    ? `tier-drag-${rowId}-${item?.id}`
    : `cell-drag-${item?.id ?? index}`;

  const dragData = useMemo(
    () =>
      rowId
        ? {
            type: DRAG_TYPE.TIER_ITEM,
            rowId,
            id: item?.id,
            imageSrc: item?.imageSrc,
            width: tileRef.current?.offsetWidth || previewWidth,
            aspectRatio,
          }
        : {
            type: DRAG_TYPE.CELL,
            index,
            isRow,
            imageSrc: item?.imageSrc,
            textLabel: item?.textLabel,
            rating: item?.rating,
            width: tileRef.current?.offsetWidth || previewWidth,
            aspectRatio,
          },
    [
      rowId,
      item?.id,
      item?.imageSrc,
      item?.textLabel,
      item?.rating,
      previewWidth,
      aspectRatio,
      index,
      isRow,
    ],
  );

  const panArmed = isSelected && canPan;
  const dragDisabled = (!hasImage && !draggableWhenEmpty) || panArmed;

  /* A pan ends where the pointer was released, and the click that follows is
     the tail of that gesture rather than a tap. The window is time-based so a
     later tap is never swallowed by a gesture that already finished. */
  const suppressClickUntil = useRef(0);

  const activate = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      if (performance.now() < suppressClickUntil.current) return;
      handleInteraction(e.clientX, e.clientY, e.target as HTMLElement);
    },
    [handleInteraction],
  );

  const handleDoubleClick = useCallback(
    (e: React.MouseEvent) => {
      if (!hasImage) return;
      e.stopPropagation();
      triggerPicker();
    },
    [hasImage, triggerPicker],
  );

  const handleDownload = useCallback(() => {
    if (!item?.imageSrc) return;
    downloadImage(item.imageSrc, filename);
  }, [item?.imageSrc, filename, downloadImage]);

  const handleCopy = useCallback(() => {
    if (!item?.imageSrc) return;
    copyImage(item.imageSrc);
  }, [item?.imageSrc, copyImage]);

  /** The board's own copy of Image Info, describing the artwork in this slot. */
  const handleImageInfo = useCallback(() => {
    if (!item?.imageSrc) return;
    openImageInfo({
      id: item.id,
      imageSrc: item.imageSrc,
      meta: item.meta,
      createdAt: item.meta?.addedAt ?? Date.now(),
    });
  }, [item?.id, item?.imageSrc, item?.meta]);

  const fileDrop = useTileFileDrop({
    setImage,
    importFromUrl,
    clearInteraction,
  });

  const menu = useTileMenu({
    tileRef,
    hasImage,
    isSelected,
    onCropAdjust: openCrop,
    onDownload: handleDownload,
    onCopy: handleCopy,
    onImageInfo: handleImageInfo,
    onReturnToLibrary: returnToLibrary,
    onChooseFile: triggerPicker,
    onFromUrl: fileDrop.openUrlModal,
  });

  /* only a selected + zoomed image can be panned. */
  const panHandlers = panArmed
    ? {
        onPointerDown: handlePointerDown,
        onPointerMove: handlePointerMove,
        onPointerUp: (e: React.PointerEvent) => {
          handlePointerUp(e);
          if (didPan.current) {
            suppressClickUntil.current = performance.now() + 350;
            didPan.current = false;
          }
        },
        onPointerCancel: (e: React.PointerEvent) => {
          handlePointerCancel(e);
          didPan.current = false;
        },
      }
    : undefined;

  return {
    setNodeRef,
    imageRef,
    cellId,
    hasImage,
    canPan,
    panHandlers,

    isSelected,
    isFileDragOver: fileDrop.isFileDragOver,
    isDraggingAny: useIsDragging(),
    dropPulse,

    dragId,
    dragData,
    dragDisabled,

    imageStyle,

    isMenuOpen: menu.isMenuOpen,
    anchor: menu.anchor,
    openMenu: menu.openMenu,
    openMenuFromKeyboard: menu.openMenuFromKeyboard,
    closeMenu: menu.closeMenu,
    actions: menu.actions,

    fileInputRef,
    triggerPicker,
    handleFileChange,

    isUrlModalOpen: fileDrop.isUrlModalOpen,
    closeUrlModal: fileDrop.closeUrlModal,
    submitUrl: fileDrop.submitUrl,

    activate,
    place,
    handleDoubleClick,
    handleFileDrop: fileDrop.handleFileDrop,
    handleFileDragOver: fileDrop.handleFileDragOver,
    handleFileDragLeave: fileDrop.handleFileDragLeave,
    clearInteraction,
  };
}
