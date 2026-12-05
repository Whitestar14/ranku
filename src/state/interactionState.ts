import { create } from "zustand";
import type { InteractionState, Placement } from "@/types";

interface BoardInteractionStore {
  interactionState: InteractionState;
  /** True while an item from the dock is in flight. */
  isDraggingFromDock: boolean;
  placement: Placement | null;
  setInteractionState: (state: InteractionState) => void;
  setIsDraggingFromDock: (value: boolean) => void;
  setPlacement: (placement: Placement | null) => void;
  reset: () => void;
}

export const useBoardInteractionState = create<BoardInteractionStore>(
  (set) => ({
    interactionState: null,
    isDraggingFromDock: false,
    placement: null,
    setInteractionState: (interactionState) => set({ interactionState }),
    setIsDraggingFromDock: (isDraggingFromDock) => set({ isDraggingFromDock }),
    setPlacement: (placement) =>
      set((state) => ({
        placement,
        interactionState: placement ? null : state.interactionState,
      })),
    reset: () =>
      set({
        interactionState: null,
        isDraggingFromDock: false,
        placement: null,
      }),
  }),
);
