import React, { useCallback, useRef, useState } from "react";
import { motion } from "motion/react";
import { useDraggable, useDroppable } from "@dnd-kit/core";
import {
  GripVertical,
  MoreHorizontal,
  Plus,
  ChevronUp,
  ChevronDown,
  Eraser,
} from "lucide-react";
import { TierRow as TierRowData } from "@/types";
import { useStore } from "@/store/useStore";
import { PopoverMenu } from "@ui/PopoverMenu";
import { Modal } from "@ui/Modal";
import { Input } from "@ui/Input";
import { Button } from "@ui/Button";
import { pixelIcon } from "@/components/pixel/PixelIcon";
import { SwatchGroup, type SwatchOption } from "@ui/SwatchGroup";
import { TierItem, TierRail } from "./TierItem";
import { TierLabel } from "./TierLabel";
import { SectionLabel } from "@ui/SectionLabel";
import {
  DEFAULT_TIER_ROW_HEIGHT,
  DEFAULT_TIER_SPACING,
  tierGapFor,
  type TierSpacing,
} from "@/utils/boardStyle";
import { TIER_COLORS, normalizeTierColor } from "@/constants/tierColors";
import { getContrastColor } from "@/theme/palette";
import { layoutMotion } from "@/lib/motion";

const TrashIcon = pixelIcon("trash");
const TIER_SWATCH_OPTIONS: readonly SwatchOption[] = TIER_COLORS.map(
  (color) => ({ value: color, label: `Tier colour ${color}` }),
);

interface TierRowProps {
  row: TierRowData;
  index: number;
  aspectRatio: string;
  height?: number;
  spacing?: TierSpacing;
  justify?: "left" | "center" | "right";
  /** False on the only remaining row: a tier list keeps at least one. */
  canDelete?: boolean;
  onUpdate: (rowId: string, updates: Partial<TierRowData>) => void;
  onMove: (index: number, direction: "up" | "down") => void;
  onDelete: (index: number) => void;
  /** Adds a fresh tier directly under this one. */
  onInsertAfter: (index: number) => void;
}

