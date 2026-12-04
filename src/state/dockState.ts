import { create } from "zustand";
import type { LibraryTab } from "@/components/library/types";
import { useBoardInteractionState } from "./interactionState";

interface DockStore {
  isExpanded: boolean;
  activeTab: LibraryTab;
  /** Incremented whenever another surface explicitly opens search, so the input can focus. */
  searchFocusSeq: number;
  setExpanded: (expanded: boolean) => void;
  toggleDock: () => void;
  expandDock: (delayMs?: number) => void;
  setActiveTab: (tab: LibraryTab) => void;
  openSearch: () => void;
}

let expandTimer: ReturnType<typeof setTimeout> | null = null;

const clearExpandTimer = () => {
  if (expandTimer !== null) {
    clearTimeout(expandTimer);
    expandTimer = null;
  }
};

export const useDockState = create<DockStore>((set, get) => ({
  isExpanded: false,
  activeTab: "stash",
  searchFocusSeq: 0,
  setExpanded: (expanded) => {
    clearExpandTimer();
    if (!expanded) {
      useBoardInteractionState.getState().setPlacement(null);
    }
    set({ isExpanded: expanded });
  },
  toggleDock: () => get().setExpanded(!get().isExpanded),
  expandDock: (delayMs = 0) => {
    clearExpandTimer();
    if (delayMs <= 0) {
      set({ isExpanded: true });
      return;
    }
    expandTimer = setTimeout(() => {
      expandTimer = null;
      set({ isExpanded: true });
    }, delayMs);
  },
  setActiveTab: (activeTab) => set({ activeTab }),
  openSearch: () => {
    clearExpandTimer();
    set((state) => ({
      isExpanded: true,
      activeTab: "search",
      searchFocusSeq: state.searchFocusSeq + 1,
    }));
  },
}));
