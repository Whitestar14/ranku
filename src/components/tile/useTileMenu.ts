import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { RefObject } from "react";
import type { PopoverAction } from "@/components/ui/PopoverMenu";
import {
  emptyImageActions,
  filledImageActions,
} from "@/components/ui/imageActions";
import { useDockState } from "@/state/dockState";

interface UseTileMenuOptions {
  tileRef: RefObject<HTMLDivElement | null>;
  hasImage: boolean;
  isSelected: boolean;
  onCropAdjust: () => void;
  onDownload: () => void;
  onCopy: () => void;
  onImageInfo: () => void;
  onReturnToLibrary: () => void;
  onChooseFile: () => void;
  onFromUrl: () => void;
}

/** Manages the tile context/action menu, anchor positioning, and action list. */
export function useTileMenu({
  tileRef,
  hasImage,
  isSelected,
  onCropAdjust,
  onDownload,
  onCopy,
  onImageInfo,
  onReturnToLibrary,
  onChooseFile,
  onFromUrl,
}: UseTileMenuOptions) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [anchor, setAnchor] = useState<{ x: number; y: number } | null>(null);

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
  }, [tileRef]);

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
        if (rect) {
          setAnchor({ x: rect.left + rect.width / 2, y: rect.top + 12 });
        }
      }
      setIsMenuOpen(true);
    },
    [tileRef],
  );

  const closeMenu = useCallback(() => setIsMenuOpen(false), []);

  /** Enter and Space mean "open this tile's menu" on every board surface. */
  const openMenuFromKeyboard = useCallback(() => {
    const rect = tileRef.current?.getBoundingClientRect();
    setAnchor(
      rect ? { x: rect.left + rect.width / 2, y: rect.top + 12 } : null,
    );
    setIsMenuOpen(true);
  }, [tileRef]);

  const actions = useMemo<PopoverAction[]>(
    () =>
      hasImage
        ? filledImageActions({
            onCropAdjust,
            onDownload,
            onCopy,
            onImageInfo,
            onReturnToLibrary,
          })
        : emptyImageActions({
            onChooseFile,
            onFromUrl,
            onSearchOnline: () => useDockState.getState().openSearch(),
          }),
    [
      hasImage,
      onCropAdjust,
      onDownload,
      onCopy,
      onImageInfo,
      onReturnToLibrary,
      onChooseFile,
      onFromUrl,
    ],
  );

  return {
    isMenuOpen,
    anchor,
    openMenu,
    openMenuFromKeyboard,
    closeMenu,
    actions,
  };
}
