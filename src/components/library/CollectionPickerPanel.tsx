import React from "react";
import {
  ArrowLeft,
  Check,
  ChevronRight,
  FolderPlus,
  Package,
  Pencil,
} from "lucide-react";
import type { InboxCollection } from "@/types";

export interface CollectionPickerPanelProps {
  collections: InboxCollection[];
  lastTargetCollectionId?: string;
  editingNameId: string | null;
  tempName: string;
  onBack: () => void;
  onPickCollection: (colId: string) => void;
  onAddCollection: () => void;
  onStartRename: (id: string, name: string) => void;
  onTempNameChange: (v: string) => void;
  onCommitRename: (colId: string) => void;
  onCancelRename: () => void;
}

const rowClass =
  "flex min-h-14 w-full items-center gap-3 pl-3 pr-2 text-left transition-colors duration-100";

const ICON_CHIP =
  "grid size-8 shrink-0 place-items-center rounded-chip bg-primary/12 text-primary";

/** Inset grouped list of collections, with "new collection" in its own card. */
export const CollectionPickerPanel: React.FC<CollectionPickerPanelProps> = ({
  collections,
  lastTargetCollectionId,
  editingNameId,
  tempName,
  onBack,
  onPickCollection,
  onAddCollection,
  onStartRename,
  onTempNameChange,
  onCommitRename,
  onCancelRename,
}) => (
  <div className="absolute inset-0 z-20 flex flex-col bg-surface-secondary animate-in fade-in slide-in-from-right-2 duration-200">
    <header className="flex h-12 shrink-0 items-center gap-2 border-b border-hairline pl-1.5 pr-4">
      <button
        type="button"
        onClick={onBack}
        aria-label="Back to search"
        className="grid size-9 place-items-center rounded-full text-primary transition-colors hover:bg-hover touch-target"
      >
        <ArrowLeft size={19} strokeWidth={2.2} />
      </button>
      <h3 className="text-headline font-semibold text-text">
        Add to Collection
      </h3>
    </header>

    <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain scrollbar-ios px-4 pt-4 pb-8 flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <p className="px-1 text-caption-1 font-semibold text-muted">
          Collections
        </p>

        <div className="material-card overflow-hidden rounded-card">
          {collections.map((col) => {
            const isEditing = editingNameId === col.id;
            const isRecent = col.id === lastTargetCollectionId;
            const count = col.items?.length ?? 0;

            return (
              <div
                key={col.id}
                className="border-b border-hairline last:border-b-0"
              >
                {isEditing ? (
                  <div className={`${rowClass} pr-3`}>
                    <span className={ICON_CHIP}>
                      <Package size={16} strokeWidth={2.2} />
                    </span>
                    <input
                      autoFocus
                      type="text"
                      value={tempName}
                      onFocus={(e) => e.target.select()}
                      onChange={(e) => onTempNameChange(e.target.value)}
                      onBlur={() => onCommitRename(col.id)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") e.currentTarget.blur();
                        if (e.key === "Escape") onCancelRename();
                      }}
                      aria-label="Collection name"
                      className="h-9 min-w-0 flex-1 rounded-chip bg-background px-2.5
                                 text-subheadline font-semibold text-text outline-none
                                 focus-visible:focus-ring"
                    />
                  </div>
                ) : (
                  <div className="flex items-stretch">
                    <button
                      type="button"
                      onClick={() => onPickCollection(col.id)}
                      className={`${rowClass} min-w-0 flex-1 rounded-none
                                 hover:bg-hover active:bg-hover/70`}
                    >
                      <span className={ICON_CHIP}>
                        <Package size={16} strokeWidth={2.2} />
                      </span>

                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-subheadline font-semibold text-text">
                          {col.name}
                        </span>
                        <span className="block text-caption-1 text-muted">
                          {count} {count === 1 ? "image" : "images"}
                          {isRecent && " · Last used"}
                        </span>
                      </span>

                      {isRecent ? (
                        <span className="grid size-5 shrink-0 place-items-center rounded-full bg-primary text-on-accent">
                          <Check size={12} strokeWidth={3.2} />
                        </span>
                      ) : (
                        <ChevronRight
                          size={16}
                          className="shrink-0 text-faint"
                          aria-hidden
                        />
                      )}
                    </button>

                    {/* Kept visible rather than hover-only: a touch screen has
                        no hover to discover it with. */}
                    <button
                      type="button"
                      aria-label={`Rename ${col.name}`}
                      onClick={() => onStartRename(col.id, col.name)}
                      className="grid w-11 shrink-0 place-items-center self-center
                                 text-faint transition-colors hover:text-text
                                 focus-visible:text-text"
                    >
                      <Pencil size={14} />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onAddCollection}
          className="material-card flex min-h-12 w-full items-center gap-3 rounded-card
                     pl-3 pr-4 text-left transition-colors hover:bg-hover
                     active:bg-hover/70"
        >
          <span className="grid size-8 shrink-0 place-items-center rounded-chip border border-dashed border-border text-muted">
            <FolderPlus size={16} />
          </span>
          <span className="text-subheadline font-semibold text-primary">
            New Collection
          </span>
        </button>
      </div>
    </div>
  </div>
);
