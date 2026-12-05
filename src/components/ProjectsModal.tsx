import React, { useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  ArrowUpDown,
  Check,
  LayoutGrid,
  MoreHorizontal,
  Pencil,
  Trash2,
} from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { PopoverMenu } from "@/components/ui/PopoverMenu";
import { PixelIcon } from "@/components/pixel/PixelIcon";
import { SectionLabel } from "@/components/ui/SectionLabel";
import { PROJECT_TYPES, projectTypeMeta } from "@/constants/projectTypes";
import { Rank, ProjectType } from "@/types";
import type { BoardPatch } from "@/store/slices/rankSlice";

interface ProjectsModalProps {
  isOpen: boolean;
  onClose: () => void;
  ranks: Rank[];
  activeRankId: string;
  onSelectRank: (id: string) => void;
  onDeleteRank: (id: string) => void;
  /** Bulk variant; the caller confirms once and applies each id. */
  onDeleteRanks: (ids: string[]) => void;
  onNewRank: (type: ProjectType) => void;
  onUpdateRank: (id: string, updates: BoardPatch) => void;
  onOpenSettings?: () => void;
}

type ProjectSort = { key: "created" | "opened"; dir: "asc" | "desc" };

const PROJECT_SORTS: Array<{ value: ProjectSort; label: string }> = [
  { value: { key: "created", dir: "desc" }, label: "Newest first" },
  { value: { key: "created", dir: "asc" }, label: "Oldest first" },
  { value: { key: "opened", dir: "desc" }, label: "Recently opened" },
  { value: { key: "opened", dir: "asc" }, label: "Least recently opened" },
];

/** The stamp the row's date reports: always the one the list is ordered by. */
const projectStamp = (rank: Rank, key: ProjectSort["key"]) =>
  key === "created" ? rank.createdAt : rank.lastOpenedAt;

