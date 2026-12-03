import React, { useEffect, useRef, useState } from "react";
import { FolderInput, Search, SlidersHorizontal, Trash2 } from "lucide-react";
import { Input } from "@ui/Input";
import { SegmentedControl } from "@ui/SegmentedControl";
import { PopoverMenu } from "@ui/PopoverMenu";
import { ScrollRail } from "@ui/ScrollRail";
import { SearchResultCard } from "@library/search/SearchResultCard";
import {
  SearchEmptyPane,
  SearchErrorPane,
  SearchIdlePane,
  SearchLoadingPane,
} from "@library/search/SearchPanes";
import { useMediaSearch } from "@/hooks/useMediaSearch";
import type { ImageMeta } from "@/types";
import { observeResize } from "@/utils/resizeObserver";
import type {
  MediaResult,
  SearchMode,
  SourcePreference,
} from "@/core/metadata";

interface SearchPanelProps {
  query: string;
  onQueryChange: (q: string) => void;
  mode: SearchMode;
  onModeChange: (m: SearchMode) => void;
  onAdd: (imageSrc: string, meta: ImageMeta) => void;
  onRemoveFromLibrary?: (imageSrc: string) => void;
  onChangeCollection?: (imageSrc: string, meta?: ImageMeta) => void;
  usedImageSrcs: Set<string>;
  autoFocus?: boolean;
  /** Which catalogue to ask first. */
  imageSource?: SourcePreference;
  onImageSourceChange?: (source: SourcePreference) => void;
}

/** Compact labels for the in-field pill — it shares a row with the query. */
const SOURCE_SHORT: Record<SourcePreference, string> = {
  auto: "Auto",
  myanimelist: "MAL",
  anilist: "AniList",
};

const MODE_OPTIONS: { value: SearchMode; label: string; noun: string }[] = [
  { value: "anime", label: "Anime", noun: "anime" },
  { value: "manga", label: "Manga", noun: "manga" },
  { value: "characters", label: "People", noun: "characters" },
];

const SOURCE_OPTIONS: { value: SourcePreference; label: string }[] = [
  { value: "auto", label: "Automatic" },
  { value: "myanimelist", label: "MyAnimeList" },
  { value: "anilist", label: "AniList" },
];

