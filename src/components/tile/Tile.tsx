import React, { useCallback } from "react";
import { useDraggable } from "@dnd-kit/core";
import { PixelText } from "@/components/pixel/PixelText";
import { useStore } from "@/store/useStore";
import type { CellData } from "@/types";
import { DEFAULT_ASPECT, aspectToCss } from "@/utils/ui";
import { UrlInputModal } from "@/components/ui/UrlInputModal";
import { PopoverMenu } from "@/components/ui/PopoverMenu";
import {
  PosterDropFeedback,
  PosterImage,
  PosterMenuButton,
} from "@/components/poster/PosterArt";
import { TileEmptyState } from "./TileEmptyState";
import { useTile } from "./useTile";
import type { BoardStyle } from "@/board";
import { TileCaption } from "@tile/TileCaption";

interface TileProps {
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

export const Tile = React.memo(function Tile({
  index,
  cell,
  cols,
  count,
  tabbable,
  board,
  title,
  isPlacing,
  onFocusTile,
}: TileProps) {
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

  /* Destructured so the ref callback stays stable; a new one re-attaches each render. */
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

  const resting = board.tileShadow(index, cols, count);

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
        <PosterImage
          tile={tile}
          src={cell.imageSrc ?? ""}
          fallback={
            <TileEmptyState
              index={index}
              isDraggingAny={tile.isDraggingAny}
              isPlacementTarget={isPlacing}
              onOpen={isPlacing ? tile.place : tile.openMenu}
            />
          }
        />

        {tile.hasImage && board.showNumbers && (
          <span aria-hidden className="tile-rank">
            <PixelText text={String(index + 1)} height={22} />
          </span>
        )}

        {tile.hasImage && board.showTileLabels && (
          <TileCaption
            text={caption}
            align={board.labelAlign}
            scale={board.captionScale}
            onCommit={(textLabel) => handleUpdateCell(index, { textLabel })}
          />
        )}

        {tile.hasImage && <PosterMenuButton tile={tile} label="Tile actions" />}

        <PosterDropFeedback tile={tile} radius={board.imageRadius} />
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
