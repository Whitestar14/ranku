import { create } from "zustand";

interface ModalStackState {
  /** Open modals bottom first. */
  stack: string[];
  push: (key: string) => void;
  remove: (key: string) => void;
}

/**
 * Manages which modal stays on top
 */
export const useModalStack = create<ModalStackState>((set) => ({
  stack: [],
  push: (key) =>
    set((s) => (s.stack.includes(key) ? s : { stack: [...s.stack, key] })),
  remove: (key) =>
    set((s) =>
      s.stack.includes(key)
        ? { stack: s.stack.filter((entry) => entry !== key) }
        : s,
    ),
}));

export const useIsTopModal = (key: string) =>
  useModalStack((s) => s.stack[s.stack.length - 1] === key);
