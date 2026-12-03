import { create } from "zustand";

interface ShortcutState {
  isOpen: boolean;
  open: () => void;
  close: () => void;
}

export const useShortcutState = create<ShortcutState>((set) => ({
  isOpen: false,
  open: () => set({ isOpen: true }),
  close: () => set({ isOpen: false }),
}));
