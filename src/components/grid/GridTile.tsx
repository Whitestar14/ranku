import React, { useCallback } from "react";
import { useDraggable } from "@dnd-kit/core";
import { PixelText } from "@/components/pixel/PixelText";
import { useStore } from "@/store/useStore";
import type { CellData } from "@/types";
import { DEFAULT_ASPECT, aspectToCss } from "@/utils/ui";
import {
  PosterDropFeedback,
  PosterImage,
  PosterMenuButton,
} from "@/components/poster/PosterArt";
import { CellOverlays } from "@tile/CellOverlays";
import type { PosterInteraction } from "@/components/poster/PosterArt";
import { GridEmptyCell } from "./GridEmptyCell";
import { useTile } from "@tile/useTile";
import type { BoardStyle } from "@/core/board";
import { TileCaption } from "@tile/TileCaption";

interface GridTilePosterProps {
  src: string;
  hasImage: boolean;
  imageStyle: PosterInteraction["imageStyle"];
  imageRef: PosterInteraction["imageRef"];
  panHandlers: PosterInteraction["panHandlers"];
  canPan: boolean;
  index: number;
  showNumbers: boolean;
  showLabels: boolean;
  caption: string;
  align: BoardStyle["labelAlign"];
  captionScale: number;
  radius: number;
  shadow: string;
  isDraggingAny: boolean;
  isPlacing: boolean;
  isMenuOpen: boolean;
  onOpenMenu: PosterInteraction["openMenu"];
  onPlace: PosterInteraction["place"];
  onCommitCaption: (text: string) => void;
}

const GridTilePoster = React.memo(function GridTilePoster({
  src,
  hasImage,
  imageStyle,
  imageRef,
  panHandlers,
  canPan,
  index,
  showNumbers,
  showLabels,
  caption,
  align,
  captionScale,
  radius,
  shadow,
  isDraggingAny,
  isPlacing,
  isMenuOpen,
  onOpenMenu,
  onPlace,
  onCommitCaption,
}: GridTilePosterProps) {
  return (
    <div
      className="relative w-full h-full overflow-hidden squircle"
      style={{ borderRadius: radius, boxShadow: shadow }}
    >
      <PosterImage
        tile={{ hasImage, imageRef, panHandlers, canPan, imageStyle }}
        src={src}
        fallback={
          <GridEmptyCell
            index={index}
            isDraggingAny={isDraggingAny}
            isPlacementTarget={isPlacing}
            onOpen={isPlacing ? onPlace : onOpenMenu}
          />
        }
      />

      {hasImage && showNumbers && (
        <span aria-hidden className="tile-rank">
          <PixelText text={String(index + 1)} height={22} />
        </span>
      )}

      {hasImage && showLabels && (
        <TileCaption
          text={caption}
          align={align}
          scale={captionScale}
          onCommit={onCommitCaption}
        />
      )}

      {hasImage && (
        <PosterMenuButton
          tile={{ isMenuOpen, openMenu: onOpenMenu }}
          label="Tile actions"
        />
      )}
    </div>
  );
});

interface GridTileProps {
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

export const GridTile = React.memo(function GridTile({
  index,
  cell,
  cols,
  count,
  tabbable,
  board,
  title,
  isPlacing,
  onFocusTile,
}: GridTileProps) {
  const handleUpdateCell = useStore((s) => s.handleUpdateCell);
  const handleItemTransfer = useStore((s) => s.handleItemTransfer);

  const tile = useTile({
    index,
    item: cell,
    cellId: `cell-drop-${cell.id}`,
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

  const { setNodeRef: setTileNodeRef } = tile;
  const setRefs = useCallback(
    (node: HTMLDivElement | null) => {
      setTileNodeRef(node);
      setDragNodeRef(node);
    },
    [setTileNodeRef, setDragNodeRef],
  );

  const commitCaption = useCallback(
    (textLabel: string) => handleUpdateCell(index, { textLabel }),
    [handleUpdateCell, index],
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
      className={`tile item-enter group/tile relative select-none outline-none @container ${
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
      <GridTilePoster
        src={cell.imageSrc ?? ""}
        hasImage={tile.hasImage}
        imageStyle={tile.imageStyle}
        imageRef={tile.imageRef}
        panHandlers={tile.panHandlers}
        canPan={tile.canPan}
        index={index}
        showNumbers={board.showNumbers}
        showLabels={board.showTileLabels}
        caption={caption}
        align={board.labelAlign}
        captionScale={board.captionScale}
        radius={board.imageRadius}
        shadow={resting}
        isDraggingAny={tile.isDraggingAny}
        isPlacing={isPlacing}
        isMenuOpen={tile.isMenuOpen}
        onOpenMenu={tile.openMenu}
        onPlace={tile.place}
        onCommitCaption={commitCaption}
      />

      <PosterDropFeedback tile={tile} radius={board.imageRadius} />

      <CellOverlays tile={tile} />
    </div>
  );
});
