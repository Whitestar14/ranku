import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Minus, Plus } from "lucide-react";
import { useOverlayStack } from "@/context/OverlayContext";

const SCORE_STEP = 1;
/** The top of the scale; printed inside the field so the range needs no caption. */
export const SCORE_MAX = 10;

const PANEL_WIDTH = 232;
const PANEL_GAP = 8;
const PANEL_ESTIMATE = 108;

/** One decimal, without a trailing `.0`, so 8 reads as "8". */
const formatScore = (value: number) => String(Math.round(value * 10) / 10);

/** Rounds to the scale, at one decimal. */
const clampScore = (value: number) =>
  Math.min(SCORE_MAX, Math.max(0, Math.round(value * 10) / 10));

/**
 * The field's one rule, applied on every keystroke and again on commit: one
 * decimal, never past 10, and a bare run of digits read as tenths — `88` is
 * 8.8 — so the scale is felt as it is typed rather than after it.
 *
 * Returns the text to show; "" when there is no score in it, and a trailing
 * `.` while a decimal is half-typed.
 */
const coerceScore = (raw: string): string => {
  const text = raw.replace(",", ".").replace(/[^\d.]/g, "");
  if (!text) return "";

  const dot = text.indexOf(".");
  if (dot === -1) {
    if (text.length === 1) return text;
    /* "10" is already a score; "05" is someone starting at zero; anything
       wider is a tenths digit. */
    if (text.length === 2 && Number(text) <= SCORE_MAX) {
      return text[0] === "0" ? `0.${text[1]}` : text;
    }
    return formatScore(clampScore(Number(text) / 10));
  }

  const whole = text
    .slice(0, dot)
    .replace(/^0+(?=\d)/, "")
    .slice(0, 2);
  const fraction = text
    .slice(dot + 1)
    .replace(/\./g, "")
    .slice(0, 1);
  if (Number(whole || "0") > SCORE_MAX) return formatScore(SCORE_MAX);
  return fraction ? `${whole || "0"}.${fraction}` : `${whole || "0"}.`;
};

/** The field's text as a stored score; the field only holds scores it can read. */
const readScore = (text: string): number | null =>
  text ? clampScore(Number(text)) : null;

/**
 * The row clips its content, so the editor is portalled above the list and
 * anchored to the chip instead of being nested inside the row. That is also why
 * it stays usable on the last visible row with the dock open.
 */
