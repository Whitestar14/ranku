import React, { useCallback } from "react";
import { useDraggable, useDroppable } from "@dnd-kit/core";
import { CellData } from "@/types";
import { PopoverMenu } from "@ui/PopoverMenu";
import { UrlInputModal } from "@ui/UrlInputModal";
import { useCellInteraction } from "@/hooks/useCellInteraction";
import { useStore } from "@/store/useStore";
import { useShallow } from "zustand/react/shallow";
import { widthForHeight } from "@/utils/ui";
import { useTile } from "@tile/useTile";
import { DEFAULT_TIER_ROW_HEIGHT, selectActiveBoard } from "@/core/board";
import {
  PosterDropFeedback,
  PosterImage,
  PosterMenuButton,
} from "@/components/poster/PosterArt";
import { TileCaption } from "@tile/TileCaption";

interface TierItemProps {
  rowId: string;
  idx: number;
  item: CellData;
  aspectRatio: string;
  /** Item rail height, so every tier row lines up. */
  height?: number;
}

export const TierItem = React.memo(function TierItem({
  rowId,
  idx,
  item,
  aspectRatio,
  height = DEFAULT_TIER_ROW_HEIGHT,
}: TierItemProps) {
  const handleItemTransfer = useStore((s) => s.handleItemTransfer);
  const handleUpdateTierItem = useStore((s) => s.handleUpdateTierItem);
  const board = useStore(useShallow(selectActiveBoard));

  const tile = useTile({
    index: idx,
    item,
    rowId,
    aspectRatio,
    update: (patch) => handleUpdateTierItem(rowId, item.id, patch),
    setImage: (src) => handleUpdateTierItem(rowId, item.id, { imageSrc: src }),
    returnToLibrary: () =>
      handleItemTransfer(
        { type: "tier", rowId, itemId: item.id },
        { type: "inbox" },
      ),
    filename: `tier-${idx + 1}.jpg`,
  });

  const {
    attributes,
    listeners,
    setNodeRef: setDragNodeRef,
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

  const caption = item.textLabel ?? item.meta?.title ?? "";
  const width = widthForHeight(aspectRatio, height);

  const radius = 0;

  return (
    <div
      ref={setRefs}
      {...attributes}
      {...listeners}
      role="button"
      tabIndex={0}
      aria-label={`Tier item, position ${idx + 1}`}
      onClick={tile.activate}
      /* The focus ring is drawn inside the poster: a tier sheet clips its rows,
         so an outer ring would be cut off. */
      onContextMenu={tile.openMenu}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          tile.openMenuFromKeyboard();
        }
      }}
      className={`relative shrink-0 group/tile outline-none touch-none @container focus-visible:focus-ring focus-visible:-outline-offset-2
                  transition-[width,height,opacity] duration-240 ease-emphasized ${
                    isDragging ? "opacity-25" : ""
                  }`}
      style={{ width, height }}
    >
      <div
        className="relative w-full h-full overflow-hidden"
        style={{ borderRadius: radius }}
      >
        {/* Painted above the artwork: an inset shadow on this box was covered
            by the image it was meant to frame. */}
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 z-10"
          style={{ boxShadow: "inset 0 0 0 0.5px var(--board-hairline)" }}
        />
        <PosterImage tile={tile} src={item.imageSrc ?? ""} />

        <PosterMenuButton tile={tile} label="Item actions" iconSize={13} />

        <PosterDropFeedback tile={tile} radius={radius} />

        {tile.hasImage && board?.showTileLabels && (
          <TileCaption
            text={caption}
            align={board.labelAlign}
            scale={board.captionScale}
            onCommit={(textLabel) =>
              handleUpdateTierItem(rowId, item.id, { textLabel })
            }
          />
        )}
      </div>

      <PopoverMenu
        isOpen={tile.isMenuOpen}
        onClose={tile.closeMenu}
        actions={tile.actions}
        triggerPoint={tile.anchor}
      />

      <input
        ref={tile.fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={tile.handleFileChange}
      />

      <UrlInputModal
        isOpen={tile.isUrlModalOpen}
        onClose={tile.closeUrlModal}
        onSubmit={tile.submitUrl}
      />
    </div>
  );
});

/**
 * The droppable lane a tier row's items sit in. Dropping anywhere in the lane
 * appends to that tier (`index: -1`).
 */
export const TierRail: React.FC<{
  rowId: string;
  height: number;
  gap: number;
  children: React.ReactNode;
  justify?: "left" | "center" | "right";
}> = ({ rowId, height, gap, children, justify }) => {
  const { isOver, setNodeRef } = useDroppable({
    id: `tier-row-body-${rowId}`,
    data: { type: "tier-cell", rowId, index: -1 },
  });
  const isPlacing = useStore((s) => s.placement !== null);

  const { handleInteraction } = useCellInteraction({
    type: "tier-item",
    index: -1,
    rowId,
  });

  const justifyClass =
    justify === "left"
      ? "justify-start"
      : justify === "right"
        ? "justify-end"
        : "justify-center";

  return (
    <div
      ref={setNodeRef}
      onClick={(e) =>
        handleInteraction(e.clientX, e.clientY, e.target as HTMLElement)
      }
      className={`relative flex-1 min-w-0 flex flex-wrap content-start items-start ${justifyClass} ${
        isPlacing ? "cursor-crosshair" : ""
      }`}
      style={{
        gap,
        padding: gap,
        minHeight: height + gap * 2,
        backgroundColor: isOver
          ? "color-mix(in srgb, var(--color-primary) 10%, transparent)"
          : isPlacing
            ? "color-mix(in srgb, var(--color-primary) 4%, transparent)"
            : undefined,
        transition:
          "gap 240ms var(--ease-emphasized), padding 240ms var(--ease-emphasized), min-height 240ms var(--ease-emphasized), background-color 150ms var(--ease-standard)",
      }}
    >
      {children}
    </div>
  );
};