function formatProjectDate(timestamp: number): string {
  const now = new Date();
  const date = new Date(timestamp);
  const msPerDay = 1000 * 60 * 60 * 24;
  const diffDays = Math.floor((now.getTime() - date.getTime()) / msPerDay);

  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  if (diffDays > 1 && diffDays < 7) return `${diffDays} days ago`;

  if (date.getFullYear() === now.getFullYear()) {
    return date.toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
    });
  }
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export const ProjectsModal: React.FC<ProjectsModalProps> = ({
  isOpen,
  onClose,
  ranks,
  activeRankId,
  onSelectRank,
  onDeleteRank,
  onDeleteRanks,
  onNewRank,
  onUpdateRank,
  onOpenSettings,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [menu, setMenu] = useState<{ id: string; x: number; y: number } | null>(
    null,
  );
  const [isSelecting, setIsSelecting] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [sort, setSort] = useState<ProjectSort>({
    key: "created",
    dir: "desc",
  });
  const [isSortOpen, setIsSortOpen] = useState(false);
  const [sortAnchor, setSortAnchor] = useState<{
    x: number;
    y: number;
  } | null>(null);
  const editRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setEditingId(null);
    setMenu(null);
    setIsSelecting(false);
    setSelectedIds(new Set());
    setIsSortOpen(false);
  }, [isOpen]);

  useEffect(() => {
    setSelectedIds((prev) => {
      if (prev.size === 0) return prev;
      const live = new Set(ranks.map((rank) => rank.id));
      const next = new Set([...prev].filter((id) => live.has(id)));
      return next.size === prev.size ? prev : next;
    });
  }, [ranks]);

  const sorted = useMemo(() => {
    const stamp = (rank: Rank) => projectStamp(rank, sort.key);
    return [...ranks].sort((a, b) => {
      const delta = stamp(a) - stamp(b);
      return sort.dir === "asc" ? delta : -delta;
    });
  }, [ranks, sort]);

  const sortLabel = PROJECT_SORTS.find(
    (option) => option.value.key === sort.key && option.value.dir === sort.dir,
  )?.label;

  const startEditing = (rank: Rank) => {
    setMenu(null);
    setEditingId(rank.id);
    setEditTitle(rank.title);
    requestAnimationFrame(() => editRef.current?.select());
  };

  const commitEditing = () => {
    if (!editingId) return;
    const title = editTitle.trim();
    if (title) onUpdateRank(editingId, { title });
    setEditingId(null);
  };

  const canDelete = ranks.length > 1;
  const selectedCount = selectedIds.size;
  const allSelected = sorted.length > 0 && selectedCount === sorted.length;
  const canBulkDelete = selectedCount > 0 && selectedCount < ranks.length;

  const toggleSelected = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const exitSelection = () => {
    setIsSelecting(false);
    setSelectedIds(new Set());
  };

  const enterSelection = () => {
    setMenu(null);
    setEditingId(null);
    setIsSelecting(true);
    setSelectedIds(new Set());
  };

  const toggleSelectAll = () => {
    setSelectedIds(
      allSelected ? new Set() : new Set(sorted.map((rank) => rank.id)),
    );
  };

  const deleteSelected = () => {
    if (!canBulkDelete) return;
    onDeleteRanks([...selectedIds]);
    exitSelection();
  };

  return (
    <Modal
      modalKey="projects"
      isOpen={isOpen}
      onClose={onClose}
      title="Projects"
      className="max-w-lg"
      contentClassName="p-0 flex flex-col"
      contentScroll={false}
      footerFlush
      footer={
        isSelecting ? (
          <div className="flex items-center justify-between gap-3 px-4 pb-4">
            <span className="min-w-0 text-footnote text-muted">
              {selectedCount === 0
                ? "Select projects to delete"
                : `${selectedCount} selected`}
              {selectedCount === ranks.length && ` · keep at least one project`}
            </span>
            <Button
              variant="danger"
              size="sm"
              icon={<PixelIcon name="trash" size={15} />}
              disabled={!canBulkDelete}
              onClick={deleteSelected}
            >
              {selectedCount > 1 ? `Delete ${selectedCount}` : "Delete"}
            </Button>
          </div>
        ) : undefined
      }
      onDone={onClose}
      headerLeading={
        onOpenSettings ? (
          <Button
            variant="ghost"
            size="md"
            iconOnly
            expandTap={false}
            onClick={onOpenSettings}
            aria-label="Open settings"
            title="Settings"
          >
            <PixelIcon name="settings" size={18} />
          </Button>
        ) : undefined
      }
    >
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="shrink-0 px-4 pt-4 pb-3">
          <SectionLabel className="mb-2">New Project</SectionLabel>

          <div className="grid grid-cols-3 gap-2">
            {PROJECT_TYPES.map(({ type, label, hint, icon: Icon, tint }) => (
              <button
                key={type}
                type="button"
                onClick={() => {
                  onNewRank(type);
                  onClose();
                }}
                className="group material-card focus-visible:focus-ring flex flex-col items-center gap-2 rounded-card px-2 py-4 text-center transition-[background-color,opacity] duration-150 outline-none hover:bg-hover active:opacity-80"
              >
                <span
                  className="squircle grid size-9 place-items-center rounded-chip transition-transform duration-200 ease-spring group-active:scale-95"
                  style={{
                    backgroundColor: `color-mix(in srgb, ${tint} 18%, transparent)`,
                    color: tint,
                  }}
                >
                  <Icon size={18} strokeWidth={2.2} />
                </span>
                <span className="flex w-full min-w-0 flex-col gap-0.5">
                  <span className="text-subheadline leading-tight font-semibold text-text">
                    {label}
                  </span>
                  <span className="text-caption-1 leading-tight text-muted">
                    {hint}
                  </span>
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="scrollbar-ios min-h-0 flex-1 overflow-y-auto px-4 pb-4">
          <div className="mb-2 flex items-center justify-between gap-2">
            <SectionLabel>Projects</SectionLabel>
            {sorted.length > 1 && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label="Sort projects"
                  aria-haspopup="menu"
                  aria-expanded={isSortOpen}
                  onClick={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    setSortAnchor({
                      x: rect.left + rect.width / 2,
                      y: rect.bottom + 4,
                    });
                    setIsSortOpen(true);
                  }}
                  className="flex h-7 items-center gap-1.5 rounded-chip px-2 text-muted transition-colors hover:bg-hover hover:text-text"
                >
                  <ArrowUpDown size={13} strokeWidth={2.4} />
                  <span className="text-caption-1 font-semibold">
                    {sortLabel}
                  </span>
                </button>
                {isSelecting && (
                  <button
                    type="button"
                    onClick={toggleSelectAll}
                    className="h-7 rounded-chip px-2 text-caption-1 font-semibold text-muted transition-colors hover:bg-hover hover:text-text"
                  >
                    {allSelected ? "Deselect All" : "Select All"}
                  </button>
                )}
                <button
                  type="button"
                  onClick={isSelecting ? exitSelection : enterSelection}
                  className="h-7 rounded-chip px-2 text-footnote font-semibold text-primary transition-colors hover:bg-hover"
                >
                  {isSelecting ? "Cancel" : "Select"}
                </button>
              </div>
            )}
          </div>

          {sorted.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 py-12 text-muted">
              <LayoutGrid size={36} strokeWidth={1.2} className="opacity-50" />
              <span className="text-subheadline">No projects yet</span>
            </div>
          ) : (
            <ul className="material-card overflow-hidden rounded-card">
              <AnimatePresence initial={false}>
                {sorted.map((rank, i) => {
                  const meta = projectTypeMeta(rank.type);
                  const Icon = meta.icon;
                  const isActive = rank.id === activeRankId;
                  const isEditing = editingId === rank.id;
                  const isSelected = selectedIds.has(rank.id);

                  return (
                    <motion.li
                      key={rank.id}
                      layout
                      initial={false}
                      exit={{
                        opacity: 0,
                        height: 0,
                        transition: {
                          duration: 0.16,
                          ease: [0.32, 0.72, 0, 1],
                        },
                      }}
                      className={`group/row relative flex items-stretch overflow-hidden ${isSelected ? "bg-primary/10" : "focus-within:bg-hover hover:bg-hover"}`}
                      style={
                        i < sorted.length - 1
                          ? { borderBottom: "0.5px solid var(--color-divider)" }
                          : undefined
                      }
                    >
                      {isEditing ? (
                        <div className="flex min-w-0 flex-1 items-center gap-3 py-3 pr-2 pl-3">
                          <span
                            className="squircle grid h-8 w-8 shrink-0 place-items-center rounded-chip"
                            style={{
                              backgroundColor: `color-mix(in srgb, ${meta.tint} 18%, transparent)`,
                              color: meta.tint,
                            }}
                          >
                            <Icon size={16} strokeWidth={2.2} />
                          </span>
                          <input
                            ref={editRef}
                            value={editTitle}
                            onChange={(e) => setEditTitle(e.target.value)}
                            onBlur={commitEditing}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") commitEditing();
                              if (e.key === "Escape") setEditingId(null);
                            }}
                            aria-label={`Rename ${rank.title}`}
                            className="focus-visible:focus-ring h-7 min-w-0 flex-1 rounded-chip bg-surface-secondary px-2 text-subheadline font-semibold text-text outline-none"
                          />
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            if (isSelecting) {
                              toggleSelected(rank.id);
                              return;
                            }
                            onSelectRank(rank.id);
                            onClose();
                          }}
                          aria-current={isActive || undefined}
                          aria-pressed={isSelecting ? isSelected : undefined}
                          className="focus-visible:focus-ring flex min-w-0 flex-1 items-center gap-3 py-3 pr-2 pl-3 text-left outline-none"
                        >
                          <span
                            className="squircle grid h-8 w-8 shrink-0 place-items-center rounded-chip"
                            style={{
                              backgroundColor: `color-mix(in srgb, ${meta.tint} 18%, transparent)`,
                              color: meta.tint,
                            }}
                          >
                            <Icon size={16} strokeWidth={2.2} />
                          </span>

                          <span className="min-w-0 flex-1">
                            <span className="flex min-w-0 items-center gap-1.5">
                              <span
                                className={`truncate text-subheadline font-semibold ${
                                  isSelecting && isActive
                                    ? "text-primary"
                                    : "text-text"
                                }`}
                              >
                                {rank.title}
                              </span>
                              {isActive && !isSelecting && (
                                <span className="grid h-4 w-4 shrink-0 place-items-center rounded-full bg-primary">
                                  <Check
                                    size={10}
                                    strokeWidth={3.4}
                                    className="text-on-accent"
                                  />
                                </span>
                              )}
                            </span>
                            <span className="mt-0.5 flex items-center gap-1.5 text-caption-1 text-muted">
                              <span>{meta.label}</span>
                              <span aria-hidden>·</span>
                              <span>
                                {sort.key === "created" ? "Created" : "Opened"}{" "}
                                {formatProjectDate(
                                  projectStamp(rank, sort.key),
                                )}
                              </span>
                            </span>
                          </span>

                          {isSelecting && (
                            <span
                              aria-hidden
                              className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border transition-colors duration-150 ${
                                isSelected
                                  ? "border-primary bg-primary text-on-accent"
                                  : "border-hairline text-transparent"
                              }`}
                            >
                              <Check size={11} strokeWidth={3.2} />
                            </span>
                          )}
                        </button>
                      )}

                      {!isSelecting && (
                        <button
                          type="button"
                          aria-label={`Options for ${rank.title}`}
                          aria-haspopup="menu"
                          onClick={(e) => {
                            const r = e.currentTarget.getBoundingClientRect();
                            setMenu({
                              id: rank.id,
                              x: r.left + r.width / 2,
                              y: r.bottom + 4,
                            });
                          }}
                          className={`focus-visible:focus-ring grid w-11 shrink-0 place-items-center transition-colors duration-150 outline-none ${
                            menu?.id === rank.id
                              ? "text-text"
                              : "text-muted group-hover/row:text-text"
                          }`}
                        >
                          <MoreHorizontal size={17} strokeWidth={2.2} />
                        </button>
                      )}
                    </motion.li>
                  );
                })}
              </AnimatePresence>
            </ul>
          )}
        </div>
      </div>

      <PopoverMenu
        isOpen={!!menu}
        onClose={() => setMenu(null)}
        ariaLabel="Project actions"
        triggerPoint={menu ? { x: menu.x, y: menu.y } : null}
        actions={[
          {
            label: "Rename",
            icon: Pencil,
            onClick: () => {
              const rank = ranks.find((r) => r.id === menu?.id);
              if (rank) startEditing(rank);
            },
          },
          {
            label: "Delete",
            icon: Trash2,
            variant: "danger",
            disabled: !canDelete,
            hint: canDelete ? undefined : "Last project can't be deleted",
            onClick: () => {
              if (canDelete && menu) onDeleteRank(menu.id);
            },
          },
        ]}
      />

      <PopoverMenu
        isOpen={isSortOpen}
        onClose={() => setIsSortOpen(false)}
        ariaLabel="Sort projects"
        triggerPoint={sortAnchor}
        actions={PROJECT_SORTS.map((option) => ({
          label: option.label,
          selected:
            option.value.key === sort.key && option.value.dir === sort.dir,
          onClick: () => setSort(option.value),
        }))}
      />
    </Modal>
  );
};
