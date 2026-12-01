import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useDroppable } from "@dnd-kit/core";
import type { CellData } from "@/types";
import { usePanZoom } from "@/hooks/usePanZoom";
import { useCellInteraction } from "@/hooks/useCellInteraction";
import { useCellMediaUpload } from "@/hooks/useCellMediaUpload";
import { useDropPulse, useIsDragging } from "@/state/dragState";
import { useCropState } from "@/state/cropState";
import { useImageTransferActions } from "@/hooks/useImageTransferActions";
import type { PopoverAction } from "@/components/ui/PopoverMenu";
import {
  emptyImageActions,
  filledImageActions,
} from "@/components/ui/imageActions";
import { readFileAsDataURL } from "@/utils/imageFile";
import { useToast } from "@/context/ToastContext";
import { DRAG_TYPE, DROP_TYPE } from "@/constants/drag";
import { openImageInfo } from "@/state/imageInfoState";

/** How a board tile, list row, or tier item routes a change. */
export interface TileAdapter {
  index: number;
  item: CellData | undefined;
  aspectRatio: string;
  previewWidth?: number;
  rowId?: string;
  isRow?: boolean;
  draggableWhenEmpty?: boolean;
  dropId?: string;
  ownDroppable?: boolean;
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
    draggableWhenEmpty,
    ownDroppable,
    update,
    setImage,
    importFromUrl,
    returnToLibrary,
    filename,
  } = adapter;

  const addToast = useToast();
  const { copyImage, downloadImage } = useImageTransferActions();
  const openCropSession = useCropState((state) => state.open);
  const tileRef = useRef<HTMLDivElement>(null);
  /* The artwork frame only exists once the tile has an artwork, so a plain ref
     hands `usePanZoom` null on the first render and never tells it about the
     node that appears later — a just-added image could not be panned until the
     page was reloaded. A callback ref publishes the node as state, which gives
     the hook a ref object whose identity changes when the frame mounts. */
  const [imageNode, setImageNode] = useState<HTMLDivElement | null>(null);
  const imageRef = useCallback((node: HTMLDivElement | null) => {
    setImageNode(node);
  }, []);
  const panRef = useMemo(() => ({ current: imageNode }), [imageNode]);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [anchor, setAnchor] = useState<{ x: number; y: number } | null>(null);
  const [isUrlModalOpen, setIsUrlModalOpen] = useState(false);
  const [isFileDragOver, setIsFileDragOver] = useState(false);

  const { isSelected, handleInteraction, clearInteraction, place } =
    useCellInteraction({
      type: rowId ? "tier-item" : "cell",
      index,
      rowId,
      itemId: item?.id,
    });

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
  const { imageStyle, canPan, didPan, handlePointerDown, handlePointerMove, handlePointerUp, handlePointerCancel } =
    usePanZoom(parsePlacement(item), panRef, {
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

  const dropId =
    adapter.dropId ??
    (rowId ? `tier-drop-${rowId}-${index}` : `cell-drop-${item?.id ?? index}`);

  const { isOver, setNodeRef: setDroppableRef } = useDroppable({
    id: dropId,
    data: rowId
      ? { type: DROP_TYPE.TIER_CELL, rowId, index }
      : { type: DROP_TYPE.CELL, index },
    disabled: ownDroppable,
  });
  const dropPulse = useDropPulse(dropId);

  const setNodeRef = useCallback(
    (node: HTMLDivElement | null) => {
      (tileRef as React.MutableRefObject<HTMLDivElement | null>).current = node;
      setDroppableRef(node);
    },
    [setDroppableRef],
  );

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

  /* While a selected artwork is pannable, dragging it adjusts the crop instead
     of moving the tile. Selection then does the moving, as it always has. */
  const dragDisabled =
    (!hasImage && !draggableWhenEmpty) || (isSelected && canPan);

  const wasSelected = useRef(isSelected);
  useEffect(() => {
    const previously = wasSelected.current;
    wasSelected.current = isSelected;
    if (previously && !isSelected) setIsMenuOpen(false);
  }, [isSelected]);

  /* A long press is how a drag begins on touch. dnd-kit consumes the pointer,
     but the browser still fires `contextmenu` when the finger lingers, so the
     last pointer type decides whether that event means anything. */
  const lastPointerType = useRef("mouse");
  useEffect(() => {
    const node = tileRef.current;
    if (!node) return;
    const track = (e: PointerEvent) => {
      lastPointerType.current = e.pointerType || "mouse";
    };
    node.addEventListener("pointerdown", track, {
      capture: true,
      passive: true,
    });
    return () =>
      node.removeEventListener("pointerdown", track, { capture: true });
  }, []);

  const openMenu = useCallback(
    (e: React.MouseEvent, anchorTo?: HTMLElement | null) => {
      e.stopPropagation();
      if (e.type === "contextmenu") {
        e.preventDefault();
        if (e.button !== 2 || lastPointerType.current === "touch") return;
      }
      e.preventDefault();
      if (anchorTo) {
        const rect = anchorTo.getBoundingClientRect();
        setAnchor({ x: rect.left + rect.width / 2, y: rect.bottom + 4 });
      } else if (e.clientX || e.clientY) {
        setAnchor({ x: e.clientX, y: e.clientY });
      } else {
        const rect = tileRef.current?.getBoundingClientRect();
        if (rect)
          setAnchor({ x: rect.left + rect.width / 2, y: rect.top + 12 });
      }
      setIsMenuOpen(true);
    },
    [],
  );

  const closeMenu = useCallback(() => setIsMenuOpen(false), []);

  /** Enter and Space mean "open this tile's menu" on every board surface. */
  const openMenuFromKeyboard = useCallback(() => {
    const rect = tileRef.current?.getBoundingClientRect();
    setAnchor(rect ? { x: rect.left + rect.width / 2, y: rect.top + 12 } : null);
    setIsMenuOpen(true);
  }, []);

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

  const handleFileDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsFileDragOver(false);
      const file = e.dataTransfer.files?.[0];
      if (!file) return;
      void readFileAsDataURL(file)
        .then(setImage)
        .catch(() => addToast("error", "Could not read that image"));
    },
    [setImage, addToast],
  );

  const handleFileDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsFileDragOver(true);
  }, []);

  const handleFileDragLeave = useCallback(() => setIsFileDragOver(false), []);

  const actions = useMemo<PopoverAction[]>(
    () =>
      hasImage
        ? filledImageActions({
            onCropAdjust: openCrop,
            onDownload: handleDownload,
            onCopy: handleCopy,
            onImageInfo: handleImageInfo,
            onReturnToLibrary: returnToLibrary,
          })
        : emptyImageActions({
            onChooseFile: triggerPicker,
            onFromUrl: () => setIsUrlModalOpen(true),
            onSearchOnline: () =>
              window.dispatchEvent(new CustomEvent("open-inbox-search")),
          }),
    [
      hasImage,
      openCrop,
      triggerPicker,
      handleDownload,
      handleCopy,
      handleImageInfo,
      returnToLibrary,
    ],
  );

  const submitUrl = useCallback(
    (url: string) => {
      (importFromUrl ?? setImage)(url);
      clearInteraction();
    },
    [importFromUrl, setImage, clearInteraction],
  );

  /* Spread onto the image frame: only a selected artwork accepts a pan. */
  const panHandlers = isSelected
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
    dropId,
    hasImage,
    canPan,
    panHandlers,

    isSelected,
    isOver,
    isFileDragOver,
    isDraggingAny: useIsDragging(),
    dropPulse,

    dragId,
    dragData,
    dragDisabled,

    imageStyle,

    isMenuOpen,
    anchor,
    openMenu,
    openMenuFromKeyboard,
    closeMenu,
    actions,

    fileInputRef,
    triggerPicker,
    handleFileChange,

    isUrlModalOpen,
    closeUrlModal: () => setIsUrlModalOpen(false),
    submitUrl,

    activate,
    place,
    handleDoubleClick,
    handleFileDrop,
    handleFileDragOver,
    handleFileDragLeave,
    clearInteraction,
  };
}
