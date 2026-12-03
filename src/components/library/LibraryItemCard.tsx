import React from "react";
import { RotateCcw, X } from "lucide-react";
import { useDraggable } from "@dnd-kit/core";
import { useIsDragging } from "@/state/dragState";
import type { InboxItem } from "@/types";
import { AppImage } from "@/components/app/AppImage";
import { cn } from "@/utils";
import { MEDIA_CARD, MEDIA_CARD_HOVER } from "./mediaCard";

export interface LibraryItemCardProps {
  item: InboxItem;
  collectionId: string;
  isUsed: boolean;
  isSelected: boolean;
  /** This card is the image waiting to be tapped onto the board. */
  isPlacing: boolean;
  isAllView: boolean;
  onItemClick: (e: React.MouseEvent, itemId: string) => void;
  onContextMenu: (e: React.MouseEvent, item: InboxItem) => void;
  onDeleteItem: (item: InboxItem) => void;
  onRecall: (imageSrc: string) => void;
}

export const LibraryItemCard = React.memo<LibraryItemCardProps>(
  ({
    item,
    collectionId,
    isUsed,
    isSelected,
    isPlacing,
    isAllView,
    onItemClick,
    onContextMenu,
    onDeleteItem,
    onRecall,
  }) => {
    const draggingAny = useIsDragging();
    const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
      id: `inbox-item-${item.id}`,
      data: {
        type: "inbox-item",
        id: item.id,
        collectionId,
        imageSrc: item.imageSrc,
      },
    });

    return (
      /* `touch-none` makes the row unscrollable */
      <div
        ref={setNodeRef}
        {...attributes}
        {...listeners}
        onClick={(e) => onItemClick(e, item.id)}
        onContextMenu={(e) => onContextMenu(e, item)}
        className={cn(
          MEDIA_CARD,
          "transition-transform duration-150 ease-out",
          isPlacing
            ? "ring-3 ring-primary opacity-50"
            : isSelected
              ? "ring-3 ring-primary scale-95 opacity-100"
              : isDragging
                ? "ring-3 ring-accent-green opacity-50 scale-95"
                : isUsed
                  ? "ring-3 ring-transparent opacity-55"
                  : "ring-3 ring-transparent",
          isDragging && !isSelected && !isPlacing && "opacity-50 scale-95",
          /* Siblings keep still while anything is being dragged over them. */
          !draggingAny &&
            !isDragging &&
            !isSelected &&
            !isPlacing &&
            (isUsed ? "hover:opacity-85" : MEDIA_CARD_HOVER),
        )}
      >
        <AppImage
          src={item.imageSrc}
          alt="Item"
          loading="lazy"
          decoding="async"
          className={`w-full h-full object-cover pointer-events-none bg-surface-secondary ${
            isUsed ? "grayscale" : ""
          }`}
        />

        {isUsed && (
          <div className="absolute inset-x-0 bottom-0 p-1.5 flex justify-center animate-in fade-in duration-150">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onRecall(item.imageSrc);
              }}
              title="Return to stash (removes it from the board)"
              className="flex normal items-center w-full justify-center gap-1.5 h-8 px-3 rounded-full
                       material-thin text-caption-1 font-semibold text-text
                       hover:bg-hover active:scale-95 transition-[transform,background-color]"
            >
              <RotateCcw size={14} strokeWidth={2.6} />
              Recall
            </button>
          </div>
        )}

        {!isAllView && !isUsed && (
          <button
            type="button"
            aria-label="Remove from stash"
            onClick={(e) => {
              e.stopPropagation();
              onDeleteItem(item);
            }}
            className="absolute top-1.5 right-1.5 grid place-items-center size-6
                     material-thin squircle text-text hover:text-destructive
                     z-10 opacity-60 hover:opacity-100
                     focus-visible:opacity-100 touch-target rounded-tile"
          >
            <X size={13} strokeWidth={2.6} />
          </button>
        )}
      </div>
    );
  },
);

LibraryItemCard.displayName = "LibraryItemCard";
