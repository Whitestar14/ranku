import React from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  CornerDownRight,
  Edit,
  FolderInput,
  Layers,
  Plus,
  Trash,
  X,
} from "lucide-react";
import { ScrollRail } from "@/components/ui/ScrollRail";
import { PopoverMenu } from "@/components/ui/PopoverMenu";
import { motion as motionPreset } from "@/lib/motion";
import type { DockController } from "./dock/types";

const chipClass = (active: boolean) =>
  `flex h-8 items-center gap-2 rounded-full px-3 text-footnote shrink-0 select-none
   transition-[background-color,color,box-shadow] duration-150 ease-standard
   ${
     active
       ? "bg-control-thumb text-text font-semibold shadow-[0_1px_2px_rgba(0,0,0,0.12)]"
       : "text-muted font-medium hover:text-text hover:bg-hover"
   }`;

const barAction =
  "flex h-8 items-center gap-1.5 rounded-full px-3 text-footnote font-semibold transition-colors duration-150 shrink-0";

export const StashToolbar: React.FC<{ dock: DockController }> = ({ dock }) => {
  const selected = dock.selectedItemIds;
  const singleId = selected.size === 1 ? selected.values().next().value : null;

  const moveSelected = (targetId: string) => {
    dock.moveItemsToCollection(Array.from(selected), targetId);
    dock.clearSelection();
  };

  const [moveMenu, setMoveMenu] = React.useState<{
    x: number;
    y: number;
  } | null>(null);
  const moveTargets = dock.collections.filter(
    (c) => c.id !== dock.activeCollectionId,
  );

  return (
    <div className="relative z-10 flex h-13 shrink-0 items-center gap-2 px-2 sm:px-4">
      <AnimatePresence mode="popLayout" initial={false}>
        {dock.placement ? (
          <motion.div
            key="placement"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={motionPreset.control}
            className="flex w-full items-center justify-between gap-2"
          >
            <span className="flex min-w-0 items-center gap-2 text-footnote font-semibold text-primary">
              <CornerDownRight size={15} className="shrink-0" />
              <span className="truncate">Tap a cell or tier to place</span>
            </span>
            <button
              type="button"
              onClick={dock.cancelPlacement}
              className={`${barAction} text-muted hover:bg-hover hover:text-text`}
            >
              <X size={14} />
              Cancel
            </button>
          </motion.div>
        ) : selected.size > 0 ? (
          <motion.div
            key="selection"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={motionPreset.control}
            className="flex w-full items-center justify-between gap-2"
          >
            <div className="flex min-w-0 items-center gap-1.5">
              <span className="shrink-0 rounded-full bg-primary/12 px-3 py-1.5 text-footnote font-semibold text-primary">
                {selected.size} selected
              </span>

              {singleId && (
                <button
                  type="button"
                  onClick={() => dock.startPlacement(singleId)}
                  className={`${barAction} bg-primary text-on-accent hover:opacity-90`}
                >
                  <CornerDownRight size={14} />
                  Place
                </button>
              )}

              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={!!moveMenu}
                disabled={moveTargets.length === 0}
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  setMoveMenu({
                    x: rect.left + rect.width / 2,
                    y: rect.bottom + 6,
                  });
                }}
                className={`${barAction} text-text hover:bg-hover disabled:opacity-40`}
              >
                <FolderInput size={14} className="text-muted" />
                <span className="hidden sm:inline">Move</span>
              </button>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={dock.handleBulkDelete}
                className={`${barAction} text-destructive hover:bg-destructive/10`}
              >
                <Trash size={14} />
                <span className="hidden sm:inline">Delete</span>
              </button>
              <button
                type="button"
                onClick={dock.clearSelection}
                className={`${barAction} text-muted hover:bg-hover hover:text-text`}
              >
                <X size={14} />
                <span className="hidden sm:inline">Done</span>
              </button>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="chips"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={motionPreset.control}
            className="w-full"
          >
            <div className="flex w-full min-w-0 items-center gap-2">
              <button
                type="button"
                onClick={() => dock.switchCollection("all-images")}
                aria-pressed={dock.activeCollectionId === "all-images"}
                className={`${chipClass(dock.activeCollectionId === "all-images")} px-2.5`}
              >
                <Layers size={14} />
                All
              </button>

              <div
                className="flex min-w-0 flex-1 items-center rounded-full p-1"
                style={{ backgroundColor: "var(--color-control-track)" }}
              >
                <ScrollRail className="flex-1 min-w-0" trailingSpace="pr-6">
                  <div className="flex items-center gap-1">
                    {dock.collections.map((col) => (
                      <CollectionChip
                        key={col.id}
                        name={col.name}
                        isActive={col.id === dock.activeCollectionId}
                        isEditing={dock.editingNameId === col.id}
                        tempName={dock.tempName}
                        canDelete={dock.collections.length > 1}
                        onSelect={() => dock.switchCollection(col.id)}
                        onStartRename={() => {
                          dock.setEditingNameId(col.id);
                          dock.setTempName(col.name);
                        }}
                        onTempNameChange={dock.setTempName}
                        onCommitRename={() =>
                          dock.commitCollectionRename(col.id)
                        }
                        onCancelRename={() => dock.setEditingNameId(null)}
                        onDelete={() => dock.requestDeleteCollection(col)}
                      />
                    ))}
                  </div>
                </ScrollRail>

                <button
                  type="button"
                  onClick={dock.addCollection}
                  className="ml-1 grid h-7 w-7 shrink-0 place-items-center rounded-full
                             text-muted transition-colors hover:bg-hover hover:text-primary"
                  title="New collection"
                  aria-label="New collection"
                >
                  <Plus size={15} />
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <PopoverMenu
        isOpen={!!moveMenu}
        onClose={() => setMoveMenu(null)}
        triggerPoint={moveMenu}
        ariaLabel="Move to collection"
        actions={moveTargets.map((collection) => ({
          label: collection.name,
          icon: FolderInput,
          onClick: () => moveSelected(collection.id),
        }))}
      />
    </div>
  );
};