export const ScorePopover: React.FC<{
  anchor: HTMLElement | null;
  rating: number | null;
  onPick: (value: number) => void;
  onClear: () => void;
  onClose: () => void;
}> = ({ anchor, rating, onPick, onClear, onClose }) => {
  const panelRef = React.useRef<HTMLDivElement>(null);
  const overlayId = React.useRef(Symbol("score"));
  const overlay = useOverlayStack();
  const [position, setPosition] = useState<{
    left: number;
    top: number;
  } | null>(null);
  /* The field is the source of truth while it has focus, so a half-typed "8."
     is not rounded out from under the person typing it. */
  const [draft, setDraft] = useState(() =>
    rating == null ? "" : formatScore(rating),
  );
  const fieldRef = React.useRef<HTMLInputElement>(null);

  useEffect(() => {
    setDraft(rating == null ? "" : formatScore(rating));
  }, [rating]);

  const nudge = (delta: number) => {
    /* A step is one point from wherever the score is, so 0.5 becomes 1.5. */
    const base = rating ?? 0;
    const next = clampScore(base + delta);
    onPick(next);
    setDraft(formatScore(next));
  };

  const commitDraft = () => {
    const stored = readScore(draft);
    if (stored == null) {
      setDraft(rating == null ? "" : formatScore(rating));
      return;
    }
    onPick(stored);
    setDraft(formatScore(stored));
  };

  React.useLayoutEffect(() => {
    if (!anchor) return;
    const rect = anchor.getBoundingClientRect();
    /* `offsetWidth` is measured without the opening scale animation, and the
       clamp uses the area the page can actually draw in — `innerWidth` counts
       the scrollbar, which left a sliver of the panel behind it. */
    const panel = panelRef.current;
    const width = panel?.offsetWidth || PANEL_WIDTH;
    const height = panel?.offsetHeight || PANEL_ESTIMATE;
    const winW = document.documentElement.clientWidth;
    const winH = document.documentElement.clientHeight;
    const left = Math.max(8, Math.min(rect.right - width, winW - width - 8));
    const below = rect.bottom + PANEL_GAP;
    const above = rect.top - height - PANEL_GAP;
    setPosition({
      left,
      top: below + height > winH - 8 ? Math.max(8, above) : below,
    });
  }, [anchor]);

  /* This owns the click that dismisses it, even when it was opened from inside
     a sheet: closing the popover must not also close the sheet. */
  useEffect(() => {
    const pop = overlay.push(overlayId.current);
    return () => {
      window.setTimeout(pop, 40);
    };
  }, [overlay]);

  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (panelRef.current?.contains(target)) return;
      if (anchor?.contains(target)) return;
      if (!overlay.isTop(overlayId.current)) return;
      onClose();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        onClose();
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown, true);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown, true);
    };
  }, [anchor, onClose, overlay]);

  /* Focus waits for the measured position: the panel is portalled with
     `visibility: hidden` until then, and a hidden field cannot take focus. */
  React.useLayoutEffect(() => {
    if (!position) return;
    const field = fieldRef.current;
    if (!field) return;
    field.focus({ preventScroll: true });
    field.select();
  }, [position]);

  if (!anchor) return null;

  return createPortal(
    <div
      ref={panelRef}
      role="dialog"
      aria-label="Score this row"
      className="fixed z-toast w-58 rounded-card material-thick p-2 shadow-lg
                 animate-in fade-in zoom-in-95"
      style={{
        left: position?.left ?? 0,
        top: position?.top ?? 0,
        visibility: position ? "visible" : "hidden",
      }}
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      /* Keys belong to the field: the row behind opens its own menu on Enter,
         and the board's shortcuts would read the digits too. */
      onKeyDown={(e) => e.stopPropagation()}
      /* Dragging the selected number is a native text drag, which the board
         reads as a drag of the row underneath. */
      onDragStart={(e) => e.preventDefault()}
    >
      <div className="flex items-center justify-between pb-2 pl-1.5 pr-0.5">
        <span className="text-caption-1 font-semibold text-muted">Score</span>
        <button
          type="button"
          disabled={rating == null}
          onClick={onClear}
          className="text-caption-1 font-semibold text-muted outline-none
                     transition-colors duration-100 hover:text-destructive
                     focus-visible:focus-ring disabled:opacity-40"
        >
          Clear
        </button>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label="Decrease score"
          disabled={(rating ?? 0) <= 0}
          onClick={() => nudge(-SCORE_STEP)}
          className="grid h-8 w-8 shrink-0 place-items-center rounded-full
                     bg-surface-secondary text-text outline-none transition-colors
                     duration-100 hover:bg-hover active:scale-95
                     focus-visible:focus-ring disabled:opacity-40
                     disabled:hover:bg-surface-secondary"
        >
          <Minus size={15} strokeWidth={2.6} />
        </button>

        <div className="relative flex h-11 min-w-0 flex-1 items-center">
          <input
            ref={fieldRef}
            type="text"
            inputMode="decimal"
            draggable={false}
            value={draft}
            aria-label="Score out of 10"
            placeholder="—"
            onChange={(event) => setDraft(coerceScore(event.target.value))}
            onBlur={commitDraft}
            onClick={(event) => {
              event.stopPropagation();
              event.currentTarget.select();
            }}
            onDragStart={(event) => event.preventDefault()}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                commitDraft();
                onClose();
              }
              if (event.key === "ArrowUp") {
                event.preventDefault();
                nudge(SCORE_STEP);
              }
              if (event.key === "ArrowDown") {
                event.preventDefault();
                nudge(-SCORE_STEP);
              }
            }}
            /* Equal padding on both sides, so the number sits in the middle of
               the field and `/10` hangs in the margin instead of pushing it off
               centre. */
            className="h-full w-full rounded-chip bg-surface-secondary px-8
                       text-center text-title-2 font-semibold tabular-nums text-text
                       outline-none placeholder:text-faint focus-visible:focus-ring"
          />
          <span
            aria-hidden
            className="pointer-events-none absolute right-2.5 text-caption-1
                       font-semibold text-faint"
          >
            /10
          </span>
        </div>

        <button
          type="button"
          aria-label="Increase score"
          disabled={(rating ?? 0) >= SCORE_MAX}
          onClick={() => nudge(SCORE_STEP)}
          className="grid h-8 w-8 shrink-0 place-items-center rounded-full
                     bg-surface-secondary text-text outline-none transition-colors
                     duration-100 hover:bg-hover active:scale-95
                     focus-visible:focus-ring disabled:opacity-40
                     disabled:hover:bg-surface-secondary"
        >
          <Plus size={15} strokeWidth={2.6} />
        </button>
      </div>
    </div>,
    document.body,
  );
};
