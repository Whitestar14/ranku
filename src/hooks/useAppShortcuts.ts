import { useEffect, useRef, useState } from "react";
import { useStore, stepHistory } from "@/store/useStore";
import { useShortcutState } from "@/state/shortcutState";
import { useBoardInteractionState } from "@/state/interactionState";
import { useToast } from "@/context/ToastContext";
import {
  CELL_WIDTH_MAX,
  CELL_WIDTH_MIN,
  DEFAULT_CELL_WIDTH,
} from "@/core/board";
import { useImageTransferActions } from "@/hooks/useImageTransferActions";

/** How far one press of ⌘+ / ⌘− moves the tile size. The range it clamps to is
 *  the rail slider's, so the two controls cannot drift apart. */
const TILE_STEP = 20;

export interface ShortcutOptions {
  setIsEditingTitle: (val: boolean) => void;
  /** ⌘B. Optional so the hook can be used without the rail. */
  onToggleSidebar?: () => void;
  /** ⌘E. */
  onExport?: () => void;
  /** ⌘D. The dock owns its own open state, so this is a window event. */
  onToggleDock?: () => void;
}

export function useAppShortcuts(options: ShortcutOptions) {
  const [internalClipboard, setInternalClipboard] = useState<string | null>(
    null,
  );
  const addToast = useToast();
  const { copyImage } = useImageTransferActions();

  /* Options are read through a ref. They are new closures every render, and
     putting them in the effect's deps would tear down and re-attach the window
     listeners on every keystroke-driven render. */
  const optionsRef = useRef(options);
  optionsRef.current = options;

  // Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      /* Typing belongs to the field. `contenteditable` and rich-text surfaces
         are not INPUT/TEXTAREA, and an IME composition is not a shortcut. */
      const target = e.target as HTMLElement | null;
      if (
        e.isComposing ||
        target?.isContentEditable ||
        target?.closest(
          "input, textarea, select, [contenteditable='true'], [role='textbox']",
        )
      )
        return;

      const st = useStore.getState();
      const ui = useBoardInteractionState.getState();
      const rank = st.ranks[st.activeRankId];
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();
      
      /* Handled before anything else so it works from any surface. */
      if (mod && (e.key === "/" || e.key === "?")) {
        e.preventDefault();
        const shortcuts = useShortcutState.getState();
        if (shortcuts.isOpen) shortcuts.close();
        else shortcuts.open();
        return;
      }
      if (mod && key === "b") {
        e.preventDefault();
        optionsRef.current.onToggleSidebar?.();
        return;
      }
      if (mod && key === "e") {
        e.preventDefault();
        optionsRef.current.onExport?.();
        return;
      }
      if (mod && key === "d") {
        e.preventDefault();
        optionsRef.current.onToggleDock?.();
        return;
      }
      if (mod && !e.altKey && !e.shiftKey && key === "m") {
        e.preventDefault();
        const isDark = st.theme?.isDark ?? true;
        st.updateGlobalTheme({ isDark: !isDark });
        return;
      }

      if (e.key === "Escape") {
        ui.setInteractionState(null);
        optionsRef.current.setIsEditingTitle(false);
        return;
      }

      if (mod && key === "z") {
        e.preventDefault();
        const direction = e.shiftKey ? "redo" : "undo";
        if (!stepHistory(direction)) {
          addToast("info", `Nothing to ${direction}`);
          return;
        }
        addToast("success", direction === "redo" ? "Redone" : "Undone");
        return;
      }

      /* Tile size; the rail's slider is the discoverable path. */
      if (mod && (e.key === "+" || e.key === "=" || e.key === "-")) {
        if (rank?.type === "ranking") {
          e.preventDefault();
          const current = rank.cellWidth ?? DEFAULT_CELL_WIDTH;
          const delta = e.key === "-" ? -TILE_STEP : TILE_STEP;
          const next = Math.min(
            CELL_WIDTH_MAX,
            Math.max(CELL_WIDTH_MIN, current + delta),
          );
          if (next !== current) st.updateActiveRank({ cellWidth: next });
          return;
        }
      }

      // Arrow navigation for grid/list
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)) {
        if (ui.interactionState?.type === "cell" && rank) {
          e.preventDefault();
          const maxCells = rank.type === "tierlist" ? 0 : rank.cells.length;
          const cols = rank.type === "ranking" ? rank.grid.cols : 1;
          let newIndex = ui.interactionState.index;

          if (e.key === "ArrowRight") newIndex++;
          if (e.key === "ArrowLeft") newIndex--;
          if (e.key === "ArrowDown") newIndex += cols;
          if (e.key === "ArrowUp") newIndex -= cols;

          if (newIndex >= 0 && newIndex < maxCells) {
            ui.setInteractionState({ type: "cell", index: newIndex });
          }
          return;
        }
      }

      /* Copy puts a real image on the system clipboard. */
      if (mod && key === "c") {
        const selected = ui.interactionState;
        let imageSrc: string | null = null;
        if (selected?.type === "cell") {
          imageSrc =
            rank && rank.type !== "tierlist"
              ? (rank.cells[selected.index]?.imageSrc ?? null)
              : null;
        } else if (selected?.type === "tier-item") {
          const board = rank?.type === "tierlist" ? rank : null;
          imageSrc =
            board?.tiers
              .find((row) => row.id === selected.rowId)
              ?.items.find((item) => item.id === selected.itemId)?.imageSrc ??
            null;
        }

        if (imageSrc) {
          e.preventDefault();
          setInternalClipboard(imageSrc);
          copyImage(imageSrc);
        }
      }
      if (mod && key === "v") {
        if (ui.interactionState?.type === "cell" && rank && internalClipboard) {
          st.handleCellUpload(ui.interactionState.index, internalClipboard);
        }
      }

      if (e.key === "Delete" || e.key === "Backspace") {
        if (ui.interactionState?.type === "cell" && rank) {
          e.preventDefault();
          st.handleCellClear(ui.interactionState.index);
          ui.setInteractionState(null);
          return;
        }
        if (ui.interactionState?.type === "tier-item" && rank) {
          e.preventDefault();
          st.handleTierItemRemove(
            ui.interactionState.rowId,
            ui.interactionState.itemId,
          );
          ui.setInteractionState(null);
          return;
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [internalClipboard, addToast, copyImage]);
}
