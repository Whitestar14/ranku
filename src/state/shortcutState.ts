import { create } from "zustand";

interface ShortcutState {
  isOpen: boolean;
  /** Reopens the sheet this one was opened from. */
  restore: (() => void) | null;
  open: (restore?: () => void) => void;
  close: () => void;
}

export const useShortcutState = create<ShortcutState>((set, get) => ({
  isOpen: false,
  restore: null,
  open: (restore) => set({ isOpen: true, restore: restore ?? null }),
  close: () => {
    const restore = get().restore;
    set({ isOpen: false, restore: null });
    restore?.();
  },
}));
