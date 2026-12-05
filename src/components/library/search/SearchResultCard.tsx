import React from "react";
import { useDraggable } from "@dnd-kit/core";
import { Check, Minus, Plus } from "lucide-react";
import { AppImage } from "@/components/app/AppImage";
import { useIsDragging } from "@/state/dragState";
import { cn } from "@/utils";
import {
  MEDIA_CARD,
  MEDIA_CARD_ASPECT,
  MEDIA_CARD_DRAGGING,
  MEDIA_CARD_HOVER,
} from "../mediaCard";
import type { ImageMeta } from "@/types";
import { metaFromSearchResult } from "@/utils/imageMeta";
import type { MediaResult } from "@/core/metadata";

interface SearchResultCardProps {
  item: MediaResult;
  /** The same image is already on the board or in a collection. */
  isAdded: boolean;
  onAdd: (imageSrc: string, meta: ImageMeta) => void;
  onRemove: (imageSrc: string) => void;
  onContextMenu: (e: React.MouseEvent, item: MediaResult) => void;
}

export const SearchResultCard: React.FC<SearchResultCardProps> = React.memo(
  ({ item, isAdded, onAdd, onRemove, onContextMenu }) => {
    /* The card knows which catalogue and entry the poster came from; the drop
       has no other way to learn it. */
    const meta = metaFromSearchResult(item);
    const draggingAny = useIsDragging();
    const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
      id: `search-${item.id}`,
      data: {
        type: "search-item",
        imageSrc: item.imageUrl,
        meta,
        aspectRatio: MEDIA_CARD_ASPECT,
      },
    });

    return (
      <div className="flex w-28 shrink-0 flex-col gap-1.5">
        <div
          ref={setNodeRef}
          {...attributes}
          {...listeners}
          title={item.title}
          aria-label={item.title}
          onContextMenu={(e) => onContextMenu(e, item)}
          className={cn(
            MEDIA_CARD,
            "ring-3 ring-transparent transition-[transform,opacity] duration-150 ease-out",
            isDragging ? MEDIA_CARD_DRAGGING : !draggingAny && MEDIA_CARD_HOVER,
          )}
        >
          <AppImage
            src={item.thumbnailUrl}
            alt={item.title}
            loading="lazy"
            decoding="async"
            className={cn(
              "pointer-events-none h-full w-full bg-surface-secondary object-cover",
              isAdded && "opacity-55 grayscale",
            )}
          />

          <button
            type="button"
            aria-label={
              isAdded
                ? `Remove ${item.title} from library`
                : `Add ${item.title}`
            }
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              if (isAdded) onRemove(item.imageUrl);
              else onAdd(item.imageUrl, meta);
            }}
            className={cn(
              "group/badge absolute top-1.5 right-1.5 z-10 grid size-6 place-items-center",
              "touch-target rounded-tile transition-[transform,background-color,color] duration-150 active:scale-95",
              isAdded
                ? "bg-accent-green text-on-accent hover:bg-destructive hover:text-white"
                : "material-thin text-text",
            )}
          >
            {isAdded ? (
              <>
                <Check
                  size={13}
                  strokeWidth={3}
                  className="group-hover/badge:hidden"
                />
                <Minus
                  size={13}
                  strokeWidth={3}
                  className="hidden group-hover/badge:block"
                />
              </>
            ) : (
              <Plus size={13} strokeWidth={3} />
            )}
          </button>
        </div>

        <span className="line-clamp-2 h-[2.1em] px-0.5 text-caption-1 leading-tight text-muted">
          {item.title}
        </span>
      </div>
    );
  },
);

SearchResultCard.displayName = "SearchResultCard";