export const SearchPanel: React.FC<SearchPanelProps> = ({
  query,
  onQueryChange,
  mode,
  onModeChange,
  onAdd,
  onRemoveFromLibrary,
  onChangeCollection,
  usedImageSrcs,
  autoFocus,
  imageSource = "auto",
  onImageSourceChange,
}) => {
  const { results, loading, error, degraded, answeredBy, hasSearched, retry } =
    useMediaSearch({ query, mode, prefer: imageSource });

  const [isSourceMenuOpen, setIsSourceMenuOpen] = useState(false);
  const [sourceAnchor, setSourceAnchor] = useState<{
    x: number;
    y: number;
  } | null>(null);
  const [isFocused, setIsFocused] = useState(false);
  const [overflowing, setOverflowing] = useState(false);
  const [menu, setMenu] = useState<{
    item: MediaResult;
    isAdded: boolean;
    x: number;
    y: number;
  } | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (autoFocus) inputRef.current?.focus();
  }, [autoFocus]);

  /* Does the result grid run past the bottom of its scroller? Drives the fade
     that says there is more. A grid cut off mid-row looks complete. */
  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    const check = () => setOverflowing(el.scrollHeight > el.clientHeight + 8);
    check();
    return observeResize(el, check);
  }, [results.length, loading, error]);

  const showEmpty = hasSearched && !loading && !error && results.length === 0;

  const openResultMenu = (e: React.MouseEvent, item: MediaResult) => {
    /* A long press on touch belongs to the drag gesture, as in the stash. */
    const pointerType = (e.nativeEvent as PointerEvent).pointerType;
    if (pointerType && pointerType !== "mouse") return;
    e.preventDefault();
    e.stopPropagation();
    setMenu({
      item,
      isAdded: usedImageSrcs.has(item.imageUrl),
      x: e.clientX,
      y: e.clientY,
    });
  };

  const openSourceMenu = (e: React.MouseEvent) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setSourceAnchor({ x: rect.left + rect.width / 2, y: rect.bottom + 6 });
    setIsSourceMenuOpen(true);
  };

  return (
    <div className="flex flex-col h-full min-h-0 animate-in fade-in">
      <div className="flex items-center gap-2 mb-2 shrink-0">
        <div className="flex-1 min-w-0">
          <Input
            ref={inputRef}
            icon={<Search size={16} className="text-muted" />}
            type="text"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            onFocus={(e) => {
              setIsFocused(true);
              e.target.select();
            }}
            onBlur={() => setIsFocused(false)}
            autoCorrect="off"
            placeholder={`Search ${
              MODE_OPTIONS.find((option) => option.value === mode)?.noun ??
              "posters"
            }`}
            className={`font-normal bg-surface-secondary border-transparent rounded-full h-9 pl-9
                        transition-[background-color,border-color,box-shadow] duration-150
                        ${isFocused ? "bg-surface-elevated border-primary/50 ring-2 ring-primary/15" : ""}`}
            trailing={
              <button
                type="button"
                onClick={openSourceMenu}
                aria-haspopup="menu"
                aria-expanded={isSourceMenuOpen}
                title="Where to search"
                className="flex items-center gap-1 h-6.5 pl-2 pr-2.5 rounded-full
                           bg-surface-secondary text-caption-1 font-semibold text-muted
                           hover:text-text hover:bg-hover transition-colors duration-150"
              >
                <SlidersHorizontal size={12} />
                <span className="tabular-nums">
                  {SOURCE_SHORT[imageSource]}
                </span>
              </button>
            }
          />
        </div>

        <div className="w-[150px] sm:w-[184px] shrink-0">
          <SegmentedControl
            value={mode}
            onChange={(val) => onModeChange(val as SearchMode)}
            options={MODE_OPTIONS.map(({ value, label }) => ({ value, label }))}
          />
        </div>
      </div>

      {degraded && !loading && !error && results.length > 0 && answeredBy && (
        <p className="shrink-0 mb-2 px-1 text-caption-1 text-muted">
          {SOURCE_SHORT[imageSource]} was slow, so these are {answeredBy}{" "}
          results.{" "}
          <button
            type="button"
            onClick={retry}
            className="font-semibold text-primary hover:opacity-70 transition-opacity"
          >
            Retry
          </button>
        </p>
      )}

      <div className="relative flex-1 min-h-0">
        <div ref={listRef} className="h-full overflow-hidden">
          {loading ? (
            <SearchLoadingPane />
          ) : error ? (
            <SearchErrorPane error={error} onRetry={retry} />
          ) : results.length > 0 ? (
            <ScrollRail
              className="h-full pb-2"
              scrollerClassName="h-full"
              contentClassName="pt-0.5"
              align="start"
            >
              {results.map((item) => (
                <div key={item.id} className="shrink-0 p-1.5 pt-1">
                  <SearchResultCard
                    item={item}
                    isAdded={usedImageSrcs.has(item.imageUrl)}
                    onAdd={onAdd}
                    onRemove={(src) => onRemoveFromLibrary?.(src)}
                    onContextMenu={openResultMenu}
                  />
                </div>
              ))}
            </ScrollRail>
          ) : showEmpty ? (
            <SearchEmptyPane
              query={query.trim()}
              sourceLabel={SOURCE_SHORT[imageSource]}
            />
          ) : (
            <SearchIdlePane />
          )}
        </div>

        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-0 h-6 transition-opacity duration-200"
          style={{
            opacity: overflowing ? 1 : 0,
            background:
              "linear-gradient(to top, var(--color-surface-elevated), transparent)",
          }}
        />
      </div>

      <PopoverMenu
        isOpen={!!menu}
        onClose={() => setMenu(null)}
        ariaLabel="Search result actions"
        triggerPoint={menu ? { x: menu.x, y: menu.y, anchor: "left" } : null}
        actions={[
          {
            label: "Change Collection…",
            icon: FolderInput,
            disabled: !menu?.isAdded,
            hint: menu?.isAdded ? undefined : "Not in your library yet",
            onClick: () =>
              menu && onChangeCollection?.(menu.item.imageUrl),
          },
          {
            label: "Remove from Library",
            icon: Trash2,
            variant: "danger",
            disabled: !menu?.isAdded,
            separator: true,
            onClick: () =>
              menu && onRemoveFromLibrary?.(menu.item.imageUrl),
          },
        ]}
      />

      <PopoverMenu
        isOpen={isSourceMenuOpen}
        onClose={() => setIsSourceMenuOpen(false)}
        triggerPoint={sourceAnchor}
        actions={SOURCE_OPTIONS.map((option) => ({
          label: option.label,
          icon: option.value === "auto" ? SlidersHorizontal : Search,
          selected: imageSource === option.value,
          onClick: () => onImageSourceChange?.(option.value),
        }))}
      />
    </div>
  );
};