/** Rename and delete exist only on the selected chip, so the row stays a plain
 *  list of names until one is picked. */
const CollectionChip: React.FC<{
  name: string;
  isActive: boolean;
  isEditing: boolean;
  tempName: string;
  canDelete: boolean;
  onSelect: () => void;
  onStartRename: () => void;
  onTempNameChange: (v: string) => void;
  onCommitRename: () => void;
  onCancelRename: () => void;
  onDelete: () => void;
}> = (props) => (
  <div
    role="button"
    tabIndex={0}
    aria-pressed={props.isActive}
    onClick={() => !props.isEditing && props.onSelect()}
    onKeyDown={(e) => {
      if (!props.isEditing && (e.key === "Enter" || e.key === " ")) {
        e.preventDefault();
        props.onSelect();
      }
    }}
    className={chipClass(props.isActive)}
  >
    {props.isEditing ? (
      <input
        autoFocus
        type="text"
        value={props.tempName}
        onFocus={(e) => e.target.select()}
        onChange={(e) => props.onTempNameChange(e.target.value)}
        onBlur={props.onCommitRename}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === "Escape") {
            if (e.key === "Escape") props.onCancelRename();
            e.currentTarget.blur();
          }
        }}
        aria-label="Collection name"
        onClick={(e) => e.stopPropagation()}
        className="min-w-fit border-none bg-transparent font-semibold text-text outline-none"
      />
    ) : (
      <>
        <span className="max-w-30 truncate">{props.name}</span>
        {props.isActive && (
          <span className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                props.onStartRename();
              }}
              className="shrink-0 rounded-full p-0.5 text-current/60 transition-colors hover:bg-black/10 hover:text-current"
              title="Rename"
              aria-label="Rename"
            >
              <Edit size={14} />
            </button>
            {props.canDelete && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  props.onDelete();
                }}
                className="shrink-0 rounded-full p-0.5 text-current/60 transition-colors hover:bg-destructive/10 hover:text-destructive"
                title="Delete collection"
                aria-label="Delete collection"
              >
                <Trash size={14} />
              </button>
            )}
          </span>
        )}
      </>
    )}
  </div>
);
