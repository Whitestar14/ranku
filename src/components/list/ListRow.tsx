import React, { useCallback, useEffect, useState } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  ChevronDown,
  ChevronUp,
  GripVertical,
  MoreHorizontal,
  Plus,
  Star,
  Trash2,
} from "lucide-react";
import { PixelIcon } from "@/components/pixel/PixelIcon";
import { PixelText } from "@/components/pixel/PixelText";
import { PopoverMenu } from "@/components/ui/PopoverMenu";
import { AppImage } from "@/components/ui/AppImage";
import { UrlInputModal } from "@/components/ui/UrlInputModal";
import { useStore } from "@/store/useStore";
import { useShallow } from "zustand/react/shallow";
import type { CellData } from "@/types";
import { dropTint, selectActiveBoard } from "@/utils/boardStyle";
import { aspectToCss, ratioValue } from "@/utils/ui";
import { useTile } from "@tile/useTile";
import { TileSelectionRing } from "@tile/TileSelectionRing";
import { ScorePopover } from "@/components/list/ScorePopover";
import {
  closeScorePopover,
  openScorePopover,
  useScorePopoverOpen,
} from "@/state/scorePopoverState";

export interface ListRowProps {
  index: number;
  data: CellData;
}

export const ListRow = React.memo(function ListRow({
  index,
  data,
}: ListRowProps) {
  const board = useStore(useShallow(selectActiveBoard));
  const title = useStore((s) => s.ranks[s.activeRankId]?.title ?? "");
  const rowCount = useStore((s) => {
    const rank = s.ranks[s.activeRankId];
    return rank && rank.type === "list" ? rank.cells.length : 0;
  });
  const handleUpdateCell = useStore((s) => s.handleUpdateCell);
  const handleItemTransfer = useStore((s) => s.handleItemTransfer);
  const handleCellUpload = useStore((s) => s.handleCellUpload);

  const tile = useTile({
    index,
    item: data,
    isRow: true,
    draggableWhenEmpty: true,
    /* `useSortable` registers the droppable for this row and forwards its own
       payload, so the hook must not register a second one — the drop would
       resolve to whichever node registered last and stop being recognised. */
    ownDroppable: true,
    dropId: data?.id || `cell-${index}`,
    /* The panel is drawn at this ratio, so the crop overlay opens on the same
       frame the row shows. */
    aspectRatio: board?.aspectRatio ?? "3:4",
    update: (patch) => handleUpdateCell(index, patch),
    setImage: (src) => handleCellUpload(index, src),
    returnToLibrary: () =>
      handleItemTransfer({ type: "cell", index }, { type: "inbox" }),
    filename: `${title.replace(/\s+/g, "-").toLowerCase() || "image"}-${
      index + 1
    }.jpg`,
  });

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
    isOver,
  } = useSortable({
    /* A sortable row is both its own draggable and droppable, so this id is
       also the id a drop reports — the hook keys its landing pulse on it. */
    id: tile.dropId,
    data: tile.dragData,
    disabled: tile.dragDisabled,
  });

  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [draftTitle, setDraftTitle] = useState(data?.textLabel || "");
  /* Keyed on the cell's id, so the editor follows a row through a reorder. */
  const scoreId = data?.id || `row-${index}`;
  const isScoreOpen = useScorePopoverOpen(scoreId);
  const [isRowMenuOpen, setIsRowMenuOpen] = useState(false);
  const [rowMenuAnchor, setRowMenuAnchor] = useState<{
    x: number;
    y: number;
  } | null>(null);
  const scoreButtonRef = React.useRef<HTMLButtonElement>(null);
  const titleButtonRef = React.useRef<HTMLButtonElement>(null);

  const selectRowTitle = React.useCallback(() => {
    const node = titleButtonRef.current;
    if (!node || isEditingTitle) return;
    const range = document.createRange();
    range.selectNodeContents(node);
    const selection = window.getSelection();
    if (!selection) return;
    selection.removeAllRanges();
    selection.addRange(range);
  }, [isEditingTitle]);

  useEffect(() => {
    setDraftTitle(data?.textLabel || "");
  }, [data?.textLabel]);

  /* The editor is owned globally, so a row that unmounts (a board switch, a
     deleted row) must give its slot back. */
  useEffect(() => () => closeScorePopover(scoreId), [scoreId]);

  const commitTitle = useCallback(() => {
    setIsEditingTitle(false);
    if (draftTitle !== (data?.textLabel || "")) {
      handleUpdateCell(index, { textLabel: draftTitle });
    }
  }, [draftTitle, data?.textLabel, handleUpdateCell, index]);

  /* Row-level actions mirror the tier row's menu, so "move this up" means the
     same thing on both boards. */
  const moveRow = useCallback(
    (direction: "up" | "down") => {
      const { ranks, activeRankId, handleReorderCells } = useStore.getState();
      const rank = ranks[activeRankId];
      if (!rank || rank.type === "tierlist") return;
      const target = direction === "up" ? index - 1 : index + 1;
      if (target < 0 || target >= rank.cells.length) return;
      handleReorderCells(index, target);
    },
    [index],
  );

  const deleteRow = useCallback(() => {
    const { ranks, activeRankId, handleReorderCells, handleListLength } =
      useStore.getState();
    const rank = ranks[activeRankId];
    /* A list is its rows: the last one stays, or the board has nowhere to be. */
    if (!rank || rank.type !== "list" || rank.cells.length <= 1) return;
    handleReorderCells(index, rank.cells.length - 1);
    handleListLength(rank.cells.length - 1);
  }, [index]);

  /** Adds an empty row directly under this one, so the new position is where
   *  the user is looking instead of at the end of the list. */
  const addRowBelow = useCallback(() => {
    useStore.getState().handleInsertCellBelow(index);
  }, [index]);

  const openRowMenu = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    setRowMenuAnchor({
      x: e.clientX || rect.left + rect.width / 2,
      y: e.clientY || rect.bottom,
    });
    setIsRowMenuOpen(true);
  }, []);

  /* Destructured so the composed callback depends on the stable function rather
     than on the hook's result object, which is rebuilt every render. */
  const { setNodeRef: setTileNodeRef } = tile;
  const setRowRefs = useCallback(
    (node: HTMLDivElement | null) => {
      setTileNodeRef(node);
      setNodeRef(node);
    },
    [setTileNodeRef, setNodeRef],
  );

  if (!data || !board) return null;

  const rowHeight = board.rowHeight;
  const artPadding = board.imageInset;
  const artHeight = Math.max(12, rowHeight - artPadding * 2);
  const artWidth = Math.max(
    1,
    Math.round(Math.min(560, artHeight * ratioValue(board.aspectRatio))),
  );
  const artRadius = Math.max(0, board.imageRadius);
  const numeralHeight = Math.min(
    21,
    Math.max(14, Math.round(rowHeight * 0.26)),
  );
  const titleLines = rowHeight >= 128 ? 2 : 1;

  const rating = data.rating;
  const isRated = typeof rating === "number";
  const value = isRated ? rating : 0;

  const setRating = (next: number) => {
    const clamped = Math.min(10, Math.max(0, next));
    handleUpdateCell(index, { rating: Math.round(clamped * 10) / 10 });
  };

  return (
    <div
      ref={setRowRefs}
      {...attributes}
      {...listeners}
      style={
        {
          /* The row being dragged must not follow the pointer itself: the drag
             overlay is the only moving copy, and a transformed row is clipped
             by the table's own rounded edge. */
          transform: isDragging ? undefined : CSS.Transform.toString(transform),
          transition,
          height: rowHeight,
          backgroundColor: "var(--board-layer)",
          "--enter-delay": `${Math.min(index, 14) * 26}ms`,
        } as React.CSSProperties
      }
      data-list-row={index}
      aria-label={`Rank ${index + 1}${
        data.textLabel ? `, ${data.textLabel}` : ""
      }${isRated ? `, scored ${rating} out of 10` : ""}`}
      onClick={(e) => {
        tile.activate(e);
        if (board.showRowTitles) selectRowTitle();
      }}
      onContextMenu={openRowMenu}
      onDoubleClick={tile.handleDoubleClick}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          const rect = e.currentTarget.getBoundingClientRect();
          setRowMenuAnchor({ x: rect.left + 48, y: rect.top + 32 });
          setIsRowMenuOpen(true);
        }
      }}
      onDragOver={tile.handleFileDragOver}
      onDragLeave={tile.handleFileDragLeave}
      onDrop={tile.handleFileDrop}
      className={`group item-enter relative flex items-stretch overflow-hidden
        outline-none focus-visible:focus-ring focus-visible:-outline-offset-2
        hover:bg-(--board-layer-hover)
        ${
          board.imageGap === 0 && !board.borderless && index > 0
            ? "border-t border-(--board-hairline)"
            : ""
        }
        ${isDragging ? "opacity-25 z-0" : "z-10"}
        ${isOver ? "z-20" : ""}
        transition-colors duration-150
      `}
    >
      {/* The same wash a grid tile takes, so a row reads as the drop target
          rather than only wearing a frame. */}
      {(isOver || tile.isFileDragOver) && (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 z-20"
          style={{ background: dropTint() }}
        />
      )}

      {/* Selection and drop indication drawn as an inset ring so the row never
          reflows when it lights up. */}
      {(tile.isSelected || isOver) && <TileSelectionRing isOver={isOver} />}

      {tile.dropPulse > 0 && (
        <span
          key={tile.dropPulse}
          aria-hidden
          className="drop-land pointer-events-none absolute inset-0 z-30"
        />
      )}

      {/* ── Rank ───────────────────────────────────────────────────── */}
      {board.showNumbers && (
        <div className="relative flex w-10 shrink-0 items-center justify-center sm:w-[52px]">
          <PixelText
            text={String(index + 1)}
            height={numeralHeight}
            label={`Rank ${index + 1}`}
            /* Neutral by design: the rank is structure, not an accent. */
            className="text-(--board-muted) transition-colors duration-150 group-hover:text-(--board-ink)"
          />
          <GripVertical
            data-export-hide=""
            size={15}
            className="pointer-events-none absolute left-0 top-1/2 -translate-y-1/2
                       text-faint opacity-0 transition-opacity duration-150
                       group-hover:opacity-100"
          />
        </div>
      )}

      {/* ── Name, then score ───────────────────────────────────────── */}
      <div
        className={`flex min-w-0 flex-1 items-center gap-3 ${
          board.showNumbers ? "pl-0.5" : "pl-3.5"
        }`}
      >
        {board.showRowTitles && (
          <div className="flex min-w-0 flex-1 flex-col justify-center">
            {isEditingTitle ? (
              <input
                type="text"
                autoFocus
                aria-label={`Title for row ${index + 1}`}
                placeholder="Untitled"
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                onBlur={commitTitle}
                onKeyDown={(e) => {
                  if (e.key === "Enter") e.currentTarget.blur();
                  if (e.key === "Escape") {
                    setDraftTitle(data.textLabel || "");
                    setIsEditingTitle(false);
                  }
                  e.stopPropagation();
                }}
                onClick={(e) => e.stopPropagation()}
                onDoubleClick={(e) => e.stopPropagation()}
                onPointerDown={(e) => e.stopPropagation()}
                style={{
                  fontSize: `${(17 * board.captionScale).toFixed(1)}px`,
                }}
                className="w-full border-none bg-transparent p-0 text-callout font-semibold
                           leading-snug text-(--board-ink) outline-none
                           placeholder:font-medium placeholder:text-(--board-muted)"
              />
            ) : (
              <button
                ref={titleButtonRef}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setDraftTitle(data.textLabel || "");
                  setIsEditingTitle(true);
                }}
                onDoubleClick={(e) => e.stopPropagation()}
                onPointerDown={(e) => e.stopPropagation()}
                aria-label={`Edit title for row ${index + 1}`}
                className="w-full bg-transparent text-left text-callout font-semibold
                           leading-snug text-(--board-ink) transition-colors hover:text-primary"
                style={{
                  display: "-webkit-box",
                  WebkitBoxOrient: "vertical",
                  WebkitLineClamp: titleLines,
                  overflow: "hidden",
                  fontSize: `${(17 * board.captionScale).toFixed(1)}px`,
                }}
              >
                {data.textLabel || (
                  <span className="font-medium text-(--board-muted)">
                    Untitled
                  </span>
                )}
              </button>
            )}
          </div>
        )}

        {board.showScores && (
          <button
            ref={scoreButtonRef}
            type="button"
            data-export-hide=""
            aria-label={
              isRated
                ? `Score for row ${index + 1}: ${rating} out of 10`
                : `Score row ${index + 1}`
            }
            aria-haspopup="dialog"
            aria-expanded={isScoreOpen}
            onClick={(e) => {
              e.stopPropagation();
              if (isScoreOpen) closeScorePopover(scoreId);
              else openScorePopover(scoreId);
            }}
            onDoubleClick={(e) => e.stopPropagation()}
            onPointerDown={(e) => e.stopPropagation()}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === "ArrowUp" || e.key === "ArrowRight") {
                e.preventDefault();
                setRating(value + 1);
              } else if (e.key === "ArrowDown" || e.key === "ArrowLeft") {
                e.preventDefault();
                setRating(value - 1);
              } else if (e.key === "Home") {
                e.preventDefault();
                setRating(0);
              } else if (e.key === "End") {
                e.preventDefault();
                setRating(10);
              }
            }}
            className={`flex h-full shrink-0 flex-col items-end justify-center gap-0.5
                      rounded-chip px-1.5 text-right outline-none transition-colors
                      duration-150 hover:bg-(--board-chip) focus-visible:focus-ring
                      ml-auto w-17
                      ${isScoreOpen ? "bg-(--board-chip)" : ""}`}
          >
            {isRated ? (
              <>
                <span className="flex items-baseline gap-1">
                  <span className="text-title-2 font-semibold leading-none tabular-nums text-(--board-ink) sm:text-title-1">
                    {rating}
                  </span>
                  <Star
                    size={13}
                    strokeWidth={2}
                    fill="currentColor"
                    className="shrink-0 text-primary"
                  />
                </span>
                <span className="text-caption-2 font-medium tabular-nums text-(--board-muted)">
                  /10
                </span>
              </>
            ) : (
              <span className="flex items-center gap-1 text-caption-1 font-semibold text-(--board-muted)">
                <Star size={13} strokeWidth={2} className="shrink-0" />
                Rate
              </span>
            )}
          </button>
        )}
      </div>

      {/* ── Artwork ────────────────────────────────────────────────────
          Padded by its own setting, so 0 leaves the image flush with the
          row's edge. Its own ⋮ opens the image menu; the row menu lives in a
          column outside it, exactly like a tier row's. */}
      {board.showImages && (
        <div
          className="relative flex shrink-0 items-center"
          style={{ padding: artPadding }}
        >
          <div
            className="relative overflow-hidden"
            style={{
              width: artWidth,
              maxWidth: "42vw",
              aspectRatio: aspectToCss(board.aspectRatio),
              borderRadius: artRadius || undefined,
              backgroundColor: "var(--board-chip)",
              boxShadow:
                artRadius > 0
                  ? undefined
                  : "inset 0 0 0 0.5px var(--board-hairline)",
            }}
            onContextMenu={(e) => tile.openMenu(e, e.currentTarget)}
            onClick={
              tile.hasImage
                ? undefined
                : (e) => tile.openMenu(e, e.currentTarget)
            }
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
                  src={data.imageSrc!}
                  alt=""
                  decoding="async"
                  loading="lazy"
                  className="h-full w-full object-cover pointer-events-none"
                  style={tile.imageStyle}
                />
              </div>
            ) : (
              <div
                aria-hidden
                className="pointer-events-none grid h-full w-full place-items-center
                           text-(--board-muted) transition-colors duration-150"
              >
                <PixelIcon name="plus" size={14} />
              </div>
            )}

            {tile.hasImage && (
              <button
                type="button"
                data-export-hide=""
                aria-label={`Image actions for row ${index + 1}`}
                aria-haspopup="menu"
                aria-expanded={tile.isMenuOpen}
                onClick={(e) => tile.openMenu(e, e.currentTarget)}
                onDoubleClick={(e) => e.stopPropagation()}
                onPointerDown={(e) => e.stopPropagation()}
                className="absolute right-1 top-1 z-10 flex items-center justify-center
                           w-5.5 h-5.5 media-scrim squircle hover:brightness-125
                           active:scale-95 transition-transform duration-150
                           affordance touch-target"
                style={{ borderRadius: "var(--radius-mini)" }}
              >
                <MoreHorizontal size={14} strokeWidth={2.5} />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Row actions, outside the artwork so they never read as image
          controls. */}
      <div
        data-export-hide=""
        className="relative w-8.5 shrink-0 flex items-center justify-center"
      >
        <button
          type="button"
          aria-label={`Row ${index + 1} options`}
          aria-haspopup="menu"
          aria-expanded={isRowMenuOpen}
          onClick={(e) => {
            e.stopPropagation();
            const rect = e.currentTarget.getBoundingClientRect();
            setRowMenuAnchor({
              x: rect.left + rect.width / 2,
              y: rect.bottom + 4,
            });
            setIsRowMenuOpen(true);
          }}
          onDoubleClick={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
          className="flex items-center justify-center w-7 h-7 rounded-full
                     text-(--board-muted) hover:text-(--board-ink)
                     hover:bg-(--board-chip) transition-colors touch-target"
        >
          <MoreHorizontal size={17} />
        </button>
      </div>

      {isScoreOpen && (
        <ScorePopover
          anchor={scoreButtonRef.current}
          rating={isRated ? rating : null}
          onPick={setRating}
          onClear={() => handleUpdateCell(index, { rating: undefined })}
          onClose={() => {
            closeScorePopover(scoreId);
            scoreButtonRef.current?.focus({ preventScroll: true });
          }}
        />
      )}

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

      <PopoverMenu
        isOpen={isRowMenuOpen}
        onClose={() => setIsRowMenuOpen(false)}
        ariaLabel={`Row ${index + 1} actions`}
        triggerPoint={rowMenuAnchor}
        actions={[
          {
            label: "Move Up",
            icon: ChevronUp,
            disabled: index === 0,
            onClick: () => moveRow("up"),
          },
          {
            label: "Move Down",
            icon: ChevronDown,
            onClick: () => moveRow("down"),
          },
          {
            label: "Add Row Below",
            icon: Plus,
            separator: true,
            onClick: addRowBelow,
          },
          {
            label: "Delete Row",
            icon: Trash2,
            variant: "danger",
            disabled: rowCount <= 1,
            hint: rowCount <= 1 ? "Last row can't be deleted" : undefined,
            onClick: deleteRow,
          },
        ]}
      />

      <UrlInputModal
        isOpen={tile.isUrlModalOpen}
        onClose={tile.closeUrlModal}
        onSubmit={tile.submitUrl}
      />
    </div>
  );
});
