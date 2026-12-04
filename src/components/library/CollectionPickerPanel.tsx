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
  <div className="bg-surface-secondary animate-in fade-in slide-in-from-right-2 absolute inset-0 z-20 flex flex-col duration-200">
    <header className="border-hairline flex h-12 shrink-0 items-center gap-2 border-b pr-4 pl-1.5">
      <button
        type="button"
        onClick={onBack}
        aria-label="Back to search"
        className="text-primary hover:bg-hover touch-target grid size-9 place-items-center rounded-full transition-colors"
      >
        <ArrowLeft size={19} strokeWidth={2.2} />
      </button>
      <h3 className="text-headline text-text font-semibold">
        Add to Collection
      </h3>
    </header>

    <div className="scrollbar-ios flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain px-4 pt-4 pb-8">
      <div className="flex flex-col gap-1.5">
        <p className="text-caption-1 text-muted px-1 font-semibold">
          Collections
        </p>

        <div className="material-card rounded-card overflow-hidden">
          {collections.map((col) => {
            const isEditing = editingNameId === col.id;
            const isRecent = col.id === lastTargetCollectionId;
            const count = col.items?.length ?? 0;

            return (
              <div
                key={col.id}
                className="border-hairline border-b last:border-b-0"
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
                      className="rounded-chip bg-background text-subheadline text-text focus-visible:focus-ring h-9 min-w-0 flex-1 px-2.5 font-semibold outline-none"
                    />
                  </div>
                ) : (
                  <div className="flex items-stretch">
                    <button
                      type="button"
                      onClick={() => onPickCollection(col.id)}
                      className={`${rowClass} hover:bg-hover active:bg-hover/70 min-w-0 flex-1 rounded-none`}
                    >
                      <span className={ICON_CHIP}>
                        <Package size={16} strokeWidth={2.2} />
                      </span>

                      <span className="min-w-0 flex-1">
                        <span className="text-subheadline text-text block truncate font-semibold">
                          {col.name}
                        </span>
                        <span className="text-caption-1 text-muted block">
                          {count} {count === 1 ? "image" : "images"}
                          {isRecent && " · Last used"}
                        </span>
                      </span>

                      {isRecent ? (
                        <span className="bg-primary text-on-accent grid size-5 shrink-0 place-items-center rounded-full">
                          <Check size={12} strokeWidth={3.2} />
                        </span>
                      ) : (
                        <ChevronRight
                          size={16}
                          className="text-faint shrink-0"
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
                      className="text-faint hover:text-text focus-visible:text-text grid w-11 shrink-0 place-items-center self-center transition-colors"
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
          className="material-card rounded-card hover:bg-hover active:bg-hover/70 flex min-h-12 w-full items-center gap-3 pr-4 pl-3 text-left transition-colors"
        >
          <span className="rounded-chip border-border text-muted grid size-8 shrink-0 place-items-center border border-dashed">
            <FolderPlus size={16} />
          </span>
          <span className="text-subheadline text-primary font-semibold">
            New Collection
          </span>
        </button>
      </div>
    </div>
  </div>
);
