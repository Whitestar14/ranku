import React, { useCallback } from "react";
import { useDraggable } from "@dnd-kit/core";
import { CellData } from "@/types";
import { useCellInteraction } from "@/hooks/useCellInteraction";
import { useStore } from "@/store/useStore";
import { useBoardInteractionState } from "@/state/interactionState";
import { useShallow } from "zustand/react/shallow";
import { widthForHeight } from "@/utils/ui";
import { useTile } from "@tile/useTile";
import { CellOverlays } from "@tile/CellOverlays";
import { DEFAULT_TIER_ROW_HEIGHT, selectActiveBoard } from "@/core/board";
import {
  PosterDropFeedback,
  PosterImage,
  PosterMenuButton,
} from "@app/BoardPoster";
import { TileCaption } from "@tile/TileCaption";

interface TierItemProps {
  rowId: string;
  idx: number;
  item: CellData;
  aspectRatio: string;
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
    cellId: `tier-drop-${rowId}-${item.id}`,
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
      data-tier-item={`${rowId}-${item.id}`}
      aria-label={`Tier item, position ${idx + 1}`}
      onClick={tile.activate}
      onContextMenu={tile.openMenu}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          tile.openMenuFromKeyboard();
        }
      }}
      className={`group/tile focus-visible:focus-ring @container relative shrink-0 touch-none transition-[width,height,opacity] duration-240 ease-emphasized outline-none focus-visible:-outline-offset-2 ${
        isDragging ? "opacity-25" : ""
      }`}
      style={{ width, height }}
    >
      <div
        className="relative h-full w-full overflow-hidden"
        style={{ borderRadius: radius }}
      >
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

      <CellOverlays tile={tile} />
    </div>
  );
});

export const TierRail: React.FC<{
  rowId: string;
  height: number;
  gap: number;
  children: React.ReactNode;
  justify?: "left" | "center" | "right";
}> = ({ rowId, height, gap, children, justify }) => {
  const isPlacing = useBoardInteractionState((s) => s.placement !== null);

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
      data-tier-lane={rowId}
      onClick={(e) =>
        handleInteraction(e.clientX, e.clientY, e.target as HTMLElement)
      }
      className={`relative flex min-w-0 flex-1 flex-wrap content-start items-start ${justifyClass} ${
        isPlacing ? "cursor-crosshair" : ""
      }`}
      style={{
        gap,
        padding: gap,
        minHeight: height + gap * 2,
        backgroundColor: isPlacing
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