export const TierRow = React.memo(function TierRow({
  row,
  index,
  aspectRatio,
  height = DEFAULT_TIER_ROW_HEIGHT,
  spacing = DEFAULT_TIER_SPACING,
  justify,
  canDelete = true,
  onUpdate,
  onMove,
  onDelete,
  onInsertAfter,
}: TierRowProps) {
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [anchor, setAnchor] = useState<{ x: number; y: number } | null>(null);
  const [draftLabel, setDraftLabel] = useState(row.label);
  const [draftColor, setDraftColor] = useState(row.color);

  const labelRef = useRef<HTMLButtonElement>(null);
  const textColor = getContrastColor(row.color);
  const isPlacing = useStore((s) => s.placement !== null);

  const { setNodeRef: setDroppableRef, isOver } = useDroppable({
    id: `tier-row-drop-${row.id}`,
    data: { type: "tier-row", index },
  });

  const {
    setNodeRef: setDraggableRef,
    attributes,
    listeners,
    isDragging,
  } = useDraggable({
    id: `tier-row-drag-${row.id}`,
    data: {
      type: "tier-row",
      index,
      label: row.label,
      color: row.color,
      textColor,
    },
  });

  const setLabelRefs = useCallback(
    (node: HTMLButtonElement | null) => {
      (labelRef as React.MutableRefObject<HTMLButtonElement | null>).current =
        node;
      setDroppableRef(node);
      setDraggableRef(node);
    },
    [setDroppableRef, setDraggableRef],
  );

  const openMenu = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    const rect = e.currentTarget.getBoundingClientRect();
    setAnchor({ x: rect.left + rect.width / 2, y: rect.bottom + 4 });
    setIsMenuOpen(true);
  }, []);

  const railInset = tierGapFor(spacing);
  const labelCap = Math.min(46, Math.round(height * 0.46));

  /* The editor is a draft: the board behind it only changes on save. */
  const saveEditor = () => {
    onUpdate(row.id, {
      label: (draftLabel || "?").trim() || "?",
      color: normalizeTierColor(draftColor),
    });
    setIsEditorOpen(false);
  };

  return (
    <motion.div
      layout="position"
      transition={layoutMotion}
      exit={{ opacity: 0, height: 0 }}
      className="item-enter group/tier relative flex items-stretch overflow-hidden
                 bg-[var(--board-layer)] not-first:border-t
                 not-first:border-[color:var(--board-hairline)]"
      style={
        {
          "--enter-delay": `${Math.min(index, 14) * 26}ms`,
        } as React.CSSProperties
      }
    >
      <button
        ref={setLabelRefs}
        type="button"
        {...attributes}
        {...listeners}
        onClick={(e) => {
          e.stopPropagation();
          if (isPlacing) {
            const store = useStore.getState();
            const image = store.placement;
            if (image) {
              store.handleItemTransfer(
                {
                  type: "inbox",
                  collectionId: image.collectionId,
                  itemId: image.itemId,
                },
                { type: "tier", rowId: row.id, targetIndex: -1 },
              );
              store.setPlacement(null);
            }
            return;
          }
          setDraftLabel(row.label);
          setDraftColor(row.color);
          setIsEditorOpen(true);
        }}
        aria-label={`Edit tier ${row.label}`}
        className="relative w-[72px] sm:w-[100px] shrink-0 grid place-items-center
                   cursor-grab active:cursor-grabbing touch-none outline-none
                   focus-visible:focus-ring
                   transition-[filter,min-height,background-color]
                   duration-200 ease-emphasized
                   hover:brightness-110"
        style={{
          backgroundColor: row.color,
          minHeight: height + railInset * 2,
          opacity: isDragging ? 0.4 : 1,
        }}
      >
        {isOver && (
          <span
            aria-hidden
            className="absolute inset-0 pointer-events-none"
            style={{ boxShadow: "inset 0 0 0 2px var(--color-primary)" }}
          />
        )}

        <span
          aria-hidden
          data-export-hide=""
          className="absolute left-1 top-1 opacity-0 group-hover/tier:opacity-45 transition-opacity duration-150"
          style={{ color: textColor }}
        >
          <GripVertical size={13} />
        </span>

        <TierLabel label={row.label} color={textColor} cap={labelCap} />
      </button>

      <TierRail
        rowId={row.id}
        height={height}
        gap={railInset}
        justify={justify}
      >
        {row.items.map((item, idx) => (
          <TierItem
            key={item.id}
            rowId={row.id}
            idx={idx}
            item={item}
            aspectRatio={aspectRatio}
            height={height}
          />
        ))}
      </TierRail>

      <div
        data-export-hide=""
        className="relative w-[34px] shrink-0 flex items-center justify-center"
      >
        <button
          type="button"
          aria-label={`Tier ${row.label} options`}
          aria-haspopup="menu"
          aria-expanded={isMenuOpen}
          onClick={openMenu}
          className="flex items-center justify-center w-7 h-7 rounded-full
                     text-[color:var(--board-muted)] hover:text-[color:var(--board-ink)]
                     hover:bg-[var(--board-chip)] transition-colors touch-target"
        >
          <MoreHorizontal size={17} />
        </button>
      </div>

      <PopoverMenu
        isOpen={isMenuOpen}
        onClose={() => setIsMenuOpen(false)}
        actions={[
          {
            label: "Move Up",
            icon: ChevronUp,
            onClick: () => onMove(index, "up"),
          },
          {
            label: "Move Down",
            icon: ChevronDown,
            onClick: () => onMove(index, "down"),
          },
          {
            label: "Add Tier Below",
            icon: Plus,
            separator: true,
            onClick: () => onInsertAfter(index),
          },
          {
            label: "Clear Items",
            icon: Eraser,
            onClick: () => onUpdate(row.id, { items: [] }),
          },
          {
            label: "Delete Tier",
            icon: TrashIcon,
            variant: "danger",
            disabled: !canDelete,
            hint: canDelete ? undefined : "Last tier can't be deleted",
            separator: true,
            onClick: () => onDelete(index),
          },
        ]}
        triggerPoint={anchor}
      />

      <Modal
        isOpen={isEditorOpen}
        onClose={() => setIsEditorOpen(false)}
        title="Edit Tier"
        className="max-w-xs"
        footer={
          <>
            <Button fullWidth size="lg" shape="pill" onClick={saveEditor}>
              Save
            </Button>
            <Button
              fullWidth
              size="lg"
              shape="pill"
              variant="gray"
              onClick={() => setIsEditorOpen(false)}
            >
              Cancel
            </Button>
          </>
        }
      >
        <form
          className="flex flex-col gap-5"
          onSubmit={(e) => {
            e.preventDefault();
            saveEditor();
          }}
        >
          <div className="flex items-center gap-3">
            <div
              className="relative w-16 h-16 shrink-0 overflow-hidden rounded-chip"
              style={{ backgroundColor: draftColor }}
            >
              <TierLabel
                label={draftLabel || "?"}
                color={getContrastColor(draftColor)}
                cap={28}
              />
            </div>
            <div className="flex-1 min-w-0">
              <label htmlFor={`tier-label-${row.id}`}>
                <SectionLabel className="mb-1.5">Tier Name</SectionLabel>
              </label>
              <Input
                id={`tier-label-${row.id}`}
                value={draftLabel}
                maxLength={24}
                autoFocus
                onFocus={(e) => e.target.select()}
                spellCheck={false}
                onChange={(e) => setDraftLabel(e.target.value)}
                placeholder="S"
              />
            </div>
          </div>

          <div>
            <SectionLabel className="mb-2">Colour</SectionLabel>
            <SwatchGroup
              ariaLabel="Tier colour"
              options={TIER_SWATCH_OPTIONS}
              value={draftColor}
              onChange={setDraftColor}
              custom={{
                label: "Custom tier colour",
                value: draftColor,
                onChange: setDraftColor,
              }}
            />
          </div>
        </form>
      </Modal>
    </motion.div>
  );
});
