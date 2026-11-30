import React, { useCallback } from "react";
import { useDraggable } from "@dnd-kit/core";
import { MoreHorizontal } from "lucide-react";
import { PixelText } from "@/components/pixel/PixelText";
import { useStore } from "@/store/useStore";
import type { CellData } from "@/types";
import { DEFAULT_ASPECT, aspectToCss } from "@/utils/ui";
import { UrlInputModal } from "@/components/ui/UrlInputModal";
import { AppImage } from "@/components/ui/AppImage";
import { PopoverMenu } from "@/components/ui/PopoverMenu";
import { TileEmptyState } from "./tile/TileEmptyState";
import { useTile } from "./tile/useTile";
import {
  dropTint,
  restingTileShadow,
  type BoardStyle,
} from "@/utils/boardStyle";
import { TileSelectionRing } from "./tile/TileSelectionRing";
import { TileCaption } from "./tile/TileCaption";

interface CellProps {
  index: number;
  cell: CellData;
  cols: number;
  count: number;
  tabbable: boolean;
  board: BoardStyle;
  title: string;
  isPlacing: boolean;
  onFocusTile: (index: number) => void;
}

export const Cell = React.memo(function Cell({
  index,
  cell,
  cols,
  count,
  tabbable,
  board,
  title,
  isPlacing,
  onFocusTile,
}: CellProps) {
  const handleUpdateCell = useStore((s) => s.handleUpdateCell);
  const handleItemTransfer = useStore((s) => s.handleItemTransfer);

  const tile = useTile({
    index,
    item: cell,
    aspectRatio: board?.aspectRatio ?? DEFAULT_ASPECT,
    update: (patch) => handleUpdateCell(index, patch),
    setImage: (src) => handleUpdateCell(index, { imageSrc: src }),
    importFromUrl: (url) =>
      handleItemTransfer(
        { type: "search", imageSrc: url },
        { type: "cell", index },
      ),
    returnToLibrary: () =>
      handleItemTransfer({ type: "cell", index }, { type: "inbox" }),
    filename: `${title.replace(/\s+/g, "-").toLowerCase() || "image"}-${
      index + 1
    }.jpg`,
  });

  const {
    setNodeRef: setDragNodeRef,
    attributes,
    listeners,
    isDragging,
  } = useDraggable({
    id: tile.dragId,
    data: tile.dragData,
    disabled: tile.dragDisabled,
  });

  /* Destructured so the composed callback depends on the stable function rather
     than on the hook's result object, which is rebuilt every render. A changing
     ref callback would detach and re-attach the node on each one. */
  const { setNodeRef: setTileNodeRef } = tile;
  const setRefs = useCallback(
    (node: HTMLDivElement | null) => {
      setTileNodeRef(node);
      setDragNodeRef(node);
    },
    [setTileNodeRef, setDragNodeRef],
  );

  if (!cell) return null;

  const caption = cell.textLabel ?? cell.meta?.title ?? "";

  const resting = restingTileShadow({
    borderless: board.borderless,
    gap: board.imageGap,
    index,
    cols,
    count,
  });

  return (
    <div
      ref={setRefs}
      /* dnd-kit's attributes set role="button" and its own tabIndex; they are
         spread first so the grid semantics below win. */
      {...attributes}
      {...listeners}
      role="gridcell"
      tabIndex={tabbable ? 0 : -1}
      aria-rowindex={Math.floor(index / cols) + 1}
      aria-colindex={(index % cols) + 1}
      aria-selected={tile.isSelected}
      /* dnd-kit marks a non-draggable cell aria-disabled, but an empty cell is
         still selectable and adjust mode puts cancel/save inside it, so the
         cell itself must stay enabled to assistive tech. */
      aria-disabled={false}
      aria-label={
        tile.hasImage
          ? `Position ${index + 1}, filled`
          : `Position ${index + 1}, empty`
      }
      data-cell-index={index}
      className={`tile item-enter group/tile relative select-none outline-none [container-type:inline-size] ${
        tile.hasImage ? "touch-none" : ""
      } ${isDragging ? "z-30 opacity-25" : "z-0"}`}
      style={
        {
          aspectRatio: aspectToCss(board.aspectRatio),
          "--enter-delay": `${Math.min(index, 14) * 26}ms`,
        } as React.CSSProperties
      }
      onClick={tile.activate}
      onDoubleClick={tile.handleDoubleClick}
      onFocus={() => onFocusTile(index)}
      onContextMenu={tile.openMenu}
      /* Enter and Space open the menu here too, so a keyboard user gets the
         same action on a grid, a list row, and a tier item. */
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          tile.openMenuFromKeyboard();
        }
      }}
      onDragOver={tile.handleFileDragOver}
      onDragLeave={tile.handleFileDragLeave}
      onDrop={tile.handleFileDrop}
    >
      <div
        className="relative w-full h-full overflow-hidden squircle"
        style={{
          borderRadius: board.imageRadius,
          boxShadow: resting,
        }}
      >
        {tile.hasImage ? (
          <div
            ref={tile.imageRef}
            {...tile.panHandlers}
            className={`absolute inset-0 ${
              tile.canPan ? "cursor-grab active:cursor-grabbing" : ""
            }`}
          >
            <AppImage
              src={cell.imageSrc!}
              alt=""
              decoding="async"
              loading="lazy"
              className="absolute inset-0 w-full h-full object-cover pointer-events-none"
              style={tile.imageStyle}
            />
          </div>
        ) : (
          <TileEmptyState
            index={index}
            isDraggingAny={tile.isDraggingAny}
            isPlacementTarget={isPlacing}
            onOpen={isPlacing ? tile.place : tile.openMenu}
          />
        )}

        {tile.hasImage && board.showNumbers && (
          <span aria-hidden className="tile-rank">
            <PixelText text={String(index + 1)} height={22} />
          </span>
        )}

        {tile.hasImage &&
          board.showTileLabels &&
          (caption || tile.isSelected) && (
            <TileCaption
              text={caption}
              align={board.labelAlign}
              onCommit={(textLabel) => handleUpdateCell(index, { textLabel })}
            />
          )}

        {tile.hasImage && (
          <button
            type="button"
            data-export-hide=""
            aria-label="Tile actions"
            aria-haspopup="menu"
            aria-expanded={tile.isMenuOpen}
            onClick={(e) => tile.openMenu(e, e.currentTarget)}
            className="absolute top-1.5 right-1.5 z-10 flex items-center justify-center w-[22px] h-[22px]
                       media-scrim squircle hover:brightness-125 active:scale-95
                       transition-transform duration-150 affordance touch-target"
            style={{ borderRadius: "var(--radius-mini)" }}
          >
            <MoreHorizontal size={14} strokeWidth={2.5} />
          </button>
        )}

        {(tile.isOver || tile.isFileDragOver) && (
          <div
            aria-hidden
            className="absolute inset-0 z-20 pointer-events-none transition-opacity duration-150"
            style={{ background: dropTint() }}
          />
        )}

        {/* Landing pulse. Keyed on the drop sequence so it replays even when
            the same tile receives two drops in a row. */}
        {tile.dropPulse > 0 && (
          <span
            key={tile.dropPulse}
            aria-hidden
            className="drop-land absolute inset-0 z-30 pointer-events-none"
            style={{ borderRadius: board.imageRadius }}
          />
        )}

        {tile.isSelected && <TileSelectionRing radius={board.imageRadius} />}
      </div>

      <input
        ref={tile.fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={tile.handleFileChange}
      />

      <PopoverMenu
        isOpen={tile.isMenuOpen}
        onClose={tile.closeMenu}
        actions={tile.actions}
        triggerPoint={tile.anchor}
      />

      <UrlInputModal
        isOpen={tile.isUrlModalOpen}
        onClose={tile.closeUrlModal}
        onSubmit={tile.submitUrl}
      />
    </div>
  );
});
